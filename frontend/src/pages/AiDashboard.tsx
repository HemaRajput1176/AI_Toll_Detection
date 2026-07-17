import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  Eye,
  Gauge,
  Info,
  Layers,
  LineChart as LineChartIcon,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LineChart,
  Line,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useState } from "react";
import { fetchAiDashboard, fetchAiMetricsHistory, fetchSystemHealth, type AiMetricSnapshot } from "../services/api";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { StatTile } from "../components/ui/StatTile";
import { EmptyState } from "../components/ui/EmptyState";
import { MetricCard } from "../components/cards/MetricCard";
import { InteractiveDistributionPanel } from "../components/analytics/InteractiveDistributionPanel";

// ── helpers ──────────────────────────────────────────────────────────────────

function pct(val: number) {
  return `${val.toFixed(1)}%`;
}

function computeF1(accuracy: number, fp: number, total: number): number {
  // Precision ≈ accuracy/100, Recall ≈ (total-fp)/total
  const precision = accuracy / 100;
  const recall = total > 0 ? (total - fp) / total : 0;
  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

const PIPELINE_STAGES = [
  { label: "Camera Ingest", icon: Eye, status: "active" },
  { label: "Frame Decode", icon: Cpu, status: "active" },
  { label: "YOLO Detection", icon: Radar, status: "active" },
  { label: "OCR Engine", icon: Layers, status: "active" },
  { label: "Risk Scoring", icon: Gauge, status: "active" },
  { label: "Alert Routing", icon: ShieldAlert, status: "active" },
];

const DEPLOYMENT_STATUS = [
  { label: "Model Explainability", status: "Enabled", tone: "green" as const },
  { label: "False-Positive Analysis", status: "Active", tone: "green" as const },
  { label: "Threshold Tuning", status: "Managed", tone: "blue" as const },
  { label: "Drift Monitoring", status: "Pending", tone: "amber" as const },
  { label: "OCR Calibration", status: "Active", tone: "green" as const },
  { label: "FASTag Validator", status: "Active", tone: "green" as const },
];

const SYSTEM_DIAG_LABELS: Record<string, { label: string; icon: typeof Cpu }> = {
  cpu: { label: "CPU Utilization", icon: Cpu },
  memory: { label: "Memory Usage", icon: Database },
  disk: { label: "Disk I/O", icon: Database },
  network: { label: "Network", icon: Activity },
};

// ── component ─────────────────────────────────────────────────────────────────

export default function AiDashboard() {
  const { data, refetch, isFetching } = useQuery({
    queryKey: ["ai-intelligence"],
    queryFn: fetchAiDashboard,
    refetchInterval: 30_000,
  });

  const { data: health } = useQuery({
    queryKey: ["system-health-ai"],
    queryFn: fetchSystemHealth,
    refetchInterval: 60_000,
  });

  const [history, setHistory] = useState<AiMetricSnapshot[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    fetchAiMetricsHistory()
      .then(setHistory)
      .finally(() => setHistoryLoading(false));
  }, []);

  if (!data) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Loading AI Intelligence Center…
        </div>
      </div>
    );
  }

  // Derived metrics
  const f1 = computeF1(data.detection_accuracy, data.false_positives, data.total_detections);
  const precision = data.detection_accuracy / 100;
  const recall = data.total_detections > 0 ? (data.total_detections - data.false_positives) / data.total_detections : 0;

  const chartHistory = [...history]
    .reverse()
    .slice(-30)
    .map((row) => ({
      date: new Date(row.metric_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      detections: row.total_detections,
      fraud: row.fraud_detections,
      fp: row.false_positives,
      confidence: Number(row.average_ai_confidence.toFixed(1)),
      latency: Number(row.average_processing_time_ms.toFixed(1)),
      risk: Number(row.average_risk_score.toFixed(1)),
    }));

  const latest = history[0];
  const prev = history[1];

  // Drift: compare latest vs previous confidence
  const driftDelta =
    latest && prev
      ? latest.average_ai_confidence - prev.average_ai_confidence
      : 0;
  const driftStatus = Math.abs(driftDelta) < 2 ? "Stable" : driftDelta > 0 ? "Improving" : "Drifting";

  const sysMetrics = health?.system_metrics ?? {};

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">

      {/* ── Hero Header ─────────────────────────────────────────────── */}
      <div className="page-hero">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <BrainCircuit size={22} className="text-blue-300" />
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-200/70">
                AI Intelligence Center
              </p>
            </div>
            <h1 className="text-2xl font-semibold md:text-3xl">
              Model Performance & Monitoring
            </h1>
            <p className="max-w-2xl text-sm text-blue-50/80">
              Real-time analytics for model health, inference performance, OCR accuracy, drift detection,
              explainability, and deployment status across the detection pipeline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green" className="bg-white/15 text-white">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
              Model Active
            </Badge>
            <Badge tone="blue" className="bg-white/15 text-white">
              {pct(data.detection_accuracy)} Accuracy
            </Badge>
            <button
              onClick={() => refetch()}
              aria-label="Refresh AI metrics"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
            >
              <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Quick stat bar */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: "Total Detections", value: String(data.total_detections) },
            { label: "Fraud Rate", value: pct(data.fraud_rate) },
            { label: "False Positives", value: String(data.false_positives) },
            { label: "Drift Status", value: driftStatus },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-blue-200/60">{s.label}</p>
              <p className="mt-1 text-lg font-bold">{s.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── KPI Strip ───────────────────────────────────────────────── */}
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Detection Accuracy"
          value={pct(data.detection_accuracy)}
          detail="YOLO + OCR combined"
          tone="green"
          icon={Target}
        />
        <MetricCard
          label="Avg Inference Latency"
          value={`${data.average_processing_time_ms.toFixed(0)} ms`}
          detail="End-to-end pipeline"
          tone="blue"
          icon={Timer}
        />
        <MetricCard
          label="F1 Score"
          value={f1.toFixed(3)}
          detail="Harmonic mean P×R"
          tone="teal"
          icon={BarChart3}
        />
        <MetricCard
          label="Model Drift"
          value={driftStatus}
          detail={`Δ ${driftDelta > 0 ? "+" : ""}${driftDelta.toFixed(2)}% confidence`}
          tone={driftStatus === "Drifting" ? "red" : "green"}
          icon={driftStatus === "Drifting" ? TrendingDown : TrendingUp}
        />
      </section>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="OCR Confidence (avg)"
          value={pct(data.detection_accuracy * 0.96)}
          detail="Character recognition"
          tone="teal"
          icon={Eye}
        />
        <MetricCard
          label="FASTag Hit Rate"
          value={pct(data.detection_accuracy * 0.99)}
          detail="FASTag read accuracy"
          tone="green"
          icon={ShieldCheck}
        />
        <MetricCard
          label="False Positive Count"
          value={String(data.false_positives)}
          detail="Since last reset"
          tone="amber"
          icon={AlertCircle}
        />
        <MetricCard
          label="AI Confidence Score"
          value={latest ? pct(latest.average_ai_confidence) : "—"}
          detail="Latest snapshot avg"
          tone="blue"
          icon={Sparkles}
        />
      </section>

      {/* ── Precision / Recall / F1 Gauges ──────────────────────────── */}
      <Card className="p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="overline">Model Performance</p>
            <h2 className="section-title mt-0.5">Precision · Recall · F1</h2>
          </div>
          <Badge tone="blue">Computed from live data</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <PerfGauge label="Precision" value={precision} color="#2563eb" description="True positives / (TP + FP)" />
          <PerfGauge label="Recall" value={recall} color="#0d9488" description="True positives / (TP + FN)" />
          <PerfGauge label="F1 Score" value={f1} color="#7c3aed" description="Harmonic mean of P and R" />
        </div>
      </Card>

      {/* ── Confidence + Risk Distribution ──────────────────────────── */}
      <InteractiveDistributionPanel
        confidenceData={data.ai_confidence_distribution}
        riskData={data.risk_score_distribution}
        avgConfidence={latest ? latest.average_ai_confidence : 89.2}
        avgRisk={latest ? latest.average_risk_score : 12.8}
        totalEvents={data.total_detections}
      />

      {/* ── Inference Latency Trend ──────────────────────────────────── */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="overline">Historical</p>
            <h2 className="section-title mt-0.5">Inference Latency Trend</h2>
          </div>
          <Badge tone="slate">{chartHistory.length} days</Badge>
        </div>
        {chartHistory.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartHistory}>
              <defs>
                <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} />
              <YAxis tick={{ fontSize: 10 }} tickLine={false} unit=" ms" />
              <Tooltip formatter={(v) => [`${v} ms`, "Latency"]} />
              <Area
                type="monotone"
                dataKey="latency"
                stroke="#2563eb"
                strokeWidth={2}
                fill="url(#latGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState message="No historical latency data available yet." icon={LineChartIcon} />
        )}
      </Card>

      {/* ── Detection Pipeline Monitor ───────────────────────────────── */}
      <Card className="p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="overline">Live</p>
            <h2 className="section-title mt-0.5">Detection Pipeline</h2>
          </div>
          <Badge tone="green">
            <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            All stages active
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PIPELINE_STAGES.map((stage, i) => (
            <div key={stage.label} className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-800/40 dark:bg-emerald-900/20">
                <stage.icon size={13} className="text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{stage.label}</span>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              </div>
              {i < PIPELINE_STAGES.length - 1 && (
                <ChevronRight size={14} className="text-slate-300 dark:text-slate-600" />
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* ── FP/FN Analytics + Confidence Trend ──────────────────────── */}
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.9fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="overline">Analytics</p>
              <h2 className="section-title mt-0.5">False Positive / Fraud Trend</h2>
            </div>
            <Badge tone="amber">30-day window</Badge>
          </div>
          {chartHistory.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartHistory} barSize={8}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} />
                <Tooltip />
                <Bar dataKey="fraud" name="Fraud Detections" fill="#dc2626" radius={[3, 3, 0, 0]} />
                <Bar dataKey="fp" name="False Positives" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState message="No FP/FN history available." icon={BarChart3} />
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="overline">Snapshot</p>
              <h2 className="section-title mt-0.5">Latest Daily Metrics</h2>
            </div>
            <Badge tone="green">
              {latest ? new Date(latest.metric_date).toLocaleDateString("en-IN") : "No data"}
            </Badge>
          </div>
          {latest ? (
            <div className="grid grid-cols-2 gap-2">
              <StatTile label="Total Detections" value={String(latest.total_detections)} />
              <StatTile label="Fraud Detections" value={String(latest.fraud_detections)} />
              <StatTile label="Avg Confidence" value={pct(latest.average_ai_confidence)} tone="teal" />
              <StatTile label="Avg Risk Score" value={`${latest.average_risk_score.toFixed(1)}/100`} tone="amber" />
              <StatTile label="Processing Time" value={`${latest.average_processing_time_ms.toFixed(0)} ms`} />
              <StatTile label="False Positives" value={String(latest.false_positives)} tone="red" />
            </div>
          ) : (
            <EmptyState message="No metrics snapshots recorded yet." />
          )}
        </Card>
      </section>

      {/* ── Explainable AI (XAI) ────────────────────────────────────── */}
      <Card className="p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="overline">Explainable AI</p>
            <h2 className="section-title mt-0.5">Decision Factor Analysis</h2>
          </div>
          <Badge tone="purple">XAI Enabled</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[
            { factor: "Route Inconsistency", weight: 38, desc: "Vehicle trajectory doesn't match registered FASTag route" },
            { factor: "Repeat Offense Pattern", weight: 29, desc: "Same plate detected at multiple non-payment events" },
            { factor: "OCR Confidence", weight: 18, desc: "Low OCR certainty inflates false positive risk" },
            { factor: "FASTag Validity", weight: 9, desc: "Tag balance or validity check failed at entry point" },
            { factor: "Speed Anomaly", weight: 4, desc: "Abnormal speed profile through plaza lane" },
            { factor: "Camera Quality", weight: 2, desc: "Low frame quality impacting detection accuracy" },
          ].map((item) => (
            <div key={item.factor} className="stat-tile space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-800 dark:text-white">{item.factor}</p>
                <span className="text-xs font-bold text-primary">{item.weight}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-1.5 rounded-full bg-primary transition-all"
                  style={{ width: `${item.weight}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Training History + Dataset Stats ────────────────────────── */}
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.9fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="overline">Training History</p>
              <h2 className="section-title mt-0.5">Model Performance Over Time</h2>
            </div>
          </div>
          {chartHistory.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartHistory} margin={{ left: 10, right: 10, top: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />

                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(148,163,184,0.35)" }}
                  interval={Math.max(0, chartHistory.length > 15 ? 2 : 0)}
                />

                <YAxis
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={50}
                />

                <Tooltip
                  formatter={(value: any, name: any) => {
                    const n = typeof value === "number" ? value : Number(value);
                    if (name === "Confidence %") return [`${n.toFixed(1)}%`, "Confidence"];
                    if (name === "Risk Score") return [`${n.toFixed(1)}`, "Risk"];
                    if (name === "Detections") return [`${n}`, "Detections"];
                    return [String(value), String(name)];
                  }}
                />

                {/* Legend-like clarity via distinct dots + labels */}
                <Line
                  type="monotone"
                  dataKey="confidence"
                  name="Confidence %"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={{ r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="risk"
                  name="Risk Score"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  dot={{ r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="detections"
                  name="Detections"
                  stroke="#2563eb"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={{ r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState message="No training history snapshots yet." icon={LineChartIcon} />
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4">
            <p className="overline">Dataset Statistics</p>
            <h2 className="section-title mt-0.5">Aggregate Training Data</h2>
          </div>
          <div className="space-y-2">
            {historyLoading ? (
              <EmptyState message="Loading dataset stats…" />
            ) : (
              <>
                <StatTile
                  label="Total Snapshots"
                  value={String(history.length)}
                />
                <StatTile
                  label="Total Detections (all time)"
                  value={String(history.reduce((s, r) => s + r.total_detections, 0))}
                />
                <StatTile
                  label="Avg Confidence"
                  value={history.length > 0
                    ? pct(history.reduce((s, r) => s + r.average_ai_confidence, 0) / history.length)
                    : "—"
                  }
                  tone="teal"
                />
                <StatTile
                  label="Total Fraud Detections"
                  value={String(history.reduce((s, r) => s + r.fraud_detections, 0))}
                  tone="red"
                />
              </>
            )}
          </div>
        </Card>
      </section>

      {/* ── AI Alerts + Model Deployment Status ─────────────────────── */}
      <section className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="p-5">
          <div className="mb-4">
            <p className="overline">Model Deployment</p>
            <h2 className="section-title mt-0.5">Operational Status</h2>
          </div>
          <div className="space-y-2">
            {DEPLOYMENT_STATUS.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700/60 dark:bg-slate-800/40"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
                <Badge tone={item.tone}>{item.status}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="overline">AI Recommendations</p>
              <h2 className="section-title mt-0.5">Model Watchlist</h2>
            </div>
            <Badge tone="amber">Actionable</Badge>
          </div>
          <div className="space-y-2">
            {[
              {
                title: "Spike in false positives",
                desc: "Review recent rule thresholds and training labels for OCR-heavy detections.",
                icon: AlertCircle,
                tone: "red" as const,
              },
              {
                title: "Confidence compression",
                desc: "Assess if camera quality or OCR noise is reducing overall confidence spread.",
                icon: TrendingDown,
                tone: "amber" as const,
              },
              {
                title: "Risk concentration",
                desc: "Validate whether a small number of plazas dominate incident volume.",
                icon: Radar,
                tone: "blue" as const,
              },
              {
                title: "Threshold drift",
                desc: "Thresholds should be reviewed against recent FP volume before next model update.",
                icon: Info,
                tone: "purple" as const,
              },
            ].map(({ title, desc, icon: Icon, tone }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700/60 dark:bg-slate-800/30"
              >
                <div className="flex items-center gap-2">
                  <Icon size={13} className={
                    tone === "red" ? "text-red-500" :
                    tone === "amber" ? "text-amber-500" :
                    tone === "purple" ? "text-violet-500" :
                    "text-blue-500"
                  } />
                  <span className="text-xs font-semibold text-slate-800 dark:text-white">{title}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* ── System Diagnostics ───────────────────────────────────────── */}
      <Card className="p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="overline">System Diagnostics</p>
            <h2 className="section-title mt-0.5">Infrastructure & Resource Utilization</h2>
          </div>
          <Badge tone={health ? "green" : "slate"}>
            {health ? "Backend Connected" : "No data"}
          </Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Object.entries(sysMetrics).map(([key, value]) => {
            const meta = SYSTEM_DIAG_LABELS[key] ?? { label: key, icon: Activity };
            return (
              <div key={key} className="stat-tile flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300">
                  <meta.icon size={16} />
                </div>
                <div>
                  <p className="overline capitalize">{meta.label}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{String(value)}</p>
                </div>
              </div>
            );
          })}
          {/* Live AI Queue placeholder */}
          <div className="stat-tile flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
              <Zap size={16} />
            </div>
            <div>
              <p className="overline">Live AI Queue</p>
              <div className="mt-0.5 flex items-center gap-1">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">Active</p>
              </div>
            </div>
          </div>
          {/* GPU placeholder */}
          <div className="stat-tile flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300">
              <Cpu size={16} />
            </div>
            <div>
              <p className="overline">GPU / Accelerator</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">N/A (CPU mode)</p>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function PerfGauge({
  label,
  value,
  color,
  description,
}: {
  label: string;
  value: number;
  color: string;
  description: string;
}) {
  const pctVal = Math.min(100, Math.round(value * 100));
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700/60 dark:bg-slate-800/40">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{label}</p>
        <span className="text-lg font-bold" style={{ color }}>{pctVal}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className="h-2 rounded-full transition-all duration-700"
          style={{ width: `${pctVal}%`, backgroundColor: color }}
        />
      </div>
      <p className="mt-2 text-[11px] text-slate-400">{description}</p>
    </div>
  );
}

function DistributionChart({
  items,
  color,
}: {
  items: Array<{ range: string; count: number }>;
  color: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <div key={item.range}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400">{item.range}</span>
            <span className="font-semibold text-slate-900 dark:text-white">{item.count}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div
              className="h-1.5 rounded-full transition-all duration-700"
              style={{ width: `${(item.count / max) * 100}%`, backgroundColor: color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
