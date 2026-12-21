import { Activity } from "lucide-react";
import type { StakingEventItem, StakingEventSource } from "@/hooks/useStakingEvents";
import { shortenHex } from "@/lib/web3/contracts";

interface ContractEventStreamProps {
  events: StakingEventItem[];
  isLoading: boolean;
  source: StakingEventSource;
  error: string | null;
}

const EVENT_BADGE: Record<string, string> = {
  Staked: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  Withdrawn: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  RewardAdded: "bg-[#D4AF37]/10 text-[#E7C873] border-[rgba(212,175,55,0.25)]",
  RewardPaid: "bg-sky-500/10 text-sky-300 border-sky-500/25",
  Paused: "bg-red-500/10 text-red-300 border-red-500/25",
  Unpaused: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
};

function sourceLabel(source: StakingEventSource): string {
  if (source === "backend") return "Indexer API";
  if (source === "rpc") return "RPC Logs";
  return "Unavailable";
}

function eventDetail(event: StakingEventItem): string {
  if (event.eventName === "Staked" || event.eventName === "Withdrawn") {
    const user = event.user ? shortenHex(event.user) : "unknown wallet";
    const amount = event.amountLabel ? `${event.amountLabel} YFT` : "amount unavailable";
    return `${user} · ${amount}`;
  }
  if (event.eventName === "RewardPaid") {
    const user = event.user ? shortenHex(event.user) : "unknown wallet";
    const amount = event.amountLabel ? `${event.amountLabel} YFT` : "amount unavailable";
    return `${user} · ${amount} reward paid`;
  }
  if (event.eventName === "RewardAdded") {
    const amount = event.amountLabel ? `${event.amountLabel} YFT` : "amount unavailable";
    return event.meta ? `${amount} funded · ${event.meta}` : `${amount} reward funded`;
  }
  return event.user ? `account ${shortenHex(event.user)}` : "contract state change";
}

export function ContractEventStream({
  events,
  isLoading,
  source,
  error,
}: ContractEventStreamProps) {
  const visibleEvents = events.slice(0, 12);

  return (
    <div className="w-full p-6 gold-card space-y-4">
      <div className="flex items-center justify-between gap-2 font-mono text-xs">
        <span className="text-[#A1A1AA] uppercase tracking-wider">
          Contract Event Stream
        </span>
        <span
          className={
            source === "none"
              ? "text-red-400 font-semibold"
              : "text-[#E7C873] font-semibold"
          }
        >
          {sourceLabel(source)}
        </span>
      </div>

      <div className="h-64 overflow-y-auto space-y-2 font-mono text-[11px] pr-1 scrollbar-thin">
        {visibleEvents.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2 px-4">
            <Activity className="w-5 h-5 text-[#D4AF37]/60" aria-hidden="true" />
            <p className="text-xs text-[#A1A1AA]">
              {isLoading
                ? "Loading contract events..."
                : "No Staked, Withdrawn, RewardAdded, RewardPaid, Paused, or Unpaused events found yet."}
            </p>
            {error && !isLoading && (
              <p className="text-[10px] text-red-400 leading-relaxed">{error}</p>
            )}
            {source === "rpc" && !isLoading && (
              <p className="text-[10px] text-[#A1A1AA]">
                Reading direct RPC logs while the indexer is unavailable.
              </p>
            )}
          </div>
        ) : (
          visibleEvents.map((event) => (
            <div
              key={event.id}
              className="p-3 rounded-lg bg-[#111111] border border-[rgba(212,175,55,0.06)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span
                  className={`px-1.5 py-0.5 rounded border font-bold ${
                    EVENT_BADGE[event.eventName] ?? EVENT_BADGE.Staked
                  }`}
                >
                  {event.eventName}
                </span>
                <span className="text-[#A1A1AA]">
                  Block #{event.blockNumber.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-[#F4F4F4] truncate">{eventDetail(event)}</span>
                <span className="text-[#A1A1AA] shrink-0">
                  {shortenHex(event.transactionHash, 6, 4)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-[#A1A1AA]">
        <span>Events: Staked / Withdrawn / RewardAdded / RewardPaid / Paused / Unpaused</span>
        <span>{isLoading ? "Refreshing..." : "Auto-refresh 15s"}</span>
      </div>
    </div>
  );
}
