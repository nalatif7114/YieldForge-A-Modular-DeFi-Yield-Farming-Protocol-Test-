// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {YieldForgeToken} from "contracts/YieldForgeToken.sol";
import {YieldForgeStaking} from "contracts/YieldForgeStaking.sol";

contract YieldForgeSmokeTest is Test {
    YieldForgeToken internal token;
    YieldForgeStaking internal staking;

    address internal owner;
    address internal user;

    uint256 internal constant INITIAL_MINT = 10_000 ether;
    uint256 internal constant STAKE_AMOUNT = 1_000 ether;
    uint256 internal constant WITHDRAW_AMOUNT = 400 ether;

    function setUp() public {
        owner = makeAddr("owner");
        user = makeAddr("user");

        vm.prank(owner);
        token = new YieldForgeToken(owner);

        vm.prank(owner);
        staking = new YieldForgeStaking(token, owner);

        vm.prank(owner);
        token.mint(user, INITIAL_MINT);
    }

    function test_Smoke_DepositStakeWarpWithdraw() public {
        // Approve and stake YFT into the staking contract.
        vm.startPrank(user);
        token.approve(address(staking), STAKE_AMOUNT);
        staking.stake(STAKE_AMOUNT);
        vm.stopPrank();

        assertEq(staking.balanceOf(user), STAKE_AMOUNT, "staked balance after stake");
        assertEq(staking.totalStaked(), STAKE_AMOUNT, "totalStaked after stake");
        assertEq(token.balanceOf(user), INITIAL_MINT - STAKE_AMOUNT, "user wallet after stake");
        assertEq(token.balanceOf(address(staking)), STAKE_AMOUNT, "staking contract token balance");

        // Simulate time passing before withdrawal.
        vm.warp(block.timestamp + 7 days);

        // Withdraw part of the staked balance after the warp.
        vm.prank(user);
        staking.withdraw(WITHDRAW_AMOUNT);

        uint256 remainingStaked = STAKE_AMOUNT - WITHDRAW_AMOUNT;
        assertEq(staking.balanceOf(user), remainingStaked, "staked balance after partial withdraw");
        assertEq(staking.totalStaked(), remainingStaked, "totalStaked after partial withdraw");
        assertEq(token.balanceOf(address(staking)), remainingStaked, "contract token balance after partial withdraw");
        assertEq(token.balanceOf(user), INITIAL_MINT - remainingStaked, "user wallet after partial withdraw");

        // Withdraw the remaining balance to close the cycle.
        vm.prank(user);
        staking.withdraw(remainingStaked);

        assertEq(staking.balanceOf(user), 0, "staked balance after full withdraw");
        assertEq(staking.totalStaked(), 0, "totalStaked after full withdraw");
        assertEq(token.balanceOf(address(staking)), 0, "contract token balance after full withdraw");
        assertEq(token.balanceOf(user), INITIAL_MINT, "user wallet after full withdraw");
    }
}
