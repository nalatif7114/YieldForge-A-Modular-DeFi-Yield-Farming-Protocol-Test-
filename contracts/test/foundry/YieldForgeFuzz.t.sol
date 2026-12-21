// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {YieldForgeToken} from "contracts/YieldForgeToken.sol";
import {YieldForgeStaking} from "contracts/YieldForgeStaking.sol";

contract YieldForgeFuzzTest is Test {
    uint256 internal constant MAX_STAKE = 10_000_000 ether;
    uint256 internal constant MAX_WARP = 365 days;

    YieldForgeToken internal token;
    YieldForgeStaking internal staking;

    address internal owner;
    address internal user1;
    address internal user2;

    function setUp() public {
        owner = makeAddr("owner");
        user1 = makeAddr("user1");
        user2 = makeAddr("user2");

        vm.prank(owner);
        token = new YieldForgeToken(owner);

        vm.prank(owner);
        staking = new YieldForgeStaking(token, owner);
    }

    function _mint(address to, uint256 amount) internal {
        vm.prank(owner);
        token.mint(to, amount);
    }

    function testFuzz_StakeAndPartialWithdraw(
        uint256 stakeAmount,
        uint256 withdrawAmount,
        uint256 warpSeconds
    ) public {
        stakeAmount = bound(stakeAmount, 1, MAX_STAKE);
        withdrawAmount = bound(withdrawAmount, 1, stakeAmount);
        warpSeconds = bound(warpSeconds, 0, MAX_WARP);

        _mint(user1, MAX_STAKE);

        vm.startPrank(user1);
        token.approve(address(staking), stakeAmount);
        staking.stake(stakeAmount);
        vm.stopPrank();

        assertEq(staking.balanceOf(user1), stakeAmount);
        assertEq(staking.totalStaked(), stakeAmount);
        assertEq(token.balanceOf(address(staking)), stakeAmount);
        assertEq(token.balanceOf(user1), MAX_STAKE - stakeAmount);

        vm.warp(block.timestamp + warpSeconds);

        vm.prank(user1);
        staking.withdraw(withdrawAmount);

        uint256 remaining = stakeAmount - withdrawAmount;

        assertEq(staking.balanceOf(user1), remaining);
        assertEq(staking.totalStaked(), remaining);
        assertEq(token.balanceOf(address(staking)), remaining);
        assertEq(token.balanceOf(user1), MAX_STAKE - remaining);

        if (remaining > 0) {
            vm.prank(user1);
            staking.withdraw(remaining);

            assertEq(staking.balanceOf(user1), 0);
            assertEq(staking.totalStaked(), 0);
            assertEq(token.balanceOf(address(staking)), 0);
            assertEq(token.balanceOf(user1), MAX_STAKE);
        }
    }

    function testFuzz_MultiUserStakeWithdraw(uint256 a1, uint256 a2, uint256 w1) public {
        a1 = bound(a1, 1, MAX_STAKE);
        a2 = bound(a2, 1, MAX_STAKE);
        w1 = bound(w1, 1, a1);

        _mint(user1, MAX_STAKE);
        _mint(user2, MAX_STAKE);

        vm.startPrank(user1);
        token.approve(address(staking), a1);
        staking.stake(a1);
        vm.stopPrank();

        vm.startPrank(user2);
        token.approve(address(staking), a2);
        staking.stake(a2);
        vm.stopPrank();

        assertEq(staking.totalStaked(), a1 + a2);
        assertEq(staking.totalStaked(), staking.balanceOf(user1) + staking.balanceOf(user2));
        assertEq(token.balanceOf(address(staking)), a1 + a2);

        vm.prank(user1);
        staking.withdraw(w1);

        uint256 remaining1 = a1 - w1;
        uint256 expectedTotal = remaining1 + a2;

        assertEq(staking.balanceOf(user1), remaining1);
        assertEq(staking.balanceOf(user2), a2);
        assertEq(staking.totalStaked(), expectedTotal);
        assertEq(staking.totalStaked(), staking.balanceOf(user1) + staking.balanceOf(user2));
        assertEq(token.balanceOf(address(staking)), expectedTotal);
        assertGe(token.balanceOf(address(staking)), staking.totalStaked());

        vm.prank(user2);
        staking.withdraw(a2);

        assertEq(staking.balanceOf(user2), 0);
        assertEq(staking.totalStaked(), remaining1);
        assertEq(token.balanceOf(address(staking)), remaining1);

        if (remaining1 > 0) {
            vm.prank(user1);
            staking.withdraw(remaining1);

            assertEq(staking.balanceOf(user1), 0);
            assertEq(staking.totalStaked(), 0);
            assertEq(token.balanceOf(address(staking)), 0);
        }
    }

    function testFuzz_RevertOnInvalidStakeAndWithdraw(
        uint256 stakeAmount,
        uint256 overWithdraw
    ) public {
        stakeAmount = bound(stakeAmount, 1, MAX_STAKE);
        overWithdraw = bound(overWithdraw, 1, MAX_STAKE);

        _mint(user1, MAX_STAKE);

        vm.startPrank(user1);
        vm.expectRevert(YieldForgeStaking.AmountMustBeGreaterThanZero.selector);
        staking.stake(0);
        token.approve(address(staking), stakeAmount);
        staking.stake(stakeAmount);
        vm.stopPrank();

        vm.startPrank(user1);
        vm.expectRevert(YieldForgeStaking.AmountMustBeGreaterThanZero.selector);
        staking.withdraw(0);

        uint256 requested = stakeAmount + overWithdraw;
        vm.expectRevert(
            abi.encodeWithSelector(
                YieldForgeStaking.InsufficientStakedBalance.selector,
                requested,
                stakeAmount
            )
        );
        staking.withdraw(requested);
        vm.stopPrank();

        assertEq(staking.balanceOf(user1), stakeAmount);
        assertEq(staking.totalStaked(), stakeAmount);
        assertEq(token.balanceOf(address(staking)), stakeAmount);
    }

    function testFuzz_PausedBlocksStakeAndWithdraw(uint256 amount) public {
        amount = bound(amount, 1, MAX_STAKE);
        _mint(user1, MAX_STAKE);

        vm.startPrank(user1);
        token.approve(address(staking), type(uint256).max);
        staking.stake(amount);
        vm.stopPrank();

        vm.prank(owner);
        staking.pause();

        vm.startPrank(user1);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        staking.stake(amount);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        staking.withdraw(amount);
        vm.stopPrank();

        vm.prank(owner);
        staking.unpause();

        vm.prank(user1);
        staking.withdraw(amount);

        assertEq(staking.balanceOf(user1), 0);
        assertEq(staking.totalStaked(), 0);
        assertEq(token.balanceOf(address(staking)), 0);
        assertEq(token.balanceOf(user1), MAX_STAKE);

        vm.prank(user1);
        staking.stake(amount);

        assertEq(staking.balanceOf(user1), amount);
        assertEq(staking.totalStaked(), amount);
        assertEq(token.balanceOf(address(staking)), amount);
        assertEq(token.balanceOf(user1), MAX_STAKE - amount);
    }

    function testFuzz_TokenMintAndBurn(uint256 mintAmt, uint256 burnAmt) public {
        mintAmt = bound(mintAmt, 1, MAX_STAKE);
        burnAmt = bound(burnAmt, 1, mintAmt);

        vm.prank(owner);
        token.mint(user1, mintAmt);

        assertEq(token.totalSupply(), mintAmt);
        assertEq(token.balanceOf(user1), mintAmt);

        vm.prank(user1);
        token.burn(burnAmt);

        uint256 expectedSupply = mintAmt - burnAmt;
        assertEq(token.balanceOf(user1), expectedSupply);
        assertEq(token.totalSupply(), expectedSupply);

        vm.startPrank(user1);
        vm.expectRevert(
            abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, user1)
        );
        token.mint(user1, mintAmt);
        vm.stopPrank();

        assertEq(token.totalSupply(), expectedSupply);
        assertEq(token.balanceOf(user1), expectedSupply);
    }
}
