// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {MissionTestBase} from "./Mission.Base.t.sol";
import {MissionArena} from "../MissionArena.sol";

/// @dev Handler driving random completions across a fixed pool of actors.
contract MissionHandler is Test {
    MissionArena public arena;
    uint256 public signerPk;
    address[] internal _actors;
    uint256 public calls;

    constructor(MissionArena arena_, uint256 signerPk_, uint256 n) {
        arena = arena_;
        signerPk = signerPk_;
        for (uint256 i; i < n; ++i) {
            _actors.push(makeAddr(string.concat("actor", vm.toString(i))));
        }
    }

    function actors() external view returns (address[] memory) {
        return _actors;
    }

    function complete(uint256 actorSeed, uint256 extra) external {
        address player = _actors[actorSeed % _actors.length];
        uint32 mission = arena.missionsCompleted(player) + 1;
        uint32 score = uint32(arena.targetFor(mission) + (extra % 3000));
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 digest = _digest(player, mission, score, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(signerPk, digest);
        vm.prank(player);
        arena.completeMission(score, deadline, abi.encodePacked(r, s, v));
        ++calls;
    }

    function _digest(address player, uint32 mission, uint32 score, uint64 deadline) internal view returns (bytes32) {
        bytes32 domainSep = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("BlockBlastMissions"),
                keccak256("1"),
                block.chainid,
                address(arena)
            )
        );
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("Mission(address player,uint32 mission,uint32 score,uint64 deadline)"),
                player,
                mission,
                score,
                deadline
            )
        );
        return keccak256(abi.encodePacked("\x19\x01", domainSep, structHash));
    }
}

contract MissionArenaFuzzTest is MissionTestBase {
    /// @dev Random sequences of completions by 15 players; top-10 invariants hold after every step.
    function testFuzz_Top10InvariantsHoldForRandomSequences(uint256 seed, uint8 stepsRaw) public {
        uint256 steps = bound(stepsRaw, 1, 80);
        address[] memory actors = new address[](15);
        for (uint256 i; i < 15; ++i) {
            actors[i] = makeAddr(string.concat("fz", vm.toString(i)));
        }
        for (uint256 i; i < steps; ++i) {
            uint256 r = uint256(keccak256(abi.encode(seed, i)));
            address p = actors[r % 15];
            uint32 target = uint32(arena.targetFor(arena.missionsCompleted(p) + 1));
            uint32 score = target + uint32((r >> 16) % 2000);
            _complete(p, score);
            assertEq(arena.bestScore(p) >= score, true, "best lower than score");
            _assertTopValid(actors);
        }
    }

    /// @dev Completing exactly one mission per call, regardless of how large the score is.
    function testFuzz_ScoreNeverSkipsMissions(uint32 extra) public {
        _complete(alice, uint32(300) + uint32(bound(extra, 0, type(uint32).max - 300)));
        assertEq(arena.missionsCompleted(alice), 1);
    }

    /// @dev A score below the target never completes, whatever the mission.
    function testFuzz_BelowTargetAlwaysReverts(uint8 doneRaw, uint32 score) public {
        uint256 done = bound(doneRaw, 0, 8);
        _completeAtTarget(alice, done);
        uint32 mission = arena.missionsCompleted(alice) + 1;
        uint256 target = arena.targetFor(mission);
        score = uint32(bound(score, 0, target - 1));
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, mission, score, deadline);
        vm.expectRevert(MissionArena.ScoreBelowTarget.selector);
        vm.prank(alice);
        arena.completeMission(score, deadline, sig);
    }
}

contract MissionArenaInvariantTest is MissionTestBase {
    MissionHandler internal handler;

    function setUp() public override {
        super.setUp();
        handler = new MissionHandler(arena, signerPk, 14);
        targetContract(address(handler));
        bytes4[] memory selectors = new bytes4[](1);
        selectors[0] = MissionHandler.complete.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
    }

    function invariant_Top10IsSortedUniqueAndBounded() public view {
        _assertTopValid(handler.actors());
    }
}
