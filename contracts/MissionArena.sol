// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title MissionArena
/// @notice Sequential Block Blast missions authorized by server-signed scores, without fees or prizes.
contract MissionArena is Ownable2Step, EIP712 {
    struct Entry {
        address player;
        uint32 missions;
        uint32 best;
    }

    error ZeroAddress();
    error ZeroBaseTarget();
    error UnknownMission();
    error MissionOverflow();
    error SignatureExpired();
    error ScoreBelowTarget();
    error InvalidScoreSigner();
    error RenounceDisabled();

    event MissionCompleted(address indexed player, uint32 indexed mission, uint32 score);
    event ScoreSignerUpdated(address indexed previousSigner, address indexed newSigner);

    bytes32 private constant MISSION_TYPEHASH = keccak256(
        "Mission(address player,uint32 mission,uint32 score,uint64 deadline)"
    );

    uint32 public immutable baseTarget;
    uint32 public immutable linearStep;
    uint32 public immutable quadStep;
    address public scoreSigner;

    mapping(address => uint32) public missionsCompleted;
    mapping(address => uint32) public bestScore;
    Entry[] private _top;

    /// @notice Sets the score authority, two-step owner and immutable difficulty curve.
    constructor(address scoreSigner_, address owner_, uint32 baseTarget_, uint32 linearStep_, uint32 quadStep_)
        Ownable(owner_)
        EIP712("BlockBlastMissions", "1")
    {
        if (scoreSigner_ == address(0) || owner_ == address(0)) revert ZeroAddress();
        if (baseTarget_ == 0) revert ZeroBaseTarget();
        scoreSigner = scoreSigner_;
        baseTarget = baseTarget_;
        linearStep = linearStep_;
        quadStep = quadStep_;
    }

    /// @notice Returns the target for a one-indexed mission, using uint256 arithmetic.
    function targetFor(uint32 mission) public view returns (uint256) {
        if (mission == 0) revert UnknownMission();
        uint256 m = uint256(mission);
        uint256 quadratic = m > 2 ? uint256(quadStep) * (m - 1) * (m - 2) : 0;
        return uint256(baseTarget) + uint256(linearStep) * (m - 1) + quadratic;
    }

    /// @notice Completes only the caller's next mission with an unexpired EIP-712 authorization.
    /// @dev The domain binds chain and contract; the mission binds each signature to one completion.
    function completeMission(uint32 score, uint64 deadline, bytes calldata signature) external {
        uint32 completed = missionsCompleted[msg.sender];
        if (completed == type(uint32).max) revert MissionOverflow();
        uint32 mission = completed + 1;
        if (block.timestamp > deadline) revert SignatureExpired();
        if (uint256(score) < targetFor(mission)) revert ScoreBelowTarget();

        bytes32 structHash = keccak256(abi.encode(MISSION_TYPEHASH, msg.sender, mission, score, deadline));
        if (ECDSA.recover(_hashTypedDataV4(structHash), signature) != scoreSigner) {
            revert InvalidScoreSigner();
        }

        missionsCompleted[msg.sender] = mission;
        if (score > bestScore[msg.sender]) bestScore[msg.sender] = score;
        _updateTop(msg.sender, mission, bestScore[msg.sender]);
        emit MissionCompleted(msg.sender, mission, score);
    }

    /// @notice Returns up to ten players sorted by missions completed, then best score.
    function getTop() external view returns (Entry[] memory) {
        return _top;
    }

    /// @dev All loops are bounded by ten entries. Existing equal-ranked holders stay ahead.
    function _updateTop(address player, uint32 missions, uint32 best) private {
        uint256 length = _top.length;
        for (uint256 i; i < length; ++i) {
            if (_top[i].player == player) {
                for (uint256 j = i; j + 1 < length; ++j) _top[j] = _top[j + 1];
                _top.pop();
                --length;
                break;
            }
        }

        uint256 position;
        while (position < length) {
            Entry storage holder = _top[position];
            if (holder.missions < missions || (holder.missions == missions && holder.best < best)) break;
            ++position;
        }
        if (position == 10) return;
        if (length == 10) {
            _top.pop();
            --length;
        }
        _top.push(Entry(player, missions, best));
        for (uint256 i = length; i > position; --i) _top[i] = _top[i - 1];
        _top[position] = Entry(player, missions, best);
    }

    /// @notice Rotates the score signer; outstanding signatures from the previous signer become invalid.
    function setScoreSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert ZeroAddress();
        address previousSigner = scoreSigner;
        scoreSigner = newSigner;
        emit ScoreSignerUpdated(previousSigner, newSigner);
    }

    /// @notice Ownership may be transferred in two steps but never renounced.
    function renounceOwnership() public view override onlyOwner {
        revert RenounceDisabled();
    }
}
