// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {MissionTestBase} from "./Mission.Base.t.sol";
import {MissionArena} from "../MissionArena.sol";

contract MissionArenaLeaderboardTest is MissionTestBase {
    function _player(uint256 i) internal returns (address) {
        return makeAddr(string.concat("player", vm.toString(i)));
    }

    /// @dev Fills the board with 10 single-mission players; player i scored 1000 + 10*i (player9 is best).
    function _fillTen() internal returns (address[] memory ps) {
        ps = new address[](10);
        for (uint256 i; i < 10; ++i) {
            ps[i] = _player(i);
            _complete(ps[i], uint32(1000 + 10 * i));
        }
    }

    function test_FirstCompletionCreatesEntry() public {
        _complete(alice, 321);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 1);
        assertEq(top[0].player, alice);
        assertEq(top[0].missions, 1);
        assertEq(top[0].best, 321);
    }

    function test_OrdersByMissionsThenBest() public {
        _complete(alice, 300);
        _complete(alice, 450); // (2, 450)
        _complete(bob, 5000); // (1, 5000)
        _complete(carol, 300);
        _complete(carol, 600); // (2, 600)

        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 3);
        assertEq(top[0].player, carol);
        assertEq(top[1].player, alice);
        assertEq(top[2].player, bob);
        assertEq(top[0].best, 600);
        assertEq(top[2].best, 5000);
    }

    function test_OneEntryPerPlayer() public {
        _completeAtTarget(alice, 3);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 1);
        assertEq(top[0].player, alice);
        assertEq(top[0].missions, 3);
        assertEq(top[0].best, 650);
    }

    function test_TieKeepsEarlierHolderAhead() public {
        _complete(alice, 500);
        _complete(bob, 500);
        _complete(carol, 500);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top[0].player, alice);
        assertEq(top[1].player, bob);
        assertEq(top[2].player, carol);
    }

    function test_StrictlyBetterOvertakesEqualHolders() public {
        _complete(alice, 500);
        _complete(bob, 501);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top[0].player, bob);
        assertEq(top[1].player, alice);
    }

    function test_PlayerImprovingRankMovesUp() public {
        _complete(alice, 500);
        _complete(bob, 500);
        _complete(carol, 500);
        // carol is last; her second mission lifts her above everyone.
        _complete(carol, 450);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 3);
        assertEq(top[0].player, carol);
        assertEq(top[0].missions, 2);
        assertEq(top[0].best, 500);
        assertEq(top[1].player, alice);
        assertEq(top[2].player, bob);
    }

    function test_ImprovementThatTiesPlacesBehindEarlierHolder() public {
        _complete(alice, 500);
        _complete(bob, 500);
        _complete(alice, 450); // alice (2,500)
        _complete(bob, 450); // bob (2,500) ties alice -> alice stays ahead
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 2);
        assertEq(top[0].player, alice);
        assertEq(top[1].player, bob);
    }

    function test_BoardCapsAtTenAndSorted() public {
        address[] memory ps = _fillTen();
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        for (uint256 i; i < 10; ++i) {
            assertEq(top[i].player, ps[9 - i]);
        }
    }

    function test_EleventhBelowAllIsNotListed() public {
        _fillTen();
        _complete(_player(10), 500);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        for (uint256 i; i < 10; ++i) {
            assertTrue(top[i].player != _player(10));
        }
    }

    function test_EleventhTyingLastIsNotListed() public {
        _fillTen();
        _complete(_player(10), 1000); // ties player0 (the earlier holder)
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        assertEq(top[9].player, _player(0));
    }

    function test_EleventhBestEvictsLast() public {
        address[] memory ps = _fillTen();
        address newcomer = _player(10);
        _complete(newcomer, 5000);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        assertEq(top[0].player, newcomer);
        assertEq(top[1].player, ps[9]);
        assertEq(top[9].player, ps[1]); // ps[0] was evicted
        for (uint256 i; i < 10; ++i) {
            assertTrue(top[i].player != ps[0]);
        }
    }

    function test_EleventhMiddleInsertEvictsLast() public {
        address[] memory ps = _fillTen();
        address newcomer = _player(10);
        _complete(newcomer, 1055); // between ps[5]=1050 and ps[6]=1060
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        assertEq(top[3].player, ps[6]);
        assertEq(top[4].player, newcomer);
        assertEq(top[5].player, ps[5]);
        assertEq(top[9].player, ps[1]);
    }

    function test_LastPlaceOnFullBoardImprovesToTop() public {
        address[] memory ps = _fillTen();
        _complete(ps[0], 450); // ps[0] -> (2, 1000), the last-place player
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        assertEq(top[0].player, ps[0]);
        assertEq(top[0].missions, 2);
        assertEq(top[1].player, ps[9]);
        assertEq(top[9].player, ps[1]);
    }

    function test_MiddlePlayerImprovesOnFullBoard() public {
        address[] memory ps = _fillTen();
        _complete(ps[4], 450); // (2, 1040) beats all single-mission players
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 10);
        assertEq(top[0].player, ps[4]);
        assertEq(top[1].player, ps[9]);
        // all other ids still present exactly once
        for (uint256 i; i < 10; ++i) {
            uint256 count;
            for (uint256 j; j < 10; ++j) {
                if (top[j].player == ps[i]) ++count;
            }
            assertEq(count, 1);
        }
    }

    function test_TopPlayerImprovingKeepsTopPosition() public {
        _complete(alice, 900);
        _complete(bob, 500);
        _complete(alice, 450);
        MissionArena.Entry[] memory top = arena.getTop();
        assertEq(top.length, 2);
        assertEq(top[0].player, alice);
        assertEq(top[0].missions, 2);
        assertEq(top[1].player, bob);
    }
}
