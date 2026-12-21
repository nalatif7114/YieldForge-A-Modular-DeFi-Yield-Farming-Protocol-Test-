// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {YieldForgeToken} from "contracts/YieldForgeToken.sol";
import {YieldForgeStaking} from "contracts/YieldForgeStaking.sol";

contract YieldForgeRewardsTest is Test {
    YieldForgeToken internal token;
    YieldForgeStaking internal staking;

    address internal owner;
    address internal alice;
    address internal bob;

    uint256 internal constant STAKE_AMOUNT = 1_000 ether;
    uint256 internal constant REWARD_AMOUNT = 604_800 ether;
    uint256 internal constant HALF_DURATION = 7 days / 2;

    function setUp() public {
        owner = makeAddr("owner");
        alice = makeAddr("alice");
        bob = makeAddr("bob");

        vm.prank(owner);
        token = new YieldForgeToken(owner);

        vm.prank(owner);
        staking = new YieldForgeStaking(token, owner);

        vm.startPrank(owner);
        token.mint(owner, REWARD_AMOUNT);
        token.transfer(address(staking), REWARD_AMOUNT);
        vm.stopPrank();
    }

    function _mint(address to, uint256 amount) internal {
        vm.prank(owner);
        token.mint(to, amount);
    }

    function _stake(address user, uint256 amount) internal {
        _mint(user, amount);

        vm.startPrank(user);
        token.approve(address(staking), amount);
        staking.stake(amount);
        vm.stopPrank();
    }

    function test_RewardSplitBetweenEarlyAndLateStaker() public {
        _stake(alice, STAKE_AMOUNT);

        vm.prank(owner);
        staking.notifyRewardAmount(REWARD_AMOUNT);

        vm.warp(block.timestamp + HALF_DURATION);

        assertEq(staking.earned(alice), HALF_DURATION * 1 ether);
        assertEq(staking.earned(bob), 0);

        _stake(bob, STAKE_AMOUNT);

        vm.warp(block.timestamp + HALF_DURATION);

        uint256 aliceEarned = staking.earned(alice);
        uint256 bobEarned = staking.earned(bob);

        assertEq(aliceEarned, 453_600 ether);
        assertEq(bobEarned, 151_200 ether);
        assertEq(aliceEarned + bobEarned, REWARD_AMOUNT);

        uint256 aliceBalanceBefore = token.balanceOf(alice);
        uint256 bobBalanceBefore = token.balanceOf(bob);
        uint256 contractBalanceBefore = token.balanceOf(address(staking));

        vm.prank(alice);
        staking.getReward();

        vm.prank(bob);
        staking.getReward();

        uint256 totalPaid = aliceEarned + bobEarned;
        assertEq(token.balanceOf(alice), aliceBalanceBefore + aliceEarned);
        assertEq(token.balanceOf(bob), bobBalanceBefore + bobEarned);
        assertEq(token.balanceOf(address(staking)), contractBalanceBefore - totalPaid);
        assertLe(totalPaid, REWARD_AMOUNT);
    }

    function test_RevertGetRewardWithoutRewards() public {
        _stake(alice, STAKE_AMOUNT);

        vm.prank(alice);
        vm.expectRevert(YieldForgeStaking.NoRewardsAvailable.selector);
        staking.getReward();
    }

    function test_RevertNotifyRewardAmountAboveAvailableRewards() public {
        vm.prank(owner);
        vm.expectRevert(YieldForgeStaking.RewardTooHigh.selector);
        staking.notifyRewardAmount(REWARD_AMOUNT + 1);
    }

    function test_SetRewardsDurationOnlyAfterPeriod() public {
        vm.prank(owner);
        staking.notifyRewardAmount(REWARD_AMOUNT);

        vm.prank(owner);
        vm.expectRevert(YieldForgeStaking.RewardDurationNotFinished.selector);
        staking.setRewardsDuration(1 days);

        vm.warp(block.timestamp + 7 days + 1);

        vm.prank(owner);
        staking.setRewardsDuration(1 days);

        assertEq(staking.rewardsDuration(), 1 days);
    }

    function testFuzz_MultiUserRewardProportion(
        uint256 aliceStake,
        uint256 bobStake,
        uint256 firstWarp,
        uint256 secondWarp
    ) public {
        aliceStake = bound(aliceStake, 1 ether, 100_000 ether);
        bobStake = bound(bobStake, 1 ether, 100_000 ether);
        firstWarp = bound(firstWarp, 1, 3 days);
        secondWarp = bound(secondWarp, 1, 3 days);

        _stake(alice, aliceStake);

        vm.prank(owner);
        staking.notifyRewardAmount(REWARD_AMOUNT);

        vm.warp(block.timestamp + firstWarp);

        uint256 aliceEarnedBeforeBob = staking.earned(alice);
        assertGt(aliceEarnedBeforeBob, 0);

        _stake(bob, bobStake);

        vm.warp(block.timestamp + secondWarp);

        uint256 aliceEarned = staking.earned(alice);
        uint256 bobEarned = staking.earned(bob);
        uint256 totalStake = aliceStake + bobStake;
        uint256 rewardRate = staking.rewardRate();

        uint256 expectedAlice = firstWarp * rewardRate +
            (secondWarp * rewardRate * aliceStake) /
            totalStake;
        uint256 expectedBob = (secondWarp * rewardRate * bobStake) / totalStake;

        assertApproxEqAbs(aliceEarned, expectedAlice, 1e9);
        assertApproxEqAbs(bobEarned, expectedBob, 1e9);
        assertGt(aliceEarned, 0);
        assertGt(bobEarned, 0);
        assertLe(aliceEarned + bobEarned, REWARD_AMOUNT);

        uint256 aliceBalanceBefore = token.balanceOf(alice);
        uint256 bobBalanceBefore = token.balanceOf(bob);
        uint256 contractBalanceBefore = token.balanceOf(address(staking));

        vm.prank(alice);
        staking.getReward();

        vm.prank(bob);
        staking.getReward();

        uint256 totalPaid = aliceEarned + bobEarned;
        assertEq(token.balanceOf(alice), aliceBalanceBefore + aliceEarned);
        assertEq(token.balanceOf(bob), bobBalanceBefore + bobEarned);
        assertEq(token.balanceOf(address(staking)), contractBalanceBefore - totalPaid);
        assertGe(token.balanceOf(address(staking)), staking.totalStaked());
        assertLe(totalPaid, REWARD_AMOUNT);
    }
}
