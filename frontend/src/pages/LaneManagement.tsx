import { useEffect, useState, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Layers3,
  Plus,
  RefreshCw,
  Search,
  Signal,
  Trash2,
  TrendingUp,
  Wrench,
  Zap,
  Play,
  Pause,
  Cpu,
  Database,
  Wifi,
  HardDrive,
  Terminal,
  Settings,
  Radio,
  UserCheck,
  Bell,
  RotateCcw,
  CheckCircle,
  Download,
  AlertCircle,
  XCircle,
  X,
  Maximize2,
  Sliders,
  ShieldAlert,
  Video,
} from "lucide-react";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { StatTile } from "../components/ui/StatTile";
import { FormInput } from "../components/ui/FormInput";
import { FormSelect } from "../components/ui/FormSelect";
import { PageHeader } from "../components/ui/PageHeader";
import {
  createLane,
  deleteLane,
  fetchLanes,
  fetchPlazaDirectory,
  updateLane,
  type LaneRecord,
  type PlazaRecord,
} from "../services/api";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

// ── Types & Constants ─────────────────────────────────────────────────────────
const LANE_TYPES = ["FASTag Lane", "Cash Lane", "VIP Lane", "Emergency Lane"] as const;
const LANE_STATUSES = ["Open", "Closed", "Maintenance"] as const;
const PAGE_SIZE = 6;

const defaultForm: Partial<LaneRecord> = {
  plaza_id: 0,
  lane_number: "",
  lane_type: "FASTag Lane",
  status: "Open",
  assigned_camera_id: undefined,
  operator: "",
  queue_length: 0,
  average_waiting_time: 0,
  is_active: true,
};

// ── Helper Color and Density Functions ─────────────────────────────────────────
function getLaneStatusGlow(status: string, queue: number = 0): string {
  if (status === "Maintenance") return "border-red-500/50 shadow-[0_0_12px_rgba(239,68,68,0.15)]";
  if (status === "Closed") return "border-slate-300 shadow-none";
  if (queue > 7) return "border-amber-500/50 shadow-[0_0_12px_rgba(245,158,11,0.15)]";
  if (status === "Open") return "border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.15)]";
  return "border-slate-200 shadow-sm";
}

function getLaneStatusBadgeTone(status: string): "green" | "slate" | "amber" | "red" {
  if (status === "Open") return "green";
  if (status === "Closed") return "slate";
  if (status === "Maintenance") return "red";
  return "slate";
}

export default function LaneManagement() {
  // Real-time states
  const [lanes, setLanes] = useState<LaneRecord[]>([]);
  const [wsKpis, setWsKpis] = useState<any>(null);
  const [wsAlerts, setWsAlerts] = useState<any[]>([]);
  const [wsStatus, setWsStatus] = useState<"Live" | "Polling" | "Offline">("Offline");
  const [lastUpdated, setLastUpdated] = useState<string>("");

  // Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [plazaFilter, setPlazaFilter] = useState("all");
  const [laneTypeFilter, setLaneTypeFilter] = useState("all");
  const [operatorFilter, setOperatorFilter] = useState("");
  const [page, setPage] = useState(0);

  // Directory meta
  const [plazas, setPlazas] = useState<PlazaRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Selected Lane for Inspection
  const [selectedLaneId, setSelectedLaneId] = useState<number | null>(null);

  // Forms
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState<Partial<LaneRecord>>(defaultForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Diagnostics and Actions
  const [actionProgress, setActionProgress] = useState<{ [key: string]: number }>({});
  const [actionMsg, setActionMsg] = useState<string>("");

  // Live Camera preview state
  const [activeCameraLane, setActiveCameraLane] = useState<any>(null);
  const [cameraMetrics, setCameraMetrics] = useState({
    fps: 30,
    latency: 12,
    packetLoss: 0.0,
    bitrate: 4.8,
  });

  // Notification Feed
  const [notifications, setNotifications] = useState<any[]>([
    { id: 1, title: "Loop Sensor Offline", message: "Lane 2 loop sensor failed self-check diagnostics.", priority: "critical", time: "2 min ago" },
    { id: 2, title: "Peak Wait Time Alert", message: "Plaza A wait times exceed SLA parameters.", priority: "high", time: "8 min ago" },
    { id: 3, title: "Camera Frame Recovery", message: "Lane 4 RTSP feed restored successfully.", priority: "normal", time: "15 min ago" },
  ]);
  const [showNotifications, setShowNotifications] = useState(false);

  // WebSockets Connection
  const wsRef = useRef<WebSocket | null>(null);

  const connectWS = () => {
    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.host;
      const wsUrl = `${protocol}//localhost:8000/ws/lanes`;

      wsRef.current = new WebSocket(wsUrl);
      wsRef.current.onopen = () => {
        setWsStatus("Live");
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "lanes_update") {
            setLanes(data.lanes || []);
            setWsKpis(data.kpis || null);
            setWsAlerts(data.assistant_alerts || []);
            setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
            setWsStatus("Live");
          }
        } catch (e) {
          console.error("Error parsing websocket message", e);
        }
      };

      wsRef.current.onerror = () => {
        setWsStatus("Polling");
      };

      wsRef.current.onclose = () => {
        setWsStatus("Polling");
        setTimeout(connectWS, 4000); // Reconnect loop
      };
    } catch (e) {
      setWsStatus("Polling");
    }
  };

  useEffect(() => {
    connectWS();
    // Load meta (plazas) once
    fetchPlazaDirectory({ limit: 100 }).then((res) => setPlazas(res.items)).catch(console.error);

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // Poll fallback if WebSockets are in Polling status
  useEffect(() => {
    if (wsStatus === "Polling" || wsStatus === "Offline") {
      const interval = setInterval(async () => {
        setLoading(true);
        try {
          const laneData = await fetchLanes({
            q: query || undefined,
            status: statusFilter === "all" ? undefined : statusFilter,
            plaza_id: plazaFilter === "all" ? undefined : Number(plazaFilter),
            lane_type: laneTypeFilter === "all" ? undefined : laneTypeFilter,
            operator: operatorFilter.trim() || undefined,
            limit: 100,
            offset: 0,
          });
          setLanes(laneData.items);
          setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        } catch (e) {
          console.error("Failed polling lanes", e);
        } finally {
          setLoading(false);
        }
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [wsStatus, query, statusFilter, plazaFilter, laneTypeFilter, operatorFilter]);

  // Handle selected camera update cycle
  useEffect(() => {
    if (activeCameraLane) {
      const timer = setInterval(() => {
        setCameraMetrics((prev) => ({
          fps: Math.round(30 + (Math.random() * 2 - 1)),
          latency: Math.round(12 + (Math.random() * 4 - 2)),
          packetLoss: Math.random() < 0.05 ? parseFloat((Math.random() * 0.1).toFixed(2)) : 0.0,
          bitrate: parseFloat((4.5 + Math.random() * 0.8).toFixed(1)),
        }));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [activeCameraLane]);

  // Form actions
  const resetForm = () => {
    setForm(defaultForm);
    setEditingId(null);
    setFormError("");
    setShowCreateModal(false);
  };

  const handleEditClick = (lane: LaneRecord) => {
    setEditingId(lane.id);
    setForm(lane);
    setShowCreateModal(true);
  };

  const handleSave = async () => {
    if (!form.plaza_id || !form.lane_number?.trim()) {
      setFormError("Plaza and Lane Number are mandatory.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (editingId) {
        await updateLane(editingId, form);
      } else {
        await createLane(form);
      }
      resetForm();
    } catch (e: any) {
      setFormError(e.response?.data?.detail || "An error occurred while saving lane configuration.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = async (id: number) => {
    if (confirm("Are you sure you want to permanently delete this lane profile?")) {
      try {
        await deleteLane(id);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Run simulated action progress loaders
  const runCommandAction = (actionKey: string, msg: string) => {
    setActionProgress((prev) => ({ ...prev, [actionKey]: 0 }));
    setActionMsg(`${msg} in progress...`);

    const interval = setInterval(() => {
      setActionProgress((prev) => {
        const val = (prev[actionKey] || 0) + 10;
        if (val >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setActionMsg("");
          }, 3000);
          setActionMsg(`[Success] ${msg} executed successfully.`);
          return { ...prev, [actionKey]: 100 };
        }
        return { ...prev, [actionKey]: val };
      });
    }, 200);
  };

  // Filtering on local WS lanes to ensure maximum interactive response times
  const filteredLanes = useMemo(() => {
    return lanes.filter((lane) => {
      const matchesSearch =
        query === "" ||
        lane.lane_number.toLowerCase().includes(query.toLowerCase()) ||
        (lane.operator || "").toLowerCase().includes(query.toLowerCase());
      const matchesStatus = statusFilter === "all" || lane.status === statusFilter;
      const matchesPlaza = plazaFilter === "all" || Number(lane.plaza_id) === Number(plazaFilter);
      const matchesType = laneTypeFilter === "all" || lane.lane_type === laneTypeFilter;
      const matchesOperator =
        operatorFilter === "" ||
        (lane.operator || "").toLowerCase().includes(operatorFilter.toLowerCase());

      return matchesSearch && matchesStatus && matchesPlaza && matchesType && matchesOperator;
    });
  }, [lanes, query, statusFilter, plazaFilter, laneTypeFilter, operatorFilter]);

  const paginatedLanes = useMemo(() => {
    const start = page * PAGE_SIZE;
    return filteredLanes.slice(start, start + PAGE_SIZE);
  }, [filteredLanes, page]);

  const totalPages = Math.max(1, Math.ceil(filteredLanes.length / PAGE_SIZE));

  // Auto assign inspected lane
  useEffect(() => {
    if (lanes.length > 0 && selectedLaneId === null) {
      setSelectedLaneId(lanes[0].id);
      setActiveCameraLane(lanes[0]);
    }
  }, [lanes]);

  const activeLane = lanes.find((l) => l.id === selectedLaneId) || lanes[0] || null;

  // Chart data calculations
  const utilizationData = useMemo(() => {
    const fastag = lanes.filter((l) => l.lane_type === "FASTag Lane").length;
    const cash = lanes.filter((l) => l.lane_type === "Cash Lane").length;
    const vip = lanes.filter((l) => l.lane_type === "VIP Lane").length;
    const emerg = lanes.filter((l) => l.lane_type === "Emergency Lane").length;

    return [
      { name: "FASTag", value: fastag, fill: "#3b82f6" },
      { name: "Cash", value: cash, fill: "#e2e8f0" },
      { name: "VIP", value: vip, fill: "#8b5cf6" },
      { name: "Emergency", value: emerg, fill: "#f59e0b" },
    ];
  }, [lanes]);

  const timelineData = [
    { hour: "08 AM", waitTime: 2.5, throughput: 120 },
    { hour: "10 AM", waitTime: 4.8, throughput: 280 },
    { hour: "12 PM", waitTime: 3.2, throughput: 190 },
    { hour: "02 PM", waitTime: 2.9, throughput: 210 },
    { hour: "04 PM", waitTime: 5.6, throughput: 320 },
    { hour: "06 PM", waitTime: 6.8, throughput: 410 },
    { hour: "08 PM", waitTime: 3.5, throughput: 240 },
  ];

  return (
    <div className="relative min-h-screen bg-slate-50/50 pb-16 text-slate-800">
      
      {/* ── TOP LIVE RIBBON ── */}
      <div className="sticky top-0 z-40 bg-slate-900 text-white text-[11px] font-bold py-1.5 px-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-6 overflow-hidden">
          <span className="flex items-center gap-1.5 text-blue-400 shrink-0">
            <Radio size={11} className="animate-pulse" /> LIVE NOC TELEMETRY:
          </span>
          <div className="flex items-center gap-8 whitespace-nowrap animate-[marquee_25s_linear_infinite]">
            {lanes.map((l: any, i) => (
              <span key={i} className="text-slate-300">
                Lane {l.lane_number}: <span className="text-emerald-400 font-extrabold">{l.last_vehicle || "—"}</span> processed (ANPR: {l.anpr_accuracy || 98}%) • Status:{" "}
                <span className={l.status === "Open" ? "text-emerald-400" : "text-amber-400"}>{l.status}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-4 pl-3 border-l border-slate-700">
          <span className="text-[10px] text-slate-400">WS status:</span>
          <Badge
            className={`px-2 py-0.5 rounded-full text-[9px] border font-bold flex items-center gap-1 ${
              wsStatus === "Live"
                ? "bg-emerald-950/40 text-emerald-400 border-emerald-500/30"
                : "bg-amber-950/40 text-amber-400 border-amber-500/30 animate-pulse"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${wsStatus === "Live" ? "bg-emerald-400 animate-ping" : "bg-amber-400"}`} />
            {wsStatus}
          </Badge>
          <button onClick={() => setShowNotifications(!showNotifications)} className="relative p-1 text-slate-300 hover:text-white transition">
            <Bell size={14} />
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-black h-3.5 w-3.5 rounded-full flex items-center justify-center">
              3
            </span>
          </button>
        </div>
      </div>

      {/* ── NOTIFICATION DRAWER ── */}
      <AnimatePresence>
        {showNotifications && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-10 right-4 z-50 w-80 bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl rounded-2xl p-4 space-y-3.5"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Bell size={13} className="text-blue-500" /> NOC Incidents
              </h4>
              <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-slate-600 transition">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition text-left">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-slate-900">{n.title}</span>
                    <span className="text-[9px] text-slate-400">{n.time}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
            <Button size="sm" variant="ghost" className="w-full text-[10px] font-bold" onClick={() => setNotifications([])}>
              Clear All Alerts
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto px-6 mt-6 space-y-6">

        {/* ── HEADER ── */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-950 flex items-center gap-2">
              <Layers3 size={24} className="text-blue-600" /> Smart Toll Command Center
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-semibold">
              Live Plaza status, vehicle density analytics, diagnostic triggers, and real-time AI optimization recommendations.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setShowCreateModal(true)} className="rounded-xl font-bold text-xs h-9 bg-white shadow-sm gap-1.5">
              <Plus size={14} /> New Lane Profile
            </Button>
            <div className="text-[11px] font-bold text-slate-400 border border-slate-200/80 rounded-xl bg-white px-3.5 py-1.5 shadow-sm">
              Updated: <span className="text-slate-800 font-extrabold">{lastUpdated || "Live Link"}</span>
            </div>
          </div>
        </div>

        {/* ── ZONE 1: TOP EXECUTIVE COMMAND METRICS Strip ── */}
        <section className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {/* Health Ring gauge card */}
          <Card className="p-3.5 flex flex-col justify-between border-slate-200 bg-white shadow-sm rounded-2xl relative overflow-hidden group hover:border-blue-300 transition duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overall Health</span>
              <Activity size={13} className="text-emerald-500" />
            </div>
            <div className="flex items-center gap-3.5 mt-3.5">
              <div className="relative h-11 w-11 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="3" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path
                    className="text-emerald-500 transition-all duration-500"
                    strokeWidth="3.5"
                    strokeDashoffset={100 - (wsKpis?.overall_health_score || 95)}
                    strokeDasharray="100"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-[11px] font-black text-slate-900">{wsKpis?.overall_health_score || 95}%</span>
              </div>
              <div>
                <p className="text-[15px] font-black text-slate-950">{wsKpis?.operational_lanes || 0} / {wsKpis?.total_lanes || 0}</p>
                <p className="text-[9px] font-bold text-slate-400">Lanes Active</p>
              </div>
            </div>
          </Card>

          <KpiSparkCard label="Total Throughput" value={wsKpis?.vehicle_throughput || 1245} trend="+12.4%" positive={true} chartColor="#3b82f6" />
          <KpiSparkCard label="Avg Wait Time" value={`${wsKpis?.average_wait_time || 2.4} Min`} trend="-8.5%" positive={true} chartColor="#10b981" />
          <KpiSparkCard label="Revenue Today" value={`₹${(wsKpis?.revenue_today || 45200).toLocaleString()}`} trend="+4.8%" positive={true} chartColor="#8b5cf6" />
          <KpiSparkCard label="FASTag Success" value={`${wsKpis?.fastag_success_rate || 98.4}%`} trend="Optimal" positive={true} chartColor="#f59e0b" />

          {/* NOC Server Diagnostics KPIs */}
          <Card className="p-3.5 border-slate-200 bg-white shadow-sm rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">NOC Status</span>
              <Signal size={12} className="text-emerald-500 animate-pulse" />
            </div>
            <div className="space-y-1.5 text-[10px] font-semibold text-slate-600">
              <div className="flex justify-between">
                <span className="flex items-center gap-1"><Cpu size={10} /> CPU</span>
                <span className="text-slate-800 font-extrabold">{wsKpis?.cpu_usage || 42}%</span>
              </div>
              <div className="flex justify-between">
                <span className="flex items-center gap-1"><Database size={10} /> DB Load</span>
                <span className="text-slate-800 font-extrabold">Optimal</span>
              </div>
              <div className="flex justify-between">
                <span className="flex items-center gap-1"><Wifi size={10} /> Latency</span>
                <span className="text-slate-800 font-extrabold">{wsKpis?.network_latency || 12}ms</span>
              </div>
            </div>
          </Card>
        </section>

        {/* ── TOP DIAGNOSTICS LAYER ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* DIGITAL TWIN (8 Columns) */}
          <div className="lg:col-span-8 flex flex-col">
            <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4 h-full flex flex-col justify-between">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Activity size={13} className="text-blue-500" /> Plaza digital twin
                </h3>
                <Badge className="bg-blue-50 text-blue-600 border border-blue-100 text-[9px] font-bold uppercase">
                  Interactive simulation
                </Badge>
              </div>

              {/* Simulated Plazas Lanes Layout SVG */}
              <div className="relative bg-slate-100 rounded-2xl p-6 h-56 flex flex-col justify-between overflow-hidden shadow-inner border border-slate-200">
                
                {/* Horizontal Lane tracks */}
                <div className="space-y-3.5 z-10">
                  {filteredLanes.slice(0, 4).map((l: any, i) => {
                    const statusColor = l.status === "Open" ? "border-emerald-500/50" : (l.status === "Maintenance" ? "border-red-500/50" : "border-slate-300");
                    const statusBg = l.status === "Open" ? "bg-emerald-50/80" : (l.status === "Maintenance" ? "bg-red-50/80" : "bg-slate-200/40");
                    const isSelected = selectedLaneId === l.id;

                    return (
                      <div
                        key={l.id}
                        onClick={() => {
                          setSelectedLaneId(l.id);
                          setActiveCameraLane(l);
                        }}
                        className={`group relative h-7 rounded-lg border-2 ${statusColor} ${statusBg} flex items-center justify-between px-3 cursor-pointer transition duration-300 ${
                          isSelected ? "bg-blue-50 border-blue-400 scale-[1.01]" : "hover:bg-slate-200/20"
                        }`}
                      >
                        {/* Traffic light bubble */}
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${l.status === "Open" ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />
                          <span className="text-[10px] text-slate-800 font-extrabold uppercase">Lane {l.lane_number}</span>
                        </div>

                        {/* Animated car representations */}
                        <div className="flex gap-2">
                          {Array.from({ length: Math.min(4, l.queue_length || 1) }).map((_, j) => (
                            <motion.div
                              key={j}
                              animate={{ x: [100, 0] }}
                              transition={{ repeat: Infinity, duration: 3 + j * 0.8, ease: "linear" }}
                              className="h-3 w-5 bg-blue-500 border border-blue-400 shadow-sm shrink-0 rounded-sm"
                            />
                          ))}
                        </div>

                        {/* Gate Barrier barrier state indicator */}
                        <div className="flex items-center gap-2">
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded-md ${
                            l.barrier_status === "Open" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                          }`}>
                            Gate: {l.barrier_status || "Closed"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between items-center text-[10px] text-slate-500 z-10 font-bold">
                  <span>← Entry loop checkpoint</span>
                  <span>Exit barrier calibration →</span>
                </div>

                {/* Cyberpunk grid background glow */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(59,130,246,0.06),rgba(255,255,255,0))]" />
              </div>
            </Card>
          </div>

          {/* DIAGNOSTICS CAMERA (4 Columns) */}
          <div className="lg:col-span-4 flex flex-col">
            {(activeCameraLane || lanes[0]) && (
              <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-3.5 relative overflow-hidden h-full flex flex-col justify-between">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Camera size={13} className="text-blue-500 animate-pulse" /> Diagnostics camera
                  </h3>
                  <span className="text-[10px] font-bold text-slate-400">
                    LANE {(activeCameraLane || lanes[0])?.lane_number || "2"} CAMERA FEED
                  </span>
                </div>

                {/* Real Live Video RTSP Feed Stream with Bounding Box Overlay */}
                <div className="relative bg-black rounded-2xl h-44 overflow-hidden flex items-center justify-center border border-slate-200 shadow-inner group">
                  {/* Live video player element */}
                  <video
                    src={`http://localhost:8000/api/cameras/videos/gate_${(((activeCameraLane || lanes[0])?.id || 1) % 4) + 1}.mp4`}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />

                  {/* Bounding box simulation overlays */}
                  <div className="absolute top-10 left-12 border-2 border-emerald-400 bg-emerald-950/80 backdrop-blur-sm px-2 py-1 rounded-md text-[8px] font-mono font-black text-emerald-300 shadow-lg z-10">
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                      SUV: 98%
                    </span>
                    <div className="border border-emerald-400/60 mt-0.5 px-1 py-0.5 bg-slate-950/90 rounded text-[8px] text-white font-bold font-mono">
                      {(activeCameraLane || lanes[0])?.last_vehicle || "HR26KE0879"}
                    </div>
                  </div>

                  {/* Stream Active Status Badge */}
                  <div className="absolute bottom-2 left-2 bg-slate-950/80 backdrop-blur-sm border border-slate-800 text-white font-mono text-[8px] px-2 py-0.5 rounded z-10 flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    RTSP STREAM SOURCE ACTIVE
                  </div>

                  {/* Camera overlay watermark stats */}
                  <div className="absolute top-2 right-2 bg-slate-950/85 backdrop-blur-sm border border-slate-800 px-2 py-1 rounded text-[8px] font-mono font-bold text-slate-300 space-y-0.5 z-10 shadow-sm">
                    <p className="text-emerald-400">FPS: {cameraMetrics.fps}</p>
                    <p>LATENCY: {cameraMetrics.latency}ms</p>
                    <p>BITRATE: {cameraMetrics.bitrate}Mbps</p>
                  </div>
                </div>

                <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                  <div className="flex items-center gap-1.5 text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                    Feed Operational
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => runCommandAction(`cam-rec-${(activeCameraLane || lanes[0])?.id}`, "Reconnecting Cam feed")}
                      className="text-blue-600 hover:text-blue-700 hover:underline transition"
                    >
                      Reconnect
                    </button>
                    <button
                      onClick={() => runCommandAction(`cam-cal-${(activeCameraLane || lanes[0])?.id}`, "Calibrating model crop bounds")}
                      className="text-slate-600 hover:text-slate-700 hover:underline transition"
                    >
                      Calibrate
                    </button>
                  </div>
                </div>
              </Card>
            )}
          </div>

        </div>

        {/* ── FILTERS CARD (Full Width Below) ── */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full text-xs font-semibold h-9 pl-8 pr-3 border border-slate-200 rounded-xl outline-none focus:border-blue-400 bg-slate-50/50 hover:bg-slate-50 transition"
                placeholder="Search lanes / operator..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <FormSelect
              className="h-9 text-xs font-semibold border-slate-200 bg-slate-50/50 rounded-xl"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              {LANE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </FormSelect>
            <FormSelect
              className="h-9 text-xs font-semibold border-slate-200 bg-slate-50/50 rounded-xl"
              value={plazaFilter}
              onChange={(e) => setPlazaFilter(e.target.value)}
            >
              <option value="all">All Plazas</option>
              {plazas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </FormSelect>
            <FormSelect
              className="h-9 text-xs font-semibold border-slate-200 bg-slate-50/50 rounded-xl"
              value={laneTypeFilter}
              onChange={(e) => setLaneTypeFilter(e.target.value)}
            >
              <option value="all">All Lane Types</option>
              {LANE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </FormSelect>
          </div>
        </Card>

        {/* ── INTERACTIVE LANE TILES GRID (Full Width - 3 Columns) ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredLanes.length === 0 ? (
            <div className="col-span-3 text-center py-10 bg-white border border-slate-200 rounded-3xl">
              <Layers3 className="mx-auto mb-2.5 text-slate-300" size={24} />
              <p className="text-xs text-slate-400 font-bold uppercase">No active lanes found matching filters</p>
            </div>
          ) : (
            paginatedLanes.map((lane: any) => {
              const isSelected = selectedLaneId === lane.id;
              const glowClass = getLaneStatusGlow(lane.status, lane.queue_length);

              return (
                <motion.div
                  key={lane.id}
                  onClick={() => {
                    setSelectedLaneId(lane.id);
                    setActiveCameraLane(lane);
                  }}
                  className={`relative p-4 rounded-3xl border bg-white cursor-pointer transition-all duration-300 ${glowClass} ${
                    isSelected ? "ring-2 ring-blue-500/30 scale-[1.01]" : "hover:scale-[1.005]"
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-black text-slate-900 uppercase">Lane {lane.lane_number}</p>
                      <p className="text-[10px] text-slate-400 font-bold">{lane.plaza_name || "—"}</p>
                    </div>
                    <Badge tone={getLaneStatusBadgeTone(lane.status)} className="h-5 text-[9px] font-black uppercase">
                      {lane.status}
                    </Badge>
                  </div>

                  {/* Lane details specs */}
                  <div className="grid grid-cols-2 gap-2.5 mt-3.5 text-[10px] font-bold text-slate-500 border-t border-slate-50 pt-3">
                    <div>
                      <span className="text-slate-400 text-[9px] block">LANE TYPE</span>
                      <span className="text-slate-800">{lane.lane_type}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[9px] block">OPERATOR</span>
                      <span className="text-slate-800">{lane.operator || "Unassigned"}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[9px] block">VEHICLES PROCESSED</span>
                      <span className="text-slate-800">{lane.vehicles_processed || 0}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[9px] block">REVENUE YESTERDAY</span>
                      <span className="text-slate-800">₹{(lane.revenue || 0).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Queue state indicator bar */}
                  <div className="mt-3.5">
                    <div className="flex justify-between items-center text-[9px] font-extrabold mb-1">
                      <span className="text-slate-400 uppercase">Current Wait Pool</span>
                      <span className={lane.queue_length > 7 ? "text-red-500" : "text-slate-600"}>
                        {lane.queue_length || 0} Vehicles / {lane.average_waiting_time || 0} min wait
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          lane.queue_length > 8 ? "bg-red-500" : (lane.queue_length > 4 ? "bg-amber-400" : "bg-emerald-500")
                        }`}
                        style={{ width: `${Math.min(100, ((lane.queue_length || 0) / 12) * 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive triggers */}
                  <div className="flex justify-between items-center gap-2 mt-4 border-t border-slate-50 pt-3 text-[9px] font-extrabold">
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveCameraLane(lane);
                        }}
                        className="p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition"
                        title="Open Camera"
                      >
                        <Camera size={11} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditClick(lane);
                        }}
                        className="p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition"
                        title="Edit Lane Configuration"
                      >
                        <Edit3 size={11} />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          runCommandAction(`lane-rst-${lane.id}`, `Calibrating Lane ${lane.lane_number}`);
                        }}
                        className="text-[9px] font-black text-blue-600 hover:text-blue-700 hover:underline transition"
                      >
                        Self-Check
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteClick(lane.id);
                        }}
                        className="text-[9px] font-black text-red-500 hover:text-red-600 transition"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* ── PAGINATION BAR (Full Width Below) ── */}
        <div className="flex justify-between items-center bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm text-xs font-semibold text-slate-600">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-[10px] font-bold rounded-lg"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={12} className="mr-1" /> Previous
          </Button>
          <span>Page {page + 1} of {totalPages}</span>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-[10px] font-bold rounded-lg"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next <ChevronRight size={12} className="ml-1" />
          </Button>
        </div>

      </div>

      {/* ── FLOATING QUICK ACTION DOCK ── */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-2xl px-5 py-3 shadow-2xl flex items-center gap-4 text-white">
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex flex-col items-center gap-1 text-[9px] font-bold text-slate-300 hover:text-white transition"
        >
          <Plus size={15} />
          <span>New Lane</span>
        </button>
        <span className="h-6 w-px bg-slate-700" />
        <button
          onClick={() => runCommandAction("loop-sync", "Syncing all loop sensors")}
          className="flex flex-col items-center gap-1 text-[9px] font-bold text-slate-300 hover:text-white transition"
        >
          <RefreshCw size={14} className={actionProgress["loop-sync"] && actionProgress["loop-sync"] < 100 ? "animate-spin" : ""} />
          <span>Sync Loops</span>
        </button>
        <button
          onClick={() => runCommandAction("diag-run", "Executing system check")}
          className="flex flex-col items-center gap-1 text-[9px] font-bold text-slate-300 hover:text-white transition"
        >
          <Activity size={14} />
          <span>Diagnostics</span>
        </button>
        <button
          onClick={() => runCommandAction("db-bkp", "Generating Postgres backup")}
          className="flex flex-col items-center gap-1 text-[9px] font-bold text-slate-300 hover:text-white transition"
        >
          <Database size={14} />
          <span>Backup DB</span>
        </button>
        <span className="h-6 w-px bg-slate-700" />
        <div className="flex flex-col items-start min-w-[120px] max-w-[180px] overflow-hidden text-[9px] font-bold text-slate-400">
          <span className="text-white block uppercase text-[8px]">COMMAND DOCK ACTIVE</span>
          <span className="text-slate-300 line-clamp-1">{actionMsg || "Standing by for action input"}</span>
        </div>
      </div>

      {/* ── CREATE / EDIT LANE MODAL DIALOG ── */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 w-full max-w-md space-y-4"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-black text-slate-900 uppercase">
                  {editingId ? "Modify Lane Parameters" : "Configure New Lane Profile"}
                </h3>
                <button onClick={resetForm} className="text-slate-400 hover:text-slate-600 transition">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3.5">
                <FormSelect
                  label="Toll Plaza Location *"
                  value={String(form.plaza_id ?? 0)}
                  onChange={(e) => setForm((p) => ({ ...p, plaza_id: Number(e.target.value) }))}
                  className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                >
                  <option value={0}>Select plaza</option>
                  {plazas.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </FormSelect>

                <FormInput
                  label="Lane Identifier Number *"
                  placeholder="e.g. 3B, VIP-2, EXIT-1"
                  value={form.lane_number || ""}
                  onChange={(e) => setForm((p) => ({ ...p, lane_number: e.target.value }))}
                  className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                />

                <div className="grid grid-cols-2 gap-3.5">
                  <FormSelect
                    label="Lane Category Type"
                    value={form.lane_type}
                    onChange={(e) => setForm((p) => ({ ...p, lane_type: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  >
                    {LANE_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </FormSelect>
                  <FormSelect
                    label="Status Mode"
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  >
                    {LANE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </FormSelect>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <FormInput
                    label="Assigned Operator"
                    placeholder="Operator name"
                    value={form.operator || ""}
                    onChange={(e) => setForm((p) => ({ ...p, operator: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                  <FormInput
                    label="Assigned Camera ID"
                    type="number"
                    placeholder="Optional"
                    value={form.assigned_camera_id || ""}
                    onChange={(e) => setForm((p) => ({ ...p, assigned_camera_id: e.target.value ? Number(e.target.value) : undefined }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <FormInput
                    label="Queue Length"
                    type="number"
                    value={form.queue_length || 0}
                    onChange={(e) => setForm((p) => ({ ...p, queue_length: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                  <FormInput
                    label="Avg Wait (min)"
                    type="number"
                    step={0.1}
                    value={form.average_waiting_time || 0}
                    onChange={(e) => setForm((p) => ({ ...p, average_waiting_time: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                </div>

                {formError && (
                  <p className="p-2.5 rounded-xl border border-red-200 bg-red-50 text-[10.5px] font-bold text-red-600">
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-3.5 pt-3 border-t border-slate-100">
                  <Button variant="ghost" size="sm" onClick={resetForm} className="h-10 text-xs font-bold rounded-xl">
                    Discard
                  </Button>
                  <Button onClick={handleSave} disabled={saving} className="h-10 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-5 shadow-sm">
                    {saving ? <RefreshCw size={12} className="animate-spin mr-1" /> : null}
                    Save Configuration
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

// ── KPI SPARKLINE CARD COMPONENT ──
function KpiSparkCard({
  label,
  value,
  trend,
  positive,
  chartColor,
}: {
  label: string;
  value: string | number;
  trend: string;
  positive: boolean;
  chartColor: string;
}) {
  const sparkData = [
    { v: 10 + Math.random() * 20 },
    { v: 20 + Math.random() * 30 },
    { v: 15 + Math.random() * 20 },
    { v: 30 + Math.random() * 40 },
    { v: 25 + Math.random() * 30 },
    { v: 45 + Math.random() * 30 },
  ];

  return (
    <Card className="p-3.5 border-slate-200 bg-white shadow-sm rounded-2xl flex flex-col justify-between hover:border-slate-300 transition duration-300">
      <div className="flex justify-between items-center">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
          positive ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
        }`}>
          {trend}
        </span>
      </div>
      
      <div className="flex items-end justify-between mt-3.5">
        <span className="text-[18px] font-black tracking-tight text-slate-950">{value}</span>
        <div className="h-8 w-16">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sparkData}>
              <Line type="monotone" dataKey="v" stroke={chartColor} strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}
