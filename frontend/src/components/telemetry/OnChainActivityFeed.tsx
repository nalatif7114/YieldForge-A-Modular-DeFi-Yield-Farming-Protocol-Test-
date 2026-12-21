import { ArrowUpRight, History } from "lucide-react";
import type { StakingEventItem } from "@/hooks/useStakingEvents";
import { getExplorerTxUrl } from "@/lib/web3/client";
import { shortenHex } from "@/lib/web3/contracts";

interface OnChainActivityFeedProps {
  events: StakingEventItem[];
  isLoading: boolean;
  chainId: number;
}

const ACTIVITY_EVENTS = new Set(["Staked", "Withdrawn", "RewardPaid"]);

function actionLabel(eventName: StakingEventItem["eventName"]): string {
  if (eventName === "RewardPaid") return "Claimed Reward";
  if (eventName === "Staked") return "Staked";
  if (eventName === "Withdrawn") return "Withdrawn";
  return eventName;
}

function actionClass(eventName: StakingEventItem["eventName"]): string {
  if (eventName === "Staked") return "text-emerald-300";
  if (eventName === "RewardPaid") return "text-sky-300";
  return "text-amber-300";
}

export function OnChainActivityFeed({
  events,
  isLoading,
  chainId,
}: OnChainActivityFeedProps) {
  const activity = events
    .filter((event) => ACTIVITY_EVENTS.has(event.eventName))
    .slice(0, 12);

  return (
    <div className="p-6 gold-card space-y-4">
      <div className="flex items-center justify-between font-mono text-xs">
        <span className="uppercase tracking-wider text-[#A1A1AA]">
          On-Chain Activity Feed
        </span>
        <span className="text-[#E7C873] text-[10px] font-bold">
          {activity.length > 0 ? `${activity.length} EVENTS` : "NO ACTIVITY"}
        </span>
      </div>

      <div className="h-64 overflow-y-auto space-y-2 font-mono text-[11px] pr-1 scrollbar-thin">
        {activity.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2 px-4">
            <History className="w-5 h-5 text-[#D4AF37]/60" aria-hidden="true" />
            <p className="text-xs text-[#A1A1AA]">
              {isLoading
                ? "Loading on-chain activity..."
                : "No Staked, Withdrawn, or RewardPaid transactions found yet."}
            </p>
          </div>
        ) : (
          activity.map((event) => {
            const explorerUrl = getExplorerTxUrl(chainId, event.transactionHash);
            return (
              <div
                key={event.id}
                className="p-3 rounded-lg bg-[#111111] border border-[rgba(212,175,55,0.06)] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className={`font-bold ${actionClass(event.eventName)}`}>
                    {actionLabel(event.eventName)}
                  </span>
                  <span className="text-[#A1A1AA]">
                    Block #{event.blockNumber.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-[#F4F4F4]">
                    {event.user ? shortenHex(event.user) : "unknown wallet"}
                  </span>
                  <span className="text-[#F5E6B8] font-semibold">
                    {event.amountLabel ?? "—"} YFT
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-[#A1A1AA]">
                  <span>{shortenHex(event.transactionHash, 8, 6)}</span>
                  {explorerUrl ? (
                    <a
                      href={explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#E7C873] hover:text-[#F5E6B8] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                    >
                      Explorer
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-[#A1A1AA]">Local network</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
