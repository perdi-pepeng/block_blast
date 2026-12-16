// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {MissionTestBase} from "./Mission.Base.t.sol";
import {MissionBadge} from "../MissionBadge.sol";

contract MissionBadgeTest is MissionTestBase {
    string internal constant JSON_PREFIX = "data:application/json;base64,";
    string internal constant SVG_PREFIX = "data:image/svg+xml;base64,";

    function _ids(uint256 n) internal pure returns (uint256[] memory ids) {
        ids = new uint256[](n);
        for (uint256 i; i < n; ++i) {
            ids[i] = i + 1;
        }
    }

    function _json(uint256 id) internal view returns (string memory) {
        string memory u = badge.uri(id);
        assertTrue(_startsWith(u, JSON_PREFIX), "json prefix");
        return string(_b64decode(_slice(u, bytes(JSON_PREFIX).length)));
    }

    function _svgOf(string memory json) internal view returns (string memory) {
        string memory image = vm.parseJsonString(json, ".image");
        assertTrue(_startsWith(image, SVG_PREFIX), "svg prefix");
        return string(_b64decode(_slice(image, bytes(SVG_PREFIX).length)));
    }

    // ------------------------------------------------------------ constructor

    function test_ConstructorBindsArena() public view {
        assertEq(address(badge.arena()), address(arena));
    }

    function test_RevertWhen_ConstructorZeroArena() public {
        vm.expectRevert(MissionBadge.ZeroArena.selector);
        new MissionBadge(address(0));
    }

    // ------------------------------------------------------------ mintBadge

    function test_MintBadgeHappyPath() public {
        _completeAtTarget(alice, 3);
        vm.expectEmit(true, true, false, false, address(badge));
        emit BadgeMinted(alice, 2);
        vm.prank(alice);
        badge.mintBadge(2);
        assertEq(badge.balanceOf(alice, 2), 1);
        assertEq(badge.balanceOf(alice, 1), 0);
        assertTrue(badge.claimed(alice, 2));
        assertFalse(badge.claimed(alice, 1));
    }

    function test_MintBadgeAllowsHighestCompletedId() public {
        _completeAtTarget(alice, 3);
        vm.prank(alice);
        badge.mintBadge(3);
        assertEq(badge.balanceOf(alice, 3), 1);
    }

    function test_RevertWhen_MissionNotCompleted() public {
        _completeAtTarget(alice, 2);
        vm.expectRevert(MissionBadge.MissionNotCompleted.selector);
        vm.prank(alice);
        badge.mintBadge(3);
    }

    function test_RevertWhen_NoMissionsCompleted() public {
        vm.expectRevert(MissionBadge.MissionNotCompleted.selector);
        vm.prank(bob);
        badge.mintBadge(1);
    }

    function test_RevertWhen_MintBadgeIdZero() public {
        vm.expectRevert(MissionBadge.UnknownMission.selector);
        vm.prank(alice);
        badge.mintBadge(0);
    }

    function test_RevertWhen_MintBadgeIdAboveUint32() public {
        vm.expectRevert(MissionBadge.UnknownMission.selector);
        vm.prank(alice);
        badge.mintBadge(uint256(type(uint32).max) + 1);
    }

    function test_RevertWhen_ClaimedTwice() public {
        _completeAtTarget(alice, 1);
        vm.startPrank(alice);
        badge.mintBadge(1);
        vm.expectRevert(MissionBadge.AlreadyClaimed.selector);
        badge.mintBadge(1);
        vm.stopPrank();
        assertEq(badge.balanceOf(alice, 1), 1);
    }

    function test_RevertWhen_ReclaimAfterTransferringBadgeAway() public {
        _completeAtTarget(alice, 1);
        vm.startPrank(alice);
        badge.mintBadge(1);
        badge.safeTransferFrom(alice, bob, 1, 1, "");
        assertEq(badge.balanceOf(alice, 1), 0);
        assertEq(badge.balanceOf(bob, 1), 1);
        vm.expectRevert(MissionBadge.AlreadyClaimed.selector);
        badge.mintBadge(1);
        vm.stopPrank();
        assertEq(badge.balanceOf(alice, 1), 0);
    }

    function test_ReceiverOfTransferredBadgeStillNeedsOwnProgress() public {
        _completeAtTarget(alice, 1);
        vm.startPrank(alice);
        badge.mintBadge(1);
        badge.safeTransferFrom(alice, bob, 1, 1, "");
        vm.stopPrank();
        vm.expectRevert(MissionBadge.MissionNotCompleted.selector);
        vm.prank(bob);
        badge.mintBadge(1);
    }

    function test_EachPlayerClaimsOwnCopy() public {
        _completeAtTarget(alice, 1);
        _completeAtTarget(bob, 1);
        vm.prank(alice);
        badge.mintBadge(1);
        vm.prank(bob);
        badge.mintBadge(1);
        assertEq(badge.balanceOf(alice, 1), 1);
        assertEq(badge.balanceOf(bob, 1), 1);
    }

    // ------------------------------------------------------------ mintBadges

    function test_MintBadgesBatchHappyPath() public {
        _completeAtTarget(alice, 4);
        uint256[] memory ids = new uint256[](3);
        ids[0] = 1;
        ids[1] = 3;
        ids[2] = 4;
        vm.expectEmit(true, true, false, false, address(badge));
        emit BadgeMinted(alice, 1);
        vm.expectEmit(true, true, false, false, address(badge));
        emit BadgeMinted(alice, 3);
        vm.expectEmit(true, true, false, false, address(badge));
        emit BadgeMinted(alice, 4);
        vm.prank(alice);
        badge.mintBadges(ids);
        assertEq(badge.balanceOf(alice, 1), 1);
        assertEq(badge.balanceOf(alice, 2), 0);
        assertEq(badge.balanceOf(alice, 3), 1);
        assertEq(badge.balanceOf(alice, 4), 1);
        assertTrue(badge.claimed(alice, 4));
    }

    function test_MintBadgesTwentyIds() public {
        _completeAtTarget(alice, 20);
        vm.prank(alice);
        badge.mintBadges(_ids(20));
        for (uint256 i = 1; i <= 20; ++i) {
            assertEq(badge.balanceOf(alice, i), 1);
        }
    }

    function test_MintBadgesSingleId() public {
        _completeAtTarget(alice, 1);
        vm.prank(alice);
        badge.mintBadges(_ids(1));
        assertEq(badge.balanceOf(alice, 1), 1);
    }

    function test_RevertWhen_MintBadgesEmpty() public {
        vm.expectRevert(MissionBadge.TooManyIds.selector);
        vm.prank(alice);
        badge.mintBadges(new uint256[](0));
    }

    function test_RevertWhen_MintBadgesTwentyOne() public {
        _completeAtTarget(alice, 21);
        vm.expectRevert(MissionBadge.TooManyIds.selector);
        vm.prank(alice);
        badge.mintBadges(_ids(21));
    }

    function test_RevertWhen_MintBadgesAnyIdNotCompleted_IsAtomic() public {
        _completeAtTarget(alice, 2);
        uint256[] memory ids = new uint256[](3);
        ids[0] = 1;
        ids[1] = 2;
        ids[2] = 3; // not completed
        vm.expectRevert(MissionBadge.MissionNotCompleted.selector);
        vm.prank(alice);
        badge.mintBadges(ids);
        assertEq(badge.balanceOf(alice, 1), 0);
        assertFalse(badge.claimed(alice, 1));
    }

    function test_RevertWhen_MintBadgesContainsZero() public {
        _completeAtTarget(alice, 2);
        uint256[] memory ids = new uint256[](2);
        ids[0] = 1;
        ids[1] = 0;
        vm.expectRevert(MissionBadge.UnknownMission.selector);
        vm.prank(alice);
        badge.mintBadges(ids);
    }

    function test_RevertWhen_MintBadgesDuplicateId() public {
        _completeAtTarget(alice, 2);
        uint256[] memory ids = new uint256[](2);
        ids[0] = 2;
        ids[1] = 2;
        vm.expectRevert(MissionBadge.AlreadyClaimed.selector);
        vm.prank(alice);
        badge.mintBadges(ids);
    }

    function test_RevertWhen_MintBadgesIncludesAlreadyClaimed() public {
        _completeAtTarget(alice, 2);
        vm.startPrank(alice);
        badge.mintBadge(1);
        vm.expectRevert(MissionBadge.AlreadyClaimed.selector);
        badge.mintBadges(_ids(2));
        vm.stopPrank();
    }

    // ------------------------------------------------------------ uri

    function test_RevertWhen_UriIdZero() public {
        vm.expectRevert(MissionBadge.UnknownMission.selector);
        badge.uri(0);
    }

    function test_RevertWhen_UriIdAboveUint32() public {
        vm.expectRevert(MissionBadge.UnknownMission.selector);
        badge.uri(uint256(type(uint32).max) + 1);
    }

    function test_UriDecodesToJsonAndSvgForIds1To7() public view {
        for (uint256 id = 1; id <= 7; ++id) {
            string memory json = _json(id);
            string memory idStr = vm.toString(id);
            string memory targetStr = vm.toString(arena.targetFor(uint32(id)));

            assertEq(vm.parseJsonString(json, ".name"), string.concat("Mission #", idStr));
            assertEq(
                vm.parseJsonString(json, ".description"),
                string.concat("Completed mission ", idStr, " in Block Blast (target ", targetStr, " points).")
            );
            assertEq(vm.parseJsonUint(json, ".attributes[0].value"), id);
            assertEq(vm.parseJsonUint(json, ".attributes[1].value"), arena.targetFor(uint32(id)));
            assertEq(vm.parseJsonString(json, ".attributes[0].trait_type"), "Mission");
            assertEq(vm.parseJsonString(json, ".attributes[1].trait_type"), "Target");

            string memory svg = _svgOf(json);
            assertTrue(_startsWith(svg, "<svg "), "svg open");
            assertTrue(_contains(svg, "</svg>"), "svg close");
            assertTrue(_contains(svg, string.concat(">", idStr, "</text>")), "svg mission id");
            assertTrue(_contains(svg, string.concat(">", targetStr, " points</text>")), "svg target");
        }
    }

    function test_UriMetadataMentionsTargetScore() public view {
        // target sequence 300,450,650,900,1200,1550
        assertTrue(_contains(_json(1), "target 300 points"));
        assertTrue(_contains(_json(2), "target 450 points"));
        assertTrue(_contains(_json(3), "target 650 points"));
        assertTrue(_contains(_json(6), "target 1550 points"));
        assertTrue(_contains(_svgOf(_json(4)), "900 points"));
    }

    function test_UriAvailableBeforeClaiming() public view {
        // alice has completed nothing and claimed nothing — uri still resolves.
        assertTrue(bytes(badge.uri(5)).length > 0);
        assertEq(badge.balanceOf(alice, 5), 0);
    }

    function test_UriPaletteCyclesEveryFiveIds() public view {
        string[5] memory palette = ["#ff2bd6", "#ffc933", "#27f3ff", "#7cff6b", "#8a6bff"];
        for (uint256 id = 1; id <= 12; ++id) {
            string memory svg = _svgOf(_json(id));
            for (uint256 p; p < 5; ++p) {
                bool expected = ((id - 1) % 5) == p;
                string memory stroke = string.concat('stroke="', palette[p], '"');
                assertEq(_contains(svg, stroke), expected, "palette color mismatch");
            }
        }
    }

    function test_UriPaletteIdsFiveApartMatchAndNeighboursDiffer() public view {
        string memory svg1 = _svgOf(_json(1));
        string memory svg6 = _svgOf(_json(6));
        string memory svg2 = _svgOf(_json(2));
        assertTrue(_contains(svg1, 'stroke="#ff2bd6"'));
        assertTrue(_contains(svg6, 'stroke="#ff2bd6"'));
        assertFalse(_contains(svg2, 'stroke="#ff2bd6"'));
    }

    function test_UriLargestIdWorks() public view {
        string memory json = _json(type(uint32).max);
        assertEq(vm.parseJsonString(json, ".name"), string.concat("Mission #", vm.toString(uint256(type(uint32).max))));
    }
}
