// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {MissionArena} from "../MissionArena.sol";
import {MissionBadge} from "../MissionBadge.sol";

/// @dev Shared fixtures + helpers for MissionArena and MissionBadge tests. No test functions here.
abstract contract MissionTestBase is Test {
    event MissionCompleted(address indexed player, uint32 indexed mission, uint32 score);
    event ScoreSignerUpdated(address indexed previousSigner, address indexed newSigner);
    event BadgeMinted(address indexed player, uint256 indexed mission);

    MissionArena internal arena;
    MissionBadge internal badge;

    address internal signer;
    uint256 internal signerPk;
    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");

    uint32 internal constant BASE = 300;
    uint32 internal constant LINEAR = 150;
    uint32 internal constant QUAD = 25;

    function setUp() public virtual {
        (signer, signerPk) = makeAddrAndKey("signer");
        arena = new MissionArena(signer, owner, BASE, LINEAR, QUAD);
        badge = new MissionBadge(address(arena));
    }

    // ---------------------------------------------------------------- signing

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

    function _sig(uint256 pk, address player, uint32 mission, uint32 score, uint64 deadline)
        internal
        view
        returns (bytes memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, _digest(player, mission, score, deadline));
        return abi.encodePacked(r, s, v);
    }

    /// @dev Completes the player's next mission with the given score, signed by the legit signer.
    function _complete(address player, uint32 score) internal {
        uint32 mission = arena.missionsCompleted(player) + 1;
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, player, mission, score, deadline);
        vm.prank(player);
        arena.completeMission(score, deadline, sig);
    }

    /// @dev Completes `n` further missions, each at exactly its target score.
    function _completeAtTarget(address player, uint256 n) internal {
        for (uint256 i; i < n; ++i) {
            uint32 mission = arena.missionsCompleted(player) + 1;
            _complete(player, uint32(arena.targetFor(mission)));
        }
    }

    // ---------------------------------------------------------------- top-10 invariants

    function _assertTopValid(address[] memory actors) internal view {
        MissionArena.Entry[] memory top = arena.getTop();
        assertLe(top.length, 10, "top size > 10");
        for (uint256 i; i < top.length; ++i) {
            assertGt(top[i].missions, 0, "entry with zero missions");
            assertEq(top[i].missions, arena.missionsCompleted(top[i].player), "stale missions");
            assertEq(top[i].best, arena.bestScore(top[i].player), "stale best");
            for (uint256 j = i + 1; j < top.length; ++j) {
                assertTrue(top[i].player != top[j].player, "duplicate player");
            }
            if (i > 0) {
                bool sorted = top[i - 1].missions > top[i].missions
                    || (top[i - 1].missions == top[i].missions && top[i - 1].best >= top[i].best);
                assertTrue(sorted, "not sorted");
            }
        }
        // Completeness: nobody outside the list outranks its last entry; list not full => everyone listed.
        for (uint256 a; a < actors.length; ++a) {
            uint32 m = arena.missionsCompleted(actors[a]);
            if (m == 0) continue;
            uint32 b = arena.bestScore(actors[a]);
            bool listed;
            for (uint256 i; i < top.length; ++i) {
                if (top[i].player == actors[a]) listed = true;
            }
            if (listed) continue;
            assertEq(top.length, 10, "unlisted player but list not full");
            MissionArena.Entry memory last = top[9];
            assertTrue(m < last.missions || (m == last.missions && b <= last.best), "unlisted outranks last");
        }
    }

    // ---------------------------------------------------------------- string helpers

    function _contains(string memory haystack, string memory needle) internal pure returns (bool) {
        bytes memory h = bytes(haystack);
        bytes memory n = bytes(needle);
        if (n.length == 0) return true;
        if (n.length > h.length) return false;
        for (uint256 i; i + n.length <= h.length; ++i) {
            bool ok = true;
            for (uint256 j; j < n.length; ++j) {
                if (h[i + j] != n[j]) {
                    ok = false;
                    break;
                }
            }
            if (ok) return true;
        }
        return false;
    }

    function _startsWith(string memory s, string memory prefix) internal pure returns (bool) {
        bytes memory a = bytes(s);
        bytes memory p = bytes(prefix);
        if (p.length > a.length) return false;
        for (uint256 i; i < p.length; ++i) {
            if (a[i] != p[i]) return false;
        }
        return true;
    }

    function _slice(string memory s, uint256 from) internal pure returns (string memory) {
        bytes memory b = bytes(s);
        bytes memory out = new bytes(b.length - from);
        for (uint256 i; i < out.length; ++i) {
            out[i] = b[from + i];
        }
        return string(out);
    }

    function _b64val(bytes1 c) private pure returns (uint256) {
        uint8 x = uint8(c);
        if (x >= 65 && x <= 90) return x - 65;
        if (x >= 97 && x <= 122) return x - 97 + 26;
        if (x >= 48 && x <= 57) return x - 48 + 52;
        if (x == 43) return 62;
        if (x == 47) return 63;
        if (x == 61) return 0; // '='
        revert("bad base64 char");
    }

    /// @dev Strict standard (padded) base64 decoder.
    function _b64decode(string memory s) internal pure returns (bytes memory) {
        bytes memory d = bytes(s);
        uint256 n = d.length;
        require(n % 4 == 0 && n > 0, "bad base64 length");
        uint256 pad = d[n - 1] == "=" ? (d[n - 2] == "=" ? 2 : 1) : 0;
        bytes memory out = new bytes((n / 4) * 3 - pad);
        for (uint256 i; i < n; i += 4) {
            uint256 v = (_b64val(d[i]) << 18) | (_b64val(d[i + 1]) << 12) | (_b64val(d[i + 2]) << 6)
                | _b64val(d[i + 3]);
            uint256 o = (i / 4) * 3;
            out[o] = bytes1(uint8(v >> 16));
            if (o + 1 < out.length) out[o + 1] = bytes1(uint8(v >> 8));
            if (o + 2 < out.length) out[o + 2] = bytes1(uint8(v));
        }
        return out;
    }
}
