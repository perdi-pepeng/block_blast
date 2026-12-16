// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {MissionTestBase} from "./Mission.Base.t.sol";
import {MissionArena} from "../MissionArena.sol";

contract MissionArenaAdminTest is MissionTestBase {
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // ------------------------------------------------------------ setScoreSigner

    function test_OwnerCanRotateSigner() public {
        address newSigner = makeAddr("newSigner");
        vm.expectEmit(true, true, false, false, address(arena));
        emit ScoreSignerUpdated(signer, newSigner);
        vm.prank(owner);
        arena.setScoreSigner(newSigner);
        assertEq(arena.scoreSigner(), newSigner);
    }

    function test_RevertWhen_NonOwnerSetsSigner() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vm.prank(alice);
        arena.setScoreSigner(alice);
        assertEq(arena.scoreSigner(), signer);
    }

    function test_RevertWhen_SetSignerToZero() public {
        vm.expectRevert(MissionArena.ZeroAddress.selector);
        vm.prank(owner);
        arena.setScoreSigner(address(0));
    }

    function test_RotationInvalidatesOldSignatureAndAcceptsNew() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes memory oldSig = _sig(signerPk, alice, 1, 300, deadline);

        (address newSigner, uint256 newPk) = makeAddrAndKey("newSigner");
        vm.prank(owner);
        arena.setScoreSigner(newSigner);

        vm.expectRevert(MissionArena.InvalidScoreSigner.selector);
        vm.prank(alice);
        arena.completeMission(300, deadline, oldSig);

        bytes memory newSig = _sig(newPk, alice, 1, 300, deadline);
        vm.prank(alice);
        arena.completeMission(300, deadline, newSig);
        assertEq(arena.missionsCompleted(alice), 1);
    }

    function test_RotationKeepsExistingProgress() public {
        _completeAtTarget(alice, 2);
        vm.prank(owner);
        arena.setScoreSigner(makeAddr("newSigner"));
        assertEq(arena.missionsCompleted(alice), 2);
        assertEq(arena.getTop().length, 1);
    }

    // ------------------------------------------------------------ ownership

    function test_RevertWhen_OwnerRenounces() public {
        vm.expectRevert(MissionArena.RenounceDisabled.selector);
        vm.prank(owner);
        arena.renounceOwnership();
        assertEq(arena.owner(), owner);
    }

    function test_RevertWhen_NonOwnerRenounces() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vm.prank(alice);
        arena.renounceOwnership();
    }

    function test_TwoStepOwnershipTransfer() public {
        vm.expectEmit(true, true, false, false, address(arena));
        emit OwnershipTransferStarted(owner, bob);
        vm.prank(owner);
        arena.transferOwnership(bob);

        // Not transferred until accepted.
        assertEq(arena.owner(), owner);
        assertEq(arena.pendingOwner(), bob);

        vm.expectEmit(true, true, false, false, address(arena));
        emit OwnershipTransferred(owner, bob);
        vm.prank(bob);
        arena.acceptOwnership();
        assertEq(arena.owner(), bob);
        assertEq(arena.pendingOwner(), address(0));

        // Old owner lost power, new owner has it.
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, owner));
        vm.prank(owner);
        arena.setScoreSigner(alice);
        vm.prank(bob);
        arena.setScoreSigner(alice);
        assertEq(arena.scoreSigner(), alice);
    }

    function test_RevertWhen_NonPendingAcceptsOwnership() public {
        vm.prank(owner);
        arena.transferOwnership(bob);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, carol));
        vm.prank(carol);
        arena.acceptOwnership();
        assertEq(arena.owner(), owner);
    }

    function test_RevertWhen_NonOwnerStartsTransfer() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vm.prank(alice);
        arena.transferOwnership(alice);
    }

    function test_PendingOwnerHasNoPowersBeforeAccepting() public {
        vm.prank(owner);
        arena.transferOwnership(bob);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, bob));
        vm.prank(bob);
        arena.setScoreSigner(bob);
    }

    function test_OwnerCanOverwritePendingTransfer() public {
        vm.startPrank(owner);
        arena.transferOwnership(bob);
        arena.transferOwnership(carol);
        vm.stopPrank();
        assertEq(arena.pendingOwner(), carol);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, bob));
        vm.prank(bob);
        arena.acceptOwnership();
    }
}
