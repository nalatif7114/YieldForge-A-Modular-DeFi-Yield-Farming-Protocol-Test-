import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Coins, Vault, Gift, Activity, ShieldCheck } from "lucide-react";

const ARCH_COMPONENTS = [
  {
    id: "token",
    name: "YFT Token",
    icon: Coins,
    tagline: "YieldForgeToken ERC-20",
    stats: [
      { label: "Token Symbol", value: "YFT" },
      { label: "Decimals", value: "18" },
      { label: "Standard", value: "ERC-20" },
      { label: "Mint / Burn", value: "Owner-Controlled" },
    ],
    description:
      "YieldForgeToken is the ERC-20 asset staked in YieldForgeStaking. It supports standard transfers, allowances, minting, burning, and pausable transfers.",
  },
  {
    id: "staking",
    name: "Staking Contract",
    icon: Vault,
    tagline: "Non-Custodial YFT Staking",
    stats: [
      { label: "Deposit", value: "stake(amount)" },
      { label: "Withdrawal", value: "withdraw(amount)" },
      { label: "Position Read", value: "balanceOf(address)" },
      { label: "Emergency Control", value: "Pausable" },
    ],
    description:
      "YieldForgeStaking holds staked YFT and tracks each depositor's position. Stake and withdraw operations are guarded against reentrancy and can be paused by the owner.",
  },
  {
    id: "rewards",
    name: "Reward Distribution",
    icon: Gift,
    tagline: "Continuous On-Chain Rewards",
    stats: [
      { label: "Reward Token", value: "YFT" },
      { label: "Accrual Model", value: "Per-Second" },
      { label: "Reward Read", value: "earned(address)" },
      { label: "Claim", value: "getReward()" },
    ],
    description:
      "Rewards accrue continuously based on rewardRate and periodFinish. Funding emits RewardAdded and each claim emits RewardPaid for transparent on-chain accounting.",
  },
  {
    id: "telemetry",
    name: "Dashboard Telemetry",
    icon: Activity,
    tagline: "Live Contract & Indexer Reads",
    stats: [
      { label: "Contract State", value: "RPC Read" },
      { label: "Event Stream", value: "Indexer / RPC" },
      { label: "Activity Feed", value: "On-Chain Events" },
      { label: "Health Checks", value: "RPC + API" },
    ],
    description:
      "The dashboard reads live balances, staked totals, accrued rewards, contract pause state, and events directly from the configured RPC and YieldForge backend API.",
  },
  {
    id: "safety",
    name: "Safety Controls",
    icon: ShieldCheck,
    tagline: "Pause & Reentrancy Guards",
    stats: [
      { label: "Pause Mechanism", value: "Paused / Unpaused" },
      { label: "Reentrancy", value: "nonReentrant" },
      { label: "Ownership", value: "Ownable" },
      { label: "Visibility", value: "Public Events" },
    ],
    description:
      "State-changing staking functions are protected by reentrancy guards and pause controls, with every administrative and user action observable on-chain.",
  },
];

export function SectionInteractiveArchitecture() {
  const [selectedId, setSelectedId] = useState("token");

  const activeComp =
    ARCH_COMPONENTS.find((c) => c.id === selectedId) || ARCH_COMPONENTS[0];

  return (
    <section id="architecture" className="py-24 px-6 sm:px-10 lg:px-16 border-t border-[rgba(212,175,55,0.08)] bg-[#080808]">
      <div className="max-w-7xl mx-auto space-y-16">

        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <span className="text-xs font-mono text-[#E7C873] uppercase tracking-widest">
            System Inspection
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#F4F4F4] tracking-tight">
            Interactive Architecture
          </h2>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
            Inspect the contracts and live data sources powering YieldForge.
          </p>
        </div>

        {/* Tab Selector Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {ARCH_COMPONENTS.map((comp) => {
            const Icon = comp.icon;
            const isSelected = comp.id === selectedId;

            return (
              <button
                key={comp.id}
                onClick={() => setSelectedId(comp.id)}
                className={`px-5 py-3 rounded-xl text-xs font-mono flex items-center gap-2.5 transition-all duration-300 ${
                  isSelected
                    ? "bg-[#D4AF37] text-[#080808] font-bold shadow-[0_0_20px_rgba(212,175,55,0.3)]"
                    : "bg-[#161616] text-[#A1A1AA] border border-[rgba(212,175,55,0.08)] hover:text-[#F4F4F4] hover:border-[rgba(212,175,55,0.2)]"
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? "text-[#080808]" : "text-[#D4AF37]"}`} />
                <span>{comp.name}</span>
              </button>
            );
          })}
        </div>

        {/* Component Display Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeComp.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35 }}
            className="gold-card p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            {/* Left Specification (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#111111] border border-[rgba(212,175,55,0.15)] text-[10px] font-mono text-[#E7C873]">
                <span>MODULE KEY: {activeComp.id.toUpperCase()}</span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-bold text-[#F4F4F4]">
                {activeComp.name}
              </h3>
              <p className="text-sm font-mono text-[#D4AF37]">
                {activeComp.tagline}
              </p>
              <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                {activeComp.description}
              </p>
            </div>

            {/* Right Stats Matrix (5 Cols) */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              {activeComp.stats.map((st) => (
                <div
                  key={st.label}
                  className="p-4 rounded-xl bg-[#111111] border border-[rgba(212,175,55,0.08)] space-y-1"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                    {st.label}
                  </span>
                  <div className="text-sm sm:text-base font-bold font-mono text-[#F4F4F4]">
                    {st.value}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>

      </div>
    </section>
  );
}
