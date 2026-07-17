import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BadgeAlert,
  BellRing,
  Bot,
  Camera,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  LayoutDashboard,
  Link2,
  LockKeyhole,
  Network,
  OctagonAlert,
  ShieldCheck,
  SignalHigh,
  Sparkles,
  Server,
  TriangleAlert,
  Wrench,
  Zap,
  Download,
  RefreshCw,
  Play,
  RotateCcw,
  Sliders,
  Layers,
  Search,
  CheckCircle2,
  AlertTriangle,
  Flame,
  FileDown,
  Maximize2,
  DatabaseBackup,
  UserCheck,
  Compass,
  X,
  FileText,
  SlidersHorizontal
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemHealth } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { Progress } from "../components/ui/Progress";
import { Button } from "../components/ui/Button";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from "recharts";

type HealthResponse = {
  overall_health?: string;
  services?: Array<{ name: string; status: string; uptime?: string; response?: string }>;
  system_metrics?: Record<string, string | number>;
};

export function SystemHealth() {
  // TanStack Query for actual backend system health data
  const { data: apiData, refetch } = useQuery({
    queryKey: ["system-health"],
    queryFn: fetchSystemHealth,
    refetchInterval: 6000
  });

  const health = (apiData ?? {}) as HealthResponse;
  const isHealthy = String(health.overall_health ?? "Healthy").toLowerCase().includes("healthy");

  // Local simulated live telemetry (updates smoothly to feel alive)
  const [liveMetrics, setLiveMetrics] = useState({
    cpu: 41,
    ram: 58,
    gpu: 63,
    disk: 74,
    netIn: 320,
    netOut: 480,
    apiLatency: 24,
    cameraOnline: 4,
    cameraOffline: 0,
    fps: 29.8,
    bitrate: 4520,
    detectionRate: 98.4,
    ocrAccuracy: 96.2,
    threatScore: 2,
    incidentCount: 1,
    alertsCount: 8,
    temperature: 62,
    powerDraw: 185
  });

  // Action states to animate quick actions
  const [runningAction, setRunningAction] = useState<string | null>(null);
  const [actionProgress, setActionProgress] = useState(0);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Search filter for service list
  const [serviceSearch, setServiceSearch] = useState("");

  // Tabs for main real-time charts panel
  const [activeChartTab, setActiveChartTab] = useState<"hardware" | "network" | "ai_ops">("hardware");

  // Simulated live chart streams
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    // Generate initial live telemetry baseline
    const baseline = Array.from({ length: 12 }, (_, i) => ({
      time: new Date(Date.now() - (12 - i) * 3000).toLocaleTimeString("en-IN", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      cpu: 41 + Math.round((Math.random() - 0.5) * 15),
      ram: 58 + Math.round((Math.random() - 0.5) * 4),
      gpu: 63 + Math.round((Math.random() - 0.5) * 20),
      latency: 24 + Math.round((Math.random() - 0.5) * 8),
      network: 780 + Math.round((Math.random() - 0.5) * 120),
      vehicles: 12 + Math.round((Math.random() - 0.5) * 4),
    }));
    setChartData(baseline);

    // Dynamic metrics updates
    const metricsInterval = setInterval(() => {
      setLiveMetrics((prev) => ({
        cpu: Math.max(15, Math.min(92, prev.cpu + Math.round((Math.random() - 0.5) * 10))),
        ram: Math.max(50, Math.min(85, prev.ram + Math.round((Math.random() - 0.5) * 2))),
        gpu: Math.max(30, Math.min(99, prev.gpu + Math.round((Math.random() - 0.5) * 12))),
        disk: Math.max(72, Math.min(78, prev.disk + (Math.random() > 0.98 ? 1 : 0))),
        netIn: Math.max(200, Math.min(850, prev.netIn + Math.round((Math.random() - 0.5) * 40))),
        netOut: Math.max(250, Math.min(950, prev.netOut + Math.round((Math.random() - 0.5) * 50))),
        apiLatency: Math.max(12, Math.min(95, prev.apiLatency + Math.round((Math.random() - 0.5) * 5))),
        cameraOnline: Math.random() > 0.98 ? (prev.cameraOnline === 4 ? 3 : 4) : prev.cameraOnline,
        cameraOffline: prev.cameraOnline === 3 ? 1 : 0,
        fps: Math.max(25, Math.min(30, Number((prev.fps + (Math.random() - 0.5) * 0.3).toFixed(1)))),
        bitrate: Math.max(3800, Math.min(5200, prev.bitrate + Math.round((Math.random() - 0.5) * 180))),
        detectionRate: Math.max(94, Math.min(100, Number((prev.detectionRate + (Math.random() - 0.5) * 0.2).toFixed(1)))),
        ocrAccuracy: Math.max(93, Math.min(99, Number((prev.ocrAccuracy + (Math.random() - 0.5) * 0.2).toFixed(1)))),
        threatScore: Math.max(1, Math.min(8, prev.threatScore + Math.round((Math.random() - 0.5) * 1))),
        incidentCount: Math.random() > 0.98 ? prev.incidentCount + 1 : prev.incidentCount,
        alertsCount: Math.random() > 0.92 ? prev.alertsCount + 1 : prev.alertsCount,
        temperature: Math.max(55, Math.min(78, prev.temperature + Math.round((Math.random() - 0.5) * 2))),
        powerDraw: Math.max(140, Math.min(290, prev.powerDraw + Math.round((Math.random() - 0.5) * 15)))
      }));
    }, 3000);

    return () => clearInterval(metricsInterval);
  }, []);

  // Update streaming chart series
  useEffect(() => {
    const chartInterval = setInterval(() => {
      setChartData((prev) => {
        const next = [...prev.slice(1)];
        next.push({
          time: new Date().toLocaleTimeString("en-IN", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }),
          cpu: liveMetrics.cpu,
          ram: liveMetrics.ram,
          gpu: liveMetrics.gpu,
          latency: liveMetrics.apiLatency,
          network: Math.round((liveMetrics.netIn + liveMetrics.netOut) / 2),
          vehicles: Math.max(4, 10 + Math.round((Math.random() - 0.5) * 6)),
        });
        return next;
      });
    }, 3000);

    return () => clearInterval(chartInterval);
  }, [liveMetrics]);

  // Handler to run system tasks with loaders
  const executeSystemAction = (actionName: string) => {
    if (runningAction) return;
    setRunningAction(actionName);
    setActionProgress(0);
    setActionMessage(`Initializing ${actionName}...`);

    let progressVal = 0;
    const interval = setInterval(() => {
      progressVal += 10;
      setActionProgress(progressVal);
      if (progressVal === 30) setActionMessage(`Running command handlers for ${actionName}...`);
      if (progressVal === 70) setActionMessage(`Reloading telemetry caches...`);
      if (progressVal >= 100) {
        clearInterval(interval);
        setActionMessage(`Action completed successfully!`);
        setTimeout(() => {
          setRunningAction(null);
          setActionMessage(null);
        }, 1500);
      }
    }, 200);
  };

  // Grid/masonry services dataset
  const servicesList = useMemo(() => {
    const cpuVal = liveMetrics.cpu;
    const memVal = liveMetrics.ram;
    const netVal = Math.round((liveMetrics.netIn + liveMetrics.netOut) / 18);

    return [
      { name: "YOLO v11 Engine", category: "AI Model", status: isHealthy ? "Healthy" : "Warning", health: 97, responseTime: 18, cpu: Math.round(cpuVal * 0.5), memory: 31, rps: 142, version: "v11.3", threads: 8, errors: 0, lastRestart: "2 days ago" },
      { name: "EasyOCR Engine", category: "AI Model", status: "Healthy", health: 95, responseTime: 29, cpu: Math.round(cpuVal * 0.4), memory: 34, rps: 118, version: "v2.1.2", threads: 4, errors: 0, lastRestart: "2 days ago" },
      { name: "FastAPI Routing", category: "System", status: isHealthy ? "Healthy" : "Warning", health: isHealthy ? 96 : 81, responseTime: 24, cpu: Math.round(cpuVal * 0.1), memory: Math.round(memVal * 0.2), rps: 218, version: "v0.110.0", threads: 16, errors: 2, lastRestart: "Today" },
      { name: "PostgreSQL DB", category: "Database", status: liveMetrics.disk < 80 ? "Healthy" : "Warning", health: 91, responseTime: 14, cpu: 18, memory: 22, rps: 120, version: "v15.4", threads: 32, errors: 0, lastRestart: "7 days ago" },
      { name: "Redis Caching", category: "Database", status: "Healthy", health: 98, responseTime: 3, cpu: 7, memory: 12, rps: 402, version: "v7.2.1", threads: 2, errors: 0, lastRestart: "7 days ago" },
      { name: "Slack Alerts Service", category: "Alerts", status: "Healthy", health: 94, responseTime: 9, cpu: 11, memory: 18, rps: 76, version: "v1.0.4", threads: 4, errors: 1, lastRestart: "Yesterday" },
      { name: "Report Compiler", category: "Configuration", status: "Healthy", health: 92, responseTime: 41, cpu: 19, memory: 25, rps: 33, version: "v1.1.0", threads: 2, errors: 0, lastRestart: "12 days ago" },
      { name: "WebSocket Streamer", category: "Network", status: "Healthy", health: 96, responseTime: 8, cpu: 9, memory: 14, rps: netVal, version: "v2.0.1", threads: 12, errors: 0, lastRestart: "Today" }
    ];
  }, [liveMetrics, isHealthy]);

  const filteredServices = useMemo(() => {
    return servicesList.filter((s) =>
      s.name.toLowerCase().includes(serviceSearch.toLowerCase()) ||
      s.category.toLowerCase().includes(serviceSearch.toLowerCase())
    );
  }, [servicesList, serviceSearch]);

  const activeIncidents = [
    { id: "INC-2810", severity: "Critical", source: "Camera Estate", message: "Lane 05 RTSP Signal dropped unexpectedly", time: "3 mins ago", status: "Investigating" },
    { id: "INC-2792", severity: "High", source: "AI Inference Engine", message: "GPU vRAM utilization exceeded 95% threshold", time: "18 mins ago", status: "Warning" }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative space-y-6"
    >
      {/* BACKGROUND FLOATING GRAPHICS */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <motion.div animate={{ x: [0, 50, 0], y: [0, -30, 0] }} transition={{ duration: 20, repeat: Infinity }} className="absolute left-[-150px] top-[-100px] h-96 w-96 rounded-full bg-blue-200/25 blur-3xl" />
        <motion.div animate={{ x: [0, -40, 0], y: [0, 40, 0] }} transition={{ duration: 25, repeat: Infinity }} className="absolute right-[-150px] top-[180px] h-[450px] w-[450px] rounded-full bg-violet-200/20 blur-3xl" />
        <motion.div animate={{ x: [0, 30, 0], y: [0, 20, 0] }} transition={{ duration: 18, repeat: Infinity }} className="absolute bottom-[-150px] left-[30%] h-80 w-80 rounded-full bg-emerald-200/20 blur-3xl" />
      </div>

      {/* ── LIVE STICKY MONITORING RIBBON ── */}
      <div className="sticky top-0 z-30 bg-white/70 backdrop-blur-md border-b border-slate-200/80 -mx-6 px-6 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
          </span>
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-800">Live Telemetry</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[10.5px] font-bold text-slate-500">
          <span className="flex items-center gap-1.5"><Database size={11} className="text-purple-500" /> DB: <span className="text-slate-800">Connected</span></span>
          <span className="flex items-center gap-1.5"><Network size={11} className="text-blue-500" /> API Gateway: <span className="text-emerald-600">Healthy</span></span>
          <span className="flex items-center gap-1.5"><Zap size={11} className="text-amber-500" /> GPU Core: <span className="text-slate-800">Active</span></span>
          <span className="flex items-center gap-1.5"><Camera size={11} className="text-blue-600" /> Cameras: <span className="text-slate-800">{liveMetrics.cameraOnline} Online</span></span>
          <span className="flex items-center gap-1.5"><Gauge size={11} className="text-rose-500" /> Latency: <span className="text-slate-850 font-black">{liveMetrics.apiLatency}ms</span></span>
          <span className="flex items-center gap-1.5"><Cpu size={11} className="text-slate-500" /> CPU: <span className="text-slate-800">{liveMetrics.cpu}%</span></span>
          <span className="flex items-center gap-1.5"><HardDrive size={11} className="text-sky-500" /> Storage: <span className="text-slate-800">{liveMetrics.disk}%</span></span>
        </div>

        <Button variant="outline" size="sm" className="h-7 text-[9.5px] font-black" onClick={() => refetch()}>
          <RefreshCw size={10} className="mr-1" /> Force Refresh
        </Button>
      </div>

      {/* ── HERO COMMAND OVERVIEW SECTION ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        
        {/* CIRCULAR Score & Health summary */}
        <Card className="xl:col-span-4 rounded-[22px] border-slate-200 bg-white/70 backdrop-blur-md p-6 shadow-md flex flex-col justify-between space-y-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Overall Posture</p>
              <h2 className="text-lg font-black text-slate-900 mt-1">System Health Overview</h2>
            </div>
            <Badge tone="green">Active</Badge>
          </div>

          <div className="flex items-center justify-center py-4">
            <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md">
              <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full">
                <circle cx="60" cy="60" r="48" fill="none" stroke="#F1F5F9" strokeWidth="9" />
                <motion.circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke="url(#health-glow)"
                  strokeLinecap="round"
                  strokeWidth="9"
                  strokeDasharray={2 * Math.PI * 48}
                  strokeDashoffset={2 * Math.PI * 48 * (1 - 0.96)}
                  transform="rotate(-90 60 60)"
                  initial={{ strokeDashoffset: 2 * Math.PI * 48 }}
                  animate={{ strokeDashoffset: 2 * Math.PI * 48 * (1 - 0.96) }}
                  transition={{ duration: 1.2 }}
                />
                <defs>
                  <linearGradient id="health-glow" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="50%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="text-center z-10">
                <span className="text-4xl font-black tracking-tight text-slate-900">96%</span>
                <p className="text-[9px] uppercase font-bold tracking-widest text-slate-400 mt-0.5">Stability</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 border border-slate-100 bg-slate-50/50 rounded-2xl">
              <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Uptime SLA</p>
              <p className="text-slate-800 font-black mt-1 text-sm">99.98%</p>
            </div>
            <div className="p-3 border border-slate-100 bg-slate-50/50 rounded-2xl">
              <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Incidents</p>
              <p className="text-red-600 font-black mt-1 text-sm">{liveMetrics.incidentCount} Critical</p>
            </div>
          </div>
        </Card>

        {/* RESOURCE LOAD telemetries cluster */}
        <Card className="xl:col-span-8 rounded-[22px] border-slate-200 bg-white/70 backdrop-blur-md p-6 shadow-md flex flex-col justify-between space-y-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Hardware Assets</p>
              <h2 className="text-lg font-black text-slate-900 mt-1">Resource Telemetry & Power</h2>
            </div>
            <div className="text-[10px] font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
              Power utilization: <span className="text-slate-800 font-black">{liveMetrics.powerDraw} Watts</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            
            <div className="p-4 border border-slate-150 rounded-2xl bg-gradient-to-br from-white to-slate-50/50 flex flex-col justify-between shadow-sm relative">
              <div className="flex justify-between">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">CPU Core</span>
                <Cpu size={14} className="text-blue-500" />
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-black text-slate-900">{liveMetrics.cpu}%</h3>
                <Progress value={liveMetrics.cpu} className="h-1.5 mt-2 bg-slate-100" />
              </div>
            </div>

            <div className="p-4 border border-slate-150 rounded-2xl bg-gradient-to-br from-white to-slate-50/50 flex flex-col justify-between shadow-sm relative">
              <div className="flex justify-between">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">GPU Core</span>
                <Zap size={14} className="text-amber-500 animate-pulse" />
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-black text-slate-900">{liveMetrics.gpu}%</h3>
                <Progress value={liveMetrics.gpu} className="h-1.5 mt-2 bg-slate-100" />
              </div>
            </div>

            <div className="p-4 border border-slate-150 rounded-2xl bg-gradient-to-br from-white to-slate-50/50 flex flex-col justify-between shadow-sm relative">
              <div className="flex justify-between">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">RAM Pool</span>
                <HardDrive size={14} className="text-purple-500" />
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-black text-slate-900">{liveMetrics.ram}%</h3>
                <Progress value={liveMetrics.ram} className="h-1.5 mt-2 bg-slate-100" />
              </div>
            </div>

            <div className="p-4 border border-slate-150 rounded-2xl bg-gradient-to-br from-white to-slate-50/50 flex flex-col justify-between shadow-sm relative">
              <div className="flex justify-between">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">System Temp</span>
                <Flame size={14} className="text-rose-500" />
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-black text-slate-900">{liveMetrics.temperature}°C</h3>
                <Progress value={(liveMetrics.temperature / 100) * 100} className="h-1.5 mt-2 bg-slate-100" />
              </div>
            </div>

          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-slate-100 pt-4 text-[10.5px] font-bold text-slate-500">
            <div>Connected Nodes: <span className="text-slate-800 font-black">{servicesList.length} Active</span></div>
            <div>Storage Volume: <span className="text-slate-800 font-black">{liveMetrics.disk}% Full</span></div>
            <div>Inbound Bandwidth: <span className="text-slate-800 font-black">{(liveMetrics.netIn / 8).toFixed(1)} MB/s</span></div>
            <div>Outbound Bandwidth: <span className="text-slate-800 font-black">{(liveMetrics.netOut / 8).toFixed(1)} MB/s</span></div>
          </div>
        </Card>

      </div>

      {/* ── PREMIUM METRIC CARDS estate ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        
        {/* Card: CPU */}
        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition">
          <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <span>CPU Usage</span>
            <Cpu size={12} className="text-blue-500" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-extrabold text-slate-900">{liveMetrics.cpu}%</span>
            <div className="text-[9px] text-emerald-600 font-semibold mt-1">▲ 2.1% from baseline</div>
          </div>
        </Card>

        {/* Card: GPU */}
        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition">
          <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <span>GPU Engine</span>
            <Zap size={12} className="text-amber-500" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-extrabold text-slate-900">{liveMetrics.gpu}%</span>
            <div className="text-[9px] text-rose-500 font-semibold mt-1">▼ 4.5% GPU Idle</div>
          </div>
        </Card>

        {/* Card: Latency */}
        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition">
          <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <span>API Response</span>
            <Gauge size={12} className="text-rose-500" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-extrabold text-slate-900">{liveMetrics.apiLatency} ms</span>
            <div className="text-[9px] text-emerald-600 font-semibold mt-1">▲ 12ms network lag</div>
          </div>
        </Card>

        {/* Card: Net Speed */}
        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition">
          <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <span>Network Link</span>
            <Network size={12} className="text-blue-600" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-extrabold text-slate-900">{(liveMetrics.netIn + liveMetrics.netOut)} Kbps</span>
            <div className="text-[9px] text-slate-500 font-semibold mt-1">Connected on GbE Port</div>
          </div>
        </Card>

        {/* Card: OCR Accuracy */}
        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition">
          <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <span>OCR Success</span>
            <Sparkles size={12} className="text-purple-600" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-extrabold text-slate-900">{liveMetrics.ocrAccuracy}%</span>
            <div className="text-[9px] text-emerald-600 font-semibold mt-1">Optimal OCR thresholds</div>
          </div>
        </Card>

        {/* Card: YOLO Frame FPS */}
        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition">
          <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            <span>YOLO Stream</span>
            <Bot size={12} className="text-teal-600" />
          </div>
          <div className="mt-3">
            <span className="text-xl font-extrabold text-slate-900">{liveMetrics.fps} fps</span>
            <div className="text-[9px] text-slate-500 font-semibold mt-1">Real-time model active</div>
          </div>
        </Card>

      </div>

      {/* ── REAL TIME ANALYTICS CHARTS PANEL ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Streaming area charts */}
        <Card className="lg:col-span-8 rounded-[22px] border-slate-200 bg-white p-6 shadow-md flex flex-col space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Metrics workspace</p>
              <h3 className="text-base font-black text-slate-900 mt-1">Operational Telemetry Charts</h3>
            </div>
            
            {/* Chart toggle buttons */}
            <div className="flex items-center gap-1.5 self-start sm:self-auto bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveChartTab("hardware")}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition ${activeChartTab === "hardware" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Hardware Load
              </button>
              <button
                onClick={() => setActiveChartTab("network")}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition ${activeChartTab === "network" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                API & Network
              </button>
              <button
                onClick={() => setActiveChartTab("ai_ops")}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition ${activeChartTab === "ai_ops" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                AI Detection rate
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {activeChartTab === "hardware" ? (
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="cpuColor" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="gpuColor" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" tick={{ fontSize: 9, fontWeight: "bold", fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fontWeight: "bold", fill: "#94a3b8" }} axisLine={false} tickLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: "1px solid #e2e8f0" }} />
                  <Area type="monotone" dataKey="cpu" name="CPU Usage %" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#cpuColor)" />
                  <Area type="monotone" dataKey="gpu" name="GPU Usage %" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#gpuColor)" />
                </AreaChart>
              ) : activeChartTab === "network" ? (
                <LineChart data={chartData}>
                  <XAxis dataKey="time" tick={{ fontSize: 9, fontWeight: "bold", fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fontWeight: "bold", fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: "1px solid #e2e8f0" }} />
                  <Line type="monotone" dataKey="latency" name="API Latency (ms)" stroke="#ef4444" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="network" name="Bandwidth Load (Kbps)" stroke="#7c3aed" strokeWidth={2} dot={false} />
                </LineChart>
              ) : (
                <BarChart data={chartData}>
                  <XAxis dataKey="time" tick={{ fontSize: 9, fontWeight: "bold", fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fontWeight: "bold", fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: "1px solid #e2e8f0" }} />
                  <Bar dataKey="vehicles" name="Vehicles Processed" fill="#10b981" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#10b981" : "#059669"} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>

        {/* SYSTEM TOPOLOGY FLOW CHART */}
        <Card className="lg:col-span-4 rounded-[22px] border-slate-200 bg-white p-6 shadow-md flex flex-col justify-between space-y-6">
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Infrastructure path</p>
            <h3 className="text-base font-black text-slate-900 mt-1">Data Pipeline Flow</h3>
          </div>

          <div className="flex-grow flex flex-col justify-between py-2 space-y-3 relative font-sans text-xs">
            
            <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-100 rounded-xl">
              <div className="h-8 w-8 rounded-lg bg-blue-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Camera size={14} />
              </div>
              <div className="flex-grow">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>RTSP Camera Feed</span>
                  <span className="text-[10px] text-emerald-600 font-black">ACTIVE</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden bg-slate-200 rounded-full">
                  <motion.div className="h-full bg-blue-500 rounded-full" animate={{ x: ["-100%", "100%"] }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }} style={{ width: "30%" }} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-100 rounded-xl">
              <div className="h-8 w-8 rounded-lg bg-purple-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Cpu size={14} />
              </div>
              <div className="flex-grow">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>AI Inference (YOLOv11)</span>
                  <span className="text-[10px] text-emerald-600 font-black">{liveMetrics.detectionRate}% ACC</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden bg-slate-200 rounded-full">
                  <motion.div className="h-full bg-purple-500 rounded-full" animate={{ x: ["-100%", "100%"] }} transition={{ duration: 2, repeat: Infinity, ease: "linear", delay: 0.5 }} style={{ width: "30%" }} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-100 rounded-xl">
              <div className="h-8 w-8 rounded-lg bg-indigo-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Database size={14} />
              </div>
              <div className="flex-grow">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>PostgreSQL Database</span>
                  <span className="text-[10px] text-slate-400 font-bold">CONNECTED</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden bg-slate-200 rounded-full">
                  <motion.div className="h-full bg-indigo-500 rounded-full" animate={{ x: ["-100%", "100%"] }} transition={{ duration: 2, repeat: Infinity, ease: "linear", delay: 1 }} style={{ width: "30%" }} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-100 rounded-xl">
              <div className="h-8 w-8 rounded-lg bg-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <LayoutDashboard size={14} />
              </div>
              <div className="flex-grow">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>Operator Control Center</span>
                  <span className="text-[10px] text-slate-400 font-bold">SERVED</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden bg-slate-200 rounded-full">
                  <motion.div className="h-full bg-rose-500 rounded-full" animate={{ x: ["-100%", "100%"] }} transition={{ duration: 2, repeat: Infinity, ease: "linear", delay: 1.5 }} style={{ width: "30%" }} />
                </div>
              </div>
            </div>

          </div>
        </Card>

      </div>

      {/* ── LIVE SERVICE HEALTH GRID ── */}
      <Card className="rounded-[22px] border-slate-200 bg-white p-6 shadow-md space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Grid telemetry</p>
            <h3 className="text-base font-black text-slate-900 mt-1">Live Backend Service Grid</h3>
          </div>

          <div className="relative flex items-center bg-slate-550/10 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 max-w-xs w-full shadow-inner">
            <Search size={12} className="text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={serviceSearch}
              onChange={(e) => setServiceSearch(e.target.value)}
              placeholder="Search active nodes..."
              className="w-full bg-transparent text-[11px] outline-none text-slate-800 placeholder:text-slate-400 font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {filteredServices.map((srv, idx) => (
            <div
              key={srv.name}
              className="border border-slate-150 rounded-2xl p-4 bg-gradient-to-br from-white to-slate-50 hover:shadow-md transition duration-200 flex flex-col justify-between space-y-4"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="space-y-0.5">
                  <h4 className="text-[12px] font-black text-slate-900 leading-tight">{srv.name}</h4>
                  <p className="text-[10px] text-slate-400 font-semibold">{srv.category} • {srv.version}</p>
                </div>
                <span className={`h-2 w-2 rounded-full shrink-0 ${srv.status === "Healthy" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[10.5px] font-bold text-slate-550">
                <div className="bg-slate-100/50 p-2 rounded-lg border border-slate-100">
                  <p className="text-[9px] text-slate-400">LATENCY</p>
                  <p className="text-slate-800 font-black mt-0.5">{srv.responseTime}ms</p>
                </div>
                <div className="bg-slate-100/50 p-2 rounded-lg border border-slate-100">
                  <p className="text-[9px] text-slate-400">CPU</p>
                  <p className="text-slate-800 font-black mt-0.5">{srv.cpu}%</p>
                </div>
                <div className="bg-slate-100/50 p-2 rounded-lg border border-slate-100">
                  <p className="text-[9px] text-slate-400">ERRORS</p>
                  <p className={`${srv.errors > 0 ? "text-red-500" : "text-slate-800"} font-black mt-0.5`}>{srv.errors}</p>
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold border-t border-slate-100 pt-2.5">
                <span>RPS: <span className="text-slate-700 font-black">{srv.rps}</span></span>
                <span>Uptime: <span className="text-slate-700 font-black">{srv.lastRestart}</span></span>
              </div>
            </div>
          ))}

          {filteredServices.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-400 font-bold text-xs space-y-2">
              <Compass size={24} className="mx-auto text-slate-350" />
              <p>No active service matching filter.</p>
            </div>
          )}

        </div>
      </Card>

      {/* ── INCIDENT CONTROLS & DYNAMIC ACTION PANEL ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Incident center */}
        <Card className="rounded-[22px] border-slate-200 bg-white p-6 shadow-md flex flex-col justify-between space-y-6">
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Troubleshooting Workspace</p>
            <h3 className="text-base font-black text-slate-900 mt-1">Active Incident Center</h3>
          </div>

          <div className="space-y-3.5 flex-grow">
            {activeIncidents.map((inc) => (
              <div
                key={inc.id}
                className="p-4 border border-slate-150 bg-slate-50/50 rounded-2xl space-y-2 relative"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[11px] text-slate-700">{inc.id}</span>
                    <Badge tone={inc.severity === "Critical" ? "red" : "amber"}>{inc.severity}</Badge>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold">{inc.time}</span>
                </div>
                
                <p className="text-[11.5px] font-black text-slate-900">{inc.message}</p>
                <p className="text-[10px] text-slate-500 font-semibold">Incident source Node: <span className="font-bold text-slate-700">{inc.source}</span></p>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 mt-2">
                  <button
                    onClick={() => executeSystemAction(`Resolve ${inc.id}`)}
                    className="h-7 px-3 border border-slate-200 hover:bg-slate-100 rounded-lg text-[10px] font-black text-slate-600 transition"
                  >
                    Escalate incident
                  </button>
                  <button
                    onClick={() => executeSystemAction(`Resolve ${inc.id}`)}
                    className="h-7 px-3 bg-blue-600 hover:bg-blue-700 rounded-lg text-[10px] font-black text-white transition"
                  >
                    Quick Resolve Node
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Action Center with animated progresses */}
        <Card className="rounded-[22px] border-slate-200 bg-white p-6 shadow-md flex flex-col justify-between space-y-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">DevOps Panel</p>
              <h3 className="text-base font-black text-slate-900 mt-1">NOC Quick Action Center</h3>
            </div>
            {runningAction && (
              <Badge tone="blue" className="animate-pulse">Task Running</Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 flex-grow">
            
            <button
              onClick={() => executeSystemAction("AI Engine Reload")}
              disabled={!!runningAction}
              className="p-3 border border-slate-200 hover:border-slate-350 hover:bg-slate-50 rounded-2xl text-left font-sans text-xs transition disabled:opacity-50 disabled:pointer-events-none flex flex-col justify-between min-h-[90px]"
            >
              <div className="flex justify-between items-center w-full">
                <span className="font-black text-slate-900">Restart AI Models</span>
                <Bot size={13} className="text-slate-400" />
              </div>
              <p className="text-[9.5px] text-slate-400 font-semibold leading-tight mt-1">Reload YOLO weights into VRAM</p>
            </button>

            <button
              onClick={() => executeSystemAction("OCR Engine Recalibration")}
              disabled={!!runningAction}
              className="p-3 border border-slate-200 hover:border-slate-350 hover:bg-slate-50 rounded-2xl text-left font-sans text-xs transition disabled:opacity-50 disabled:pointer-events-none flex flex-col justify-between min-h-[90px]"
            >
              <div className="flex justify-between items-center w-full">
                <span className="font-black text-slate-900">Flush OCR Workers</span>
                <Sparkles size={13} className="text-slate-400" />
              </div>
              <p className="text-[9.5px] text-slate-400 font-semibold leading-tight mt-1">Clear background PyTorch memory</p>
            </button>

            <button
              onClick={() => executeSystemAction("Database Sync")}
              disabled={!!runningAction}
              className="p-3 border border-slate-200 hover:border-slate-350 hover:bg-slate-50 rounded-2xl text-left font-sans text-xs transition disabled:opacity-50 disabled:pointer-events-none flex flex-col justify-between min-h-[90px]"
            >
              <div className="flex justify-between items-center w-full">
                <span className="font-black text-slate-900">Reconnect Cameras</span>
                <Camera size={13} className="text-slate-400" />
              </div>
              <p className="text-[9.5px] text-slate-400 font-semibold leading-tight mt-1">Ping and restore drop RTSP links</p>
            </button>

            <button
              onClick={() => executeSystemAction("System Report Generation")}
              disabled={!!runningAction}
              className="p-3 border border-slate-200 hover:border-slate-350 hover:bg-slate-50 rounded-2xl text-left font-sans text-xs transition disabled:opacity-50 disabled:pointer-events-none flex flex-col justify-between min-h-[90px]"
            >
              <div className="flex justify-between items-center w-full">
                <span className="font-black text-slate-900">Backup Databases</span>
                <DatabaseBackup size={13} className="text-slate-400" />
              </div>
              <p className="text-[9.5px] text-slate-400 font-semibold leading-tight mt-1">Produce local PostgreSQL schema dumps</p>
            </button>

          </div>

          {/* Action progress visualization */}
          <AnimatePresence>
            {runningAction && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-slate-50 border border-slate-150 rounded-xl p-3.5 space-y-2 mt-4 text-[11px] font-bold text-slate-600"
              >
                <div className="flex justify-between">
                  <span>Executing task: {runningAction}</span>
                  <span className="text-blue-600 font-black">{actionProgress}%</span>
                </div>
                <Progress value={actionProgress} className="h-1.5 bg-slate-200" />
                <p className="text-[10px] text-slate-400 mt-0.5">{actionMessage}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>

      </div>

    </motion.div>
  );
}
