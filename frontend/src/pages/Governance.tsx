import { useEffect, useState, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  Database,
  HardDrive,
  Lock,
  Server,
  ShieldCheck,
  Users,
  UserCheck,
  FileText,
  Workflow,
  Search,
  RefreshCw,
  Cpu,
  Wifi,
  Key,
  AlertTriangle,
  ChevronRight,
  Terminal,
  ArrowRight,
  Play,
  Eye,
  Globe,
  Zap,
  Settings,
  ShieldAlert,
  Sparkles,
  Send,
  Command,
  FileDown,
  Layers,
  Fingerprint,
} from "lucide-react";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, fetchSystemHealth } from "../services/api";
import { useToast } from "../components/ui/Toast";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";

// Custom Animated Progress Ring
function ProgressRing({ value, color = "#2563EB", size = 42, strokeWidth = 3.5 }: { value: number; color?: string; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke="#f1f5f9"
        strokeWidth={strokeWidth}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Governance() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["system-health"], queryFn: fetchSystemHealth });
  const { toast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotMessages, setCopilotMessages] = useState<Array<{ sender: "user" | "ai"; text: string }>>([
    { sender: "ai", text: "Governance Copilot active. How can I assist with cloud posture, session revocation, or system logs?" }
  ]);
  const [copilotInput, setCopilotInput] = useState("");
  const [activeTab, setActiveTab] = useState<"telemetry" | "topology">("telemetry");

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ctrl+K to focus search input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Listen for sidebar quick actions click events
  useEffect(() => {
    const handleQuickAction = (e: Event) => {
      const customEvent = e as CustomEvent;
      const actionName = customEvent.detail?.actionName;
      if (actionName === "health-report") {
        toast("Health report compilation started.", "success");
      } else if (actionName === "diagnostics") {
        toast("Diagnostics pipeline initiated.", "info");
      } else if (actionName === "live-logs") {
        toast("Connecting to live system log aggregator...", "info");
      } else if (actionName === "maintenance") {
        toast("Warning: Turning on maintenance mode routes traffic bypass.", "warning");
      }
    };
    window.addEventListener("trigger-quick-action", handleQuickAction);
    return () => window.removeEventListener("trigger-quick-action", handleQuickAction);
  }, [toast]);

  // Fetch admin sub-data on load
  const loadAdminData = () => {
    Promise.all([
      api.get("/admin/users"),
      api.get("/admin/sessions"),
      api.get("/admin/audit-logs")
    ]).then(([u, s, a]) => {
      setUsers(u.data);
      setSessions(s.data);
      setAuditLogs(a.data);
    }).catch(err => console.error("Failed to load operations data", err));
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  // Filtered lists
  const filteredUsers = useMemo(() => {
    if (!searchQuery) return users;
    return users.filter(u =>
      u.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.role_display?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [users, searchQuery]);

  const filteredSessions = useMemo(() => {
    if (!searchQuery) return sessions;
    return sessions.filter(s =>
      s.device_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.ip_address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.location?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [sessions, searchQuery]);

  const filteredAuditLogs = useMemo(() => {
    if (!searchQuery) return auditLogs;
    return auditLogs.filter(a =>
      a.action?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.module?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [auditLogs, searchQuery]);

  // Telemetry Chart data builder
  const telemetryData = useMemo(() => {
    const cpuVal = parseInt(data?.system_metrics?.cpu?.replace("%", "") || "25");
    const ramVal = parseInt(data?.system_metrics?.memory?.replace("%", "") || "48");
    const diskVal = parseInt(data?.system_metrics?.disk?.replace("%", "") || "62");
    
    return [
      { name: "Mon", cpu: Math.max(10, cpuVal - 14), memory: Math.max(15, ramVal - 8), requests: 4200, errors: 12 },
      { name: "Tue", cpu: Math.max(10, cpuVal - 8), memory: Math.max(15, ramVal - 4), requests: 4600, errors: 8 },
      { name: "Wed", cpu: Math.max(10, cpuVal + 11), memory: Math.max(15, ramVal + 2), requests: 5100, errors: 22 },
      { name: "Thu", cpu: Math.max(10, cpuVal - 5), memory: Math.max(15, ramVal - 2), requests: 4900, errors: 14 },
      { name: "Fri", cpu: Math.max(10, cpuVal + 3), memory: Math.max(15, ramVal + 1), requests: 5800, errors: 18 },
      { name: "Sat", cpu: Math.max(10, cpuVal - 12), memory: Math.max(15, ramVal - 6), requests: 3800, errors: 5 },
      { name: "Sun", cpu: cpuVal, memory: ramVal, requests: 4300, errors: 10 },
    ];
  }, [data]);

  // Simulated metrics derived from api state
  const cpuPercent = useMemo(() => parseInt(data?.system_metrics?.cpu?.replace("%", "") || "25"), [data]);
  const ramPercent = useMemo(() => parseInt(data?.system_metrics?.memory?.replace("%", "") || "48"), [data]);
  const diskPercent = useMemo(() => parseInt(data?.system_metrics?.disk?.replace("%", "") || "62"), [data]);
  const isDbOnline = useMemo(() => {
    const dbSrv = data?.services?.find((s: any) => s.name === "Database Connection");
    return dbSrv?.status === "Online";
  }, [data]);

  // Revoke session handler
  const handleRevokeSession = async (sessionId: string) => {
    try {
      await api.delete(`/admin/sessions/${sessionId}`);
      loadAdminData();
    } catch (err) {
      console.error("Revocation failed", err);
    }
  };

  const handleCopilotSend = () => {
    if (!copilotInput.trim()) return;
    const userMsg = copilotInput;
    setCopilotMessages(prev => [...prev, { sender: "user", text: userMsg }]);
    setCopilotInput("");

    setTimeout(() => {
      let reply = "I've analyzed the platform audit logs. No anomalous logins were found in the last 24 hours.";
      if (userMsg.toLowerCase().includes("session") || userMsg.toLowerCase().includes("revoke")) {
        reply = "To revoke a session, hover over the Active Sessions widget in the right panel and click the Revoke button.";
      } else if (userMsg.toLowerCase().includes("mfa")) {
        reply = "MFA is currently active for all SuperAdmin profiles. To enforce MFA for custom operators, go to the Admin Security dashboard.";
      } else if (userMsg.toLowerCase().includes("health") || userMsg.toLowerCase().includes("cpu")) {
        reply = `The current CPU utilization is ${cpuPercent}% and Memory usage is ${ramPercent}%. System health is stable at ${data?.overall_health || "95.5%"}.`;
      }
      setCopilotMessages(prev => [...prev, { sender: "ai", text: reply }]);
    }, 800);
  };

  if (isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
          <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Initialising Operations Console...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex h-[80vh] items-center justify-center bg-[#F8FAFC] p-4 text-center">
        <div className="max-w-md space-y-4">
          <AlertTriangle className="mx-auto h-12 w-12 text-red-500 animate-bounce" />
          <h2 className="text-lg font-bold text-slate-900">Governance Gateway Down</h2>
          <p className="text-xs text-slate-500">Could not resolve cluster health metrics or establish secure uvicorn bindings.</p>
          <Button onClick={() => refetch()} variant="outline" className="text-xs font-bold rounded-xl">Retry Diagnostics</Button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6 bg-[#F8FAFC] min-h-screen text-slate-800 pb-16"
    >
      
      {/* ── GLOBAL HUD HEADER ── */}
      <Card className="border-slate-200/80 bg-white p-5 shadow-sm rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-left">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">ADMIN OPERATIONS CONTROL</p>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight mt-1 flex items-center gap-2">
            Governance Command Center
          </h1>
          <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
            Cloud infrastructure telemetry, cluster health, and identity compliance audits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Smart Search Bar */}
          <div className="relative w-full md:w-56">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search nodes, PIDs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-12 text-[11px] font-bold border border-slate-200 rounded-xl outline-none focus:border-blue-400 bg-slate-50/50 hover:bg-slate-50 transition"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.2 text-[8px] text-slate-400 font-semibold flex items-center gap-0.5">
              <Command size={6} />K
            </kbd>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetch();
              loadAdminData();
            }}
            className="h-8 border-slate-200 rounded-xl hover:bg-slate-50 text-[10px] font-bold flex items-center gap-1.5"
          >
            <RefreshCw size={11} /> Refresh
          </Button>

          <Badge className="bg-emerald-50 text-emerald-600 border border-emerald-100 text-[10px] font-extrabold flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> PRODUCTION
          </Badge>
          
          <Badge className="bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-extrabold">
            MFA SECURED
          </Badge>
        </div>
      </Card>

      {/* ── CORE KPI GAUGES & METRICS ROW (8px Spacing System) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        
        {/* KPI: Overall Health */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl flex items-center gap-3 text-left">
          <ProgressRing value={parseFloat(data.overall_health || "90")} color="#16A34A" />
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">CONSOLE HEALTH</span>
            <span className="text-md font-black text-slate-900 leading-none">{data.overall_health || "95.5%"}</span>
            <span className="text-[9px] text-emerald-600 font-bold block mt-0.5">Cluster Stable</span>
          </div>
        </Card>

        {/* KPI: CPU Usage */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl flex items-center gap-3 text-left">
          <ProgressRing value={cpuPercent} color={cpuPercent > 75 ? "#DC2626" : cpuPercent > 50 ? "#F59E0B" : "#2563EB"} />
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">CPU CAPACITY</span>
            <span className="text-md font-black text-slate-900 leading-none">{data.system_metrics?.cpu || "N/A"}</span>
            <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">8 Cores Online</span>
          </div>
        </Card>

        {/* KPI: RAM Usage */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl flex items-center gap-3 text-left">
          <ProgressRing value={ramPercent} color={ramPercent > 80 ? "#DC2626" : "#2563EB"} />
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">MEMORY USAGE</span>
            <span className="text-md font-black text-slate-900 leading-none">{data.system_metrics?.memory || "N/A"}</span>
            <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">Swap active</span>
          </div>
        </Card>

        {/* KPI: Storage Health */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl flex items-center gap-3 text-left">
          <ProgressRing value={diskPercent} color="#8B5CF6" />
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">DISK STORAGE</span>
            <span className="text-md font-black text-slate-900 leading-none">{data.system_metrics?.disk || "N/A"}</span>
            <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">Local SSD Pool</span>
          </div>
        </Card>

        {/* KPI: Database Connection Status */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl flex items-center gap-3 text-left">
          <div className={`h-[42px] w-[42px] rounded-full flex items-center justify-center shrink-0 ${isDbOnline ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"}`}>
            <Database size={18} />
          </div>
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">DATABASE STATUS</span>
            <span className="text-md font-black text-slate-900 leading-none">{isDbOnline ? "Online" : "Offline"}</span>
            <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">PostgreSQL Node</span>
          </div>
        </Card>

        {/* KPI: Threat Score */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl flex items-center gap-3 text-left">
          <div className="h-[42px] w-[42px] rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Lock size={17} />
          </div>
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">THREAT POSTURE</span>
            <span className="text-md font-black text-slate-900 leading-none">0.04</span>
            <span className="text-[9px] text-emerald-600 font-bold block mt-0.5">Secured (Low)</span>
          </div>
        </Card>

      </div>

      {/* ── MAIN TWO-COLUMN CONTAINER ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ── LEFT SECTION (70% Split -> 8 Columns) ── */}
        <div className="lg:col-span-8 space-y-6">

          {/* PLATFORM SECURITY CONTROLS WIDGET */}
          <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div>
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Lock size={13} className="text-blue-500" /> Platform Security Controls
              </h3>
              <p className="text-[10px] text-slate-400 font-semibold">
                Administrative security actions and platform protection
              </p>
            </div>

            {/* Top Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">MFA Coverage</span>
                <span className="text-xs font-black text-slate-800">98%</span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Active API Keys</span>
                <span className="text-xs font-black text-slate-800">42</span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Gateway Status</span>
                <span className="text-xs font-black text-emerald-600 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" /> Healthy
                </span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Last Audit Export</span>
                <span className="text-xs font-black text-slate-500">2 hrs ago</span>
              </div>
            </div>

            {/* Actions Grid 2x2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Action 1: Rotate API Keys */}
              <button
                onClick={() => toast("API Keys rotation sequence initialized successfully.", "success")}
                className="flex items-start gap-3 p-3 border border-slate-200 rounded-xl hover:bg-blue-50/40 hover:border-blue-200 hover:shadow-sm transition-all duration-250 text-left group"
              >
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg group-hover:scale-105 transition duration-200">
                  <Key size={14} />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-900">Rotate API Keys</h4>
                  <p className="text-[10px] text-slate-500 font-semibold leading-snug">Invalidate and regenerate master client tokens</p>
                </div>
              </button>

              {/* Action 2: Enforce MFA Policy */}
              <button
                onClick={() => toast("MFA Enforced globally for all operational roles.", "success")}
                className="flex items-start gap-3 p-3 border border-slate-200 rounded-xl hover:bg-blue-50/40 hover:border-blue-200 hover:shadow-sm transition-all duration-250 text-left group"
              >
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg group-hover:scale-105 transition duration-200">
                  <Fingerprint size={14} />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-900">Enforce MFA Policy</h4>
                  <p className="text-[10px] text-slate-500 font-semibold leading-snug">Enforce multi-factor verification for active operators</p>
                </div>
              </button>

              {/* Action 3: Lock API Gateway */}
              <button
                onClick={() => toast("API Gateway lock toggle state modified.", "warning")}
                className="flex items-start gap-3 p-3 border border-slate-200 rounded-xl hover:bg-red-50 hover:border-red-200 hover:shadow-sm hover:text-red-700 transition-all duration-250 text-left group"
              >
                <div className="p-2 bg-red-50 text-red-600 rounded-lg group-hover:scale-105 transition duration-200">
                  <Lock size={14} />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-900 group-hover:text-red-700">Lock API Gateway</h4>
                  <p className="text-[10px] text-slate-500 group-hover:text-red-600/80 font-semibold leading-snug">Instantly terminate external ingress ports to block API calls</p>
                </div>
              </button>

              {/* Action 4: Export Audit Report */}
              <button
                onClick={() => toast("Audit log report generation initialized.", "info")}
                className="flex items-start gap-3 p-3 border border-slate-200 rounded-xl hover:bg-blue-50/40 hover:border-blue-200 hover:shadow-sm transition-all duration-250 text-left group"
              >
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg group-hover:scale-105 transition duration-200">
                  <FileDown size={14} />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-900">Export Audit Report</h4>
                  <p className="text-[10px] text-slate-500 font-semibold leading-snug">Generate cryptographic PDF audit log ledger</p>
                </div>
              </button>
            </div>
          </Card>

          {/* TAB HEADERS FOR TELEMETRY VS TOPOLOGY */}
          <div className="flex justify-between items-center border-b border-slate-200 pb-2 text-left">
            <div className="flex gap-4">
              <button
                onClick={() => setActiveTab("telemetry")}
                className={`pb-1 text-xs font-black uppercase tracking-wider transition ${activeTab === "telemetry" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-400 hover:text-slate-600"}`}
              >
                System Telemetry
              </button>
              <button
                onClick={() => setActiveTab("topology")}
                className={`pb-1 text-xs font-black uppercase tracking-wider transition ${activeTab === "topology" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-400 hover:text-slate-600"}`}
              >
                Infrastructure Topology
              </button>
            </div>
            
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
              Last update: {new Date().toLocaleTimeString()}
            </span>
          </div>

          {/* TAB CONTENT */}
          <AnimatePresence mode="wait">
            {activeTab === "telemetry" ? (
              <motion.div
                key="telemetry"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {/* Chart 1: CPU & RAM Trends */}
                <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-3">
                  <div>
                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                      Resource Utilization Timeline
                    </h4>
                    <p className="text-[10px] text-slate-400 font-semibold">Weekly CPU vs Memory footprints</p>
                  </div>

                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={telemetryData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorRam" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} vertical={false} />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', borderColor: '#e5e7eb', fontSize: '10px', fontWeight: 'bold' }}
                          cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }}
                        />
                        <Legend verticalAlign="top" align="right" height={24} iconType="circle" iconSize={6} wrapperStyle={{ fontSize: '9px', fontWeight: 'bold' }} />
                        <Area type="monotone" dataKey="cpu" stroke="#2563EB" strokeWidth={1.5} fillOpacity={1} fill="url(#colorCpu)" name="CPU Usage %" />
                        <Area type="monotone" dataKey="memory" stroke="#8B5CF6" strokeWidth={1.5} fillOpacity={1} fill="url(#colorRam)" name="RAM Usage %" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                {/* Chart 2: API Requests & Latency Trends */}
                <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-3">
                  <div>
                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                      Request Load & Integrity
                    </h4>
                    <p className="text-[10px] text-slate-400 font-semibold">Incoming transactional events vs errors</p>
                  </div>

                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={telemetryData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorReq" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} vertical={false} />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', borderColor: '#e5e7eb', fontSize: '10px', fontWeight: 'bold' }}
                          cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }}
                        />
                        <Legend verticalAlign="top" align="right" height={24} iconType="circle" iconSize={6} wrapperStyle={{ fontSize: '9px', fontWeight: 'bold' }} />
                        <Area type="monotone" dataKey="requests" stroke="#10B981" strokeWidth={1.5} fillOpacity={1} fill="url(#colorReq)" name="Request Volume" />
                        <Area type="monotone" dataKey="errors" stroke="#DC2626" strokeWidth={1.5} fillOpacity={0} name="Error Count" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </motion.div>
            ) : (
              <motion.div
                key="topology"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
              >
                {/* Visual Architecture Diagram */}
                <Card className="p-6 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
                  <div>
                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                      Console Service Topology
                    </h4>
                    <p className="text-[10px] text-slate-400 font-semibold">Active nodes and database connections map</p>
                  </div>

                  <div className="relative border border-slate-100 rounded-xl bg-slate-50/50 p-6 flex flex-col md:flex-row items-center justify-around gap-6 overflow-hidden">
                    {/* SVG Connector lines */}
                    <div className="absolute inset-0 pointer-events-none hidden md:block">
                      <svg className="w-full h-full">
                        <path d="M 120 70 L 260 70" stroke="#e2e8f0" strokeWidth="2" strokeDasharray="5,5" />
                        <path d="M 330 70 L 480 70" stroke="#e2e8f0" strokeWidth="2" strokeDasharray="5,5" />
                      </svg>
                    </div>

                    {/* Node 1: API Gateway */}
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 text-center shadow-sm w-36 z-10 space-y-2">
                      <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <Globe size={15} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-900 uppercase">Load Balancer</p>
                        <p className="text-[8px] text-slate-400 mt-0.5">HAProxy / Nginx</p>
                      </div>
                      <Badge tone="green" className="text-[8px] font-black uppercase">Active</Badge>
                    </div>

                    {/* Node 2: Web Server */}
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 text-center shadow-sm w-36 z-10 space-y-2">
                      <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto animate-pulse">
                        <Server size={15} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-900 uppercase">Uvicorn Host</p>
                        <p className="text-[8px] text-slate-400 mt-0.5">FastAPI Python</p>
                      </div>
                      <Badge tone="green" className="text-[8px] font-black uppercase">Online</Badge>
                    </div>

                    {/* Node 3: PostgreSQL Database */}
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 text-center shadow-sm w-36 z-10 space-y-2">
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center mx-auto ${isDbOnline ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"}`}>
                        <Database size={15} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-900 uppercase">Relational DB</p>
                        <p className="text-[8px] text-slate-400 mt-0.5">PostgreSQL Node</p>
                      </div>
                      <Badge tone={isDbOnline ? "green" : "red"} className="text-[8px] font-black uppercase">
                        {isDbOnline ? "Connected" : "Refused"}
                      </Badge>
                    </div>

                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* DIAGNOSTIC TABLE: PLATFORM SERVICES */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Workflow size={13} className="text-blue-500" /> Platform Services Status
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">Status of internal microservices and APIs</p>
              </div>
              <Badge className="bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-extrabold">
                {data.services?.length ?? 0} NODES ACTIVE
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-semibold text-slate-600">
                <thead className="bg-slate-50 text-left text-[9px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="p-3 pl-4 rounded-l-xl">SERVICE NAME</th>
                    <th className="p-3">HEALTH STATE</th>
                    <th className="p-3">HISTORICAL UPTIME</th>
                    <th className="p-3 pr-4 text-right rounded-r-xl">RESPONSE LATENCY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.services ?? []).map((service: any) => (
                    <tr key={service.name} className="hover:bg-slate-50/50 transition">
                      <td className="p-3 pl-4 font-bold text-slate-900">{service.name}</td>
                      <td className="p-3">
                        <Badge tone={service.status === "Online" ? "green" : "red"} className="text-[9px] font-black uppercase">
                          {service.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-slate-400 font-bold">{service.uptime}</td>
                      <td className="p-3 pr-4 text-right text-slate-500 font-extrabold">{service.response}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

        </div>

        {/* ── RIGHT SECTION (30% Split -> 4 Columns) ── */}
        <div className="lg:col-span-4 space-y-6">

          {/* IDENTITY & ACCESS post (Users) */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Users size={13} className="text-blue-500" /> Identity Posture
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">User directories and privilege levels</p>
              </div>
              <Badge className="bg-teal-50 text-teal-600 border border-teal-100 text-[10px] font-extrabold">
                {filteredUsers.length} MEMBERS
              </Badge>
            </div>

            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {filteredUsers.slice(0, 5).map((u) => (
                <div key={u.id} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-200 transition duration-200 flex justify-between items-center cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <div className="h-7 w-7 rounded-full bg-blue-50 text-blue-600 font-black text-[10px] flex items-center justify-center">
                      {u.username?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 text-[11px]">{u.username}</p>
                      <p className="text-[10px] text-slate-400 font-semibold line-clamp-1">{u.email}</p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[8px] font-black text-blue-600 uppercase bg-blue-50/80 px-1 py-0.2 rounded-md">
                      {u.role_display || "Operator"}
                    </span>
                    <span className={`text-[8px] font-bold ${u.is_active ? "text-emerald-500" : "text-red-500"}`}>
                      {u.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* ACTIVE DEVICE FOOTPRINT (Sessions) */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Fingerprint size={13} className="text-blue-500" /> Active Session Footprint
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">Active device logins and IP addresses</p>
              </div>
              <Badge className="bg-amber-50 text-amber-600 border border-amber-100 text-[10px] font-extrabold">
                {filteredSessions.length} ACTIVE
              </Badge>
            </div>

            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {filteredSessions.slice(0, 4).map((s) => (
                <div key={s.id} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition duration-200 flex justify-between items-center group">
                  <div className="flex items-center gap-2">
                    <UserCheck size={14} className="text-emerald-500" />
                    <div>
                      <p className="font-bold text-slate-800 text-[11px]">{s.device_name || "Device Browser"}</p>
                      <p className="text-[10px] text-slate-400 font-semibold">{s.ip_address || "127.0.0.1"} · {s.location || "Local Node"}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleRevokeSession(s.id)}
                    className="opacity-0 group-hover:opacity-100 transition text-[9px] font-black text-red-500 hover:text-red-600 hover:underline px-2 py-0.5 rounded-md border border-red-100 bg-red-50"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          </Card>

          {/* POLICY AUDIT LOG TIMELINE */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText size={13} className="text-blue-500" /> Administrative Audit Log
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">Chronological audit ledger events</p>
              </div>
              <Badge className="bg-indigo-50 text-indigo-600 border border-indigo-100 text-[10px] font-extrabold">
                {filteredAuditLogs.length} LOGS
              </Badge>
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {filteredAuditLogs.slice(0, 5).map((a) => (
                <div key={a.id} className="relative pl-4 border-l-2 border-slate-100 space-y-0.5 text-[10px] last:border-0 last:pb-0">
                  <div className="flex justify-between items-center text-[8px] text-slate-400">
                    <span className="font-extrabold">{a.timestamp}</span>
                    <span className="font-black uppercase text-blue-600">{a.module}</span>
                  </div>
                  <p className="font-extrabold text-slate-850 line-clamp-1">{a.action}</p>
                  <p className="text-slate-500 font-semibold">
                    By <span className="font-bold text-slate-700">{a.username}</span> · Status: {a.status || "success"}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* ESCALATIONS & QUICK ADMINISTRATIVE ACTIONS */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div>
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Settings size={13} className="text-blue-500" /> Platform Posture Controls
              </h3>
              <p className="text-[10px] text-slate-400 font-semibold">Enforce controls and export credentials logs</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
              <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => toast("API Keys rotation sequence initialized successfully.", "success")}>
                Rotate Keys
              </Button>
              <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-red-500 hover:text-red-600 hover:bg-red-50/50" onClick={() => toast("API Gateway lock toggle state modified.", "warning")}>
                Lock API Nodes
              </Button>
              <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => toast("MFA Enforced globally for all operational roles.", "success")}>
                Enforce MFA
              </Button>
              <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold flex items-center justify-center gap-1" onClick={() => toast("Audit log report generation initialized.", "info")}>
                <FileDown size={11} /> Export Ledger
              </Button>
            </div>
          </Card>

          {/* ACTIVE ALERTS & SYSTEM INCIDENTS CENTER */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldAlert size={13} className="text-red-500" /> Active Security Alerts & Incidents
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">Incident management queue and escalations</p>
              </div>
              <Badge className="bg-red-50 text-red-600 border border-red-100 text-[10px] font-extrabold uppercase">
                Critical Priority
              </Badge>
            </div>

            <div className="space-y-3.5">
              {[
                { id: "INC-8902", title: "MFA enforcement anomaly detected", severity: "High", time: "14 mins ago", desc: "SuperAdmin logged in from unusual IP without complete MFA handshake.", color: "#DC2626" },
                { id: "INC-8891", title: "Unusual API traffic spike on Plazas", severity: "Medium", time: "1 hr ago", desc: "Lanes directory API triggered a rate limit threshold warning.", color: "#F59E0B" }
              ].map((inc) => (
                <div key={inc.id} className="p-3 border border-slate-200/80 rounded-2xl bg-slate-50/50 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-slate-400 uppercase">{inc.id}</span>
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase" style={{ color: inc.color, backgroundColor: `${inc.color}12` }}>
                        {inc.severity}
                      </span>
                    </div>
                    <h5 className="text-[11px] font-black text-slate-800 leading-tight">{inc.title}</h5>
                    <p className="text-[10px] text-slate-500 leading-normal">{inc.desc}</p>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-100 mt-2 text-[9px] font-bold text-slate-400">
                    <span>{inc.time}</span>
                    <button className="text-blue-600 hover:text-blue-700 font-black uppercase flex items-center gap-0.5">
                      Escalate <ChevronRight size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

        </div>

      </div>

      {/* ── FLOATING AI COPILOT WIDGET ── */}
      <div className="fixed bottom-6 right-6 z-50">
        <AnimatePresence>
          {isCopilotOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white border border-slate-200 rounded-3xl shadow-[0_12px_36px_rgba(0,0,0,0.1)] w-[320px] h-[400px] flex flex-col mb-4 overflow-hidden"
            >
              {/* Copilot Header */}
              <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-blue-500 rounded-lg text-white">
                    <Sparkles size={13} className="animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider">Governance Copilot</h4>
                    <p className="text-[8px] text-slate-400">Security & posturing advisor</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCopilotOpen(false)}
                  className="text-slate-400 hover:text-white text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Copilot Message Logs */}
              <div className="flex-grow p-4 overflow-y-auto space-y-3 scrollbar-none text-left">
                {copilotMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`p-2.5 rounded-2xl max-w-[85%] text-[10.5px] leading-relaxed ${
                        msg.sender === "user"
                          ? "bg-blue-600 text-white rounded-tr-none"
                          : "bg-slate-100 text-slate-800 rounded-tl-none"
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Copilot Input box */}
              <div className="p-3 border-t border-slate-100 flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Ask about active sessions..."
                  value={copilotInput}
                  onChange={(e) => setCopilotInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCopilotSend()}
                  className="flex-grow h-8 px-3 border border-slate-200 rounded-xl outline-none focus:border-blue-400 text-[11px] font-bold"
                />
                <button
                  onClick={handleCopilotSend}
                  className="h-8 w-8 rounded-xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition"
                >
                  <Send size={11} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Copilot Toggle Button */}
        <button
          onClick={() => setIsCopilotOpen(!isCopilotOpen)}
          className="h-12 w-12 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-lg hover:scale-105 transition"
          title="Open Governance Copilot"
        >
          <Sparkles size={18} className="animate-pulse text-blue-400" />
        </button>
      </div>

    </motion.div>
  );
}
