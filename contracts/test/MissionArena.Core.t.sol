// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MissionTestBase} from "./Mission.Base.t.sol";
import {MissionArena} from "../MissionArena.sol";

contract MissionArenaCoreTest is MissionTestBase {
    // ------------------------------------------------------------ constructor

    function test_ConstructorStoresConfig() public view {
        assertEq(arena.scoreSigner(), signer);
        assertEq(arena.owner(), owner);
        assertEq(arena.baseTarget(), BASE);
        assertEq(arena.linearStep(), LINEAR);
        assertEq(arena.quadStep(), QUAD);
        assertEq(arena.getTop().length, 0);
    }

    function test_RevertWhen_ConstructorZeroSigner() public {
        vm.expectRevert(MissionArena.ZeroAddress.selector);
        new MissionArena(address(0), owner, BASE, LINEAR, QUAD);
    }

    function test_RevertWhen_ConstructorZeroOwner() public {
        // OZ Ownable(owner_) runs first and reverts with OwnableInvalidOwner; either way it must revert.
        vm.expectRevert();
        new MissionArena(signer, address(0), BASE, LINEAR, QUAD);
    }

    function test_RevertWhen_ConstructorZeroBase() public {
        vm.expectRevert(MissionArena.ZeroBaseTarget.selector);
        new MissionArena(signer, owner, 0, LINEAR, QUAD);
    }

    // ------------------------------------------------------------ targetFor

    function test_TargetForSequence() public view {
        assertEq(arena.targetFor(1), 300);
        assertEq(arena.targetFor(2), 450);
        assertEq(arena.targetFor(3), 650);
        assertEq(arena.targetFor(4), 900);
        assertEq(arena.targetFor(5), 1200);
        assertEq(arena.targetFor(6), 1550);
    }

    function test_RevertWhen_TargetForZero() public {
        vm.expectRevert(MissionArena.UnknownMission.selector);
        arena.targetFor(0);
    }

    function test_TargetForMaxMissionDoesNotOverflow() public view {
        // uint256 arithmetic: must not revert and must be strictly larger than a mid-range target.
        assertGt(arena.targetFor(type(uint32).max), arena.targetFor(1000));
    }

    function testFuzz_TargetForIsStrictlyIncreasing(uint32 m) public view {
        m = uint32(bound(m, 1, type(uint32).max - 1));
        assertGt(arena.targetFor(m + 1), arena.targetFor(m));
    }

    // ------------------------------------------------------------ completeMission happy path

    function test_CompleteMissionAdvancesExactlyOne() public {
        _complete(alice, 300);
        assertEq(arena.missionsCompleted(alice), 1);
        assertEq(arena.bestScore(alice), 300);
        _complete(alice, 450);
        assertEq(arena.missionsCompleted(alice), 2);
        assertEq(arena.bestScore(alice), 450);
    }

    function test_CompleteMissionEmitsEvent() public {
        uint64 deadline = uint64(block.timestamp + 100);
        bytes memory sig = _sig(signerPk, alice, 1, 777, deadline);
        vm.expectEmit(true, true, false, true, address(arena));
        emit MissionCompleted(alice, 1, 777);
        vm.prank(alice);
        arena.completeMission(777, deadline, sig);
    }

    function test_DeadlineEqualToTimestampIsAccepted() public {
        uint64 deadline = uint64(block.timestamp);
        bytes memory sig = _sig(signerPk, alice, 1, 300, deadline);
        vm.prank(alice);
        arena.completeMission(300, deadline, sig);
        assertEq(arena.missionsCompleted(alice), 1);
    }

    function test_HigherScoreOnlyCompletesOneMission() public {
        _complete(alice, 1_000_000); // far above targets for missions 1..N
        assertEq(arena.missionsCompleted(alice), 1);
        assertEq(arena.bestScore(alice), 1_000_000);
    }

    function test_BestScoreNeverDecreases() public {
        _complete(alice, 5000);
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 2, 450, deadline);
        vm.expectEmit(true, true, false, true, address(arena));
        emit MissionCompleted(alice, 2, 450);
        vm.prank(alice);
        arena.completeMission(450, deadline, sig);
        assertEq(arena.missionsCompleted(alice), 2);
        assertEq(arena.bestScore(alice), 5000);
    }

    function test_PlayersProgressIndependently() public {
        _completeAtTarget(alice, 3);
        _completeAtTarget(bob, 1);
        assertEq(arena.missionsCompleted(alice), 3);
        assertEq(arena.missionsCompleted(bob), 1);
        assertEq(arena.missionsCompleted(carol), 0);
    }

    // ------------------------------------------------------------ completeMission reverts

    function test_RevertWhen_ScoreBelowTarget() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 1, 299, deadline);
        vm.expectRevert(MissionArena.ScoreBelowTarget.selector);
        vm.prank(alice);
        arena.completeMission(299, deadline, sig);
    }

    function test_RevertWhen_ScoreBelowTargetOfNextMission() public {
        _complete(alice, 300);
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 2, 449, deadline);
        vm.expectRevert(MissionArena.ScoreBelowTarget.selector);
        vm.prank(alice);
        arena.completeMission(449, deadline, sig);
    }

    function test_RevertWhen_DeadlineExpired() public {
        vm.warp(10_000);
        uint64 deadline = 9_999;
        bytes memory sig = _sig(signerPk, alice, 1, 300, deadline);
        vm.expectRevert(MissionArena.SignatureExpired.selector);
        vm.prank(alice);
        arena.completeMission(300, deadline, sig);
    }

    function test_RevertWhen_SignatureExpiresWithTime() public {
        uint64 deadline = uint64(block.timestamp + 60);
        bytes memory sig = _sig(signerPk, alice, 1, 300, deadline);
        skip(61);
        vm.expectRevert(MissionArena.SignatureExpired.selector);
        vm.prank(alice);
        arena.completeMission(300, deadline, sig);
    }

    function test_RevertWhen_WrongSigner() public {
        (, uint256 otherPk) = makeAddrAndKey("impostor");
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(otherPk, alice, 1, 300, deadline);
        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(alice);
        arena.completeMission(300, deadline, sig);
    }

    function test_RevertWhen_TamperedScore() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 1, 300, deadline);
        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(alice);
        arena.completeMission(9999, deadline, sig);
    }

    function test_RevertWhen_TamperedDeadline() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 1, 300, deadline);
        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(alice);
        arena.completeMission(300, deadline + 1, sig);
    }

    function test_RevertWhen_TamperedMission() public {
        // Signature authorises mission 2, but alice is on mission 1.
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 2, 450, deadline);
        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(alice);
        arena.completeMission(450, deadline, sig);
    }

    function test_RevertWhen_TamperedPlayer() public {
        // Signature issued for alice, submitted by bob.
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 1, 300, deadline);
        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(bob);
        arena.completeMission(300, deadline, sig);
        assertEq(arena.missionsCompleted(bob), 0);
    }

    function test_RevertWhen_SignatureReusedForNextMission() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 1, 1000, deadline);
        vm.prank(alice);
        arena.completeMission(1000, deadline, sig);

        // Replay: score 1000 clears mission 2's target, so only the signature binding stops it.
        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(alice);
        arena.completeMission(1000, deadline, sig);
        assertEq(arena.missionsCompleted(alice), 1);
    }

    function test_RevertWhen_SignatureWrongLength() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory good = _sig(signerPk, alice, 1, 300, deadline);
        bytes memory shortSig = new bytes(64);
        for (uint256 i; i < 64; ++i) {
            shortSig[i] = good[i];
        }
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureLength.selector, 64));
        vm.prank(alice);
        arena.completeMission(300, deadline, shortSig);

        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureLength.selector, 0));
        vm.prank(alice);
        arena.completeMission(300, deadline, "");

        bytes memory longSig = abi.encodePacked(good, uint8(0));
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureLength.selector, 66));
        vm.prank(alice);
        arena.completeMission(300, deadline, longSig);
    }

    function test_RevertWhen_SignatureGarbage() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        // all-zero 65 bytes: ecrecover yields address(0) -> ECDSAInvalidSignature
        vm.expectRevert(ECDSA.ECDSAInvalidSignature.selector);
        vm.prank(alice);
        arena.completeMission(300, deadline, new bytes(65));
    }

    function test_RevertWhen_SignatureHighS() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(signerPk, _digest(alice, 1, 300, deadline));
        // malleated (r, n - s, flipped v) is a valid recovery for the same signer but non-canonical.
        uint256 n = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141;
        bytes32 highS = bytes32(n - uint256(s));
        uint8 v2 = v == 27 ? 28 : 27;
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureS.selector, highS));
        vm.prank(alice);
        arena.completeMission(300, deadline, abi.encodePacked(r, highS, v2));
    }

    function test_RevertWhen_MissionOverflow() public {
        // Unreachable organically (4.29B missions); set via storage. missionsCompleted is mapping slot 5
        // (verified with `forge inspect ... storage-layout`).
        vm.store(address(arena), keccak256(abi.encode(alice, uint256(5))), bytes32(uint256(type(uint32).max)));
        assertEq(arena.missionsCompleted(alice), type(uint32).max);
        vm.expectRevert(MissionArena.MissionOverflow.selector);
        vm.prank(alice);
        arena.completeMission(type(uint32).max, uint64(block.timestamp + 1), hex"00");
    }

    function test_FailedCompletionLeavesStateUntouched() public {
        _complete(alice, 400);
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory sig = _sig(signerPk, alice, 2, 449, deadline);
        vm.prank(alice);
        vm.expectRevert(MissionArena.ScoreBelowTarget.selector);
        arena.completeMission(449, deadline, sig);
        assertEq(arena.missionsCompleted(alice), 1);
        assertEq(arena.bestScore(alice), 400);
    }
}
