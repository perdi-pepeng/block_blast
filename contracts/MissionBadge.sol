// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @notice Read-only mission progress and difficulty used by player badge claims.
interface IMissionArena {
    function missionsCompleted(address player) external view returns (uint32);
    function targetFor(uint32 mission) external view returns (uint256);
}

/// @title MissionBadge
/// @notice Transferable, self-claimed mission badges with fully on-chain JSON and SVG metadata.
/// @dev No administrator, privileged minting or mutable arena reference.
contract MissionBadge is ERC1155 {
    error ZeroArena();
    error UnknownMission();
    error MissionNotCompleted();
    error AlreadyClaimed();
    error TooManyIds();

    event BadgeMinted(address indexed player, uint256 indexed mission);

    IMissionArena public immutable arena;

    /// @notice Permanent claim history, independent of current ERC-1155 balances.
    mapping(address => mapping(uint256 => bool)) public claimed;

    /// @notice Binds all claims and metadata to the given mission arena.
    constructor(address arena_) ERC1155("") {
        if (arena_ == address(0)) revert ZeroArena();
        arena = IMissionArena(arena_);
    }

    /// @notice Claims one copy of a completed mission's badge.
    function mintBadge(uint256 mission) external {
        _claim(msg.sender, mission);
    }

    /// @notice Claims one to twenty badges atomically; duplicate IDs revert the whole call.
    function mintBadges(uint256[] calldata missions) external {
        uint256 length = missions.length;
        if (length == 0 || length > 20) revert TooManyIds();
        for (uint256 i; i < length; ++i) _claim(msg.sender, missions[i]);
    }

    /// @dev Consume each claim before minting, which may invoke an ERC-1155 receiver callback.
    function _claim(address player, uint256 mission) internal {
        if (mission == 0 || mission > type(uint32).max) revert UnknownMission();
        if (uint256(arena.missionsCompleted(player)) < mission) revert MissionNotCompleted();
        if (claimed[player][mission]) revert AlreadyClaimed();
        claimed[player][mission] = true;
        emit BadgeMinted(player, mission);
        _mint(player, mission, 1, "");
    }

    /// @notice Returns base64 JSON and SVG for any valid mission, whether claimed yet or not.
    function uri(uint256 id) public view override returns (string memory) {
        if (id == 0 || id > type(uint32).max) revert UnknownMission();
        string memory mission = Strings.toString(id);
        string memory target = Strings.toString(arena.targetFor(uint32(id)));
        string memory image = Base64.encode(bytes(_svg(mission, target, _accent(id))));
        string memory json = string.concat(
            '{"name":"Mission #', mission,
            '","description":"Completed mission ', mission,
            ' in Block Blast (target ', target,
            ' points).","attributes":[{"trait_type":"Mission","value":', mission,
            '},{"trait_type":"Target","value":', target,
            '}],"image":"data:image/svg+xml;base64,', image, '"}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }

    /// @dev Five repeating neon accents, starting with magenta for mission one.
    function _accent(uint256 id) private pure returns (string memory) {
        uint256 palette = (id - 1) % 5;
        if (palette == 0) return "#ff2bd6";
        if (palette == 1) return "#ffc933";
        if (palette == 2) return "#27f3ff";
        if (palette == 3) return "#7cff6b";
        return "#8a6bff";
    }

    /// @dev Fixed-width text regions accommodate all uint32 mission IDs and uint256 targets.
    function _svg(string memory mission, string memory target, string memory accent)
        private
        pure
        returns (string memory)
    {
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">',
            '<rect width="400" height="400" fill="#05060f"/>',
            '<rect x="24" y="24" width="352" height="352" rx="28" fill="none" stroke="',
            accent, '" stroke-width="12" opacity="0.15"/>',
            '<rect x="24" y="24" width="352" height="352" rx="28" fill="none" stroke="',
            accent, '" stroke-width="3"/>',
            '<g text-anchor="middle" font-family="sans-serif">',
            '<text x="200" y="100" font-size="18" letter-spacing="5" fill="', accent, '">MISSION</text>',
            '<text x="200" y="218" font-size="64" font-weight="bold" fill="', accent,
            '" textLength="290" lengthAdjust="spacingAndGlyphs">', mission, '</text>',
            '<text x="200" y="278" font-size="14" fill="#ffffff">TARGET SCORE</text>',
            '<text x="200" y="316" font-size="22" fill="', accent,
            '" textLength="280" lengthAdjust="spacingAndGlyphs">', target, ' points</text>',
            '<text x="200" y="350" font-size="12" fill="#b7bdd5">BLOCK BLAST</text></g></svg>'
        );
    }
}
