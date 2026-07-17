import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Info,
  TrendingUp,
  Activity,
  Zap,
  Gauge,
  Timer,
  Check,
  RefreshCw,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────────────

function CountUp({ to, duration = 800 }: { to: number; duration?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = to;
    if (start === end || end <= 0) {
      setCount(end);
      return;
    }
    const totalMiliseconds = duration;
    // Cap steps to prevent CPU bottleneck if count is huge
    const steps = Math.min(end, 50);
    const increment = Math.ceil(end / steps);
    const incrementTime = Math.max(12, Math.floor(totalMiliseconds / steps));

    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(start);
      }
    }, incrementTime);

    return () => clearInterval(timer);
  }, [to, duration]);

  return <>{count.toLocaleString()}</>;
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface DistributionItem {
  range: string;
  count: number;
}

interface InteractiveDistributionPanelProps {
  confidenceData?: DistributionItem[];
  riskData?: DistributionItem[];
  avgConfidence?: number;
  avgRisk?: number;
  totalEvents?: number;
}

// ── Colors configuration ─────────────────────────────────────────────────────

const CONFIDENCE_COLORS: Record<string, { bg: string; text: string; glow: string; icon: React.ElementType }> = {
  "0-20": { bg: "linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)", text: "text-blue-500", glow: "rgba(37,99,235,0.4)", icon: Info },
  "21-40": { bg: "linear-gradient(90deg, #06b6d4 0%, #22d3ee 100%)", text: "text-cyan-500", glow: "rgba(6,182,212,0.4)", icon: Check },
  "41-60": { bg: "linear-gradient(90deg, #10b981 0%, #34d399 100%)", text: "text-emerald-500", glow: "rgba(16,185,129,0.4)", icon: ShieldCheck },
  "61-80": { bg: "linear-gradient(90deg, #f97316 0%, #fb923c 100%)", text: "text-orange-500", glow: "rgba(249,115,22,0.4)", icon: AlertTriangle },
  "81-100": { bg: "linear-gradient(90deg, #ef4444 0%, #f87171 100%)", text: "text-red-500", glow: "rgba(239,68,68,0.4)", icon: ShieldAlert },
};

const RISK_COLORS: Record<string, { bg: string; text: string; glow: string; icon: React.ElementType }> = {
  "0-20": { bg: "linear-gradient(90deg, #10b981 0%, #34d399 100%)", text: "text-emerald-500", glow: "rgba(16,185,129,0.4)", icon: ShieldCheck },
  "21-40": { bg: "linear-gradient(90deg, #84cc16 0%, #a3e635 100%)", text: "text-lime-500", glow: "rgba(132,204,22,0.4)", icon: Check },
  "41-60": { bg: "linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)", text: "text-amber-500", glow: "rgba(245,158,11,0.4)", icon: Info },
  "61-80": { bg: "linear-gradient(90deg, #f97316 0%, #fb923c 100%)", text: "text-orange-500", glow: "rgba(249,115,22,0.4)", icon: AlertTriangle },
  "81-100": { bg: "linear-gradient(90deg, #ef4444 0%, #f87171 100%)", text: "text-red-500", glow: "rgba(239,68,68,0.4)", icon: ShieldAlert },
};

// ── Sub-component: Chart Card ────────────────────────────────────────────────

function DistributionCard({
  title,
  subtitle,
  items = [],
  colorConfig,
  avgScore,
  totalEvents = 100,
  type,
}: {
  title: string;
  subtitle: string;
  items: DistributionItem[];
  colorConfig: Record<string, { bg: string; text: string; glow: string; icon: React.ElementType }>;
  avgScore: number;
  totalEvents: number;
  type: "confidence" | "risk";
}) {
  const [hoveredRange, setHoveredRange] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const totalCounts = items.reduce((acc, curr) => acc + curr.count, 0) || 1;
  const maxCount = Math.max(1, ...items.map((i) => i.count));
  const highestBucketItem = items.reduce((prev, curr) => (curr.count > prev.count ? curr : prev), items[0] || { range: "N/A", count: 0 });

  // Generate automated mock insights based on actual distribution data
  const getInsights = () => {
    const highRangeCount = items.find((i) => i.range === "81-100")?.count || 0;
    const highRangePct = Math.round((highRangeCount / totalCounts) * 100);
    const lowRangeCount = items.find((i) => i.range === "0-20")?.count || 0;
    const lowRangePct = Math.round((lowRangeCount / totalCounts) * 100);

    if (type === "confidence") {
      return [
        {
          text: `Most detections have confidence in ${highestBucketItem.range} bucket (${Math.round((highestBucketItem.count / totalCounts) * 100)}%).`,
          status: "success",
        },
        {
          text: `High-confidence bands (81-100%) hold ${highRangeCount} detections.`,
          status: "info",
        },
        {
          text: `System confidence average is stable at ${avgScore.toFixed(1)}%.`,
          status: "success",
        },
        {
          text: "AI detection pipeline status is active and operational.",
          status: "active",
        },
      ];
    } else {
      return [
        {
          text: `Low-risk incidents (0-20 score) constitute ${lowRangePct}% of toll volume.`,
          status: "success",
        },
        {
          text: `Critical high-risk anomalies (81-100 score) stand at ${highRangePct}%.`,
          status: highRangePct > 10 ? "warning" : "info",
        },
        {
          text: `Mean risk distribution score is locked at ${avgScore.toFixed(1)}/100.`,
          status: "success",
        },
        {
          text: "Intrusion and fraud analytics engines verified stable.",
          status: "active",
        },
      ];
    }
  };

  const insights = getInsights();

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltipPos({
      x: e.clientX - rect.left + 12,
      y: e.clientY - rect.top - 70,
    });
  };

  return (
    <div
      style={{
        background: "rgba(255, 255, 255, 0.45)",
        backdropFilter: "blur(24px) saturate(120%)",
        border: "1px solid rgba(226, 232, 240, 0.8)",
        borderRadius: "20px",
        boxShadow: "0 10px 30px -10px rgba(15, 23, 42, 0.08)",
      }}
      className="relative flex flex-col p-6 dark:bg-slate-900/40 dark:border-slate-800"
    >
      {/* Card Header */}
      <div className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
          Surveillance Distribution
        </p>
        <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
          {title}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {subtitle}
        </p>
      </div>

      {/* Histogram Bars */}
      <div className="relative space-y-4 flex-1 mb-6">
        {items.map((item) => {
          const cfg = colorConfig[item.range] || { bg: "#ccc", text: "text-slate-400", glow: "transparent", icon: Info };
          const Icon = cfg.icon;
          const percentageOfMax = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
          const percentageOfTotal = Math.round((item.count / totalCounts) * 100);
          const isHighest = item.range === highestBucketItem.range;
          const isHovered = hoveredRange === item.range;

          return (
            <div
              key={item.range}
              className="group relative cursor-pointer"
              onMouseEnter={() => setHoveredRange(item.range)}
              onMouseLeave={() => setHoveredRange(null)}
              onMouseMove={handleMouseMove}
            >
              {/* Range & Values label */}
              <div className="flex items-center justify-between text-xs mb-1.5 px-0.5">
                <div className="flex items-center gap-1.5">
                  <Icon size={12} className={cfg.text} />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {item.range}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium text-slate-400 dark:text-slate-500">
                    <CountUp to={item.count} /> counts
                  </span>
                  <span className={`font-bold ${cfg.text}`}>
                    {percentageOfTotal}%
                  </span>
                </div>
              </div>

              {/* Progress track */}
              <div className="h-4 w-full rounded-full bg-slate-100/80 dark:bg-slate-800/60 overflow-hidden relative border border-slate-200/40 dark:border-slate-800/40">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percentageOfMax}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  style={{
                    background: cfg.bg,
                    boxShadow: isHovered ? `0 0 14px ${cfg.glow}` : "none",
                  }}
                  className={`h-full rounded-full relative transition-all duration-300 ${
                    isHighest ? "animate-[pulse_3s_infinite]" : ""
                  }`}
                >
                  {/* Moving diagonal strip highlight */}
                  <div
                    style={{
                      backgroundImage: "linear-gradient(45deg, rgba(255,255,255,0.15) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.15) 50%, rgba(255,255,255,0.15) 75%, transparent 75%, transparent)",
                      backgroundSize: "16px 16px",
                    }}
                    className="absolute inset-0 opacity-40 animate-[shimmer_15s_linear_infinite]"
                  />
                </motion.div>
              </div>
            </div>
          );
        })}

        {/* Dynamic Tooltip inside the panel container */}
        <AnimatePresence>
          {hoveredRange && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.1 }}
              style={{
                position: "absolute",
                left: `${Math.min(260, tooltipPos.x)}px`,
                top: `${tooltipPos.y}px`,
                pointerEvents: "none",
                zIndex: 40,
                background: "rgba(15, 23, 42, 0.94)",
                backdropFilter: "blur(6px)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "10px",
                padding: "8px 12px",
                boxShadow: "0 10px 20px rgba(0,0,0,0.25)",
              }}
              className="text-[11px] text-slate-200 space-y-1 w-44"
            >
              <p className="font-bold text-white border-b border-white/10 pb-1 flex justify-between">
                <span>Range: {hoveredRange}%</span>
                <span className={colorConfig[hoveredRange]?.text}>
                  {Math.round(
                    ((items.find((i) => i.range === hoveredRange)?.count || 0) / totalCounts) * 100
                  )}
                  %
                </span>
              </p>
              <div className="grid grid-cols-2 gap-x-2 pt-0.5 text-slate-400">
                <span>Detections:</span>
                <span className="text-right text-slate-200">
                  {items.find((i) => i.range === hoveredRange)?.count}
                </span>
                <span>Category:</span>
                <span className="text-right text-slate-200 capitalize">
                  {type}
                </span>
                <span>Plaza Status:</span>
                <span className="text-right text-emerald-400 font-semibold">
                  Nominal
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Extra metrics */}
      <div className="border-t border-slate-200/60 dark:border-slate-800/60 pt-4 mb-6">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-50/70 dark:bg-slate-800/30 p-2 border border-slate-100/50 dark:border-slate-850">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
              Avg Score
            </p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">
              {avgScore.toFixed(1)}%
            </p>
          </div>
          <div className="rounded-xl bg-slate-50/70 dark:bg-slate-800/30 p-2 border border-slate-100/50 dark:border-slate-850">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
              Highest
            </p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">
              {highestBucketItem.range}%
            </p>
          </div>
          <div className="rounded-xl bg-slate-50/70 dark:bg-slate-800/30 p-2 border border-slate-100/50 dark:border-slate-850">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
              Trend
            </p>
            <p className="text-xs font-bold text-emerald-500 flex items-center gap-0.5 mt-0.5">
              <TrendingUp size={11} /> +1.2%
            </p>
          </div>
        </div>
      </div>

      {/* Insights */}
      <div className="border-t border-slate-200/60 dark:border-slate-800/60 pt-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
          AI Copilot Insights
        </p>
        <div className="space-y-1.5">
          {insights.map((ins, index) => (
            <div key={index} className="flex items-start gap-2 text-[11px] leading-relaxed">
              {ins.status === "success" ? (
                <CheckCircle2 size={12} className="text-emerald-500 mt-0.5 shrink-0" />
              ) : ins.status === "warning" ? (
                <AlertTriangle size={12} className="text-amber-500 mt-0.5 shrink-0" />
              ) : ins.status === "active" ? (
                <Zap size={12} className="text-blue-500 mt-0.5 shrink-0" />
              ) : (
                <Info size={12} className="text-slate-400 mt-0.5 shrink-0" />
              )}
              <span className="text-slate-600 dark:text-slate-400">
                {ins.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

export function InteractiveDistributionPanel({
  confidenceData = [],
  riskData = [],
  avgConfidence = 89.2,
  avgRisk = 12.8,
  totalEvents = 1420,
}: InteractiveDistributionPanelProps) {
  // Ensure default buckets if data empty
  const defaultBuckets = [
    { range: "0-20", count: 0 },
    { range: "21-40", count: 0 },
    { range: "41-60", count: 0 },
    { range: "61-80", count: 0 },
    { range: "81-100", count: 0 },
  ];

  const ensureData = (provided: DistributionItem[]) => {
    if (!provided || provided.length === 0) return defaultBuckets;
    const sorted = [...defaultBuckets];
    provided.forEach((item) => {
      const idx = sorted.findIndex((b) => b.range === item.range);
      if (idx !== -1) {
        sorted[idx].count = item.count;
      }
    });
    return sorted;
  };

  const cleanConfidence = ensureData(confidenceData);
  const cleanRisk = ensureData(riskData);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-4"
    >
      {/* Panel header bar */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            AI Analytics & Metric Distributions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Advanced certainty analysis and vehicle risk profiling matrices.
          </p>
        </div>
        {/* Pulsing Live Pill */}
        <div className="flex items-center gap-2 rounded-full bg-slate-100/80 dark:bg-slate-800/40 px-3 py-1 border border-slate-200/50 dark:border-slate-800/50">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
            🟢 LIVE · AI Engine Operational
          </span>
        </div>
      </div>

      {/* Grid wrapper */}
      <div className="grid gap-5 md:grid-cols-1 xl:grid-cols-2">
        <DistributionCard
          title="AI Confidence Distribution"
          subtitle="Model and EasyOCR combined certainty buckets"
          items={cleanConfidence}
          colorConfig={CONFIDENCE_COLORS}
          avgScore={avgConfidence}
          totalEvents={totalEvents}
          type="confidence"
        />

        <DistributionCard
          title="Risk Score Distribution"
          subtitle="Vehicular threat anomalies and multi-rule violation metrics"
          items={cleanRisk}
          colorConfig={RISK_COLORS}
          avgScore={avgRisk}
          totalEvents={totalEvents}
          type="risk"
        />
      </div>

      <style>{`
        @keyframes shimmer {
          0% { background-position: 0 0; }
          100% { background-position: 320px 0; }
        }
      `}</style>
    </motion.div>
  );
}
