import { useCallback, useState } from "react";
import { ArrowUpRight, Gift, RefreshCw, Wallet } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useStaking } from "@/hooks/useStaking";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { useStakingEvents } from "@/hooks/useStakingEvents";
import { CHAIN_ID, getNetworkLabel } from "@/lib/web3/client";
import { STAKING_ADDRESS, formatTokenAmount, shortenHex } from "@/lib/web3/contracts";
import { NetworkHeaderTelemetry } from "./NetworkHeaderTelemetry";
import { StakingConsole, type StakingMode } from "./StakingConsole";
import {
  StakingWorkflowStepper,
  type WorkflowStepId,
} from "./StakingWorkflowStepper";
import { ContractEventStream } from "./ContractEventStream";
import { SystemHealthPanel } from "./SystemHealthPanel";
import { OnChainActivityFeed } from "./OnChainActivityFeed";

interface MetricCardProps {
  label: string;
  value: string;
  subtext: string;
  valueClassName?: string;
  isLoading?: boolean;
}

function MetricCard({
  label,
  value,
  subtext,
  valueClassName = "text-[#F4F4F4] gold-gradient-text",
  isLoading = false,
}: MetricCardProps) {
  return (
    <div className="gold-card p-5 space-y-1.5 hover:-translate-y-0.5 transition-all duration-200">
      <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
        {label}
      </span>
      <div
        aria-busy={isLoading}
        className={`text-2xl font-bold font-mono ${valueClassName}`}
      >
        {value}
      </div>
      <div className="text-[10px] font-mono text-[#A1A1AA] break-words">{subtext}</div>
    </div>
  );
}

function scrollToConsole() {
  if (typeof window === "undefined") return;
  const target = document.getElementById("staking-console");
  if (!target) return;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  target.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "center",
  });
}

export function BehavioralDashboard() {
  const {
    account,
    chainId,
    isConnected,
    isConnecting,
    isCorrectNetwork,
    error: walletError,
    connect,
    switchToTargetNetwork,
  } = useWallet();

  const staking = useStaking(account);
  const health = useSystemHealth();
  const stakingEvents = useStakingEvents();

  const [mode, setMode] = useState<StakingMode>("stake");

  const targetNetworkLabel = getNetworkLabel(CHAIN_ID);
  const activeNetworkLabel = getNetworkLabel(chainId);
  const effectiveChainId = isConnected ? chainId : CHAIN_ID;

  const refreshAfterTx = useCallback(async () => {
    await Promise.all([stakingEvents.refresh(), health.refresh()]);
  }, [stakingEvents, health]);

  const handleApprove = useCallback(
    async (amount: bigint) => {
      await staking.approve(amount);
      await refreshAfterTx();
    },
    [staking, refreshAfterTx]
  );

  const handleStake = useCallback(
    async (amount: bigint) => {
      await staking.stake(amount);
      await refreshAfterTx();
    },
    [staking, refreshAfterTx]
  );

  const handleWithdraw = useCallback(
    async (amount: bigint) => {
      await staking.withdraw(amount);
      await refreshAfterTx();
    },
    [staking, refreshAfterTx]
  );

  const handleClaim = useCallback(async () => {
    await staking.claim();
    await refreshAfterTx();
  }, [staking, refreshAfterTx]);

  const handleModeChange = useCallback(
    (nextMode: StakingMode) => {
      setMode(nextMode);
      staking.resetTx();
    },
    [staking]
  );

  const handleSelectStep = useCallback(
    (stepId: WorkflowStepId) => {
      if (stepId === "connect") {
        if (!isConnected) void connect();
        return;
      }
      if (stepId === "accrue" || stepId === "claim") {
        setMode("claim");
      } else {
        setMode("stake");
      }
      staking.resetTx();
      scrollToConsole();
    },
    [connect, isConnected, staking]
  );

  const handleQuickStake = () => {
    handleModeChange("stake");
    scrollToConsole();
  };

  const handleQuickWithdraw = () => {
    handleModeChange("withdraw");
    scrollToConsole();
  };

  const handleQuickClaim = () => {
    handleModeChange("claim");
    scrollToConsole();
  };

  const contractStatusLabel = !staking.contractAvailable
    ? "Unavailable"
    : staking.paused
      ? "Paused"
      : "Active";

  const totalStakedValue = staking.contractAvailable
    ? `${formatTokenAmount(staking.totalStaked)} YFT`
    : "—";

  const stakedPositionValue =
    isConnected && staking.contractAvailable
      ? `${formatTokenAmount(staking.stakedBalance)} YFT`
      : "—";

  const earnedRewardsValue =
    isConnected && staking.contractAvailable
      ? `${formatTokenAmount(staking.earned, 4)} YFT`
      : "—";

  const walletBalanceValue =
    isConnected && staking.contractAvailable
      ? `${formatTokenAmount(staking.walletBalance)} YFT`
      : "—";

  return (
    <div className="min-h-screen bg-[#080808] text-[#F4F4F4] flex flex-col font-sans selection:bg-[#D4AF37]/30 selection:text-[#F5E6B8]">
      <NetworkHeaderTelemetry health={health} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 sm:px-10 lg:px-12 pt-28 pb-16 space-y-8">
        {/* Section 1: Overview & Primary Action Triggers */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[rgba(212,175,55,0.08)] pb-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#E7C873]">
                YieldForge Staking
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
                  !staking.contractAvailable
                    ? "bg-red-500/10 text-red-300 border-red-500/25"
                    : staking.paused
                      ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                      : "bg-[#D4AF37]/10 text-[#E7C873] border-[rgba(212,175,55,0.2)]"
                }`}
              >
                Contract {contractStatusLabel}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#F4F4F4] tracking-tight">
              Portfolio Overview
            </h1>
            <p className="text-xs text-[#A1A1AA] max-w-xl font-normal leading-relaxed">
              Live YFT staking position, accrued rewards, contract state, and indexer
              telemetry from YieldForgeToken and YieldForgeStaking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleQuickStake}
              className="gold-button-primary px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <span>Stake YFT</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleQuickWithdraw}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#161616] text-[#F5E6B8] border border-[rgba(212,175,55,0.2)] hover:border-[#D4AF37] transition-colors flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <span>Withdraw YFT</span>
              <Wallet className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleQuickClaim}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#161616] text-[#F5E6B8] border border-[rgba(212,175,55,0.2)] hover:border-[#D4AF37] transition-colors flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <span>Claim Reward (YFT)</span>
              <Gift className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Wallet Connection & Network Banners */}
        {!isConnected && (
          <div className="p-8 gold-card backdrop-blur-xl">
            <div className="max-w-xl space-y-3">
              <span className="px-3 py-1 text-[10px] font-mono rounded-full bg-[#D4AF37]/10 text-[#E7C873] border border-[rgba(212,175,55,0.2)] inline-block">
                Wallet Not Connected
              </span>
              <h2 className="text-xl font-bold text-[#F4F4F4]">Connect Web3 Wallet</h2>
              <p className="text-xs text-[#A1A1AA] font-normal leading-relaxed">
                Connect your wallet to read live YFT balances from YieldForgeToken and
                manage your position and rewards in YieldForgeStaking. Contract state
                below is read directly from the configured RPC.
              </p>
              <button
                type="button"
                onClick={() => void connect()}
                disabled={isConnecting}
                className="mt-2 gold-button-primary px-5 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                {isConnecting ? "Connecting..." : "Connect MetaMask Wallet"}
              </button>
              {walletError && (
                <p className="text-[10px] font-mono text-red-300 leading-relaxed" role="alert">
                  {walletError}
                </p>
              )}
            </div>
          </div>
        )}

        {isConnected && !isCorrectNetwork && (
          <div className="p-5 rounded-xl bg-amber-500/5 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-amber-300">
                Wallet connected to {activeNetworkLabel}
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Transactions require {targetNetworkLabel} (chain ID {CHAIN_ID}). Switch
                networks before approving, staking, withdrawing, or claiming rewards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void switchToTargetNetwork()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-200 border border-amber-500/30 hover:border-amber-400 transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              Switch to {targetNetworkLabel}
            </button>
          </div>
        )}

        {/* Summary Metrics Bar (4 Key Metrics Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Total Staked (YFT)"
            value={totalStakedValue}
            subtext={
              staking.contractAvailable
                ? `YieldForgeStaking.totalStaked() · ${shortenHex(STAKING_ADDRESS)}`
                : staking.error ?? "Staking contract unavailable on this RPC."
            }
            isLoading={staking.isLoading}
          />

          <MetricCard
            label="Your Staked Position"
            value={stakedPositionValue}
            subtext={
              isConnected
                ? "YieldForgeStaking.balanceOf(wallet)"
                : "Connect wallet to view position"
            }
            isLoading={isConnected && staking.isLoading}
          />

          <MetricCard
            label="Earned Rewards (YFT)"
            value={earnedRewardsValue}
            subtext={
              isConnected
                ? "YieldForgeStaking.earned(wallet)"
                : "Connect wallet to view accrued rewards"
            }
            isLoading={isConnected && staking.isLoading}
          />

          <MetricCard
            label="Wallet Balance (YFT)"
            value={walletBalanceValue}
            subtext={
              isConnected
                ? "YieldForgeToken.balanceOf(wallet)"
                : "Connect wallet to view balance"
            }
            isLoading={isConnected && staking.isLoading}
          />
        </div>

        {staking.error && (
          <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-red-300">
                Unable to read YieldForgeStaking state
              </p>
              <p className="text-[10px] font-mono text-[#A1A1AA] break-words">
                {staking.error}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void staking.refresh()}
              disabled={staking.isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono text-[#E7C873] bg-[#161616] border border-[rgba(212,175,55,0.2)] hover:border-[#D4AF37] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <RefreshCw
                className={`w-3 h-3 ${staking.isLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Retry
            </button>
          </div>
        )}

        {/* Section 2: Primary Staking Actions */}
        <StakingConsole
          key={mode}
          account={account}
          isConnected={isConnected}
          isCorrectNetwork={isCorrectNetwork}
          targetNetworkLabel={targetNetworkLabel}
          activeNetworkLabel={activeNetworkLabel}
          chainId={effectiveChainId}
          mode={mode}
          onModeChange={handleModeChange}
          contractAvailable={staking.contractAvailable}
          contractError={staking.error}
          paused={staking.paused}
          stakedBalance={staking.stakedBalance}
          walletBalance={staking.walletBalance}
          allowance={staking.allowance}
          earned={staking.earned}
          rewardRate={staking.rewardRate}
          periodFinish={staking.periodFinish}
          tx={staking.tx}
          onApprove={handleApprove}
          onStake={handleStake}
          onWithdraw={handleWithdraw}
          onClaim={handleClaim}
          onResetTx={staking.resetTx}
          onConnect={connect}
          onSwitchNetwork={switchToTargetNetwork}
        />

        {/* Section 3: Interactive Staking Workflow Stepper */}
        <StakingWorkflowStepper
          isConnected={isConnected}
          hasAllowance={staking.allowance > 0n}
          stakedBalance={staking.stakedBalance}
          earned={staking.earned}
          rewardRate={staking.rewardRate}
          periodFinish={staking.periodFinish}
          paused={staking.paused}
          contractAvailable={staking.contractAvailable}
          mode={mode}
          onSelectStep={handleSelectStep}
        />

        {/* Section 4: Contract Event Stream & On-Chain Activity Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ContractEventStream
            events={stakingEvents.events}
            isLoading={stakingEvents.isLoading}
            source={stakingEvents.source}
            error={stakingEvents.error}
          />
          <OnChainActivityFeed
            events={stakingEvents.events}
            isLoading={stakingEvents.isLoading}
            chainId={effectiveChainId}
          />
        </div>

        {/* Section 5: Contract & System Health */}
        <SystemHealthPanel
          health={health}
          contractAddress={STAKING_ADDRESS}
          contractAvailable={staking.contractAvailable}
          contractPaused={staking.paused}
          contractError={staking.error}
          rewardRate={staking.rewardRate}
          periodFinish={staking.periodFinish}
        />
      </main>

      <footer className="border-t border-[rgba(212,175,55,0.08)] py-6 text-center text-xs text-[#A1A1AA] font-mono bg-[#080808]">
        <p>
          YieldForge Staking Dashboard — live reads from YieldForgeToken,
          YieldForgeStaking, and the YieldForge indexer API
        </p>
      </footer>
    </div>
  );
}
