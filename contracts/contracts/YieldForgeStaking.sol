// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title YieldForgeStaking
 * @notice Core staking contract for YieldForge DeFi simulation protocol.
 * @dev Enables users to stake YFT ERC-20 tokens, withdraw staked balances, and tracks total pool TVL.
 *      Uses SafeERC20 for safe token transfers and ReentrancyGuard for security.
 */
contract YieldForgeStaking is ReentrancyGuard, Pausable, Ownable {
    using SafeERC20 for IERC20;

    /// @notice The ERC-20 staking token (YieldForgeToken / YFT)
    IERC20 public immutable stakingToken;

    /// @notice Total amount of YFT tokens currently staked in the contract
    uint256 public totalStaked;

    /// @notice Tracks staked YFT token balance per user address
    mapping(address account => uint256) private _stakedBalances;

    /// @notice Reward tokens emitted per second.
    uint256 public rewardRate;

    /// @notice Duration of each reward period.
    uint256 public rewardsDuration = 7 days;

    /// @notice Timestamp when the current reward period ends.
    uint256 public periodFinish;

    /// @notice Last timestamp used for reward accounting.
    uint256 public lastUpdateTime;

    /// @notice Accumulated reward per staked token, scaled by 1e18.
    uint256 public rewardPerTokenStored;

    /// @notice Reward per token already accounted for each user.
    mapping(address account => uint256) public userRewardPerTokenPaid;

    /// @notice Claimable rewards per user.
    mapping(address account => uint256) public rewards;

    // Custom Errors for Gas Efficiency
    /// @dev Thrown when an amount parameter is 0.
    error AmountMustBeGreaterThanZero();

    /// @dev Thrown when a user attempts to withdraw more than their staked balance.
    error InsufficientStakedBalance(uint256 requested, uint256 available);

    /// @dev Thrown when zero address is passed.
    error ZeroAddressNotAllowed();

    /// @dev Thrown when no rewards are available to claim.
    error NoRewardsAvailable();

    /// @dev Thrown when changing duration before the current period ends.
    error RewardDurationNotFinished();

    /// @dev Thrown when the reward amount exceeds the funded reward balance.
    error RewardTooHigh();

    /// @dev Thrown when the reward duration is zero.
    error InvalidRewardsDuration();

    // Events
    /// @notice Emitted when a user stakes YFT tokens.
    /// @param user The address of the staker.
    /// @param amount The amount of YFT tokens staked.
    event Staked(address indexed user, uint256 amount);

    /// @notice Emitted when a user withdraws staked YFT tokens.
    /// @param user The address of the staker withdrawing tokens.
    /// @param amount The amount of YFT tokens withdrawn.
    event Withdrawn(address indexed user, uint256 amount);

    /// @notice Emitted when a new reward amount is funded.
    event RewardAdded(uint256 reward, uint256 rewardRate, uint256 periodFinish);

    /// @notice Emitted when a user claims rewards.
    event RewardPaid(address indexed user, uint256 reward);

    /// @notice Emitted when the reward duration is updated.
    event RewardsDurationUpdated(uint256 newDuration);

    modifier updateReward(address account) {
        rewardPerTokenStored = rewardPerToken();
        lastUpdateTime = lastTimeRewardApplicable();

        if (account != address(0)) {
            rewards[account] = earned(account);
            userRewardPerTokenPaid[account] = rewardPerTokenStored;
        }
        _;
    }

    /**
     * @notice Initializes the YieldForgeStaking contract.
     * @param _stakingToken The address of the YFT ERC-20 token contract.
     * @param initialOwner The address assigned as contract owner/admin.
     */
    constructor(IERC20 _stakingToken, address initialOwner) Ownable(initialOwner) {
        if (address(_stakingToken) == address(0) || initialOwner == address(0)) {
            revert ZeroAddressNotAllowed();
        }
        stakingToken = _stakingToken;
    }

    /**
     * @notice Returns the staked YFT token balance of a specific user.
     * @param account The address to query.
     */
    function balanceOf(address account) external view returns (uint256) {
        return _stakedBalances[account];
    }

    /**
     * @notice Returns the latest timestamp applicable for reward accounting.
     */
    function lastTimeRewardApplicable() public view returns (uint256) {
        return block.timestamp < periodFinish ? block.timestamp : periodFinish;
    }

    /**
     * @notice Returns the accumulated reward per staked token, scaled by 1e18.
     */
    function rewardPerToken() public view returns (uint256) {
        if (totalStaked == 0) {
            return rewardPerTokenStored;
        }

        return
            rewardPerTokenStored +
            ((lastTimeRewardApplicable() - lastUpdateTime) * rewardRate * 1e18) /
                totalStaked;
    }

    /**
     * @notice Returns the claimable reward amount for an account.
     * @param account The address to query.
     */
    function earned(address account) public view returns (uint256) {
        return
            (_stakedBalances[account] *
                (rewardPerToken() - userRewardPerTokenPaid[account])) /
            1e18 +
            rewards[account];
    }

    /**
     * @notice Stakes a specified amount of YFT tokens into the contract.
     * @dev User must approve this contract to spend `amount` of YFT tokens before calling.
     * @param amount The amount of YFT tokens to stake (18 decimals).
     */
    function stake(uint256 amount) external nonReentrant whenNotPaused updateReward(msg.sender) {
        if (amount == 0) revert AmountMustBeGreaterThanZero();

        // Increase balances before external transfer (Checks-Effects-Interactions pattern)
        _stakedBalances[msg.sender] += amount;
        totalStaked += amount;

        // Transfer YFT tokens from staker's wallet into this contract
        stakingToken.safeTransferFrom(msg.sender, address(this), amount);

        emit Staked(msg.sender, amount);
    }

    /**
     * @notice Withdraws a specified amount of previously staked YFT tokens back to the user's wallet.
     * @param amount The amount of YFT tokens to withdraw.
     */
    function withdraw(uint256 amount) external nonReentrant whenNotPaused updateReward(msg.sender) {
        if (amount == 0) revert AmountMustBeGreaterThanZero();
        uint256 currentBalance = _stakedBalances[msg.sender];
        if (amount > currentBalance) {
            revert InsufficientStakedBalance(amount, currentBalance);
        }

        // Decrease balances before external transfer
        _stakedBalances[msg.sender] -= amount;
        totalStaked -= amount;

        // Transfer YFT tokens from contract back to user's wallet
        stakingToken.safeTransfer(msg.sender, amount);

        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @notice Claims the caller's accrued reward.
     */
    function getReward() external nonReentrant whenNotPaused updateReward(msg.sender) {
        uint256 reward = rewards[msg.sender];
        if (reward == 0) revert NoRewardsAvailable();

        rewards[msg.sender] = 0;
        stakingToken.safeTransfer(msg.sender, reward);

        emit RewardPaid(msg.sender, reward);
    }

    /**
     * @notice Funds a new reward period.
     * @param reward The amount of reward tokens to distribute.
     */
    function notifyRewardAmount(uint256 reward) external onlyOwner updateReward(address(0)) {
        if (reward == 0) revert NoRewardsAvailable();
        if (rewardsDuration == 0) revert InvalidRewardsDuration();

        uint256 leftover = 0;
        if (block.timestamp < periodFinish) {
            leftover = (periodFinish - block.timestamp) * rewardRate;
        }

        uint256 availableRewards = stakingToken.balanceOf(address(this)) -
            totalStaked;
        if (availableRewards < reward + leftover) revert RewardTooHigh();

        rewardRate = (reward + leftover) / rewardsDuration;
        lastUpdateTime = block.timestamp;
        periodFinish = block.timestamp + rewardsDuration;

        emit RewardAdded(reward, rewardRate, periodFinish);
    }

    /**
     * @notice Updates the reward period duration after the current period ends.
     * @param _rewardsDuration The new duration in seconds.
     */
    function setRewardsDuration(uint256 _rewardsDuration) external onlyOwner {
        if (block.timestamp <= periodFinish) revert RewardDurationNotFinished();
        if (_rewardsDuration == 0) revert InvalidRewardsDuration();

        rewardsDuration = _rewardsDuration;
        emit RewardsDurationUpdated(_rewardsDuration);
    }

    /**
     * @notice Emergency pause for staking contract.
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause staking contract.
     */
    function unpause() external onlyOwner {
        _unpause();
    }
}
