import { Link } from "react-router-dom";
import { Activity, Database, Layers, Wifi } from "lucide-react";
import { ConnectButton } from "@/components/ConnectButton";
import { useWallet } from "@/hooks/useWallet";
import type { SystemHealth } from "@/hooks/useSystemHealth";
import { CHAIN_ID, getNetworkLabel } from "@/lib/web3/client";

interface NetworkHeaderTelemetryProps {
  health: SystemHealth;
}

/**
 * Dashboard header — network, chain ID, RPC, and indexer telemetry derived
 * from live sources.
 */
export function NetworkHeaderTelemetry({ health }: NetworkHeaderTelemetryProps) {
  const { isConnected, isCorrectNetwork, chainId } = useWallet();

  const activeChainId = isConnected ? chainId : CHAIN_ID;
  const activeNetwork = getNetworkLabel(activeChainId);
  const targetNetwork = getNetworkLabel(CHAIN_ID);

  const rpcOnline = health.rpc.status === "online";
  const backendOnline = health.backend.status === "online";

  const headBlock =
    health.rpc.blockNumber ?? health.indexer.headBlock ?? null;
  const blockLabel =
    headBlock !== null ? `#${headBlock.toLocaleString()}` : "—";

  const latencyLabel =
    rpcOnline && health.rpc.latencyMs !== null
      ? `${health.rpc.latencyMs} ms`
      : "—";

  const syncLagLabel =
    health.indexer.syncLag !== null
      ? health.indexer.syncLag.toLocaleString()
      : "—";

  const statusText = !isConnected
    ? "Standby"
    : !isCorrectNetwork
      ? "Wrong Network"
      : rpcOnline
        ? "Synchronized"
        : "RPC Offline";

  const statusStyle = !isConnected
    ? "text-[#A1A1AA] font-normal"
    : !isCorrectNetwork
      ? "text-amber-400 font-bold"
      : rpcOnline
        ? "text-emerald-400 font-bold"
        : "text-red-400 font-bold";

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 px-6 sm:px-10 flex items-center justify-between backdrop-blur-xl bg-[#080808]/85 border-b border-[rgba(212,175,55,0.08)] text-[#F4F4F4]">
      {/* Brand & Active Network Label */}
      <div className="flex items-center gap-3">
        <Link
          to="/"
          className="w-8 h-8 rounded-lg bg-[#161616] border border-[rgba(212,175,55,0.2)] flex items-center justify-center font-mono text-xs font-bold text-[#D4AF37] hover:border-[#D4AF37] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
        >
          YF
        </Link>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="font-bold text-[#F4F4F4] tracking-tight">YieldForge Platform</span>
          <span
            title={
              isConnected
                ? `Connected to ${activeNetwork} (chain ID ${activeChainId})`
                : `Target network: ${targetNetwork} (chain ID ${CHAIN_ID})`
            }
            className={`text-[10px] px-2.5 py-0.5 rounded-full bg-[#161616] border ${
              isConnected && !isCorrectNetwork
                ? "text-amber-300 border-amber-500/30"
                : "text-[#A1A1AA] border-[rgba(212,175,55,0.1)]"
            }`}
          >
            {isConnected ? activeNetwork : `Target: ${targetNetwork}`} · Chain {activeChainId}
          </span>
        </div>
      </div>

      {/* Live Platform Metrics Bar */}
      <div className="hidden lg:flex items-center gap-8 font-mono text-xs text-[#A1A1AA]">
        <div className="flex items-center gap-2">
          <Database className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
          <span>
            Block: <strong className="text-[#F4F4F4]">{blockLabel}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Wifi className="w-3.5 h-3.5 text-[#E7C873]" aria-hidden="true" />
          <span>
            RPC:{" "}
            <strong className={rpcOnline ? "text-[#F5E6B8]" : "text-red-400"}>
              {rpcOnline ? `Online · ${latencyLabel}` : "Offline"}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Activity
            className={`w-3.5 h-3.5 ${
              backendOnline ? "text-emerald-400" : "text-red-400"
            }`}
            aria-hidden="true"
          />
          <span>
            Backend:{" "}
            <strong className={backendOnline ? "text-[#F4F4F4]" : "text-red-400"}>
              {backendOnline ? `Online · lag ${syncLagLabel}` : "Disconnected"}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
          <span>
            Status: <strong className={statusStyle}>{statusText}</strong>
          </span>
        </div>
      </div>

      {/* Web3 Wallet Connection */}
      <ConnectButton />
    </header>
  );
}
