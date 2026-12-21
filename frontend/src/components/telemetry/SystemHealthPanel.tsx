import { RefreshCw, Server } from "lucide-react";
import { formatUnits } from "viem";
import type { ComponentStatus, SystemHealth } from "@/hooks/useSystemHealth";
import { shortenHex } from "@/lib/web3/contracts";

interface SystemHealthPanelProps {
  health: SystemHealth;
  contractAddress: string;
  contractAvailable: boolean;
  contractPaused: boolean;
  contractError: string | null;
  rewardRate: bigint;
  periodFinish: bigint;
}

type Tone = "ok" | "warn" | "bad" | "neutral";

function statusTone(status: string): Tone {
  const normalized = status.toLowerCase();
  if (
    normalized === "online" ||
    normalized === "healthy" ||
    normalized === "active" ||
    normalized === "ok"
  ) {
    return "ok";
  }
  if (
    normalized === "syncing" ||
    normalized === "degraded" ||
    normalized === "paused" ||
    normalized === "warning"
  ) {
    return "warn";
  }
  if (
    normalized === "offline" ||
    normalized === "disconnected" ||
    normalized === "unhealthy" ||
    normalized === "error" ||
    normalized === "unavailable"
  ) {
    return "bad";
  }
  return "neutral";
}

function toneText(tone: Tone): string {
  if (tone === "ok") return "text-emerald-400";
  if (tone === "warn") return "text-amber-400";
  if (tone === "bad") return "text-red-400";
  return "text-[#A1A1AA]";
}

function toneDot(tone: Tone): string {
  if (tone === "ok") return "bg-emerald-400";
  if (tone === "warn") return "bg-amber-400";
  if (tone === "bad") return "bg-red-400";
  return "bg-[#52525B]";
}

function formatStatus(status: string): string {
  if (!status) return "Unknown";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatComponentStatus(status: ComponentStatus): string {
  if (status === "offline") return "Disconnected";
  return formatStatus(status);
}

function formatRate(value: bigint): string {
  const numeric = Number(formatUnits(value, 18));
  return numeric.toLocaleString(undefined, { maximumFractionDigits: 8 });
}

interface HealthRowProps {
  label: string;
  status: string;
  detail: string;
  tone: Tone;
}

function HealthRow({ label, status, detail, tone }: HealthRowProps) {
  return (
    <div className="p-4 rounded-xl bg-[#111111] border border-[rgba(212,175,55,0.08)] space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
          {label}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold ${toneText(tone)}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${toneDot(tone)}`} />
          {status}
        </span>
      </div>
      <p className="text-[10px] font-mono text-[#A1A1AA] leading-relaxed break-words">
        {detail}
      </p>
    </div>
  );
}

export function SystemHealthPanel({
  health,
  contractAddress,
  contractAvailable,
  contractPaused,
  contractError,
  rewardRate,
  periodFinish,
}: SystemHealthPanelProps) {
  const rpcStatus = health.rpc.status === "online" ? "Online" : "Offline";
  const backendStatus =
    health.backend.status === "online" ? "Online" : "Disconnected";

  const contractStatus = !contractAvailable
    ? "Unavailable"
    : contractPaused
      ? "Paused"
      : "Active";

  const nowSeconds = BigInt(Math.floor(Date.now() / 1000));
  const rewardPeriodState = !contractAvailable
    ? "Unavailable"
    : periodFinish === 0n
      ? "Not Started"
      : periodFinish > nowSeconds
        ? contractPaused
          ? "Paused"
          : "Active"
        : "Ended";

  const rewardPeriodTone: Tone = !contractAvailable
    ? "bad"
    : periodFinish === 0n
      ? "neutral"
      : periodFinish > nowSeconds && !contractPaused
        ? "ok"
        : "warn";

  const rewardPeriodDetail = !contractAvailable
    ? contractError ?? "Unable to read the staking reward period."
    : periodFinish === 0n
      ? "No reward period has been funded yet."
      : `periodFinish ${new Date(Number(periodFinish) * 1000).toLocaleString()} · rewardRate ${formatRate(rewardRate)} YFT/s`;

  const indexerStatus =
    health.indexer.status === "offline"
      ? "Disconnected"
      : formatStatus(health.indexer.status);
  const lastIndexed =
    health.indexer.lastIndexedBlock !== null
      ? `#${health.indexer.lastIndexedBlock.toLocaleString()}`
      : "—";
  const headBlock =
    health.indexer.headBlock !== null
      ? `#${health.indexer.headBlock.toLocaleString()}`
      : "—";

  const indexerDetail =
    health.backend.status === "online"
      ? `last_indexed_block ${lastIndexed} / head_block ${headBlock} · lag ${
          health.indexer.syncLag !== null
            ? health.indexer.syncLag.toLocaleString()
            : "—"
        }`
      : "Backend indexer is disconnected.";

  const rpcDetail =
    health.rpc.status === "online"
      ? `block #${health.rpc.blockNumber?.toLocaleString() ?? "—"} · latency ${health.rpc.latencyMs ?? "—"} ms`
      : health.rpc.error ?? "RPC request failed.";

  const contractDetail = contractAvailable
    ? `${shortenHex(contractAddress)} · paused() = ${contractPaused ? "true" : "false"}`
    : contractError ?? "Unable to read YieldForgeStaking on the configured RPC.";

  const lastCheckedLabel = health.lastChecked
    ? new Date(health.lastChecked).toLocaleTimeString()
    : "Not checked yet";

  return (
    <div className="p-6 gold-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
        <div className="flex items-center gap-2">
          <Server className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
          <span className="text-[#A1A1AA] uppercase tracking-wider">
            Contract &amp; System Health
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-[#A1A1AA]">
            Last checked: {lastCheckedLabel}
          </span>
          <button
            type="button"
            onClick={() => void health.refresh()}
            disabled={health.isLoading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono text-[#E7C873] bg-[#161616] border border-[rgba(212,175,55,0.2)] hover:border-[#D4AF37] disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            <RefreshCw
              className={`w-3 h-3 ${health.isLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {health.isLoading ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        <HealthRow
          label="Staking Contract"
          status={contractStatus}
          detail={contractDetail}
          tone={
            contractAvailable
              ? contractPaused
                ? "warn"
                : "ok"
              : "bad"
          }
        />
        <HealthRow
          label="Reward Period"
          status={rewardPeriodState}
          detail={rewardPeriodDetail}
          tone={rewardPeriodTone}
        />
        <HealthRow
          label="RPC"
          status={rpcStatus}
          detail={rpcDetail}
          tone={statusTone(health.rpc.status)}
        />
        <HealthRow
          label="Backend API"
          status={backendStatus}
          detail={
            health.backend.status === "online"
              ? "Laravel API reachable via /api/v1"
              : health.backend.error ?? "Backend API is not reachable."
          }
          tone={statusTone(health.backend.status)}
        />
        <HealthRow
          label="Indexer"
          status={indexerStatus}
          detail={indexerDetail}
          tone={statusTone(health.indexer.status)}
        />
        <HealthRow
          label="Database (PostgreSQL)"
          status={formatComponentStatus(health.services.database)}
          detail={
            health.backend.status === "online"
              ? "Reported by backend /monitoring/health (queue component)."
              : "Backend disconnected; database health unavailable."
          }
          tone={statusTone(health.services.database)}
        />
        <HealthRow
          label="Cache (Redis)"
          status={formatComponentStatus(health.services.cache)}
          detail={
            health.backend.status === "online"
              ? "Reported by backend /monitoring/health (cache component)."
              : "Backend disconnected; cache health unavailable."
          }
          tone={statusTone(health.services.cache)}
        />
      </div>
    </div>
  );
}
