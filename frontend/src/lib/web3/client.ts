import { createPublicClient, createWalletClient, custom, http, Chain } from "viem";
import { hardhat, mainnet, sepolia } from "viem/chains";

// Environment variables (Vite exposes only VITE_* variables to the client)
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 31337);
export const RPC_URL = import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545";

/**
 * Selects Viem Chain configuration based on target CHAIN_ID environment variable.
 */
export function getTargetChain(): Chain {
  if (CHAIN_ID === 1) {
    return mainnet;
  }
  if (CHAIN_ID === 11155111) {
    return sepolia;
  }
  // Default to local Hardhat chain (31337)
  return hardhat;
}

export const targetChain = getTargetChain();

/**
 * Returns an accurate human-readable network label for a chain ID.
 */
export function getNetworkLabel(chainId: number): string {
  switch (chainId) {
    case 1:
      return "Ethereum Mainnet";
    case 11155111:
      return "Ethereum Sepolia";
    case 17000:
      return "Holesky Testnet";
    case 31337:
      return "Hardhat Local";
    case 1337:
      return "Local Dev Chain";
    case 0:
      return "No Network";
    default:
      return `Chain ${chainId}`;
  }
}

/**
 * Returns true when the chain is a local development network (no public explorer).
 */
export function isLocalChain(chainId: number): boolean {
  return chainId === 31337 || chainId === 1337;
}

/**
 * Returns a block explorer transaction URL for supported public networks.
 * Local networks return null because they have no explorer.
 */
export function getExplorerTxUrl(chainId: number, hash: string): string | null {
  if (!hash) return null;
  if (chainId === 1) return `https://etherscan.io/tx/${hash}`;
  if (chainId === 11155111) return `https://sepolia.etherscan.io/tx/${hash}`;
  return null;
}

/**
 * Viem PublicClient instance for reading read-only smart contract state.
 * Uses HTTP transport targeting configured RPC URL.
 */
export const publicClient = createPublicClient({
  chain: targetChain,
  transport: http(RPC_URL),
});

/**
 * Creates a Viem WalletClient attached to window.ethereum for signing transactions.
 * Returns null if no window.ethereum is present.
 */
export function createBrowserWalletClient() {
  if (typeof window === "undefined" || !window.ethereum) {
    return null;
  }

  return createWalletClient({
    chain: targetChain,
    transport: custom(window.ethereum),
  });
}
