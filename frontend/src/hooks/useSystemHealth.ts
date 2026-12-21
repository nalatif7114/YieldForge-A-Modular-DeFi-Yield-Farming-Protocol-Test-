"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api/client";
import { RPC_URL, publicClient } from "@/lib/web3/client";
import { getErrorMessage } from "@/lib/web3/errors";

export type ConnectionStatus = "online" | "offline";
export type ComponentStatus =
  | "healthy"
  | "degraded"
  | "unhealthy"
  | "offline"
  | "unknown";

export interface RpcHealth {
  status: ConnectionStatus;
  blockNumber: number | null;
  latencyMs: number | null;
  error: string | null;
}

export interface BackendHealth {
  status: ConnectionStatus;
  error: string | null;
}

export interface IndexerHealth {
  status: string;
  lastIndexedBlock: number | null;
  headBlock: number | null;
  syncLag: number | null;
  events: number | null;
  lastSync: string | null;
  contractsLoaded: boolean | null;
  abiLoaded: boolean | null;
}

export interface ServiceHealth {
  database: ComponentStatus;
  cache: ComponentStatus;
}

export interface SystemHealth {
  isLoading: boolean;
  lastChecked: number | null;
  rpc: RpcHealth;
  backend: BackendHealth;
  indexer: IndexerHealth;
  services: ServiceHealth;
  refresh: () => Promise<void>;
}

interface HealthResponse {
  status: string;
  services?: {
    api?: string;
    blockchain?: {
      connected?: boolean;
      chain_id?: number;
      block_number?: number;
      latency_ms?: number;
    };
  };
}

interface IndexerPayload {
  rpc_connected?: boolean;
  latest_rpc_block?: number;
  latest_indexed_block?: number;
  sync_lag?: number;
  events?: number;
  status?: string;
  last_sync?: string;
  contracts_loaded?: boolean;
  abi_loaded?: boolean;
  network?: string;
}

interface DataEnvelope<T> {
  data?: T;
}

interface MonitoringHealthResponse {
  data?: {
    components?: {
      indexer?: string;
      rpc?: string;
      queue?: string;
      cache?: string;
    };
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("RPC request timed out")), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function normalizeComponentStatus(value: string | undefined): ComponentStatus {
  if (!value) return "unknown";
  const normalized = value.toLowerCase();
  if (
    normalized === "healthy" ||
    normalized === "degraded" ||
    normalized === "unhealthy" ||
    normalized === "offline"
  ) {
    return normalized;
  }
  if (normalized === "up" || normalized === "ok") return "healthy";
  if (normalized === "down") return "offline";
  return "unknown";
}

async function measureRpc(): Promise<RpcHealth> {
  const startedAt = Date.now();
  try {
    const blockNumber = await withTimeout(publicClient.getBlockNumber(), 4000);
    return {
      status: "online",
      blockNumber: Number(blockNumber),
      latencyMs: Date.now() - startedAt,
      error: null,
    };
  } catch (error) {
    const message = getErrorMessage(error, "RPC unreachable");
    return {
      status: "offline",
      blockNumber: null,
      latencyMs: null,
      error: /HTTP request failed|fetch failed|ECONNREFUSED/i.test(message)
        ? `RPC unreachable at ${RPC_URL}`
        : message,
    };
  }
}

export function useSystemHealth(): SystemHealth {
  const [isLoading, setIsLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  const [rpc, setRpc] = useState<RpcHealth>({
    status: "offline",
    blockNumber: null,
    latencyMs: null,
    error: null,
  });
  const [backend, setBackend] = useState<BackendHealth>({
    status: "offline",
    error: null,
  });
  const [indexer, setIndexer] = useState<IndexerHealth>({
    status: "offline",
    lastIndexedBlock: null,
    headBlock: null,
    syncLag: null,
    events: null,
    lastSync: null,
    contractsLoaded: null,
    abiLoaded: null,
  });
  const [services, setServices] = useState<ServiceHealth>({
    database: "offline",
    cache: "offline",
  });

  const refresh = useCallback(async () => {
    setIsLoading(true);

    const [rpcResult, healthResult, indexerResult, monitoringResult] = await Promise.all([
      measureRpc(),
      apiRequest<HealthResponse>("/health"),
      apiRequest<DataEnvelope<IndexerPayload>>("/indexer"),
      apiRequest<MonitoringHealthResponse>("/monitoring/health"),
    ]);

    const healthData = healthResult.data;
    const backendOnline =
      healthData !== null && (healthResult.ok || healthResult.status === 503);

    const indexerData =
      indexerResult.ok && indexerResult.data?.data ? indexerResult.data.data : null;
    const monitoringComponents =
      monitoringResult.ok && monitoringResult.data?.data?.components
        ? monitoringResult.data.data.components
        : null;

    const headBlock =
      indexerData?.latest_rpc_block ??
      healthData?.services?.blockchain?.block_number ??
      rpcResult.blockNumber ??
      null;
    const lastIndexedBlock = indexerData?.latest_indexed_block ?? null;
    const syncLag =
      indexerData?.sync_lag ??
      (headBlock !== null && lastIndexedBlock !== null
        ? Math.max(0, headBlock - lastIndexedBlock)
        : null);

    setRpc(rpcResult);
    setBackend({
      status: backendOnline ? "online" : "offline",
      error: backendOnline
        ? null
        : healthResult.error || "Backend API is not reachable.",
    });
    setIndexer({
      status: backendOnline ? indexerData?.status ?? "unknown" : "offline",
      lastIndexedBlock,
      headBlock,
      syncLag,
      events: indexerData?.events ?? null,
      lastSync: indexerData?.last_sync ?? null,
      contractsLoaded: indexerData?.contracts_loaded ?? null,
      abiLoaded: indexerData?.abi_loaded ?? null,
    });
    setServices({
      database: backendOnline
        ? normalizeComponentStatus(monitoringComponents?.queue)
        : "offline",
      cache: backendOnline
        ? normalizeComponentStatus(monitoringComponents?.cache)
        : "offline",
    });
    setLastChecked(Date.now());
    setIsLoading(false);
  }, []);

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

  return {
    isLoading,
    lastChecked,
    rpc,
    backend,
    indexer,
    services,
    refresh,
  };
}
