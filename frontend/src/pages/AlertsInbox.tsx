import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BadgeAlert,
  BarChart3,
  Bell,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  Eye,
  FileText,
  Filter,
  Fingerprint,
  Flame,
  MapPinned,
  Radar,
  Route,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SquareActivity,
  Truck,
  UserRoundCog,
  Video,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useMemo, useState } from "react";
import { fetchAlerts } from "../services/api";
import { useAlertWebSocket } from "../hooks/useAlertWebSocket";
import { AlertRowActions } from "../components/alerts/AlertRowActions";
import { QuickActionsHost } from "../components/alerts/QuickActionsHost";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { cn } from "../components/ui/utils";
import type { AlertRecord } from "../types";

const severityOrder = ["Critical", "High", "Medium", "Low", "Warning", "Info"] as const;

const severityTheme: Record<string, { ring: string; glow: string; accent: string; tone: "red" | "amber" | "blue" | "green" | "purple" | "slate" }> = {
  Critical: { ring: "border-red-400/60", glow: "shadow-[0_0_0_1px_rgba(239,68,68,0.22),0_24px_60px_rgba(239,68,68,0.12)]", accent: "from-red-500 to-rose-500", tone: "red" },
  High: { ring: "border-orange-400/60", glow: "shadow-[0_0_0_1px_rgba(249,115,22,0.2),0_20px_50px_rgba(249,115,22,0.1)]", accent: "from-orange-500 to-amber-500", tone: "amber" },
  Medium: { ring: "border-amber-300/70", glow: "shadow-[0_18px_42px_rgba(245,158,11,0.08)]", accent: "from-amber-400 to-yellow-400", tone: "amber" },
  Low: { ring: "border-sky-300/70", glow: "shadow-[0_18px_42px_rgba(59,130,246,0.08)]", accent: "from-sky-500 to-cyan-500", tone: "blue" },
  Warning: { ring: "border-orange-300/70", glow: "shadow-[0_18px_42px_rgba(245,158,11,0.08)]", accent: "from-orange-500 to-amber-400", tone: "amber" },
  Info: { ring: "border-slate-300/70", glow: "shadow-[0_18px_42px_rgba(15,23,42,0.08)]", accent: "from-slate-500 to-slate-400", tone: "slate" },
};

const plateSet = ["DL 12 AB 2048", "UP 14 CT 9181", "HR 26 DX 4407", "RJ 14 RF 7781", "MH 12 KM 1109", "PB 10 FH 6092"];
const plazaSet = ["Kherki Daula", "Badarpur", "Chandni Chowk", "Sirhind", "Dhaula Kuan", "Rajokri"];
const cameraSet = ["CAM-04 Northbound", "CAM-11 Gantry", "CAM-09 Exit OCR", "CAM-02 Lane 07", "CAM-15 FASTag Check", "CAM-21 Overhead"];
const vehicleTypes = ["SUV", "Sedan", "Truck", "Bus", "Van"];

const vehicleImages: Record<string, string> = {
  SUV: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRTb3o381hZ9dNdiAKoJnI2Zv3waIvXm61asM4L3jfoMg&s=10",
  Sedan: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSig_GAfFMQ9ZsstaXVHUgko9dm2dft_Sw9OMk6AaLlqw&s=10",
  Truck: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRqhtZVZHiLQyeNxRHAezmfgWixvK_6xp3Nks-SbCKZoA&s=10",
  Bus: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSRP0CpEZak7jZXy-ipv0W7T1U36JTLkXU6xTCJSKhVrQ&s=10",
  Van: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ5Vujc7vhRGpR6xYMUc628phPaYxzxkCYdIS1gF0lflw&s=10",
};

const getStableValue = (str: string, modulo: number): number => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % modulo;
};

const getVehicleTypeFromPlate = (plate: string): string => {
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return vehicleTypes[getStableValue(cleanPlate, vehicleTypes.length)];
};

export function AlertsInbox() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [query, setQuery] = useState("");
  const [confidence, setConfidence] = useState(0);

  useAlertWebSocket();

  const { data = [], isLoading, error } = useQuery({
    queryKey: ["alerts", severityFilter, statusFilter],
    queryFn: () =>
      fetchAlerts({
        severity: severityFilter || undefined,
        status: statusFilter || undefined,
        limit: 120,
      }),
  });

  const normalized = useMemo(() => {
    return data.map((item, index) => {
      const severity = item.severity ?? "Info";
      const status = item.status ?? "New";
      const alertId = item.alert_id ?? `AL-${String(index + 1).padStart(4, "0")}`;
      const vehicle = item.vehicle ?? plateSet[index % plateSet.length];
      const score = Math.min(99, Math.max(42, item.ai_confidence ?? (82 + getStableValue(vehicle, 17))));
      const plaza = item.plaza ?? plazaSet[index % plazaSet.length];
      const camera = item.camera ?? cameraSet[index % cameraSet.length];
      const type = item.type ?? item.title ?? "Fraud Detection";
      const lane = item.lane ?? `Lane ${String((index % 7) + 1).padStart(2, "0")}`;
      const time = item.time ?? item.created_at ?? "Just now";
      return {
        ...item,
        alertId,
        severity,
        status,
        score,
        vehicle,
        plaza,
        camera,
        type,
        lane,
        time,
        vehicle_type: item.vehicle_type ?? getVehicleTypeFromPlate(vehicle),
      };
    });
  }, [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return normalized.filter((item) => {
      if (vehicleFilter && item.vehicle_type !== vehicleFilter) return false;
      if (!q) return true;
      return [item.alertId, item.vehicle, item.plaza, item.camera, item.type, item.status, item.lane, item.vehicle_type]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [normalized, query, vehicleFilter]);

  const selected = filtered.find((item) => item.alertId === selectedId) ?? filtered[0] ?? null;

  const metrics = useMemo(() => {
    const critical = normalized.filter((item) => item.severity === "Critical").length;
    const high = normalized.filter((item) => item.severity === "High").length;
    const resolved = normalized.filter((item) => /resolved/i.test(item.status ?? "")).length;
    const falsePositives = normalized.filter((item) => /false positive/i.test(item.status ?? "")).length;
    const avg = normalized.length ? Math.round(normalized.reduce((sum, item) => sum + item.score, 0) / normalized.length) : 0;
    const avgResponse = normalized.length ? "2.8m" : "—";
    return { critical, high, resolved, falsePositives, avg, avgResponse };
  }, [normalized]);

  const timeline = useMemo(
    () => [
      "Vehicle entered toll corridor",
      "OCR completed with confidence check",
      "FASTag verification requested",
      "Blacklist match executed",
      "Fraud signature confirmed",
      "Alert generated",
      "Operator assigned",
      "Case created",
    ],
    [],
  );

  const selectedTheme = severityTheme[selected?.severity ?? "Info"] ?? severityTheme.Info;
  const aiInsights = selected
    ? [
        { label: "AI Fraud Score", value: `${selected.score}%` },
        { label: "Risk Level", value: selected.severity },
        { label: "Confidence", value: `${selected.score}%` },
        { label: "Pattern Match", value: "High" },
        { label: "Duplicate Vehicle", value: "11%" },
        { label: "FASTag Risk", value: "Elevated" },
        { label: "Blacklist Match", value: "Confirmed" },
        { label: "OCR Quality", value: "Strong" },
      ]
    : [];

  if (error) return <div className="text-sm text-red-600">Alerts API is not available.</div>;

  return (
    <>
      <QuickActionsHost />
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: "easeOut" }} className="relative space-y-5 pb-6">
        <BackgroundGlows />

        <Card className="overflow-hidden border-slate-200/80 bg-white/82 p-0 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          <div className="relative border-b border-slate-200/70 px-5 py-5 md:px-6">
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(37,99,235,0.06),rgba(124,58,237,0.03),transparent)]" />
            <div className="relative grid gap-5 xl:grid-cols-[1.35fr_0.9fr]">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="blue" className="gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_0_6px_rgba(37,99,235,0.12)]" />
                    Live Status
                  </Badge>
                  <Badge tone="purple" className="gap-1.5">
                    <Radar size={12} />
                    Mission Control
                  </Badge>
                  <Badge tone="green" className="gap-1.5">
                    <Video size={12} />
                    WebSocket Connected
                  </Badge>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">AI Security Operations Center</p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">Real-Time Fraud Intelligence</h1>
                  <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 md:text-[15px]">
                    Live investigation workspace for toll fraud detection, vehicle tracking, OCR verification, and operator decisioning across monitored plazas.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <HeroStat label="Today Alerts" value={String(normalized.length)} icon={Bell} />
                  <HeroStat label="Critical Alerts" value={String(metrics.critical)} icon={Flame} tone="red" />
                  <HeroStat label="Resolved" value={String(metrics.resolved)} icon={CheckCircle2} tone="green" />
                  <HeroStat label="Avg Response" value={metrics.avgResponse} icon={Activity} tone="blue" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <MiniSurface title="Operator Pulse" value="24 active analysts" hint="3 escalation queues" icon={UserRoundCog} />
                <MiniSurface title="Inference Pipeline" value="98.4% uptime" hint="YOLO + OpenCV + OCR live" icon={Sparkles} />
                <MiniSurface title="Case Throughput" value="41 open cases" hint="7 awaiting assignment" icon={ClipboardCheck} />
                <MiniSurface title="Latency Budget" value="187 ms" hint="WebSocket to UI render" icon={SquareActivity} />
              </div>
            </div>
          </div>
        </Card>

        <div className="w-full">
          <div className="space-y-5">
            <Card className="border-slate-200/80 bg-white/85 p-4 shadow-[0_14px_50px_rgba(15,23,42,0.06)] backdrop-blur">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Live Alert Stream</p>
                  <h2 className="mt-1 text-base font-semibold text-slate-950">Incoming detections</h2>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_0_6px_rgba(34,197,94,0.12)]" />
                  <span>Streaming</span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <Search size={14} className="text-slate-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search vehicle, plate, plaza, camera, lane, alert id"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                  aria-label="Search alerts"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {severityOrder.map((item) => (
                  <FilterChip
                    key={item}
                    label={item}
                    active={!severityFilter ? item === "Critical" : severityFilter === item}
                    onClick={() => setSeverityFilter(severityFilter === item ? "" : item)}
                    tone={severityTheme[item]?.tone ?? "slate"}
                  />
                ))}
                <FilterChip label="All Status" active={!statusFilter} onClick={() => setStatusFilter("")} tone="slate" />
                <FilterChip label="Acknowledged" active={statusFilter === "Acknowledged"} onClick={() => setStatusFilter("Acknowledged")} tone="blue" />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {vehicleTypes.map((type) => (
                  <FilterChip key={type} label={type} active={vehicleFilter === type} onClick={() => setVehicleFilter(vehicleFilter === type ? "" : type)} tone="purple" />
                ))}
              </div>

              <div className="mt-4 grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                <AnimatePresence initial={false}>
                  {filtered.map((item, index) => {
                    const theme = severityTheme[item.severity] ?? severityTheme.Info;
                    const active = item.alertId === selected?.alertId;
                    return (
                      <motion.button
                        key={item.alertId}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18, delay: Math.min(index * 0.02, 0.2) }}
                        onClick={() => setSelectedId(item.alertId)}
                        className={cn(
                          "group flex flex-col rounded-[24px] border bg-white overflow-hidden text-left transition duration-200 shadow-sm hover:shadow-md",
                          active ? `${theme.ring} ${theme.glow} -translate-y-0.5` : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/90",
                        )}
                      >
                        {/* Image Section */}
                        <div className="relative h-40 w-full overflow-hidden bg-slate-950">
                          <img
                            src={vehicleImages[item.vehicle_type] || vehicleImages.Sedan}
                            alt={item.vehicle_type}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                          
                          {/* Live indicator */}
                          <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-0.5 text-[9px] font-bold text-white backdrop-blur-md">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            LIVE
                          </div>

                          {/* Severity badge */}
                          <div className="absolute right-3 top-3">
                            <Badge tone={theme.tone}>{item.severity}</Badge>
                          </div>

                          {/* Vehicle overlay */}
                          <div className="absolute bottom-3 left-3">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-300">{item.vehicle_type}</p>
                            <p className="text-base font-bold text-white tracking-wide">{item.vehicle}</p>
                          </div>
                        </div>

                        {/* Description content */}
                        <div className="flex-1 p-4 flex flex-col justify-between space-y-3">
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-slate-800 line-clamp-1">{item.type}</p>
                            <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[10px] text-slate-500">
                              <div className="truncate">📹 {item.camera}</div>
                              <div className="truncate">🏢 {item.plaza}</div>
                              <div className="truncate">🛣️ {item.lane}</div>
                              <div className="truncate">🕒 {item.time}</div>
                            </div>
                          </div>

                          {/* Footer details */}
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-full border border-slate-200 bg-[conic-gradient(from_0deg,#2563eb_0_74%,#e2e8f0_74%_100%)] p-0.5">
                                <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[9px] font-bold text-slate-900">
                                  {item.score}%
                                </div>
                              </div>
                              <div>
                                <p className="text-[8px] font-semibold uppercase tracking-wider text-slate-400">AI Score</p>
                                <p className="text-[11px] font-bold text-slate-700">{item.status}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </AnimatePresence>

                {filtered.length === 0 && <div className="rounded-[22px] border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">No alerts match the current filters.</div>}
                {isLoading && <p className="text-xs text-slate-500">Loading alerts...</p>}
              </div>
            </Card>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function BackgroundGlows() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute left-1/2 top-0 h-72 w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,_rgba(37,99,235,0.16)_0%,_rgba(37,99,235,0.02)_35%,_transparent_72%)] blur-3xl" />
      <div className="absolute right-[-8rem] top-28 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(124,58,237,0.12)_0%,_transparent_72%)] blur-3xl" />
      <div className="absolute left-[-7rem] top-64 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(34,197,94,0.08)_0%,_transparent_72%)] blur-3xl" />
    </div>
  );
}

function HeroStat({ label, value, icon: Icon, tone = "blue" }: { label: string; value: string; icon: typeof Bell; tone?: "red" | "amber" | "blue" | "green" }) {
  const palette = {
    red: "from-red-500/15 to-rose-500/10 text-red-700",
    amber: "from-amber-500/15 to-orange-500/10 text-amber-700",
    blue: "from-blue-500/15 to-cyan-500/10 text-blue-700",
    green: "from-emerald-500/15 to-green-500/10 text-emerald-700",
  };
  return (
    <div className="rounded-[22px] border border-slate-200 bg-gradient-to-br p-3 shadow-[0_10px_30px_rgba(15,23,42,0.04)]" style={{ backgroundImage: "linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,255,255,0.85))" }}>
      <div className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br ${palette[tone]}`}>
        <Icon size={16} />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">{label}</p>
    </div>
  );
}

function MiniSurface({ title, value, hint, icon: Icon }: { title: string; value: string; hint: string; icon: typeof UserRoundCog }) {
  return (
    <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-3 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">{title}</p>
          <p className="mt-2 text-lg font-semibold text-slate-950">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-2.5 text-slate-500">
          <Icon size={16} />
        </div>
      </div>
    </div>
  );
}

function FilterChip({ label, active, onClick, tone }: { label: string; active: boolean; onClick: () => void; tone: "red" | "amber" | "blue" | "green" | "purple" | "slate" }) {
  return (
    <button
      onClick={onClick}
      className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition", active ? "border-slate-900 bg-slate-900 text-white shadow-lg shadow-slate-900/10" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300")}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "red" && "bg-red-500",
          tone === "amber" && "bg-amber-500",
          tone === "blue" && "bg-blue-500",
          tone === "green" && "bg-emerald-500",
          tone === "purple" && "bg-violet-500",
          tone === "slate" && "bg-slate-400",
        )}
      />
      {label}
    </button>
  );
}

function SectionHeader({ title, subtitle, icon: Icon }: { title: string; subtitle: string; icon: typeof Search }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">{title}</p>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2 text-slate-500">
        <Icon size={16} />
      </div>
    </div>
  );
}

function MiniPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/8 px-3 py-2 text-white backdrop-blur">
      <p className="text-[10px] uppercase tracking-[0.22em] text-slate-300">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}

function InvestigationTile({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Fingerprint }) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">{label}</p>
        <Icon size={14} className="text-slate-400" />
      </div>
      <p className="mt-2 truncate text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function SignalTile({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Sparkles }) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2 text-slate-500">
        <span className="text-[10px] font-semibold uppercase tracking-[0.22em]">{label}</span>
        <Icon size={14} />
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function EvidenceTile({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Eye }) {
  return (
    <div className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-slate-50 px-3 py-3">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">{label}</p>
        <p className="mt-1 text-sm font-semibold text-slate-900">{value}</p>
      </div>
      <Icon size={16} className="text-slate-400" />
    </div>
  );
}

function TimelineStep({ label, active, index }: { label: string; active: boolean; index: number }) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className={cn("mt-0.5 h-3 w-3 rounded-full", active ? "bg-blue-500 shadow-[0_0_0_6px_rgba(37,99,235,0.12)]" : "bg-slate-300")} />
        {index !== 7 && <div className={cn("h-8 w-px bg-gradient-to-b", active ? "from-blue-400 to-slate-200" : "from-slate-200 to-slate-100")} />}
      </div>
      <div className="pb-4">
        <p className={cn("text-sm font-medium", active ? "text-slate-900" : "text-slate-500")}>{label}</p>
      </div>
    </div>
  );
}

function InsightRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function ActionTile({ label, icon: Icon }: { label: string; icon: typeof UserRoundCog }) {
  return (
    <button className="group rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_28px_rgba(37,99,235,0.08)]">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-900">{label}</span>
        <Icon size={15} className="text-slate-400 transition group-hover:text-blue-600" />
      </div>
    </button>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-slate-50 px-3 py-3">
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{label}</span>
      <span className="text-sm font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function ChartCard({ title, accent }: { title: string; accent: "red" | "blue" | "purple" }) {
  const bars = accent === "red" ? [28, 44, 62, 76, 52, 88] : accent === "blue" ? [46, 56, 38, 72, 66, 90] : [18, 34, 48, 62, 54, 74];
  const gradient = accent === "red" ? "from-red-500 to-orange-400" : accent === "blue" ? "from-blue-500 to-cyan-400" : "from-violet-500 to-fuchsia-400";
  return (
    <div className="rounded-[22px] border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{title}</p>
        <BarChart3 size={14} className="text-slate-400" />
      </div>
      <div className="mt-3 flex h-20 items-end gap-1.5">
        {bars.map((height, index) => (
          <div key={index} className="flex-1 rounded-t-xl bg-slate-100">
            <div className={cn("rounded-t-xl bg-gradient-to-t", gradient)} style={{ height: `${height}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function HealthRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-[18px] border border-slate-200 bg-slate-50 px-3 py-3">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-sm font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-[18px] border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-300">
        {options.map((option) => (
          <option key={option || "all"} value={option}>
            {option || `All ${label}`}
          </option>
        ))}
      </select>
    </label>
  );
}

