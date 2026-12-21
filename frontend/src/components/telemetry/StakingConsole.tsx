"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Lock, RefreshCw, Wallet } from "lucide-react";
import { formatUnits } from "viem";
import type { StakingTxState } from "@/hooks/useStaking";
import { getExplorerTxUrl } from "@/lib/web3/client";
import {
  HAS_REWARD_CLAIM,
  STAKING_ADDRESS,
  formatTokenAmount,
  parseTokenAmount,
  shortenHex,
} from "@/lib/web3/contracts";

export type StakingMode = "stake" | "withdraw";

interface StakingConsoleProps {
  account: string | null;
  isConnected: boolean;
  isCorrectNetwork: boolean;
  targetNetworkLabel: string;
  activeNetworkLabel: string;
  chainId: number;
  mode: StakingMode;
  onModeChange: (mode: StakingMode) => void;
  contractAvailable: boolean;
  contractError: string | null;
  paused: boolean;
  stakedBalance: bigint;
  walletBalance: bigint;
  allowance: bigint;
  tx: StakingTxState;
  onApprove: (amount: bigint) => Promise<void>;
  onStake: (amount: bigint) => Promise<void>;
  onWithdraw: (amount: bigint) => Promise<void>;
  onResetTx: () => void;
  onConnect: () => Promise<void>;
  onSwitchNetwork: () => Promise<void>;
}

function sanitizeAmountInput(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  if (rest.length === 0) return whole;
  return `${whole}.${rest.join("")}`;
}

export function StakingConsole({
  account,
  isConnected,
  isCorrectNetwork,
  targetNetworkLabel,
  activeNetworkLabel,
  chainId,
  mode,
  onModeChange,
  contractAvailable,
  contractError,
  paused,
  stakedBalance,
  walletBalance,
  allowance,
  tx,
  onApprove,
  onStake,
  onWithdraw,
  onResetTx,
  onConnect,
  onSwitchNetwork,
}: StakingConsoleProps) {
  const [amountInput, setAmountInput] = useState("");

  const amount = useMemo(() => parseTokenAmount(amountInput), [amountInput]);
  const isPending = tx.status === "pending";

  const activeBalance = mode === "stake" ? walletBalance : stakedBalance;
  const hasLiveReads = isConnected && contractAvailable;
  const stakedLabel = hasLiveReads ? `${formatTokenAmount(stakedBalance)} YFT` : "—";
  const walletLabel = hasLiveReads ? `${formatTokenAmount(walletBalance)} YFT` : "—";
  const allowanceLabel = hasLiveReads ? `${formatTokenAmount(allowance)} YFT` : "—";
  const needsApproval = mode === "stake" && amount > 0n && allowance < amount;
  const explorerUrl = tx.hash ? getExplorerTxUrl(chainId, tx.hash) : null;

  const handleAmountChange = (value: string) => {
    setAmountInput(sanitizeAmountInput(value));
    if (tx.status === "error" || tx.status === "success") {
      onResetTx();
    }
  };

  const handleMax = () => {
    setAmountInput(formatUnits(activeBalance, 18));
    if (tx.status === "error" || tx.status === "success") {
      onResetTx();
    }
  };

  let actionLabel = mode === "stake" ? "Stake YFT" : "Withdraw YFT";
  let actionDisabled = false;
  let actionHandler: (() => void) | null = null;
  let hint = "";

  if (isPending) {
    actionLabel = `Confirming ${tx.kind ?? "transaction"}…`;
    actionDisabled = true;
    hint = "Waiting for wallet confirmation and on-chain inclusion.";
  } else if (!isConnected) {
    actionLabel = "Connect Wallet";
    actionHandler = () => void onConnect();
    hint = "Connect a Web3 wallet to read your YFT balances and stake.";
  } else if (!isCorrectNetwork) {
    actionLabel = `Switch to ${targetNetworkLabel}`;
    actionHandler = () => void onSwitchNetwork();
    hint = `Wallet is connected to ${activeNetworkLabel}; transactions require ${targetNetworkLabel}.`;
  } else if (!contractAvailable) {
    actionLabel = "Contract Unavailable";
    actionDisabled = true;
    hint =
      contractError ??
      `Unable to read YieldForgeStaking at ${shortenHex(STAKING_ADDRESS)} on the configured RPC.`;
  } else if (paused) {
    actionLabel = "Staking Paused";
    actionDisabled = true;
    hint = "The staking contract is paused by its owner. Stake and withdraw are currently disabled.";
  } else if (mode === "stake") {
    if (amount === 0n) {
      actionLabel = "Enter Amount";
      actionDisabled = true;
    } else if (amount > walletBalance) {
      actionLabel = "Insufficient YFT Balance";
      actionDisabled = true;
      hint = `Wallet holds ${formatTokenAmount(walletBalance)} YFT.`;
    } else if (needsApproval) {
      actionLabel = "Approve YFT";
      actionHandler = () => void onApprove(amount);
      hint = "Approve the staking contract to transfer your YFT before staking.";
    } else {
      actionLabel = "Stake YFT";
      actionHandler = () => void onStake(amount);
    }
  } else {
    if (amount === 0n) {
      actionLabel = "Enter Amount";
      actionDisabled = true;
    } else if (amount > stakedBalance) {
      actionLabel = "Insufficient Staked Balance";
      actionDisabled = true;
      hint = `Staked position is ${formatTokenAmount(stakedBalance)} YFT.`;
    } else {
      actionLabel = "Withdraw YFT";
      actionHandler = () => void onWithdraw(amount);
    }
  }

  const claimNote = HAS_REWARD_CLAIM
    ? "Reward claiming is not enabled in this dashboard build."
    : "Claim Reward is disabled: getReward() is not present in the deployed YieldForgeStaking ABI loaded by the frontend.";

  return (
    <section
      id="staking-console"
      className="p-6 gold-card space-y-5"
      aria-label="Staking actions"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
            Primary Actions
          </span>
          <h2 className="text-lg font-bold text-[#F4F4F4]">Stake &amp; Withdraw YFT</h2>
        </div>

        <div className="flex items-center gap-2 p-1 rounded-xl bg-[#111111] border border-[rgba(212,175,55,0.1)]">
          <button
            type="button"
            onClick={() => onModeChange("stake")}
            disabled={isPending}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50 disabled:cursor-not-allowed ${
              mode === "stake"
                ? "bg-[#D4AF37] text-[#080808]"
                : "text-[#A1A1AA] hover:text-[#F5E6B8]"
            }`}
          >
            Stake YFT
          </button>
          <button
            type="button"
            onClick={() => onModeChange("withdraw")}
            disabled={isPending}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50 disabled:cursor-not-allowed ${
              mode === "withdraw"
                ? "bg-[#D4AF37] text-[#080808]"
                : "text-[#A1A1AA] hover:text-[#F5E6B8]"
            }`}
          >
            Withdraw YFT
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Amount Input Panel */}
        <div className="lg:col-span-3 space-y-4">
          <div className="p-4 rounded-xl bg-[#111111] border border-[rgba(212,175,55,0.08)] space-y-3">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#A1A1AA]">
              <label htmlFor="staking-amount" className="uppercase tracking-wider">
                {mode === "stake" ? "Amount to Stake" : "Amount to Withdraw"}
              </label>
              <span>
                {mode === "stake" ? "Wallet" : "Staked"}:{" "}
                <strong className="text-[#F4F4F4]">
                  {mode === "stake" ? walletLabel : stakedLabel}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                id="staking-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={amountInput}
                onChange={(event) => handleAmountChange(event.target.value)}
                disabled={isPending}
                className="flex-1 min-w-0 bg-transparent text-2xl font-mono font-bold text-[#F4F4F4] placeholder:text-[#52525B] outline-none focus-visible:ring-0 disabled:opacity-60"
              />
              <span className="font-mono text-xs font-semibold text-[#E7C873]">YFT</span>
              <button
                type="button"
                onClick={handleMax}
                disabled={isPending || activeBalance === 0n}
                className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold text-[#E7C873] bg-[#161616] border border-[rgba(212,175,55,0.2)] hover:border-[#D4AF37] disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                MAX
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-[#A1A1AA]">
              <span>
                Staked:{" "}
                <strong className="text-[#F4F4F4]">{stakedLabel}</strong>
              </span>
              <span>
                Wallet:{" "}
                <strong className="text-[#F4F4F4]">{walletLabel}</strong>
              </span>
              {mode === "stake" && (
                <span>
                  Allowance:{" "}
                  <strong className="text-[#F4F4F4]">{allowanceLabel}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => actionHandler?.()}
              disabled={actionDisabled}
              className="gold-button-primary flex-1 px-5 py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              {isPending ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : mode === "stake" && !needsApproval ? (
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{actionLabel}</span>
            </button>

            <button
              type="button"
              disabled
              title={claimNote}
              aria-describedby="claim-reward-note"
              className="px-5 py-3 rounded-xl text-xs font-semibold bg-[#161616] text-[#A1A1AA] border border-[rgba(212,175,55,0.12)] opacity-60 cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Claim Reward</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider bg-[#D4AF37]/10 text-[#E7C873] border border-[rgba(212,175,55,0.2)]">
                Coming Soon
              </span>
            </button>
          </div>

          <p id="claim-reward-note" className="text-[10px] font-mono text-[#A1A1AA] leading-relaxed">
            {claimNote}
          </p>

          {hint && (
            <p className="text-[10px] font-mono text-[#E7C873] leading-relaxed">{hint}</p>
          )}
        </div>

        {/* Live State & Transaction Status Panel */}
        <div className="lg:col-span-2 space-y-3">
          <div className="p-4 rounded-xl bg-[#111111] border border-[rgba(212,175,55,0.08)] space-y-2.5 font-mono text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-wider text-[#A1A1AA]">Wallet</span>
              <span className="text-[#F4F4F4]">
                {account ? shortenHex(account) : "Not connected"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-wider text-[#A1A1AA]">Network</span>
              <span
                className={
                  !isConnected
                    ? "text-[#A1A1AA]"
                    : isCorrectNetwork
                      ? "text-emerald-400"
                      : "text-amber-400"
                }
              >
                {isConnected ? activeNetworkLabel : "Disconnected"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-wider text-[#A1A1AA]">Contract</span>
              <span
                className={
                  !contractAvailable
                    ? "text-red-400"
                    : paused
                      ? "text-amber-400"
                      : "text-emerald-400"
                }
              >
                {!contractAvailable ? "Unavailable" : paused ? "Paused" : "Active"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-wider text-[#A1A1AA]">Staking Contract</span>
              <span className="text-[#F5E6B8]">{shortenHex(STAKING_ADDRESS)}</span>
            </div>
          </div>

          <div
            aria-live="polite"
            className={`p-4 rounded-xl border font-mono text-[10px] space-y-1.5 ${
              tx.status === "error"
                ? "bg-red-500/5 border-red-500/25"
                : tx.status === "success"
                  ? "bg-emerald-500/5 border-emerald-500/25"
                  : tx.status === "pending"
                    ? "bg-[#D4AF37]/5 border-[rgba(212,175,55,0.25)]"
                    : "bg-[#111111] border-[rgba(212,175,55,0.08)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-wider text-[#A1A1AA]">Transaction</span>
              <span
                className={
                  tx.status === "error"
                    ? "text-red-400 font-semibold"
                    : tx.status === "success"
                      ? "text-emerald-400 font-semibold"
                      : tx.status === "pending"
                        ? "text-[#E7C873] font-semibold"
                        : "text-[#A1A1AA]"
                }
              >
                {tx.status === "idle" ? "No pending tx" : tx.status.toUpperCase()}
              </span>
            </div>
            {tx.status === "error" && tx.error && (
              <p className="text-red-300 leading-relaxed break-words">{tx.error}</p>
            )}
            {tx.hash && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#F4F4F4] break-all">{shortenHex(tx.hash, 10, 8)}</span>
                {explorerUrl ? (
                  <a
                    href={explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[#E7C873] hover:text-[#F5E6B8] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                  >
                    Explorer
                  </a>
                ) : (
                  <span className="shrink-0 text-[#A1A1AA]">Local network</span>
                )}
              </div>
            )}
            {tx.status === "pending" && (
              <p className="text-[#A1A1AA] leading-relaxed">
                Confirm the {tx.kind ?? "transaction"} in your wallet. State refreshes after the
                receipt is mined.
              </p>
            )}
            {tx.status === "success" && (
              <p className="text-emerald-300 leading-relaxed">
                {tx.kind === "approve"
                  ? "Allowance updated."
                  : tx.kind === "stake"
                    ? "Stake confirmed. Position refreshed."
                    : "Withdrawal confirmed. Position refreshed."}
              </p>
            )}
            {tx.status === "idle" && (
              <p className="text-[#A1A1AA] leading-relaxed">
                Transactions call stake(amount) and withdraw(amount) on the deployed contract.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
