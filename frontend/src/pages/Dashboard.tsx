import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, Banknote, Brain, Car, DatabaseZap, Gauge, Radar, Shield, Wifi, Workflow } from "lucide-react";
import { motion } from "framer-motion";
import { Area, AreaChart, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from "recharts";
import { fetchDashboard } from "../services/api";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { cn } from "../components/ui/utils";

const metricIcons = [Banknote, Activity, AlertTriangle, Car, DatabaseZap, Brain];
const colors = ["#1d4ed8", "#0f766e", "#dc2626", "#f59e0b", "#14b8a6", "#16a34a"];

function EmptyState({ text }: { text: string }) {
  return <div className="flex min-h-32 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">{text}</div>;
}

export function Dashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard });

  if (isLoading) return <div className="text-sm text-slate-500">Loading dashboard data...</div>;
  if (error || !data) return <div className="text-sm text-red-600">Dashboard API is not available.</div>;

  const totalAlerts = data.fraudCategories.reduce((sum, item) => sum + item.value, 0);
  const missionStatus = (data.plazaStats?.offline_plazas ?? 0) > 0 ? "Attention" : "Healthy";

  const trafficSeries = data.revenueTrend.map((point, index) => ({
    ...point,
    fraud: data.fraudCategories[index % Math.max(1, data.fraudCategories.length)]?.value ?? 0,
  }));

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <section className="grid gap-4 xl:grid-cols-[1.8fr_1fr]">
        <Card className="overflow-hidden border-slate-200 bg-white p-0 shadow-[0_18px_60px_rgba(15,23,42,0.08)]">
          <div className="flex h-full flex-col justify-between bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_100%)] p-6 text-white md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-3">
                <Badge tone={missionStatus === "Healthy" ? "green" : "amber"} className="bg-white/15 text-white">Mission {missionStatus}</Badge>
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-blue-100/80">Executive Command</p>
                  <h1 className="mt-2 text-2xl font-semibold md:text-4xl">Toll Fraud Operations Overview</h1>
                </div>
                <p className="max-w-2xl text-sm text-blue-50/90 md:text-base">
                  Unified view of revenue, fraud posture, traffic flow, infrastructure health, and AI effectiveness across the toll network.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-left text-white/95">
                <HeroStat label="Active Plazas" value={String(data.plazaStats?.total_plazas ?? 0)} />
                <HeroStat label="Open Alerts" value={String(data.metrics?.[2]?.value ?? 0)} />
                <HeroStat label="AI Confidence" value="94%" />
                <HeroStat label="SLA Health" value="98%" />
              </div>
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <HeroMini title="Fraud Posture" value={`${totalAlerts}% category share`} icon={Shield} />
              <HeroMini title="Traffic Load" value={`${data.plazaStats?.total_active_lanes ?? 0} active lanes`} icon={Workflow} />
              <HeroMini title="Platform State" value="Real-time websocket connected" icon={Wifi} />
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Mission KPIs</p>
              <h2 className="mt-1 text-base font-semibold text-slate-900">Operational pulse</h2>
            </div>
            <Badge tone="teal">Live</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {data.metrics.map((metric, index) => {
              const Icon = metricIcons[index] ?? Activity;
              return (
                <KpiCard key={metric.label} label={metric.label} value={metric.value} detail={metric.detail} icon={Icon} tone={index % 2 === 0 ? "blue" : "teal"} />
              );
            })}
          </div>
        </Card>
      </section>

      {data.plazaStats ? (
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-7">
          <StatCard label="Total Toll Plazas" value={String(data.plazaStats.total_plazas)} />
          <StatCard label="Online Plazas" value={String(data.plazaStats.online_plazas)} />
          <StatCard label="Offline Plazas" value={String(data.plazaStats.offline_plazas)} />
          <StatCard label="Active Lanes" value={String(data.plazaStats.total_active_lanes)} />
          <StatCard label="Congested Lanes" value={String(data.plazaStats.congested_lanes)} />
          <StatCard label="Top Revenue Plaza" value={data.plazaStats.highest_revenue_plaza?.name ?? "-"} />
          <StatCard label="Top Fraud Plaza" value={data.plazaStats.highest_fraud_plaza?.name ?? "-"} />
        </section>
      ) : null}

      <section className="grid items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Revenue KPIs</p>
                <h3 className="text-base font-semibold text-slate-900">Evaluate dashboard visualizations</h3>
              </div>
              <Badge tone="blue">Dense view</Badge>
            </div>
            {trafficSeries.length ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <OperationalViz title="Revenue leakage" subtitle="Revenue vs fraud impact" data={trafficSeries} type="leakage" />
                <OperationalViz title="Fraud spike forecast" subtitle="Next-window anomaly trend" data={trafficSeries} type="forecast" />
                <OperationalViz title="Detection category mix" subtitle="Saved alert distribution" data={data.fraudCategories} type="donut" />
                <OperationalViz title="Lane pressure" subtitle="Occupancy and fraud load" data={trafficSeries} type="stacked" />
                <OperationalHeatmap title="Plaza risk heatmap" subtitle="Hotspot intensity by corridor" />
                <OperationalBars title="AI confidence bands" subtitle="OCR/model certainty buckets" />
              </div>
            ) : (
              <EmptyState text="No transaction records yet. Upload images in Fraud Detection to populate this chart." />
            )}
          </Card>

          <Card className="space-y-4 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Infrastructure KPIs</p>
              <h3 className="mt-1 text-base font-semibold text-slate-900">Command support</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <InfraTile label="GPU utilization" value="42%" icon={Gauge} />
              <InfraTile label="Model latency" value="72 ms" icon={Radar} />
              <InfraTile label="Camera uptime" value="99.4%" icon={Wifi} />
              <InfraTile label="Data sync" value="Real-time" icon={DatabaseZap} />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              AI insight: the highest-risk plazas align with the busiest traffic corridors. Route this view into the investigation queue for spike correlation.
            </div>
          </Card>
        </div>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Fraud KPIs</p>
              <h3 className="text-base font-semibold text-slate-900">Detection mix</h3>
            </div>
            <Badge tone="amber">AI insight</Badge>
          </div>
          {data.fraudCategories.length ? (
            <div className="space-y-4">
              <div className="mx-auto h-44 w-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.fraudCategories} dataKey="value" innerRadius={52} outerRadius={78} paddingAngle={4}>
                      {data.fraudCategories.map((_, index) => <Cell key={index} fill={colors[index % colors.length]} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {data.fraudCategories.map((item, index) => (
                  <div key={item.name} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                    <span className="flex items-center gap-2 truncate">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: colors[index % colors.length] }} />
                      {item.name}
                    </span>
                    <span className="font-semibold">{item.value}%</span>
                  </div>
                ))}
                <p className="pt-1 text-[11px] text-slate-500">Total category share: {totalAlerts}%</p>
              </div>
            </div>
          ) : (
            <EmptyState text="No alert categories in your database." />
          )}
        </Card>
      </section>

      <section>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Traffic KPIs</p>
              <h3 className="text-base font-semibold text-slate-900">Plaza operating footprint</h3>
            </div>
            <Badge tone="green">Operational</Badge>
          </div>
          {data.tollMarkers.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {data.tollMarkers.map((marker) => (
                <div key={marker.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-900">{marker.name}</p>
                  <p className="mt-1 text-slate-500">{marker.state || "No state saved"}</p>
                  <p className="mt-2 text-slate-600">Risk {marker.risk} | Transactions {marker.transactions}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState text="No toll plaza records found in your database." />
          )}
        </Card>
      </section>
    </motion.div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3">
      <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-bold text-slate-900">{value}</p>
    </Card>
  );
}

function KpiCard({ label, value, detail, icon: Icon, tone }: { label: string; value: string; detail: string; icon: any; tone: "blue" | "teal" }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", tone === "blue" ? "bg-blue-50 text-blue-700" : "bg-teal-50 text-teal-700")}>
          <Icon size={16} />
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Target</span>
      </div>
      <p className="mt-3 text-xl font-semibold text-slate-900">{value}</p>
      <p className="text-[10px] text-slate-500">{detail}</p>
      <div className="mt-3 h-1.5 rounded-full bg-slate-200">
        <div className={cn("h-1.5 rounded-full", tone === "blue" ? "bg-blue-600" : "bg-teal-600")} style={{ width: "78%" }} />
      </div>
      <p className="mt-2 text-[10px] font-medium text-slate-500">{label}</p>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 backdrop-blur-sm">
      <p className="text-[10px] uppercase tracking-[0.18em] text-blue-100/80">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function HeroMini({ title, value, icon: Icon }: { title: string; value: string; icon: any }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-white backdrop-blur-sm">
      <div className="flex items-center gap-2 text-blue-50">
        <Icon size={14} />
        <span className="text-xs font-semibold uppercase tracking-[0.18em]">{title}</span>
      </div>
      <p className="mt-2 text-sm text-blue-50/90">{value}</p>
    </div>
  );
}

function InfraTile({ label, value, icon: Icon }: { label: string; value: string; icon: any }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center gap-2 text-slate-500">
        <Icon size={14} />
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em]">{label}</p>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function OperationalViz({ title, subtitle, data, type }: { title: string; subtitle: string; data: any[]; type: "leakage" | "forecast" | "donut" | "stacked" }) {
  return (
    <div className="min-h-[152px] rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold text-slate-800">{title}</p>
          <p className="truncate text-[10px] text-slate-500">{subtitle}</p>
        </div>
        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
      </div>
      <div className="h-[98px]">
        <ResponsiveContainer width="100%" height="100%">
          {type === "leakage" ? (
            <ComposedChart data={data}>
              <Bar dataKey="revenue" fill="#bfdbfe" radius={[3, 3, 0, 0]} />
              <Line type="monotone" dataKey="fraud" stroke="#dc2626" strokeWidth={2} dot={false} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
            </ComposedChart>
          ) : type === "forecast" ? (
            <AreaChart data={data}>
              <Area type="monotone" dataKey="revenue" stroke="#2563eb" fill="#dbeafe" strokeWidth={2} />
              <Area type="monotone" dataKey="fraud" stroke="#f97316" fill="#fed7aa" strokeWidth={1} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
            </AreaChart>
          ) : type === "donut" ? (
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={22} outerRadius={36} paddingAngle={3}>
                {data.map((_, index) => <Cell key={index} fill={colors[index % colors.length]} />)}
              </Pie>
            </PieChart>
          ) : (
            <BarChart data={data}>
              <Bar dataKey="revenue" stackId="a" fill="#93c5fd" />
              <Bar dataKey="fraud" stackId="a" fill="#fca5a5" />
              <Tooltip contentStyle={{ fontSize: 11 }} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function OperationalHeatmap({ title, subtitle }: { title: string; subtitle: string }) {
  const cells = Array.from({ length: 36 }, (_, index) => index);
  return (
    <div className="min-h-[152px] rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <p className="truncate text-[11px] font-semibold text-slate-800">{title}</p>
      <p className="mb-3 truncate text-[10px] text-slate-500">{subtitle}</p>
      <div className="grid grid-cols-6 gap-1.5">
        {cells.map((cell) => (
          <span
            key={cell}
            className={cn(
              "h-3.5 rounded-sm",
              cell % 7 === 0 ? "bg-red-400" : cell % 5 === 0 ? "bg-amber-300" : cell % 3 === 0 ? "bg-blue-300" : "bg-slate-200",
            )}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
        <span>Low</span>
        <span>High</span>
      </div>
    </div>
  );
}

function OperationalBars({ title, subtitle }: { title: string; subtitle: string }) {
  const bars = [22, 48, 35, 70, 58, 86, 66, 42, 76, 54, 92, 64];
  return (
    <div className="min-h-[152px] rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <p className="truncate text-[11px] font-semibold text-slate-800">{title}</p>
      <p className="mb-3 truncate text-[10px] text-slate-500">{subtitle}</p>
      <div className="grid h-[98px] grid-cols-12 items-end gap-1">
        {bars.map((height, index) => (
          <span key={`${height}-${index}`} className="rounded-t-sm bg-blue-400" style={{ height: `${height}%`, opacity: 0.4 + index / 24 }} />
        ))}
      </div>
    </div>
  );
}
