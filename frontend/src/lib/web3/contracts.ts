import tokenArtifact from "@/contracts/YieldForgeToken.json";
import stakingArtifact from "@/contracts/YieldForgeStaking.json";
import { formatUnits, parseAbi, parseUnits, Address, isAddress } from "viem";

// Fallback to deployed contract address artifact if env is empty
export const TOKEN_ADDRESS = (import.meta.env.VITE_TOKEN_ADDRESS || tokenArtifact.address) as Address;
export const STAKING_ADDRESS = (import.meta.env.VITE_STAKING_ADDRESS || stakingArtifact.address) as Address;

export const TOKEN_ABI = tokenArtifact.abi;
export const STAKING_ABI = stakingArtifact.abi;

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

/**
 * Minimal event ABI used for reading real YieldForgeStaking logs via RPC.
 */
export const STAKING_EVENT_ABI = parseAbi([
  "event Staked(address indexed user, uint256 amount)",
  "event Withdrawn(address indexed user, uint256 amount)",
  "event RewardAdded(uint256 reward, uint256 rewardRate, uint256 periodFinish)",
  "event RewardPaid(address indexed user, uint256 reward)",
  "event Paused(address account)",
  "event Unpaused(address account)",
]);

/**
 * Reusable Viem contract configuration object for YieldForgeToken
 */
export const YFT_CONTRACT_CONFIG = {
  address: TOKEN_ADDRESS,
  abi: TOKEN_ABI,
} as const;

/**
 * Reusable Viem contract configuration object for YieldForgeStaking
 */
export const STAKING_CONTRACT_CONFIG = {
  address: STAKING_ADDRESS,
  abi: STAKING_ABI,
} as const;

/**
 * Checks whether an address is a valid, non-zero EVM address.
 */
export function isValidAddress(value: string | null | undefined): value is Address {
  return Boolean(value && isAddress(value) && value.toLowerCase() !== ZERO_ADDRESS);
}

/**
 * Checks whether a contract ABI exposes a given function name.
 */
export function hasAbiFunction(abi: readonly unknown[], name: string): boolean {
  return abi.some((item) => {
    if (typeof item !== "object" || item === null) return false;
    const entry = item as { type?: string; name?: string };
    return entry.type === "function" && entry.name === name;
  });
}

/**
 * True when the loaded YieldForgeStaking artifact ABI exposes getReward().
 * The dashboard gates the Claim Reward action on this check.
 */
export const HAS_REWARD_CLAIM = hasAbiFunction(STAKING_ABI, "getReward");

/**
 * Formats a raw bigint token amount (18 decimals) into human-readable string.
 * @param amount Raw bigint in wei / 18 decimals
 * @param decimals Number of decimal places to format (default: 2)
 */
export function formatTokenAmount(amount: bigint, decimals: number = 2): string {
  const formatted = formatUnits(amount, 18);
  const num = parseFloat(formatted);
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

/**
 * Parses a user input string (e.g. "100.5") into raw bigint with 18 decimals.
 */
export function parseTokenAmount(amountStr: string): bigint {
  const trimmed = amountStr.trim();
  if (!/^(\d+\.?\d*|\.\d+)$/.test(trimmed)) return 0n;
  try {
    return parseUnits(trimmed, 18);
  } catch {
    return 0n;
  }
}

/**
 * Truncates an EVM address or transaction hash for compact display.
 */
export function shortenHex(value: string, leading: number = 6, trailing: number = 4): string {
  if (!value) return "";
  if (value.length <= leading + trailing + 2) return value;
  return `${value.slice(0, leading)}...${value.slice(-trailing)}`;
}
