import { useCallback, useEffect, useState } from "react";
import { Address } from "viem";
import { RPC_URL, createBrowserWalletClient, publicClient } from "@/lib/web3/client";
import {
  HAS_REWARD_CLAIM,
  STAKING_ADDRESS,
  STAKING_CONTRACT_CONFIG,
  YFT_CONTRACT_CONFIG,
  isValidAddress,
} from "@/lib/web3/contracts";
import { getErrorMessage } from "@/lib/web3/errors";

type WalletClient = NonNullable<ReturnType<typeof createBrowserWalletClient>>;
type WriteRequest = Parameters<WalletClient["writeContract"]>[0];

export type StakingTxKind = "approve" | "stake" | "withdraw" | "claim";
export type StakingTxStatus = "idle" | "pending" | "success" | "error";

export interface StakingTxState {
  kind: StakingTxKind | null;
  status: StakingTxStatus;
  hash: string | null;
  error: string | null;
}

export interface UseStakingReturn {
  configured: boolean;
  contractAvailable: boolean;
  totalStaked: bigint;
  stakedBalance: bigint;
  walletBalance: bigint;
  allowance: bigint;
  earned: bigint;
  rewardRate: bigint;
  periodFinish: bigint;
  paused: boolean;
  isLoading: boolean;
  error: string | null;
  tx: StakingTxState;
  refresh: () => Promise<void>;
  approve: (amount: bigint) => Promise<void>;
  stake: (amount: bigint) => Promise<void>;
  withdraw: (amount: bigint) => Promise<void>;
  claim: () => Promise<void>;
  resetTx: () => void;
}

const INITIAL_TX: StakingTxState = {
  kind: null,
  status: "idle",
  hash: null,
  error: null,
};

export function useStaking(account: string | null): UseStakingReturn {
  const configured = isValidAddress(STAKING_ADDRESS);

  const [contractAvailable, setContractAvailable] = useState(false);
  const [totalStaked, setTotalStaked] = useState<bigint>(0n);
  const [stakedBalance, setStakedBalance] = useState<bigint>(0n);
  const [walletBalance, setWalletBalance] = useState<bigint>(0n);
  const [allowance, setAllowance] = useState<bigint>(0n);
  const [earned, setEarned] = useState<bigint>(0n);
  const [rewardRate, setRewardRate] = useState<bigint>(0n);
  const [periodFinish, setPeriodFinish] = useState<bigint>(0n);
  const [paused, setPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tx, setTx] = useState<StakingTxState>(INITIAL_TX);

  const refresh = useCallback(async () => {
    if (!configured) {
      setContractAvailable(false);
      setError("Staking contract address is not configured.");
      return;
    }

    setIsLoading(true);
    try {
      const totalStakedPromise = publicClient.readContract({
        ...STAKING_CONTRACT_CONFIG,
        functionName: "totalStaked",
      }) as Promise<bigint>;

      const pausedPromise = publicClient.readContract({
        ...STAKING_CONTRACT_CONFIG,
        functionName: "paused",
      }) as Promise<boolean>;

      const rewardRatePromise = publicClient.readContract({
        ...STAKING_CONTRACT_CONFIG,
        functionName: "rewardRate",
      }) as Promise<bigint>;

      const periodFinishPromise = publicClient.readContract({
        ...STAKING_CONTRACT_CONFIG,
        functionName: "periodFinish",
      }) as Promise<bigint>;

      const accountAddress = account as Address | null;

      const [
        nextTotalStaked,
        nextPaused,
        nextRewardRate,
        nextPeriodFinish,
        nextWalletBalance,
        nextAllowance,
        nextStakedBalance,
        nextEarned,
      ] = await Promise.all([
        totalStakedPromise,
        pausedPromise,
        rewardRatePromise,
        periodFinishPromise,
        accountAddress
          ? (publicClient.readContract({
              ...YFT_CONTRACT_CONFIG,
              functionName: "balanceOf",
              args: [accountAddress],
            }) as Promise<bigint>)
          : Promise.resolve(0n),
        accountAddress
          ? (publicClient.readContract({
              ...YFT_CONTRACT_CONFIG,
              functionName: "allowance",
              args: [accountAddress, STAKING_ADDRESS],
            }) as Promise<bigint>)
          : Promise.resolve(0n),
        accountAddress
          ? (publicClient.readContract({
              ...STAKING_CONTRACT_CONFIG,
              functionName: "balanceOf",
              args: [accountAddress],
            }) as Promise<bigint>)
          : Promise.resolve(0n),
        accountAddress
          ? (publicClient.readContract({
              ...STAKING_CONTRACT_CONFIG,
              functionName: "earned",
              args: [accountAddress],
            }) as Promise<bigint>)
          : Promise.resolve(0n),
      ]);

      setTotalStaked(nextTotalStaked);
      setPaused(nextPaused);
      setRewardRate(nextRewardRate);
      setPeriodFinish(nextPeriodFinish);
      setWalletBalance(nextWalletBalance);
      setAllowance(nextAllowance);
      setStakedBalance(nextStakedBalance);
      setEarned(nextEarned);
      setContractAvailable(true);
      setError(null);
    } catch (err) {
      const message = getErrorMessage(err, "Unable to read the staking contract.");
      setContractAvailable(false);
      setError(
        /HTTP request failed|fetch failed|ECONNREFUSED/i.test(message)
          ? `Unable to reach the configured RPC at ${RPC_URL}.`
          : message
      );
    } finally {
      setIsLoading(false);
    }
  }, [account, configured]);

  useEffect(() => {
    const initial = setTimeout(() => {
      void refresh();
    }, 0);
    const interval = setInterval(() => {
      void refresh();
    }, 15000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [refresh]);

  const sendTransaction = useCallback(
    async (kind: StakingTxKind, simulate: () => Promise<{ request: unknown }>) => {
      const walletClient = createBrowserWalletClient();
      if (!walletClient) {
        setTx({
          kind,
          status: "error",
          hash: null,
          error: "No Web3 wallet detected. Please install MetaMask.",
        });
        return;
      }

      setTx({ kind, status: "pending", hash: null, error: null });
      try {
        const { request } = await simulate();
        const hash = await walletClient.writeContract(request as WriteRequest);
        setTx({ kind, status: "pending", hash, error: null });
        await publicClient.waitForTransactionReceipt({ hash });
        await refresh();
        setTx({ kind, status: "success", hash, error: null });
      } catch (err) {
        setTx({
          kind,
          status: "error",
          hash: null,
          error: getErrorMessage(err, "Transaction failed."),
        });
      }
    },
    [refresh]
  );

  const approve = useCallback(
    async (amount: bigint) => {
      if (!account || !configured || amount === 0n) return;
      const accountAddress = account as Address;
      await sendTransaction("approve", () =>
        publicClient.simulateContract({
          ...YFT_CONTRACT_CONFIG,
          functionName: "approve",
          args: [STAKING_ADDRESS, amount],
          account: accountAddress,
        })
      );
    },
    [account, configured, sendTransaction]
  );

  const stake = useCallback(
    async (amount: bigint) => {
      if (!account || !configured || amount === 0n) return;
      const accountAddress = account as Address;
      await sendTransaction("stake", () =>
        publicClient.simulateContract({
          ...STAKING_CONTRACT_CONFIG,
          functionName: "stake",
          args: [amount],
          account: accountAddress,
        })
      );
    },
    [account, configured, sendTransaction]
  );

  const withdraw = useCallback(
    async (amount: bigint) => {
      if (!account || !configured || amount === 0n) return;
      const accountAddress = account as Address;
      await sendTransaction("withdraw", () =>
        publicClient.simulateContract({
          ...STAKING_CONTRACT_CONFIG,
          functionName: "withdraw",
          args: [amount],
          account: accountAddress,
        })
      );
    },
    [account, configured, sendTransaction]
  );

  const claim = useCallback(async () => {
    if (!account || !configured) return;
    if (!HAS_REWARD_CLAIM) {
      setTx({
        kind: "claim",
        status: "error",
        hash: null,
        error: "getReward() is not available in the loaded YieldForgeStaking ABI.",
      });
      return;
    }
    const accountAddress = account as Address;
    await sendTransaction("claim", () =>
      publicClient.simulateContract({
        ...STAKING_CONTRACT_CONFIG,
        functionName: "getReward",
        account: accountAddress,
      })
    );
  }, [account, configured, sendTransaction]);

  const resetTx = useCallback(() => {
    setTx(INITIAL_TX);
  }, []);

  return {
    configured,
    contractAvailable,
    totalStaked,
    stakedBalance,
    walletBalance,
    allowance,
    earned,
    rewardRate,
    periodFinish,
    paused,
    isLoading,
    error,
    tx,
    refresh,
    approve,
    stake,
    withdraw,
    claim,
    resetTx,
  };
}
