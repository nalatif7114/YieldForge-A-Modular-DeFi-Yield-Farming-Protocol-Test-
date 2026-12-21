// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {YieldForgeToken} from "contracts/YieldForgeToken.sol";
import {YieldForgeStaking} from "contracts/YieldForgeStaking.sol";

contract YieldForgeHandler is Test {
    uint256 public constant ACTOR_COUNT = 5;
    uint256 internal constant MAX_STAKE_STEP = 1_000_000 ether;
    uint256 internal constant MAX_WARP_STEP = 30 days;

    YieldForgeToken public immutable token;
    YieldForgeStaking public immutable staking;
    address public immutable owner;

    address[5] public actors;

    uint256 public ghostTotalStaked;
    uint256 public ghostTotalWithdrawn;
    mapping(address => uint256) public ghostUserStake;

    constructor(YieldForgeToken _token, YieldForgeStaking _staking, address _owner) {
        token = _token;
        staking = _staking;
        owner = _owner;

        actors[0] = makeAddr("invariantActor1");
        actors[1] = makeAddr("invariantActor2");
        actors[2] = makeAddr("invariantActor3");
        actors[3] = makeAddr("invariantActor4");
        actors[4] = makeAddr("invariantActor5");
    }

    function stake(uint256 actorSeed, uint256 amount) public {
        if (staking.paused()) return;

        address actor = actors[actorSeed % ACTOR_COUNT];
        amount = bound(amount, 1, MAX_STAKE_STEP);

        vm.prank(owner);
        token.mint(actor, amount);

        vm.startPrank(actor);
        token.approve(address(staking), amount);
        staking.stake(amount);
        vm.stopPrank();

        ghostUserStake[actor] += amount;
        ghostTotalStaked += amount;
    }

    function withdraw(uint256 actorSeed, uint256 amount) public {
        if (staking.paused()) return;

        uint256 start = actorSeed % ACTOR_COUNT;
        for (uint256 i; i < ACTOR_COUNT; ++i) {
            address actor = actors[(start + i) % ACTOR_COUNT];
            uint256 staked = staking.balanceOf(actor);
            if (staked == 0) continue;

            amount = bound(amount, 1, staked);
            vm.prank(actor);
            staking.withdraw(amount);

            ghostUserStake[actor] -= amount;
            ghostTotalWithdrawn += amount;
            return;
        }
    }

    function togglePause(bool pauseState) public {
        if (pauseState == staking.paused()) return;

        vm.prank(owner);
        if (pauseState) {
            staking.pause();
        } else {
            staking.unpause();
        }
    }

    function warpTime(uint256 secondsToWarp) public {
        vm.warp(block.timestamp + bound(secondsToWarp, 1, MAX_WARP_STEP));
    }
}

contract YieldForgeInvariantTest is StdInvariant, Test {
    YieldForgeToken internal token;
    YieldForgeStaking internal staking;
    YieldForgeHandler internal handler;

    function setUp() public {
        address owner = makeAddr("invariantOwner");
        token = new YieldForgeToken(owner);
        staking = new YieldForgeStaking(token, owner);
        handler = new YieldForgeHandler(token, staking, owner);

        targetContract(address(handler));
    }

    function invariant_TotalStakedEqualsSumOfActorBalances() public view {
        uint256 sum;
        for (uint256 i; i < handler.ACTOR_COUNT(); ++i) {
            sum += staking.balanceOf(handler.actors(i));
        }
        assertEq(staking.totalStaked(), sum);
    }

    function invariant_ContractSolvency() public view {
        assertGe(token.balanceOf(address(staking)), staking.totalStaked());
    }

    function invariant_GhostAccountingMatchesOnChain() public view {
        assertEq(
            handler.ghostTotalStaked() - handler.ghostTotalWithdrawn(),
            staking.totalStaked()
        );

        for (uint256 i; i < handler.ACTOR_COUNT(); ++i) {
            address actor = handler.actors(i);
            assertEq(handler.ghostUserStake(actor), staking.balanceOf(actor));
        }
    }

    function invariant_TokenSupplyCoversStaked() public view {
        assertGe(token.totalSupply(), staking.totalStaked());
    }
}
