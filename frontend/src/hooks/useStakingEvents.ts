import { useCallback, useEffect, useState } from "react";
import { formatUnits } from "viem";
import { apiRequest } from "@/lib/api/client";
import { CHAIN_ID, isLocalChain, publicClient } from "@/lib/web3/client";
import {
  STAKING_ADDRESS,
  STAKING_EVENT_ABI,
  formatTokenAmount,
  isValidAddress,
} from "@/lib/web3/contracts";
import { getErrorMessage } from "@/lib/web3/errors";

export type StakingEventName =
  | "Staked"
  | "Withdrawn"
  | "RewardAdded"
  | "RewardPaid"
  | "Paused"
  | "Unpaused";
export type StakingEventSource = "backend" | "rpc" | "none";

export interface StakingEventItem {
  id: string;
  eventName: StakingEventName;
  user: string | null;
  amount: bigint | null;
  amountLabel: string | null;
  meta: string | null;
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
  source: "backend" | "rpc";
}

export interface UseStakingEventsReturn {
  events: StakingEventItem[];
  isLoading: boolean;
  source: StakingEventSource;
  error: string | null;
  refresh: () => Promise<void>;
}

interface BackendEvent {
  event_name?: string;
  transaction_hash?: string;
  block_number?: number;
  log_index?: number;
  parameters?: Record<string, unknown>;
}

interface DataEnvelope<T> {
  data?: T;
}

const ALLOWED_EVENTS: StakingEventName[] = [
  "Staked",
  "Withdrawn",
  "RewardAdded",
  "RewardPaid",
  "Paused",
  "Unpaused",
];

function isStakingEventName(value: string | undefined): value is StakingEventName {
  return (
    value === "Staked" ||
    value === "Withdrawn" ||
    value === "RewardAdded" ||
    value === "RewardPaid" ||
    value === "Paused" ||
    value === "Unpaused"
  );
}

function parseRawAmount(value: unknown): bigint | null {
  if (typeof value === "string" && /^\d+$/.test(value)) return BigInt(value);
  if (typeof value === "number" && Number.isFinite(value)) return BigInt(Math.trunc(value));
  return null;
}

/**
 * Decodes a 32-byte word from raw ABI log data. Used for RewardAdded and
 * RewardPaid payloads that the backend indexer stores without field names.
 */
function decodeWord(data: string, index: number): bigint | null {
  const hex = data.startsWith("0x") ? data.slice(2) : data;
  const word = hex.slice(index * 64, index * 64 + 64);
  if (word.length !== 64 || !/^[0-9a-fA-F]+$/.test(word)) return null;
  return BigInt(`0x${word}`);
}

function addressFromTopic(topic: string | undefined): string | null {
  if (!topic || !/^0x[0-9a-fA-F]{64}$/.test(topic)) return null;
  return `0x${topic.slice(-40)}`;
}

function rewardPeriodMeta(
  rewardRate: bigint | null,
  periodFinish: bigint | null
): string | null {
  const parts: string[] = [];
  if (rewardRate !== null) {
    parts.push(`rate ${formatRate(rewardRate)} YFT/s`);
  }
  if (periodFinish !== null && periodFinish > 0n) {
    parts.push(`ends ${new Date(Number(periodFinish) * 1000).toLocaleString()}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function formatRate(value: bigint): string {
  const numeric = Number(formatUnits(value, 18));
  return numeric.toLocaleString(undefined, { maximumFractionDigits: 8 });
}

function parseBackendEvent(raw: BackendEvent): StakingEventItem | null {
  if (!isStakingEventName(raw.event_name)) return null;

  const params = raw.parameters ?? {};
  let user =
    typeof params.user === "string"
      ? params.user
      : typeof params.account === "string"
        ? params.account
        : null;

  const rawData = typeof params.raw_data === "string" ? params.raw_data : null;
  const rawTopics = Array.isArray(params.raw_topics)
    ? params.raw_topics.filter((topic): topic is string => typeof topic === "string")
    : [];

  let amount: bigint | null = null;
  let amountLabel: string | null = null;
  let meta: string | null = null;

  if (raw.event_name === "Staked" || raw.event_name === "Withdrawn") {
    amount = parseRawAmount(params.amount_raw);
    amountLabel =
      amount !== null
        ? formatTokenAmount(amount)
        : typeof params.amount_formatted === "string"
          ? params.amount_formatted
          : null;
  } else if (raw.event_name === "RewardPaid") {
    user = user ?? addressFromTopic(rawTopics[1]);
    amount =
      parseRawAmount(params.reward_raw) ??
      (rawData ? decodeWord(rawData, 0) : null);
    amountLabel =
      amount !== null
        ? formatTokenAmount(amount)
        : typeof params.reward_formatted === "string"
          ? params.reward_formatted
          : null;
  } else if (raw.event_name === "RewardAdded") {
    amount =
      parseRawAmount(params.reward_raw) ??
      (rawData ? decodeWord(rawData, 0) : null);
    amountLabel = amount !== null ? formatTokenAmount(amount) : null;
    meta = rawData
      ? rewardPeriodMeta(decodeWord(rawData, 1), decodeWord(rawData, 2))
      : null;
  }

  const transactionHash = raw.transaction_hash ?? "";
  const blockNumber = typeof raw.block_number === "number" ? raw.block_number : 0;
  const logIndex = typeof raw.log_index === "number" ? raw.log_index : 0;

  return {
    id: `backend-${raw.event_name}-${transactionHash}-${logIndex}`,
    eventName: raw.event_name,
    user,
    amount,
    amountLabel,
    meta,
    blockNumber,
    transactionHash,
    logIndex,
    source: "backend",
  };
}

function parseRpcLog(log: unknown, eventName: StakingEventName): StakingEventItem | null {
  const entry = log as {
    args?: Record<string, unknown>;
    blockNumber?: bigint | null;
    transactionHash?: string | null;
    logIndex?: number;
  };

  const args = entry.args ?? {};
  const user =
    typeof args.user === "string"
      ? args.user
      : typeof args.account === "string"
        ? args.account
        : null;

  const amount =
    typeof args.amount === "bigint"
      ? args.amount
      : typeof args.reward === "bigint"
        ? args.reward
        : null;

  const meta =
    eventName === "RewardAdded"
      ? rewardPeriodMeta(
          typeof args.rewardRate === "bigint" ? args.rewardRate : null,
          typeof args.periodFinish === "bigint" ? args.periodFinish : null
        )
      : null;

  const transactionHash = entry.transactionHash ?? "";
  const blockNumber =
    entry.blockNumber !== null && entry.blockNumber !== undefined
      ? Number(entry.blockNumber)
      : 0;
  const logIndex = entry.logIndex ?? 0;

  return {
    id: `rpc-${eventName}-${transactionHash}-${logIndex}`,
    eventName,
    user,
    amount,
    amountLabel: amount !== null ? formatTokenAmount(amount) : null,
    meta,
    blockNumber,
    transactionHash,
    logIndex,
    source: "rpc",
  };
}

function sortEvents(events: StakingEventItem[]): StakingEventItem[] {
  return [...events].sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) return b.blockNumber - a.blockNumber;
    return b.logIndex - a.logIndex;
  });
}

async function fetchRpcEvents(): Promise<StakingEventItem[]> {
  if (!isValidAddress(STAKING_ADDRESS)) return [];

  const latest = await publicClient.getBlockNumber();
  const lookback = isLocalChain(CHAIN_ID) ? latest : 10_000n;
  const fromBlock = latest > lookback ? latest - lookback : 0n;

  const results = await Promise.all(
    ALLOWED_EVENTS.map((eventName) =>
      publicClient.getContractEvents({
        address: STAKING_ADDRESS,
        abi: STAKING_EVENT_ABI,
        eventName,
        fromBlock,
        toBlock: "latest",
      })
    )
  );

  const parsed: StakingEventItem[] = [];
  results.forEach((logs, index) => {
    const eventName = ALLOWED_EVENTS[index];
    logs.forEach((log) => {
      const item = parseRpcLog(log, eventName);
      if (item) parsed.push(item);
    });
  });

  return sortEvents(parsed);
}

export function useStakingEvents(): UseStakingEventsReturn {
  const [events, setEvents] = useState<StakingEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [source, setSource] = useState<StakingEventSource>("none");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);

    try {
      const backendResult = await apiRequest<DataEnvelope<BackendEvent[]>>(
        "/events?contract=staking&limit=50"
      );

      if (backendResult.ok && Array.isArray(backendResult.data?.data)) {
        const backendEvents = sortEvents(
          backendResult.data.data
            .map(parseBackendEvent)
            .filter((item): item is StakingEventItem => item !== null)
        );

        if (backendEvents.length > 0) {
          setEvents(backendEvents);
          setSource("backend");
          setError(null);
          return;
        }

        // Indexer is reachable but empty; try direct RPC logs so the dashboard
        // can still show real events when the indexer is behind.
        try {
          const rpcEvents = await fetchRpcEvents();
          setEvents(rpcEvents);
          setSource(rpcEvents.length > 0 ? "rpc" : "backend");
          setError(null);
          return;
        } catch {
          setEvents([]);
          setSource("backend");
          setError(null);
          return;
        }
      }

      // Backend is unavailable: fall back to direct RPC logs.
      try {
        const rpcEvents = await fetchRpcEvents();
        setEvents(rpcEvents);
        setSource(rpcEvents.length > 0 ? "rpc" : "none");
        setError(null);
      } catch (rpcError) {
        setEvents([]);
        setSource("none");
        setError(getErrorMessage(rpcError, "Unable to load contract events."));
      }
    } catch (err) {
      setEvents([]);
      setSource("none");
      setError(getErrorMessage(err, "Unable to load contract events."));
    } finally {
      setIsLoading(false);
    }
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
    events,
    isLoading,
    source,
    error,
    refresh,
  };
}

/**
 * Formats a token amount from an event when only the raw amount is available.
 * Kept here so event components do not need to import viem directly.
 */
export function formatEventAmount(amount: bigint | null): string {
  if (amount === null) return "0";
  return formatUnits(amount, 18);
}
