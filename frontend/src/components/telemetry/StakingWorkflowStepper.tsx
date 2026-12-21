import { Check } from "lucide-react";
import { formatTokenAmount } from "@/lib/web3/contracts";

export type WorkflowStepId =
  | "connect"
  | "approve"
  | "stake"
  | "accrue"
  | "claim";

type StepStatus = "complete" | "active" | "pending";

interface StakingWorkflowStepperProps {
  isConnected: boolean;
  hasAllowance: boolean;
  stakedBalance: bigint;
  earned: bigint;
  rewardRate: bigint;
  periodFinish: bigint;
  paused: boolean;
  contractAvailable: boolean;
  mode: "stake" | "withdraw" | "claim";
  onSelectStep: (stepId: WorkflowStepId) => void;
}

const STEPS: Array<{ id: WorkflowStepId; label: string }> = [
  { id: "connect", label: "Connect Wallet" },
  { id: "approve", label: "Approve YFT" },
  { id: "stake", label: "Stake YFT" },
  { id: "accrue", label: "Accrue Rewards" },
  { id: "claim", label: "Claim / Withdraw" },
];

function stepClasses(status: StepStatus): string {
  if (status === "complete") {
    return "border-emerald-500/30 bg-emerald-500/5";
  }
  if (status === "active") {
    return "border-[#D4AF37]/50 bg-[#D4AF37]/10";
  }
  return "border-[rgba(212,175,55,0.08)] bg-[#111111]";
}

function badgeClasses(status: StepStatus): string {
  if (status === "complete") {
    return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
  }
  if (status === "active") {
    return "bg-[#D4AF37] text-[#080808] border-[#D4AF37]";
  }
  return "bg-[#161616] text-[#A1A1AA] border-[rgba(212,175,55,0.12)]";
}

function statusLabel(status: StepStatus): string {
  if (status === "complete") return "Done";
  if (status === "active") return "Current";
  return "Pending";
}

export function StakingWorkflowStepper({
  isConnected,
  hasAllowance,
  stakedBalance,
  earned,
  rewardRate,
  periodFinish,
  paused,
  contractAvailable,
  mode,
  onSelectStep,
}: StakingWorkflowStepperProps) {
  const nowSeconds = BigInt(Math.floor(Date.now() / 1000));
  const rewardPeriodActive = periodFinish > nowSeconds && !paused;

  const statuses: Record<WorkflowStepId, StepStatus> = {
    connect: isConnected ? "complete" : "active",
    approve: !isConnected ? "pending" : hasAllowance ? "complete" : "active",
    stake:
      !isConnected || !hasAllowance
        ? "pending"
        : stakedBalance > 0n
          ? "complete"
          : "active",
    accrue:
      stakedBalance > 0n
        ? earned > 0n
          ? "complete"
          : "active"
        : "pending",
    claim:
      stakedBalance > 0n || earned > 0n
        ? mode === "claim" || mode === "withdraw"
          ? "active"
          : "pending"
        : "pending",
  };

  const descriptions: Record<WorkflowStepId, string> = {
    connect: isConnected ? "Wallet connected" : "Connect a Web3 wallet",
    approve: hasAllowance ? "Allowance set" : "Approve staking contract",
    stake: stakedBalance > 0n ? "Position opened" : "Deposit YFT",
    accrue:
      stakedBalance > 0n
        ? earned > 0n
          ? `${formatTokenAmount(earned, 4)} YFT earned`
          : rewardPeriodActive
            ? rewardRate > 0n
              ? "Rewards accruing"
              : "Awaiting reward rate"
            : "Reward period inactive"
        : "Stake YFT to start accruing",
    claim:
      earned > 0n
        ? `${formatTokenAmount(earned, 4)} YFT claimable`
        : stakedBalance > 0n
          ? "Withdraw or claim rewards"
          : "Nothing to claim",
  };

  const contractLabel = !contractAvailable
    ? "Contract Unavailable"
    : paused
      ? "Contract Paused"
      : "Live On-Chain State";

  return (
    <div className="w-full p-6 gold-card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
        <span className="text-[#A1A1AA] uppercase tracking-wider">
          Staking Workflow
        </span>
        <span
          className={
            !contractAvailable
              ? "text-red-400 font-semibold"
              : paused
                ? "text-amber-400 font-semibold"
                : "text-emerald-400 font-semibold"
          }
        >
          {contractLabel}
        </span>
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        {STEPS.map((step, index) => {
          const status = statuses[step.id];
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={status === "active" ? "step" : undefined}
                className={`w-full h-full text-left p-3 rounded-xl border transition-all duration-200 hover:border-[#D4AF37]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${stepClasses(status)}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center text-[10px] font-bold ${badgeClasses(status)}`}
                  >
                    {status === "complete" ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="text-[9px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                    {statusLabel(status)}
                  </span>
                </div>
                <div className="mt-2 text-xs font-semibold text-[#F4F4F4]">
                  {step.label}
                </div>
                <div className="mt-0.5 text-[10px] font-mono text-[#A1A1AA] leading-relaxed">
                  {descriptions[step.id]}
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      <p className="text-[10px] font-mono text-[#A1A1AA] leading-relaxed">
        Steps are derived from live reads: wallet connection, YFT allowance, staked
        balance, earned rewards, reward period, and the contract&apos;s paused state.
      </p>
    </div>
  );
}
