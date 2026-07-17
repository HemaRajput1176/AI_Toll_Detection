import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  Camera,
  CheckCircle,
  ChevronRight,
  Clock,
  Database,
  Eye,
  FileText,
  Filter,
  Flag,
  FolderOpen,
  GitBranch,
  Globe,
  ImageIcon,
  Link2,
  MapPin,
  MessageSquare,
  Mic,
  Network,
  Paperclip,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Route,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Terminal,
  TrendingUp,
  User,
  Users,
  Video,
  Zap,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { fetchCases } from "../services/api";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";

// ── TYPES ──────────────────────────────────────────────────────────────────
type TabKey = "evidence" | "journey" | "images" | "ocr" | "fastag" | "videos" | "documents" | "logs" | "activity";

const priorityTone = { High: "red", Medium: "amber", Low: "blue", New: "blue" } as const;

const mockJourneyEvents = [
  { time: "06:42 AM", plaza: "Delhi NH-44 North Gate", lane: "FASTag Lane 2", amount: "Rs 150.00", status: "Success", flag: false },
  { time: "08:17 AM", plaza: "Kundli Toll Plaza", lane: "Hybrid Lane 1", amount: "Rs 80.00", status: "Success", flag: false },
  { time: "10:55 AM", plaza: "Panipat Toll", lane: "FASTag Lane 4", amount: "Rs 120.00", status: "Failed", flag: true },
  { time: "12:38 PM", plaza: "Karnal Bypass Toll", lane: "FASTag Lane 2", amount: "Rs 90.00", status: "Success", flag: true },
  { time: "15:21 PM", plaza: "Ambala Cantt Toll", lane: "FASTag Lane 3", amount: "Rs 110.00", status: "Success", flag: false },
];

const mockEvidence = [
  { id: "EV-001", type: "Image",  name: "Front ANPR capture — NH-44 Gate", cam: "CAM-04", time: "06:42 AM", conf: 99.2 },
  { id: "EV-002", type: "OCR",   name: "Plate OCR extraction — KA19MF7890", cam: "CAM-04", time: "06:42 AM", conf: 98.7 },
  { id: "EV-003", type: "Image",  name: "Rear view capture — FASTag mismatch", cam: "CAM-07", time: "10:55 AM", conf: 97.1 },
  { id: "EV-004", type: "Video",  name: "Journey replay segment — Panipat", cam: "CAM-12", time: "10:55 AM", conf: 96.4 },
  { id: "EV-005", type: "FASTag", name: "FASTag balance anomaly log — FTID mismatch", cam: "SYSTEM", time: "12:38 PM", conf: 94.8 },
];

const mockLinkedVehicles = [
  { plate: "KA19MF7890", rel: "Primary Target", risk: 84 },
  { plate: "DL8CAB0921", rel: "Co-traveler", risk: 47 },
  { plate: "HR26BM2210", rel: "Associated Tag", risk: 31 },
];

const mockAiReasons = [
  "FASTag ID does not match registration state prefix (KA → DL mismatch)",
  "Speed profile between Kundli and Panipat exceeds plausible range by 2.4σ",
  "Same FTID detected simultaneously at two different plazas (cloned tag signature)",
  "Plate OCR confidence drops from 99.2% to 74.3% between cameras (possible swap)",
  "Route deviates 94% from historically observed corridor for this vehicle class",
];

// ── MAIN COMPONENT ─────────────────────────────────────────────────────────
export function Investigation() {
  const { data = [], isLoading } = useQuery({ queryKey: ["cases"], queryFn: fetchCases });
  const { toast } = useToast();
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("evidence");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("All");
  const [noteText, setNoteText] = useState("");
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());

  const rows = useMemo(
    () =>
      data.map((item) => ({
        ...item,
        score: Number.parseFloat(String(item.risk ?? item.risk_score ?? item.score ?? 0)) || 0,
        updated: item.updated ?? item.time ?? "",
      })),
    [data]
  );

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        r.vehicle?.toLowerCase().includes(q) ||
        String(r.case_id ?? "").toLowerCase().includes(q);
      const matchPriority = priorityFilter === "All" || r.priority === priorityFilter;
      return matchSearch && matchPriority;
    });
  }, [rows, searchQuery, priorityFilter]);

  const selected =
    rows.find((item) => String(item.case_id ?? item.vehicle) === selectedCaseId) ??
    rows[0] ??
    null;
  const selectedId = String(selected?.case_id ?? selected?.vehicle ?? "");

  const high       = rows.filter((i) => i.priority === "High").length;
  const closed     = rows.filter((i) => i.status === "Closed").length;
  const underReview = rows.filter((i) => i.status && i.status !== "Closed" && i.status !== "New").length;
  const fraudScore  = selected ? Math.min(99, selected.score + 12) : 0;

  const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
    { key: "evidence",   label: "Evidence",   icon: Shield },
    { key: "journey",    label: "Journey",    icon: Route },
    { key: "images",     label: "Images",     icon: ImageIcon },
    { key: "ocr",        label: "OCR",        icon: Terminal },
    { key: "fastag",     label: "FASTag",     icon: Database },
    { key: "videos",     label: "Videos",     icon: Video },
    { key: "documents",  label: "Documents",  icon: FileText },
    { key: "logs",       label: "Logs",       icon: BookOpen },
    { key: "activity",   label: "Activity",   icon: Activity },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr_280px] gap-4 animate-pulse h-[80vh]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-3 bg-[#F8FAFC] pb-6">

      {/* ── COMMAND HEADER ─────────────────────────────────── */}
      <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
        <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-xl">
              <Brain size={16} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">
                  INVESTIGATION COMMAND CENTER
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
              </div>
              <h1 className="text-base font-black text-slate-900 leading-tight">
                Case Intelligence Workspace
              </h1>
            </div>
            <div className="hidden lg:flex items-center gap-2 ml-4">
              <Badge tone="red"   className="text-[9px] font-black">{high} CRITICAL</Badge>
              <Badge tone="amber" className="text-[9px] font-black">{underReview} ACTIVE</Badge>
              <Badge tone="green" className="text-[9px] font-black">{closed} RESOLVED</Badge>
              <Badge tone="blue"  className="text-[9px] font-black">{rows.length} TOTAL</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Mic    size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer hover:text-blue-500 transition" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cases, plates, FASTag IDs…"
                className="w-full h-8 pl-8 pr-8 text-[11px] font-bold border border-slate-200 rounded-xl outline-none focus:border-blue-400 bg-slate-50/50 placeholder:text-slate-400"
              />
            </div>
            <Button variant="outline" className="h-8 rounded-xl text-[10px] font-bold border-slate-200 flex items-center gap-1">
              <Filter size={11} /> Filter
            </Button>
            <Button variant="outline" className="h-8 rounded-xl text-[10px] font-bold border-slate-200 flex items-center gap-1">
              <Plus size={11} /> New Case
            </Button>
            <Button variant="outline" className="h-8 rounded-xl border-slate-200">
              <RefreshCw size={11} />
            </Button>
          </div>
        </div>
      </Card>

      {/* ── THREE-COLUMN LAYOUT ────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr_280px] gap-3 items-start">

        {/* ══════════════════════════════════════════════════
            LEFT — CASE QUEUE
        ══════════════════════════════════════════════════ */}
        <div className="space-y-3">

          {/* Priority Filters */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Priority Filter</span>
              <Filter size={11} className="text-slate-400" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["All", "High", "Medium", "Low"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPriorityFilter(p)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition ${
                    priorityFilter === p
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </Card>

          {/* Case Queue */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
            <div className="flex items-center justify-between mb-2.5">
              <div>
                <h2 className="text-xs font-black text-slate-800 uppercase tracking-wider">Case Queue</h2>
                <p className="text-[9px] text-slate-400 font-semibold">
                  Sorted by risk · {filteredRows.length} cases
                </p>
              </div>
              <span className="h-5 w-5 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">
                {filteredRows.length}
              </span>
            </div>
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5">
              {filteredRows.length === 0 && (
                <div className="py-8 text-center text-[11px] text-slate-400 font-bold border border-dashed border-slate-200 rounded-xl">
                  No cases match filter
                </div>
              )}
              {filteredRows.map((row) => {
                const id     = String(row.case_id ?? row.vehicle);
                const active = id === selectedId;
                const risk   = Math.min(99, row.score + 12);
                return (
                  <button
                    key={id}
                    onClick={() => setSelectedCaseId(id)}
                    className={`w-full text-left rounded-xl p-2.5 transition-all duration-150 border ${
                      active
                        ? "border-blue-200 bg-blue-50 shadow-sm"
                        : "border-slate-100 bg-white hover:bg-slate-50 hover:border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-black text-slate-900 truncate">{row.vehicle}</span>
                          {bookmarked.has(id) && (
                            <Star size={9} className="text-amber-500 fill-amber-500 shrink-0" />
                          )}
                        </div>
                        <div className="text-[9px] text-slate-500 font-semibold mt-0.5 truncate">
                          {row.plaza || "Unknown plaza"}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge
                          tone={priorityTone[row.priority as keyof typeof priorityTone] ?? "blue"}
                          className="text-[8px] font-black px-1.5 py-0"
                        >
                          {row.priority ?? "New"}
                        </Badge>
                        <span
                          className={`text-[8px] font-black ${
                            risk > 70
                              ? "text-red-500"
                              : risk > 40
                              ? "text-amber-500"
                              : "text-emerald-600"
                          }`}
                        >
                          {risk.toFixed(0)}% risk
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-1 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          risk > 70 ? "bg-red-500" : risk > 40 ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                        style={{ width: `${risk}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                          row.status === "Closed"
                            ? "bg-emerald-50 text-emerald-600"
                            : row.status === "Under Review"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-blue-50 text-blue-600"
                        }`}
                      >
                        {row.status ?? "New"}
                      </span>
                      <span className="text-[8px] text-slate-400 font-mono">{id.slice(-8)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Bookmarks */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
            <div className="flex items-center gap-1.5 mb-2">
              <Star size={11} className="text-amber-500" />
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Bookmarked</span>
            </div>
            {bookmarked.size === 0 ? (
              <p className="text-[10px] text-slate-400 font-semibold py-2 text-center">No bookmarks yet</p>
            ) : (
              <div className="space-y-1">
                {[...bookmarked].map((id) => (
                  <button
                    key={id}
                    onClick={() => setSelectedCaseId(id)}
                    className="w-full text-left text-[10px] font-bold text-blue-600 hover:underline px-1 py-0.5 truncate"
                  >
                    {id}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Behavior Pattern Card */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-2.5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={14} className="text-emerald-500 font-bold" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">BEHAVIOR PATTERN</h3>
            </div>
            <div className="space-y-2 text-xs font-semibold">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Peak Offending Hours</span>
                <span className="text-slate-900 font-bold font-mono">10:00–13:00</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Preferred Corridor</span>
                <span className="text-slate-900 font-bold">NH-44 North</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Offense Frequency</span>
                <span className="text-slate-900 font-bold">3× per week</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Similar Cases Found</span>
                <span className="text-slate-900 font-bold">7 related</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Network Connections</span>
                <span className="text-slate-900 font-bold">2 linked</span>
              </div>
            </div>
          </Card>

          {/* Audit History Card */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-2.5">
            <div className="flex items-center gap-2 mb-3">
              <Activity size={14} className="text-slate-400 font-bold" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">AUDIT HISTORY</h3>
            </div>
            <div className="space-y-2 text-xs font-semibold">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Case opened</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-blue-600 font-bold">Sys</span>
                  <span className="text-slate-400 text-[10px]">06:50 AM</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Evidence enriched</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-blue-600 font-bold">AI</span>
                  <span className="text-slate-400 text-[10px]">06:52 AM</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Risk escalated</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-blue-600 font-bold">AI</span>
                  <span className="text-slate-400 text-[10px]">10:58 AM</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Assigned — Ravi Kumar</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-blue-600 font-bold">Sgt. Priya</span>
                  <span className="text-slate-400 text-[10px]">11:10 AM</span>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* ══════════════════════════════════════════════════
            CENTER — INVESTIGATION WORKSPACE
        ══════════════════════════════════════════════════ */}
        <div className="space-y-3">
          {selected ? (
            <>
              {/* Vehicle Profile Header */}
              <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2.5 rounded-xl ${
                        selected.score > 60 ? "bg-red-100" : "bg-blue-50"
                      }`}
                    >
                      <Shield
                        size={18}
                        className={selected.score > 60 ? "text-red-600" : "text-blue-600"}
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-black text-slate-900 font-mono tracking-wider">
                          {selected.vehicle}
                        </h2>
                        {selected.score > 60 && (
                          <Badge tone="red" className="text-[9px] font-black animate-pulse">
                            ⚠ HIGH RISK
                          </Badge>
                        )}
                        <button
                          onClick={() => {
                            const id = selectedId;
                            setBookmarked((prev) => {
                              const next = new Set(prev);
                              next.has(id) ? next.delete(id) : next.add(id);
                              return next;
                            });
                          }}
                          className="p-1 hover:bg-slate-100 rounded"
                        >
                          <Star
                            size={12}
                            className={
                              bookmarked.has(selectedId)
                                ? "text-amber-500 fill-amber-500"
                                : "text-slate-400"
                            }
                          />
                        </button>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 text-[10px] font-semibold text-slate-500">
                        <span className="flex items-center gap-1">
                          <MapPin size={9} /> {selected.plaza || "Unknown plaza"}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock size={9} /> {selected.updated || "—"}
                        </span>
                        <span className="flex items-center gap-1">
                          <FileText size={9} /> Case #{selectedId.slice(-8)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <Button
                      variant="outline"
                      className="h-7 rounded-xl border-slate-200 text-[9px] font-black flex items-center gap-1"
                      onClick={() => toast("Investigation report generated.", "success")}
                    >
                      <FileText size={10} /> Export
                    </Button>
                    <Button
                      variant="outline"
                      className="h-7 rounded-xl border-slate-200 text-[9px] font-black flex items-center gap-1"
                      onClick={() => toast("Officer assignment panel opened.", "info")}
                    >
                      <User size={10} /> Assign
                    </Button>
                    <Button
                      variant="outline"
                      className="h-7 rounded-xl border-red-100 bg-red-50 text-red-600 hover:bg-red-100 text-[9px] font-black flex items-center gap-1"
                      onClick={() => toast("Case escalated to senior investigator.", "warning")}
                    >
                      <Zap size={10} /> Escalate
                    </Button>
                  </div>
                </div>

                {/* Quick Stats Row */}
                <div className="grid grid-cols-4 gap-2 mt-4">
                  {[
                    {
                      label: "Risk Score",
                      value: `${Math.min(99, selected.score + 12).toFixed(0)}%`,
                      color: "text-red-600",
                      bg: "bg-red-50",
                      icon: ShieldAlert,
                    },
                    {
                      label: "Journey Hops",
                      value: "5 Plazas",
                      color: "text-blue-600",
                      bg: "bg-blue-50",
                      icon: Route,
                    },
                    {
                      label: "Evidence Items",
                      value: "5 Files",
                      color: "text-indigo-600",
                      bg: "bg-indigo-50",
                      icon: Paperclip,
                    },
                    {
                      label: "AI Confidence",
                      value: "92.4%",
                      color: "text-emerald-600",
                      bg: "bg-emerald-50",
                      icon: Brain,
                    },
                  ].map(({ label, value, color, bg, icon: Icon }) => (
                    <div key={label} className={`p-2.5 rounded-xl border border-slate-100 ${bg}`}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <Icon size={10} className={color} />
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider">
                          {label}
                        </span>
                      </div>
                      <p className={`text-sm font-black ${color}`}>{value}</p>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Journey Timeline */}
              <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Route size={13} className="text-blue-500" />
                    <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                      Vehicle Journey Timeline
                    </h3>
                    <Badge tone="blue" className="text-[8px] font-black">5 Events</Badge>
                  </div>
                  <Button
                    variant="outline"
                    className="h-6 rounded-lg text-[9px] font-black border-slate-200 flex items-center gap-1"
                  >
                    <Play size={9} /> Replay
                  </Button>
                </div>
                <div className="relative">
                  <div className="absolute left-[88px] top-0 bottom-0 w-px bg-slate-200" />
                  <div className="space-y-0">
                    {mockJourneyEvents.map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 py-1.5 hover:bg-slate-50/50 rounded-xl px-1.5 transition"
                      >
                        <span className="text-[9px] font-mono font-bold text-slate-400 w-20 shrink-0 pt-0.5 text-right">
                          {ev.time}
                        </span>
                        <div
                          className={`relative z-10 mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                            ev.flag ? "bg-red-500 ring-2 ring-red-200" : "bg-emerald-500"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black text-slate-800">{ev.plaza}</span>
                            {ev.flag && (
                              <span className="text-[8px] font-black text-red-500 bg-red-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                <AlertTriangle size={7} /> ANOMALY
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-0.5 text-[9px] text-slate-500 font-semibold">
                            <span>{ev.lane}</span>
                            <span>{ev.amount}</span>
                            <span className={ev.status === "Failed" ? "text-red-500" : "text-emerald-600"}>
                              {ev.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Tabbed Evidence Workspace */}
              <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl">
                <div className="flex items-center gap-0.5 overflow-x-auto mb-4 pb-1 border-b border-slate-100">
                  {TABS.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                        activeTab === key
                          ? "bg-blue-600 text-white"
                          : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                      }`}
                    >
                      <Icon size={9} />
                      {label}
                    </button>
                  ))}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15 }}
                  >
                    {/* EVIDENCE TAB */}
                    {activeTab === "evidence" && (
                      <div className="space-y-1.5">
                        {mockEvidence.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/30 transition group cursor-pointer"
                          >
                            <div
                              className={`p-1.5 rounded-lg shrink-0 ${
                                ev.type === "Image"
                                  ? "bg-indigo-50 text-indigo-600"
                                  : ev.type === "Video"
                                  ? "bg-purple-50 text-purple-600"
                                  : ev.type === "OCR"
                                  ? "bg-teal-50 text-teal-600"
                                  : "bg-amber-50 text-amber-600"
                              }`}
                            >
                              {ev.type === "Image"   && <ImageIcon size={12} />}
                              {ev.type === "Video"   && <Video size={12} />}
                              {ev.type === "OCR"     && <Terminal size={12} />}
                              {ev.type === "FASTag"  && <Database size={12} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[10px] font-black text-slate-800 truncate">{ev.name}</div>
                              <div className="text-[9px] text-slate-400 font-semibold">
                                {ev.cam} · {ev.time}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[9px] font-black ${
                                  ev.conf > 98
                                    ? "text-emerald-600"
                                    : ev.conf > 95
                                    ? "text-blue-600"
                                    : "text-amber-600"
                                }`}
                              >
                                {ev.conf}%
                              </span>
                              <Badge
                                tone={ev.type === "OCR" ? "teal" : "blue"}
                                className="text-[8px] font-black"
                              >
                                {ev.type}
                              </Badge>
                              <button
                                className="p-1 hover:bg-white rounded opacity-0 group-hover:opacity-100 transition"
                                onClick={() => toast(`${ev.name} — view opened`, "info")}
                              >
                                <Eye size={11} className="text-slate-400" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* JOURNEY TAB */}
                    {activeTab === "journey" && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { label: "Total Distance", value: "312 km",    icon: Route },
                            { label: "Duration",       value: "8h 39m",    icon: Clock },
                            { label: "Anomaly Points", value: "2 Flags",   icon: AlertTriangle },
                          ].map(({ label, value, icon: Icon }) => (
                            <div key={label} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                              <div className="flex items-center gap-1 mb-1">
                                <Icon size={10} className="text-blue-500" />
                                <span className="text-[8px] text-slate-400 font-black uppercase">{label}</span>
                              </div>
                              <p className="text-sm font-black text-slate-900">{value}</p>
                            </div>
                          ))}
                        </div>
                        <div className="h-32 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center relative overflow-hidden">
                          <svg className="w-full h-full" viewBox="0 0 500 120">
                            <polyline
                              points="30,60 120,40 210,70 310,30 400,50 470,60"
                              fill="none"
                              stroke="#3b82f6"
                              strokeWidth="2"
                              strokeDasharray="6,3"
                            />
                            {[
                              { cx: 30,  cy: 60, flag: false },
                              { cx: 120, cy: 40, flag: false },
                              { cx: 210, cy: 70, flag: true  },
                              { cx: 310, cy: 30, flag: true  },
                              { cx: 400, cy: 50, flag: false },
                            ].map((p, i) => (
                              <g key={i}>
                                <circle cx={p.cx} cy={p.cy} r="6"  fill={p.flag ? "#ef4444" : "#3b82f6"} opacity="0.9" />
                                <circle cx={p.cx} cy={p.cy} r="10" fill={p.flag ? "#ef4444" : "#3b82f6"} opacity="0.15" />
                              </g>
                            ))}
                          </svg>
                          <span className="absolute top-2 left-3 text-[8px] text-slate-400 font-black uppercase tracking-wider">
                            Route Visualization — NH-44 Corridor
                          </span>
                        </div>
                      </div>
                    )}

                    {/* OCR TAB */}
                    {activeTab === "ocr" && (
                      <div className="space-y-2">
                        {[
                          { plate: "KA19MF7890", conf: 99.2, cam: "CAM-04", time: "06:42 AM", match: true  },
                          { plate: "KA19MF7890", conf: 74.3, cam: "CAM-07", time: "10:55 AM", match: false },
                          { plate: "DL8CAB0921", conf: 97.8, cam: "CAM-12", time: "12:38 PM", match: false },
                        ].map((ocr, i) => (
                          <div
                            key={i}
                            className={`p-3 rounded-xl border ${
                              ocr.match
                                ? "border-emerald-200 bg-emerald-50/40"
                                : "border-red-200 bg-red-50/30"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <code className="text-sm font-black text-slate-900 bg-white border border-slate-200 px-2 py-0.5 rounded font-mono tracking-widest">
                                  {ocr.plate}
                                </code>
                                <Badge tone={ocr.match ? "green" : "red"} className="text-[8px] font-black">
                                  {ocr.match ? "MATCH" : "MISMATCH"}
                                </Badge>
                              </div>
                              <span
                                className={`text-[9px] font-black ${
                                  ocr.conf > 90 ? "text-emerald-600" : "text-red-500"
                                }`}
                              >
                                {ocr.conf}% · {ocr.cam} · {ocr.time}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* FASTAG TAB */}
                    {activeTab === "fastag" && (
                      <div className="space-y-3">
                        <div className="p-3 rounded-xl border border-red-200 bg-red-50/50">
                          <div className="flex items-center gap-2 mb-2">
                            <AlertTriangle size={12} className="text-red-500" />
                            <span className="text-[10px] font-black text-red-600 uppercase">
                              FASTag Anomaly Detected
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-700 font-semibold leading-relaxed">
                            FASTag ID{" "}
                            <code className="bg-white border border-slate-200 px-1 rounded font-mono">
                              FT-KA-98712
                            </code>{" "}
                            detected simultaneously at <strong>Panipat Toll</strong> and{" "}
                            <strong>Karnal Bypass</strong> — 62 km apart within a 14-minute window.
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { label: "FASTag ID",        value: "FT-KA-98712" },
                            { label: "Registered Owner", value: "Rajesh Kumar Sharma" },
                            { label: "Bank",             value: "Axis Bank Ltd" },
                            { label: "Balance",          value: "Rs 0.00 (depleted)" },
                          ].map(({ label, value }) => (
                            <div key={label} className="p-2 rounded-xl border border-slate-100 bg-slate-50">
                              <span className="text-[8px] font-black text-slate-400 uppercase block">{label}</span>
                              <span className="text-[10px] font-black text-slate-800 mt-0.5 block">{value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* OTHER TABS — backend placeholder */}
                    {["images", "videos", "documents", "logs", "activity"].includes(activeTab) && (
                      <div className="py-6 text-center border border-dashed border-slate-200 rounded-xl">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                          {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} — Backend Records
                        </p>
                        <p className="text-[9px] text-slate-400 font-semibold mt-1">
                          Files appear here when the backend produces records for this case.
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </Card>

              {/* Linked Vehicles */}
              <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl">
                <div className="flex items-center gap-2 mb-3">
                  <Network size={12} className="text-blue-500" />
                  <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                    Linked Vehicles &amp; Network
                  </h3>
                </div>
                <div className="space-y-1.5">
                  {mockLinkedVehicles.map((v) => (
                    <div
                      key={v.plate}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/20 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`h-2 w-2 rounded-full ${
                            v.risk > 70 ? "bg-red-500" : v.risk > 40 ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                        />
                        <code className="text-[10px] font-black text-slate-900">{v.plate}</code>
                        <span className="text-[9px] text-slate-400 font-semibold">{v.rel}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              v.risk > 70 ? "bg-red-500" : v.risk > 40 ? "bg-amber-500" : "bg-emerald-500"
                            }`}
                            style={{ width: `${v.risk}%` }}
                          />
                        </div>
                        <span
                          className={`text-[9px] font-black w-10 text-right ${
                            v.risk > 70 ? "text-red-500" : v.risk > 40 ? "text-amber-500" : "text-emerald-600"
                          }`}
                        >
                          {v.risk}%
                        </span>
                        <ChevronRight size={11} className="text-slate-300" />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Investigator Notes */}
              <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare size={12} className="text-blue-500" />
                  <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                    Investigator Notes
                  </h3>
                </div>
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add investigation notes, observations, or context for this case…"
                  className="w-full h-20 text-[11px] font-semibold text-slate-700 placeholder:text-slate-400 border border-slate-200 rounded-xl p-3 outline-none focus:border-blue-400 resize-none bg-slate-50/50"
                />
                <div className="flex justify-end mt-2">
                  <Button
                    variant="outline"
                    className="h-7 rounded-xl border-slate-200 text-[9px] font-black"
                    onClick={() => {
                      toast("Note saved to case record.", "success");
                      setNoteText("");
                    }}
                  >
                    Save Note
                  </Button>
                </div>
              </Card>
            </>
          ) : (
            <Card className="p-12 border-slate-200 bg-white shadow-sm rounded-2xl text-center">
              <Brain size={32} className="text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-black text-slate-500 uppercase tracking-wider">
                Select a case to begin investigation
              </h3>
              <p className="text-[11px] text-slate-400 font-semibold mt-1">
                Choose a case from the queue to load the full intelligence dossier.
              </p>
            </Card>
          )}
        </div>

        {/* ══════════════════════════════════════════════════
            RIGHT — AI COMMAND PANEL
        ══════════════════════════════════════════════════ */}
        <div className="space-y-3">

          {/* AI Copilot */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Sparkles size={11} className="text-blue-500 animate-pulse" />
              <span className="text-[9px] font-black text-slate-800 uppercase tracking-wider">AI Command Panel</span>
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
            </div>
            <div className="p-2.5 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-100 mb-3">
              <p className="text-[10px] font-black text-blue-700 mb-1">AI Assessment</p>
              <p className="text-[10px] font-semibold text-slate-700 leading-relaxed">
                {selected
                  ? "Corridor analysis maps a 92% correlation with cloned FASTag patterns. Vehicle exhibits classic dual-tag fraud signature. Recommend immediate interception protocol."
                  : "Select a case to activate AI analysis."}
              </p>
            </div>
            {selected && (
              <div className="space-y-1.5">
                <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider mb-1">
                  AI Reasoning Signals
                </p>
                {mockAiReasons.map((reason, i) => (
                  <div key={i} className="flex items-start gap-2 p-1.5 rounded-lg hover:bg-slate-50 transition">
                    <span
                      className={`text-[8px] font-black shrink-0 mt-0.5 ${
                        i < 2 ? "text-red-500" : "text-amber-500"
                      }`}
                    >
                      •
                    </span>
                    <span className="text-[9px] font-semibold text-slate-600 leading-snug">{reason}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Threat Intelligence */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
            <div className="flex items-center gap-1.5 mb-3">
              <ShieldAlert size={11} className="text-red-500" />
              <span className="text-[9px] font-black text-slate-800 uppercase tracking-wider">
                Threat Intelligence
              </span>
            </div>
            {selected ? (
              <div className="space-y-2">
                {[
                  { label: "Fraud Score",        value: fraudScore,                            color: "bg-red-500",    text: "text-red-600"    },
                  { label: "Repeat Offense",     value: Math.min(99, selected.score + 18),     color: "bg-amber-500",  text: "text-amber-600"  },
                  { label: "Cross-Camera Match", value: Math.min(99, selected.score + 15),     color: "bg-indigo-500", text: "text-indigo-600" },
                  { label: "AI Confidence",      value: Math.min(99, selected.score + 5),      color: "bg-blue-500",   text: "text-blue-600"   },
                  { label: "Fraud Probability",  value: Math.min(99, selected.score + 8),      color: "bg-rose-500",   text: "text-rose-600"   },
                ].map(({ label, value, color, text }) => (
                  <div key={label}>
                    <div className="flex items-center justify-between text-[9px] font-black mb-1">
                      <span className="text-slate-600">{label}</span>
                      <span className={text}>{value.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${value}%` }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                        className={`h-full rounded-full ${color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-4 text-center text-[10px] text-slate-400 font-semibold">
                Select case to view scores
              </div>
            )}
          </Card>

          {/* Recommended Actions */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
            <div className="flex items-center gap-1.5 mb-3">
              <Zap size={11} className="text-amber-500" />
              <span className="text-[9px] font-black text-slate-800 uppercase tracking-wider">
                Recommended Actions
              </span>
            </div>
            <div className="space-y-1.5">
              {[
                { label: "Dispatch Lane Intercept",   priority: "critical", icon: Radio    },
                { label: "Request CCTV Footage",      priority: "high",     icon: Camera   },
                { label: "Freeze FASTag Account",     priority: "high",     icon: Shield   },
                { label: "Assign Senior Investigator",priority: "medium",   icon: User     },
                { label: "Expand Cross-State Search", priority: "medium",   icon: Globe    },
                { label: "File FIR with Authority",   priority: "low",      icon: FileText },
              ].map(({ label, priority, icon: Icon }) => (
                <button
                  key={label}
                  onClick={() =>
                    toast(
                      `Action initiated: ${label}`,
                      priority === "critical" ? "warning" : "info"
                    )
                  }
                  className={`w-full flex items-center gap-2 p-2 rounded-xl text-left text-[9px] font-black transition hover:scale-[1.01] ${
                    priority === "critical"
                      ? "bg-red-50 border border-red-200 text-red-700 hover:bg-red-100"
                      : priority === "high"
                      ? "bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100"
                      : priority === "medium"
                      ? "bg-blue-50 border border-blue-100 text-blue-700 hover:bg-blue-100"
                      : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon size={10} />
                  <span className="flex-1">{label}</span>
                  <ArrowRight size={9} />
                </button>
              ))}
            </div>
          </Card>

          {/* Escalation Queue */}
          <Card className="p-3 border-slate-200 bg-white shadow-sm rounded-2xl">
            <div className="flex items-center gap-1.5 mb-3">
              <Users size={11} className="text-indigo-500" />
              <span className="text-[9px] font-black text-slate-800 uppercase tracking-wider">
                Escalation Queue
              </span>
            </div>
            <div className="space-y-2">
              {[
                { name: "Inspector Ravi Kumar", dept: "Traffic Crime Unit",   status: "Available"      },
                { name: "ACP Meena Sharma",     dept: "FASTag Fraud Cell",    status: "On Assignment"  },
                { name: "DCP Arun Singh",        dept: "Cybercrime Wing",      status: "Available"      },
              ].map(({ name, dept, status }) => (
                <div
                  key={name}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-100 hover:bg-slate-50 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <div className="h-6 w-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <User size={10} className="text-blue-600" />
                    </div>
                    <div>
                      <div className="text-[9px] font-black text-slate-800">{name}</div>
                      <div className="text-[8px] text-slate-400 font-semibold">{dept}</div>
                    </div>
                  </div>
                  <Badge
                    tone={status === "Available" ? "green" : "amber"}
                    className="text-[7px] font-black shrink-0"
                  >
                    {status}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  );
}
