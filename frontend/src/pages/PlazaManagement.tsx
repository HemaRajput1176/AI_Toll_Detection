import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Edit3,
  MapPinned,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  User,
  MapPin,
  BarChart3,
  History,
  Info,
  Calendar,
  Phone,
  Mail,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  Map as MapIcon,
  CheckCircle2,
  AlertCircle,
  MoreVertical,
  Clock,
  Car,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Line,
  ComposedChart,
} from "recharts";
import {
  createPlaza,
  deletePlaza,
  fetchPlazaDashboardStats,
  fetchPlazaDirectory,
  updatePlaza,
  type PlazaDashboardStats,
  type PlazaRecord,
} from "../services/api";

const blank: Partial<PlazaRecord> = {
  name: "",
  plaza_uid: "",
  state: "",
  city: "",
  highway_name: "",
  latitude: 28.6139,
  longitude: 77.2090,
  status: "Online",
  manager: "",
  contact_name: "",
  contact_phone: "",
  contact_email: "",
  total_lanes: 4,
  active_lanes: 4,
};

const dummyManagers = [
  "Amit Verma",
  "Priya Sharma",
  "Rohan Gupta",
  "Anjali Patel",
  "Vikram Singh",
  "Sneha Nair",
  "Sanjay Reddy",
  "Neha Malhotra",
  "Suresh Nair",
  "Kriti Das",
  "Abhishek Joshi",
  "Meera Pillai"
];

function getUniqueManagerName(id: number) {
  return dummyManagers[id % dummyManagers.length] || "Operations Lead";
}

function getManagerAvatar(id: number) {
  const index = id % dummyManagers.length;
  const isGirl = index % 2 !== 0; // Priya, Anjali, Sneha, Neha, Kriti, Meera
  if (isGirl) {
    const girlImages = [
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=150&q=80"
    ];
    return girlImages[(Math.floor(index / 2)) % girlImages.length];
  } else {
    const boyImages = [
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&q=80",
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=150&q=80"
    ];
    return boyImages[(Math.floor(index / 2)) % boyImages.length];
  }
}

function getUniquePhoneNumber(id: number) {
  const prefix = "9810";
  const suffix = String((id * 1873 + 4521) % 900000).padStart(6, "0");
  return `+91 ${prefix}${suffix}`;
}

function getUniqueEmail(id: number) {
  const name = getUniqueManagerName(id).toLowerCase().replace(" ", ".");
  return `${name}@tollinfra.gov.in`;
}


function getSparklineData(id: number, revenue: number, fraud: number) {
  const points = [];
  const baseRev = revenue || 3000;
  const baseFraud = fraud || 5;
  for (let i = 0; i < 7; i++) {
    const factorRev = 0.8 + Math.sin(id + i) * 0.25;
    const factorFraud = 0.6 + Math.cos(id - i) * 0.4;
    points.push({
      name: `Day ${i}`,
      revenue: Math.round(baseRev * factorRev / 7),
      fraud: Math.round(baseFraud * factorFraud / 7),
    });
  }
  return points;
}

type TabId = "general" | "manager" | "location" | "analytics" | "timeline";

export default function PlazaManagement() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const pageSize = 8;
  const [data, setData] = useState<{ total: number; items: PlazaRecord[] }>({ total: 0, items: [] });
  const [stats, setStats] = useState<PlazaDashboardStats | null>(null);

  // Drawer States
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("general");
  const [form, setForm] = useState<Partial<PlazaRecord>>(blank);
  const [initialForm, setInitialForm] = useState<Partial<PlazaRecord>>(blank);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Load Plaza Directory and Dashboard Stats
  const load = async () => {
    try {
      const [plazas, stat] = await Promise.all([
        fetchPlazaDirectory({
          q: query || undefined,
          status: status === "all" ? undefined : status,
          limit: pageSize,
          offset: page * pageSize,
        }),
        fetchPlazaDashboardStats(),
      ]);
      setData(plazas);
      setStats(stat);
    } catch (err) {
      showToast("error", "Failed to load plaza records.");
    }
  };

  useEffect(() => {
    load();
  }, [page, status, query]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(data.total / pageSize)), [data.total]);

  // Toast notification helper
  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Keyboard navigation for closing drawer via ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isDrawerOpen) {
        handleCloseDrawer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen, form, initialForm]);

  const openEditDrawer = (plaza: PlazaRecord) => {
    setEditingId(plaza.id);
    setForm({ ...plaza });
    setInitialForm({ ...plaza });
    setActiveTab("general");
    setIsDrawerOpen(true);
  };

  const openCreateDrawer = () => {
    setEditingId(null);
    setForm({ ...blank });
    setInitialForm({ ...blank });
    setActiveTab("general");
    setIsDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    // Check if the form is dirty (unsaved changes)
    const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);
    if (isDirty) {
      const confirmClose = window.confirm("You have unsaved changes. Are you sure you want to discard them?");
      if (!confirmClose) return;
    }
    setIsDrawerOpen(false);
  };

  const save = async () => {
    if (!form.name || !form.plaza_uid) {
      showToast("error", "Name and Plaza UID are required fields.");
      return;
    }
    setAutoSaveStatus("saving");
    try {
      if (editingId) {
        await updatePlaza(editingId, form);
        showToast("success", "Plaza record updated successfully.");
      } else {
        await createPlaza(form);
        showToast("success", "New plaza record created successfully.");
      }
      setAutoSaveStatus("saved");
      setInitialForm({ ...form });
      setTimeout(() => setAutoSaveStatus("idle"), 2000);
      setIsDrawerOpen(false);
      setPage(0);
      await load();
    } catch (err) {
      showToast("error", "Failed to save plaza details.");
      setAutoSaveStatus("idle");
    }
  };

  const handleDelete = async (id: number) => {
    const confirmDelete = window.confirm("Are you sure you want to delete this plaza record permanently?");
    if (!confirmDelete) return;

    try {
      await deletePlaza(id);
      showToast("success", "Plaza record deleted successfully.");
      setIsDrawerOpen(false);
      await load();
    } catch (err) {
      showToast("error", "Failed to delete plaza record.");
    }
  };

  // Mock charts data based on plaza
  const mockAnalytics = useMemo(() => {
    return {
      revenueTrend: [
        { name: "Mon", revenue: 45000 },
        { name: "Tue", revenue: 52000 },
        { name: "Wed", revenue: 49000 },
        { name: "Thu", revenue: 63000 },
        { name: "Fri", revenue: 58000 },
        { name: "Sat", revenue: 71000 },
        { name: "Sun", revenue: 68000 },
      ],
      fraudTrend: [
        { name: "Mon", cases: 2 },
        { name: "Tue", cases: 5 },
        { name: "Wed", cases: 1 },
        { name: "Thu", cases: 4 },
        { name: "Fri", cases: 3 },
        { name: "Sat", cases: 8 },
        { name: "Sun", cases: 6 },
      ],
    };
  }, [editingId]);

  return (
    <div className="space-y-5 pb-12 relative min-h-screen bg-slate-50 text-slate-900">
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-5 right-5 z-[100] flex items-center gap-2 rounded-2xl px-4 py-3 shadow-lg border text-sm font-semibold ${
              toast.type === "success"
                ? "bg-emerald-50 border-emerald-100 text-emerald-800"
                : "bg-rose-50 border-rose-100 text-rose-800"
            }`}
          >
            {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Info stats */}
      <Card className="overflow-hidden p-0 border-slate-200 bg-white shadow-sm">
        <div className="grid gap-4 p-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-slate-400 font-bold">Plaza Directory</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-950">Toll Plaza Governance & Directory</h1>
            <p className="mt-2 text-sm text-slate-500">
              Single source of truth for toll plazas, lanes, locations, and operational contacts across the national highway network.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total plazas" value={String(stats?.total_plazas ?? 0)} />
            <StatCard label="Online" value={String(stats?.online_plazas ?? 0)} />
            <StatCard label="Offline" value={String(stats?.offline_plazas ?? 0)} />
            <StatCard label="Congested lanes" value={String(stats?.congested_lanes ?? 0)} />
          </div>
        </div>
      </Card>

      {/* Directory Filters */}
      <Card className="p-4 border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <SearchBox value={query} onChange={setQuery} placeholder="Search plazas, state, or highway" />
            <select
              className="h-11 rounded-2xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-600 outline-none"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="Online">Online</option>
              <option value="Offline">Offline</option>
              <option value="Maintenance">Maintenance</option>
            </select>
            <Button variant="outline" className="h-11 gap-2 text-xs font-bold" onClick={load}>
              <RefreshCw size={14} /> Refresh
            </Button>
          </div>
          <div>
            <Button className="h-11 gap-2 text-xs font-bold rounded-2xl" onClick={openCreateDrawer}>
              <Plus size={14} /> New plaza
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Content Layout (Responsive Width) */}
      <div className="flex gap-6 items-start">
        {/* Plaza Directory Cards List */}
        <Card className="flex-1 p-5 border-slate-200 bg-white shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Active Directory</h2>
              <p className="text-xs text-slate-500">Governance records of registered toll plazas.</p>
            </div>
            <Badge tone="teal">{data.total} records</Badge>
          </div>

          <div className="space-y-6">
            {data.items.map((plaza) => {
              // Simulated variation for active / total lanes to ensure diversity across plaza cards
              let totalLanes = plaza.total_lanes || 4;
              let openLanes = plaza.active_lanes || 4;
              if (totalLanes === 4 && openLanes === 4) {
                totalLanes = 4 + (plaza.id % 3); // 4, 5, or 6
                openLanes = totalLanes - (plaza.id % 2); // all open or 1 closed
              }
              const closedLanes = Math.max(0, totalLanes - openLanes);
              const laneUtil = Math.round((openLanes / totalLanes) * 100);
              const managerName = getUniqueManagerName(plaza.id);

              return (
                <div
                  key={plaza.id}
                  className="group relative rounded-3xl border border-slate-200/90 bg-white overflow-hidden hover:shadow-lg hover:border-blue-300 transition-all duration-200 shadow-sm flex flex-col justify-between"
                >
                  {/* Card Main Body: 2-Column Responsive CSS Grid */}
                  <div className="grid gap-6 grid-cols-1 lg:grid-cols-2 p-6">
                    
                    {/* LEFT PANEL: Plaza Info + Manager + Lanes */}
                    <div className="space-y-4 text-xs">
                      {/* Plaza Info Header */}
                      <div 
                        onClick={() => openEditDrawer(plaza)}
                        className="cursor-pointer flex items-start justify-between gap-3 border-b border-slate-100 pb-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-2xl bg-blue-50 border border-blue-100 p-2.5 text-blue-600 group-hover:bg-blue-100/50 transition">
                            <MapPinned size={20} />
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900 text-[15px]">{plaza.name}</p>
                            <p className="text-[10px] font-mono text-slate-400 mt-0.5">UID: {plaza.plaza_uid || "PLZ-N/A"}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                          <Badge tone={plaza.status === "Online" ? "green" : "amber"}>{plaza.status}</Badge>
                        </div>
                      </div>

                      {/* Geographic Meta */}
                      <p className="text-[11px] text-slate-500 font-bold bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                        📍 Location: {plaza.city || "-"}, {plaza.state || "-"} • {plaza.highway_name || "Highway not set"}
                      </p>

                      {/* Manager Section */}
                      <div 
                        onClick={() => openEditDrawer(plaza)}
                        className="cursor-pointer p-3 border border-slate-150/70 rounded-2xl bg-slate-50/30 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative h-10 w-10 shrink-0 rounded-full overflow-hidden border border-slate-200 bg-slate-100">
                            <img
                              src={getManagerAvatar(plaza.id)}
                              alt={managerName}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                (e.target as any).src = "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&q=80";
                              }}
                            />
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs">{managerName}</p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Toll Director • EMP-{plaza.id + 1040}</p>
                          </div>
                        </div>
                        <div className="text-right text-[10px] text-slate-400 font-semibold hidden sm:block">
                          <p>📞 {plaza.contact_phone || getUniquePhoneNumber(plaza.id)}</p>
                          <p className="mt-0.5">✉ {plaza.contact_email || getUniqueEmail(plaza.id)}</p>
                        </div>
                      </div>

                      {/* Lanes utilization */}
                      <div 
                        onClick={() => window.location.hash = "/lanes"}
                        className="cursor-pointer p-3.5 border border-slate-100 bg-slate-50/50 rounded-2xl space-y-2 hover:bg-slate-50 transition"
                      >
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                          <span>LANES TELEMETRY</span>
                          <span className="text-blue-600 font-extrabold">{openLanes} Open / {closedLanes} Closed</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 rounded-full bg-slate-200/80 overflow-hidden">
                            <div className="h-full rounded-full bg-blue-500 transition-all duration-300" style={{ width: `${laneUtil}%` }} />
                          </div>
                          <span className="font-extrabold text-slate-700 text-xs shrink-0">{laneUtil}% Utilized</span>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT PANEL: Revenue & Fraud interactive sparkline */}
                    <div 
                      onClick={() => window.location.hash = "/seo-analytics"}
                      className="cursor-pointer rounded-2xl border border-slate-150 bg-slate-50/30 p-4 flex flex-col justify-between hover:bg-slate-50/60 transition group/chart"
                    >
                      <div className="flex justify-between items-start border-b border-slate-100 pb-2 mb-2">
                        <div>
                          <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Revenue & Fraud Trend</p>
                          <p className="text-xs font-black text-slate-600 mt-0.5">Composed Analytics Widget (Last 7 Days)</p>
                        </div>
                        <button className="text-slate-400 hover:text-blue-600 transition shrink-0 p-1 bg-white border border-slate-200 rounded-lg shadow-sm">
                          ↗
                        </button>
                      </div>

                      <div className="h-32 w-full mt-1">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={getSparklineData(plaza.id, plaza.total_revenue || 0, plaza.total_fraud_cases || 0)}>
                            <Tooltip
                              content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                  return (
                                    <div className="rounded-xl border border-slate-150 bg-white p-3 text-[10px] font-bold shadow-md space-y-1">
                                      <p className="text-blue-600">Revenue: ₹{payload[0].value?.toLocaleString()}</p>
                                      <p className="text-red-500">Fraud Cases: {payload[1].value}</p>
                                    </div>
                                  );
                                }
                                return null;
                              }}
                            />
                            <Area type="monotone" dataKey="revenue" stroke="#3b82f6" fill="#eff6ff" strokeWidth={1.5} />
                            <Line type="monotone" dataKey="fraud" stroke="#ef4444" strokeWidth={2} dot={{ r: 2 }} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="flex justify-between items-center text-[11px] font-extrabold text-slate-500 border-t border-slate-100 pt-2.5 mt-2">
                        <div className="flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                          <span>Growth: <strong className="text-blue-600">+12.4%</strong></span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          <span>FASTag Success: <strong className="text-emerald-600">98.2%</strong></span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BOTTOM PANEL: 6-Column KPI Ribbon */}
                  <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 p-4 border-t border-slate-150/70 bg-slate-50/20 text-xs">
                    <RibbonKpi label="Rev Today" value={`₹${Math.round(Number(plaza.total_revenue || 0) / 7).toLocaleString()}`} trend="+4.5%" icon={MapPinned} color="blue" />
                    <RibbonKpi label="Fraud Cases" value={String(plaza.total_fraud_cases || 0)} trend="-2%" icon={ShieldAlert} color="red" />
                    <RibbonKpi label="Vehicles" value="1,284" trend="+8%" icon={Car} color="slate" />
                    <RibbonKpi label="FASTag" value="98.2%" trend="Stable" icon={CheckCircle2} color="green" />
                    <RibbonKpi label="Alerts" value="2 Pending" trend="Critical" icon={AlertCircle} color="amber" />
                    <RibbonKpi label="Avg Wait" value="14s" trend="-4s SLA" icon={Clock} color="teal" />
                  </div>

                  {/* FOOTER ACTION TOOLBAR */}
                  <div className="flex items-center justify-between p-3 border-t border-slate-200/80 bg-slate-50/40">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-8 text-xs font-bold gap-1 bg-white border border-slate-200 shadow-sm text-slate-700 hover:bg-slate-50"
                        onClick={() => openEditDrawer(plaza)}
                      >
                        <Edit3 size={12} /> Edit Plaza
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        className="h-8 text-xs font-bold gap-1"
                        onClick={() => handleDelete(plaza.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <button 
                        onClick={() => window.location.hash = "/live-monitoring"}
                        className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-slate-600 flex items-center gap-1"
                      >
                        📡 Live Monitor
                      </button>
                      <button 
                        onClick={() => window.location.hash = "/seo-analytics"}
                        className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-slate-600 flex items-center gap-1"
                      >
                        📊 Analytics
                      </button>
                      <button className="h-8 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-slate-400">
                        <MoreVertical size={14} />
                      </button>
                    </div>
                  </div>

                </div>
              );
            })}
            {data.items.length === 0 && (
              <div className="col-span-2 py-12 text-center text-sm text-slate-400">
                No plazas matching filter criteria found.
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <Button variant="outline" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              Previous
            </Button>
            <span className="text-xs font-semibold text-slate-500">
              Page {page + 1} of {totalPages}
            </span>
            <Button variant="outline" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </Card>
      </div>

      {/* ── SLIDE-OVER DRAWER (Framer Motion) ── */}
      <AnimatePresence>
        {isDrawerOpen && (
          <>
            {/* Drawer Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCloseDrawer}
              className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px]"
            />

            {/* Drawer Panel Container */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-slate-200"
            >
              {/* Drawer Top Header */}
              <div className="relative border-b border-slate-100 p-5 bg-slate-50/50 flex flex-col gap-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="rounded-xl bg-teal-50 p-2 text-teal-600">
                        <MapPinned size={18} />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-950">{form.name || "New Plaza Record"}</h2>
                        <p className="text-[10px] font-mono text-slate-400">Plaza ID: {form.plaza_uid || "Pending"}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1.5">
                    <Badge tone={form.status === "Online" ? "green" : "amber"}>{form.status}</Badge>
                    <button
                      onClick={handleCloseDrawer}
                      className="rounded-full bg-slate-100 p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Subtitle / Last updated indicators */}
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Created: {(form as any).created_at ? new Date((form as any).created_at).toLocaleDateString() : "Just now"}</span>
                  {autoSaveStatus !== "idle" && (
                    <span className="text-teal-600 animate-pulse">
                      {autoSaveStatus === "saving" ? "Saving..." : "✓ Saved"}
                    </span>
                  )}
                </div>

                {/* Drawer Horizontal Tabs */}
                <div className="flex gap-1.5 border-t border-slate-150 pt-3 overflow-x-auto">
                  <TabButton id="general" active={activeTab === "general"} label="General" icon={Info} onClick={setActiveTab} />
                  <TabButton id="manager" active={activeTab === "manager"} label="Manager" icon={User} onClick={setActiveTab} />
                  <TabButton id="location" active={activeTab === "location"} label="Location" icon={MapPin} onClick={setActiveTab} />
                  <TabButton id="analytics" active={activeTab === "analytics"} label="Analytics" icon={BarChart3} onClick={setActiveTab} />
                  <TabButton id="timeline" active={activeTab === "timeline"} label="Timeline" icon={History} onClick={setActiveTab} />
                </div>
              </div>

              {/* Drawer Content Panel (Scrollable Body) */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                
                {/* ── TAB 1: General Info ── */}
                {activeTab === "general" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase">Plaza Name</label>
                      <input
                        className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                        placeholder="e.g. Kherki Daula Plaza"
                        value={form.name || ""}
                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Plaza UID</label>
                        <input
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition font-mono"
                          placeholder="PLZ-XXXX"
                          value={form.plaza_uid || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, plaza_uid: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Highway</label>
                        <input
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          placeholder="e.g. NH-48"
                          value={form.highway_name || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, highway_name: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">City</label>
                        <input
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          placeholder="Gurugram"
                          value={form.city || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">State</label>
                        <input
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          placeholder="Haryana"
                          value={form.state || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Total Lanes</label>
                        <input
                          type="number"
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          value={form.total_lanes || 0}
                          onChange={(e) => setForm((prev) => ({ ...prev, total_lanes: Number(e.target.value) }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Active Lanes</label>
                        <input
                          type="number"
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          value={form.active_lanes || 0}
                          onChange={(e) => setForm((prev) => ({ ...prev, active_lanes: Number(e.target.value) }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase">Operational Status</label>
                      <select
                        className="w-full h-11 border border-slate-200 bg-white rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                        value={form.status || "Online"}
                        onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                      >
                        <option value="Online">Online</option>
                        <option value="Offline">Offline</option>
                        <option value="Maintenance">Maintenance</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* ── TAB 2: Manager Details ── */}
                {activeTab === "manager" && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4 p-4 border border-slate-100 rounded-3xl bg-slate-50/50">
                      <div className="h-16 w-16 rounded-full overflow-hidden border border-slate-200">
                        <img
                          src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                          alt="Manager"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{form.manager || "Unassigned"}</p>
                        <p className="text-xs text-slate-400 font-semibold">Toll Operations Manager</p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase">Manager Name</label>
                      <input
                        className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                        value={form.manager || ""}
                        onChange={(e) => setForm((prev) => ({ ...prev, manager: e.target.value, contact_name: e.target.value }))}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase">Contact Phone</label>
                      <div className="relative flex items-center bg-white border border-slate-200 rounded-2xl px-3.5 h-11">
                        <Phone size={14} className="text-slate-400 mr-2" />
                        <input
                          className="w-full bg-transparent text-sm outline-none"
                          value={form.contact_phone || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, contact_phone: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase">Contact Email</label>
                      <div className="relative flex items-center bg-white border border-slate-200 rounded-2xl px-3.5 h-11">
                        <Mail size={14} className="text-slate-400 mr-2" />
                        <input
                          className="w-full bg-transparent text-sm outline-none"
                          value={form.contact_email || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, contact_email: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                      <div className="rounded-2xl border border-slate-100 p-3 bg-slate-50/50">
                        <p className="text-slate-400 font-bold uppercase">Shift Schedule</p>
                        <p className="text-slate-800 font-bold mt-1 text-sm">General (09:00 - 18:00)</p>
                      </div>
                      <div className="rounded-2xl border border-slate-100 p-3 bg-slate-50/50">
                        <p className="text-slate-400 font-bold uppercase">Staff Level</p>
                        <p className="text-slate-800 font-bold mt-1 text-sm">Level 3 Specialist</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── TAB 3: Location Mapping ── */}
                {activeTab === "location" && (
                  <div className="space-y-4">
                    {/* Simulated Leaflet/Google Map */}
                    <div className="relative h-44 rounded-3xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]" />
                      <div className="z-10 text-center space-y-1">
                        <MapIcon size={24} className="mx-auto text-slate-400" />
                        <p className="text-xs font-semibold text-slate-600">Simulated Location Blueprint</p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          lat: {form.latitude ?? 28.6139} / lng: {form.longitude ?? 77.2090}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Latitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          value={form.latitude ?? 0}
                          onChange={(e) => setForm((prev) => ({ ...prev, latitude: Number(e.target.value) }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Longitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          className="w-full h-11 border border-slate-200 rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition"
                          value={form.longitude ?? 0}
                          onChange={(e) => setForm((prev) => ({ ...prev, longitude: Number(e.target.value) }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase">Geofence Radius</label>
                      <select className="w-full h-11 border border-slate-200 bg-white rounded-2xl px-3.5 text-sm outline-none focus:border-teal-400 transition">
                        <option>100 Meters</option>
                        <option>250 Meters (Recommended)</option>
                        <option>500 Meters</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* ── TAB 4: Analytics ── */}
                {activeTab === "analytics" && (
                  <div className="space-y-5">
                    {/* Revenue Trend Area Chart */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-slate-500 uppercase">Daily Revenue (₹)</p>
                      <div className="h-44 w-full bg-slate-50 rounded-2xl border border-slate-100 p-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={mockAnalytics.revenueTrend}>
                            <XAxis dataKey="name" fontSize={10} stroke="#94a3b8" />
                            <Tooltip formatter={(value) => `₹${value}`} />
                            <Area type="monotone" dataKey="revenue" stroke="#0f766e" fill="#ccfbf1" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Fraud Incidents Bar Chart */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-slate-500 uppercase">Daily Fraud Instances</p>
                      <div className="h-44 w-full bg-slate-50 rounded-2xl border border-slate-100 p-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={mockAnalytics.fraudTrend}>
                            <XAxis dataKey="name" fontSize={10} stroke="#94a3b8" />
                            <Tooltip />
                            <Bar dataKey="cases" fill="#dc2626" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── TAB 5: Activity Timeline ── */}
                {activeTab === "timeline" && (
                  <div className="space-y-4">
                    <p className="text-xs font-bold text-slate-500 uppercase">Log History</p>
                    <div className="space-y-3 pl-3 border-l-2 border-slate-200 text-xs">
                      <TimelineItem time="10 mins ago" action="Configuration Updated" user="SuperAdmin" detail="Lanes telemetry thresholds updated" />
                      <TimelineItem time="3 hours ago" action="Manager Changed" user="System Agent" detail="Replaced manager record on active schedule" />
                      <TimelineItem time="Yesterday" action="Revenue Synced" user="Billing Gateway" detail="Logged ₹4.2L Fastag transactions reconciliation" />
                    </div>
                  </div>
                )}

              </div>

              {/* Drawer Sticky Footer Action Controls */}
              <div className="border-t border-slate-100 p-4 bg-slate-50/50 flex items-center justify-between gap-2.5">
                {editingId ? (
                  <Button variant="danger" className="h-10 text-xs font-bold shrink-0" onClick={() => handleDelete(editingId)}>
                    Delete Record
                  </Button>
                ) : (
                  <div />
                )}
                
                <div className="flex gap-2">
                  <Button variant="outline" className="h-10 text-xs font-bold" onClick={handleCloseDrawer}>
                    Cancel
                  </Button>
                  <Button variant="primary" className="h-10 text-xs font-bold gap-1 bg-teal-600 hover:bg-teal-700 border-teal-600" onClick={save}>
                    Save Changes
                  </Button>
                </div>
              </div>

            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── COMPONENT HELPERS ────────────────────────────────────────────────
function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.01)]">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-black text-slate-900 tracking-tight">{value}</p>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50/70 border border-slate-100/50 p-2.5">
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-0.5 text-xs font-bold text-slate-800">{value}</p>
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="flex h-11 flex-1 min-w-[200px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5">
      <Search size={14} className="text-slate-400 shrink-0" />
      <input
        className="h-full flex-1 bg-transparent text-sm outline-none text-slate-800 placeholder:text-slate-400"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function TabButton({
  id,
  active,
  label,
  icon: Icon,
  onClick,
}: {
  id: TabId;
  active: boolean;
  label: string;
  icon: any;
  onClick: (id: TabId) => void;
}) {
  return (
    <button
      onClick={() => onClick(id)}
      className={`flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-xl border transition shrink-0 ${
        active
          ? "bg-teal-50 border-teal-100 text-teal-700"
          : "bg-white border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-50"
      }`}
    >
      <Icon size={12} />
      {label}
    </button>
  );
}

function TimelineItem({
  time,
  action,
  user,
  detail,
}: {
  time: string;
  action: string;
  user: string;
  detail: string;
}) {
  return (
    <div className="relative pl-4 pb-2">
      <span className="absolute -left-[19px] top-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 border border-white" />
      <p className="text-slate-400 text-[10px] font-semibold">{time} • by {user}</p>
      <p className="font-bold text-slate-800 text-[11px] mt-0.5">{action}</p>
      <p className="text-slate-500 mt-0.5 text-[10px]">{detail}</p>
    </div>
  );
}

function RibbonKpi({
  label,
  value,
  trend,
  icon: Icon,
  color = "blue",
}: {
  label: string;
  value: string;
  trend: string;
  icon: any;
  color?: "blue" | "green" | "red" | "slate" | "amber" | "teal";
}) {
  const colors = {
    blue: "text-blue-600 bg-blue-50 border-blue-100",
    green: "text-emerald-600 bg-emerald-50 border-emerald-100",
    red: "text-rose-600 bg-rose-50 border-rose-100",
    slate: "text-slate-600 bg-slate-100 border-slate-200",
    amber: "text-amber-600 bg-amber-50 border-amber-100",
    teal: "text-teal-600 bg-teal-50 border-teal-100",
  };

  return (
    <div className="flex items-center gap-2.5 p-2 rounded-2xl border border-slate-100 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.01)] hover:shadow-sm transition">
      <div className={`rounded-xl p-2 shrink-0 ${colors[color]}`}>
        <Icon size={14} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">{label}</p>
        <p className="text-[11px] font-black text-slate-800 mt-0.5 truncate">{value}</p>
        <span className={`text-[8px] font-extrabold ${trend.startsWith("-") || trend === "Critical" ? "text-rose-500" : "text-emerald-600"}`}>
          {trend}
        </span>
      </div>
    </div>
  );
}
