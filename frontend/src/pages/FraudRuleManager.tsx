import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Edit3,
  ToggleLeft,
  ToggleRight,
  Search,
  SlidersHorizontal,
  TrendingUp,
  AlertTriangle,
  Play,
  History,
  Activity,
  Layers,
  Database,
  Terminal,
  Settings,
  HelpCircle,
  Folder,
  Tag,
  CheckCircle,
  Copy,
  Sliders,
  Filter,
  X,
  FileDown,
  FileUp,
  ShieldAlert,
  Clock,
} from "lucide-react";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { FormInput } from "../components/ui/FormInput";
import { FormSelect } from "../components/ui/FormSelect";
import { PageHeader } from "../components/ui/PageHeader";
import {
  createFraudRule,
  deleteFraudRule,
  fetchFraudRules,
  toggleFraudRule,
  updateFraudRule,
  type FraudRuleRecord,
} from "../services/api";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  Line,
  Legend,
  CartesianGrid,
  ComposedChart,
} from "recharts";

// ── Constants & Form Defaults ──────────────────────────────────────────────────
const CATEGORIES = ["Vehicle", "FASTag", "Metadata", "Operational"] as const;
const SEVERITIES = ["Critical", "High", "Medium", "Low"] as const;

const emptyRule: Partial<FraudRuleRecord> = {
  rule_key: "",
  name: "",
  description: "",
  category: "Vehicle",
  severity: "Medium",
  priority: 50,
  score_delta: 10,
  threshold: 0,
  rule_confidence: 0.8,
  enabled: true,
  conditions: "[]",
};

// ── Types for Visual Rule Builder ──────────────────────────────────────────────
interface VisualCondition {
  field: string;
  operator: string;
  value: string;
}

export default function FraudRuleManager() {
  const [rules, setRules] = useState<FraudRuleRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [minPriority, setMinPriority] = useState<number>(0);

  // Form State
  const [form, setForm] = useState<Partial<FraudRuleRecord>>(emptyRule);
  const [visualConditions, setVisualConditions] = useState<VisualCondition[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([
    { id: 1, timestamp: "2026-07-16 09:12:40", user: "Hema (SuperAdmin)", action: "UPDATED", rule: "Tailgating detection", detail: "Confidence threshold raised to 85%" },
    { id: 2, timestamp: "2026-07-16 08:04:15", user: "Hema (SuperAdmin)", action: "TOGGLED", rule: "FASTag Clone detection", detail: "Policy set to enabled" },
    { id: 3, timestamp: "2026-07-15 17:33:02", user: "Hema (SuperAdmin)", action: "CREATED", rule: "Plate spoofing checker", detail: "Initial database seed" },
  ]);

  // Load Rules Data
  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchFraudRules();
      setRules(data);
      setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    } catch (e) {
      console.error("Failed to load rules", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update visual conditions state when edit mode is triggered
  useEffect(() => {
    if (form.conditions) {
      try {
        const parsed = typeof form.conditions === "string" ? JSON.parse(form.conditions) : form.conditions;
        if (Array.isArray(parsed)) {
          setVisualConditions(parsed as VisualCondition[]);
        } else {
          setVisualConditions([]);
        }
      } catch (e) {
        setVisualConditions([]);
      }
    } else {
      setVisualConditions([]);
    }
  }, [form.conditions]);

  // Save changes to visual conditions back to the form conditions string
  const updateVisualConditions = (newConds: VisualCondition[]) => {
    setVisualConditions(newConds);
    setForm((prev) => ({
      ...prev,
      conditions: JSON.stringify(newConds),
    }));
  };

  const addConditionBlock = () => {
    const updated = [...visualConditions, { field: "plate_number", operator: "==", value: "UNKNOWN" }];
    updateVisualConditions(updated);
  };

  const removeConditionBlock = (idx: number) => {
    const updated = visualConditions.filter((_, i) => i !== idx);
    updateVisualConditions(updated);
  };

  const handleConditionChange = (idx: number, key: keyof VisualCondition, val: string) => {
    const updated = visualConditions.map((cond, i) => {
      if (i === idx) {
        return { ...cond, [key]: val };
      }
      return cond;
    });
    updateVisualConditions(updated);
  };

  // Form Operations
  const resetForm = () => {
    setForm(emptyRule);
    setVisualConditions([]);
    setEditingId(null);
    setFormError("");
    setShowCreateModal(false);
  };

  const handleEditClick = (rule: FraudRuleRecord) => {
    setEditingId(rule.id);
    setForm(rule);
    setShowCreateModal(true);
  };

  const handleCloneClick = (rule: FraudRuleRecord) => {
    setEditingId(null);
    setForm({
      ...rule,
      rule_key: `${rule.rule_key}_CLONE`,
      name: `${rule.name} (Copy)`,
    });
    setShowCreateModal(true);
  };

  const handleSave = async () => {
    if (!form.rule_key || !form.name) {
      setFormError("Rule key and name are required parameters.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...form,
        conditions: JSON.stringify(visualConditions),
        priority: Number(form.priority ?? 50),
        score_delta: Number(form.score_delta ?? 10),
        threshold: Number(form.threshold ?? 0),
        rule_confidence: Number(form.rule_confidence ?? 0.8),
      };

      if (editingId) {
        await updateFraudRule(editingId, payload);
        // Add audit trail log
        setAuditLogs((prev) => [
          {
            id: Date.now(),
            timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
            user: "Hema (SuperAdmin)",
            action: "UPDATED",
            rule: form.name,
            detail: "Modified parameters in visual rule editor.",
          },
          ...prev,
        ]);
      } else {
        await createFraudRule(payload);
        setAuditLogs((prev) => [
          {
            id: Date.now(),
            timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
            user: "Hema (SuperAdmin)",
            action: "CREATED",
            rule: form.name,
            detail: "Policy initialized from scratch builder.",
          },
          ...prev,
        ]);
      }
      resetForm();
      await loadData();
    } catch (e: any) {
      setFormError(e.response?.data?.detail || "Failed to commit rule changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (confirm(`Confirm deletion of security policy: "${name}"?`)) {
      try {
        await deleteFraudRule(id);
        setAuditLogs((prev) => [
          {
            id: Date.now(),
            timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
            user: "Hema (SuperAdmin)",
            action: "DELETED",
            rule: name,
            detail: "Removed policy configuration file.",
          },
          ...prev,
        ]);
        await loadData();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleToggle = async (id: number, currentEnabled: boolean, name: string) => {
    try {
      await toggleFraudRule(id);
      setAuditLogs((prev) => [
        {
          id: Date.now(),
          timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
          user: "Hema (SuperAdmin)",
          action: "TOGGLED",
          rule: name,
          detail: `Policy set to ${!currentEnabled ? "Enabled" : "Disabled"}.`,
        },
        ...prev,
      ]);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  // Advanced Filtering
  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      const matchesSearch =
        r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.rule_key.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === "all" || r.category === categoryFilter;
      const matchesSeverity = severityFilter === "all" || r.severity === severityFilter;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "enabled" ? r.enabled === true : r.enabled === false);
      const matchesPriority = (r.priority ?? 0) >= minPriority;

      return matchesSearch && matchesCategory && matchesSeverity && matchesStatus && matchesPriority;
    });
  }, [rules, searchQuery, categoryFilter, severityFilter, statusFilter, minPriority]);

  // Aggregate stats
  const stats = useMemo(() => {
    const total = rules.length;
    const enabled = rules.filter((r) => r.enabled).length;
    const disabled = total - enabled;
    const critical = rules.filter((r) => r.severity === "Critical").length;
    const avgConfidence =
      total > 0 ? rules.reduce((s, r) => s + (r.rule_confidence ?? 0.8), 0) / total : 0.8;

    return { total, enabled, disabled, critical, avgConfidence };
  }, [rules]);

  // Chart Mappings
  const chartDataByCategory = useMemo(() => {
    const counts: { [key: string]: number } = {};
    rules.forEach((r) => {
      counts[r.category] = (counts[r.category] || 0) + 1;
    });
    return Object.keys(counts).map((cat) => ({
      name: cat,
      value: counts[cat],
    }));
  }, [rules]);

  const weeklyTrendData = [
    { day: "Mon", triggers: 45, falsePositives: 2 },
    { day: "Tue", triggers: 58, falsePositives: 5 },
    { day: "Wed", triggers: 62, falsePositives: 4 },
    { day: "Thu", triggers: 35, falsePositives: 1 },
    { day: "Fri", triggers: 78, falsePositives: 8 },
    { day: "Sat", triggers: 90, falsePositives: 12 },
    { day: "Sun", triggers: 48, falsePositives: 3 },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16 font-sans text-slate-800 antialiased">
      <div className="max-w-[1600px] mx-auto px-6 py-6 space-y-6">
        
        {/* ── BREADCRUMB & HEADER ── */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span>Overview</span>
              <span>/</span>
              <span>Detection</span>
              <span>/</span>
              <span className="text-blue-600 font-bold">Rule Manager</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
              Fraud Rule Policy Manager
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-semibold">
              Manage automatic plate spoofing algorithms, FASTag clone flags, blacklist modifiers, and AI confidence parameters.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              className="h-9 text-xs font-bold bg-white border-slate-200 hover:bg-slate-50 gap-1.5"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh Telemetry
            </Button>
            <Button
              onClick={() => {
                setEditingId(null);
                setForm(emptyRule);
                setVisualConditions([]);
                setShowCreateModal(true);
              }}
              className="h-9 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm gap-1.5"
            >
              <Plus size={14} />
              Create Rule
            </Button>
          </div>
        </div>

        {/* ── ZONE 1: COMMAND TELETRAM KPIs ── */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiBox label="Total Policies" value={stats.total} detail="Active filters database" icon={Folder} />
          <KpiBox label="Enabled Rules" value={stats.enabled} detail="Executing live checks" icon={CheckCircle} color="text-green-600 bg-green-50" />
          <KpiBox label="Disabled Rules" value={stats.disabled} detail="Paused configuration states" icon={ToggleLeft} color="text-slate-400 bg-slate-50" />
          <KpiBox label="Critical Rules" value={stats.critical} detail="SLA override priority" icon={AlertTriangle} color="text-red-600 bg-red-50" />
          <KpiBox label="Avg AI Confidence" value={`${Math.round(stats.avgConfidence * 100)}%`} detail="Detection certainty target" icon={Activity} />
        </section>

        {/* ── MAIN WORKSPACE: TWO-COLUMN DESIGN ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          
          {/* LEFT SIDEBAR FILTERS (3 Columns) */}
          <div className="xl:col-span-3 space-y-4">
            <Card className="p-4 border-slate-200/80 bg-white shadow-sm rounded-2xl space-y-4">
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Filter size={13} className="text-blue-500" /> Filter Policies
              </h3>

              <div className="space-y-3 text-left">
                {/* Search */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Search Rules</label>
                  <div className="relative">
                    <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      className="w-full text-xs font-semibold h-9 pl-8 pr-3 border border-slate-200 rounded-xl outline-none focus:border-blue-400 bg-[#F8FAFC] hover:bg-slate-50/50 transition"
                      placeholder="Search rule key or name..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Category</label>
                  <FormSelect
                    className="h-9 text-xs font-semibold border-slate-200 rounded-xl bg-[#F8FAFC]"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All Categories</option>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </FormSelect>
                </div>

                {/* Severity */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Severity Level</label>
                  <FormSelect
                    className="h-9 text-xs font-semibold border-slate-200 rounded-xl bg-[#F8FAFC]"
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                  >
                    <option value="all">All Severities</option>
                    {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </FormSelect>
                </div>

                {/* Status */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Execution Status</label>
                  <FormSelect
                    className="h-9 text-xs font-semibold border-slate-200 rounded-xl bg-[#F8FAFC]"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All States</option>
                    <option value="enabled">Enabled Only</option>
                    <option value="disabled">Disabled Only</option>
                  </FormSelect>
                </div>

                {/* Priority slider */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                    <span>Min Priority</span>
                    <span className="text-slate-700">{minPriority}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={minPriority}
                    onChange={(e) => setMinPriority(Number(e.target.value))}
                    className="w-full accent-blue-600 h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                {/* Reset filters button */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("all");
                    setSeverityFilter("all");
                    setStatusFilter("all");
                    setMinPriority(0);
                  }}
                  className="w-full text-[10px] font-bold rounded-xl mt-2"
                >
                  Clear Filters
                </Button>
              </div>
            </Card>

            {/* AUDIT LOG TIMELINE */}
            <Card className="p-4 border-slate-200/80 bg-white shadow-sm rounded-2xl space-y-4">
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <History size={13} className="text-blue-500" /> Policy Audit Trail
              </h3>

              <div className="space-y-3.5 text-left">
                {auditLogs.map((log) => (
                  <div key={log.id} className="relative pl-4 border-l-2 border-slate-100 space-y-1 text-[11px] last:border-0 last:pb-0">
                    <div className="flex justify-between items-center text-[10px] text-slate-400">
                      <span className="font-bold">{log.timestamp}</span>
                      <span className={`px-1.5 py-0.2 rounded-md text-[8px] font-black uppercase ${
                        log.action === "CREATED" ? "bg-emerald-50 text-emerald-600" : (log.action === "DELETED" ? "bg-red-50 text-red-600" : "bg-blue-50 text-blue-600")
                      }`}>
                        {log.action}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 line-clamp-1">{log.rule}</p>
                    <p className="text-slate-500">{log.detail} by <span className="font-semibold text-slate-700">{log.user.split(" ")[0]}</span></p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* MAIN RULES TABLE AND GRAPH PANEL (9 Columns) */}
          <div className="xl:col-span-9 space-y-6">
            
            {/* SAVED RULES LIST */}
            <Card className="border-slate-200 bg-white shadow-sm rounded-2xl overflow-hidden">
              <div className="flex justify-between items-center p-4 border-b border-slate-100">
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Terminal size={13} className="text-blue-500" /> Active Security Rules
                </h3>
                <Badge className="bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-extrabold">
                  {filteredRules.length} POLICIES
                </Badge>
              </div>

              {filteredRules.length === 0 ? (
                <div className="text-center py-16">
                  <Sliders className="mx-auto mb-2 text-slate-300" size={24} />
                  <p className="text-xs text-slate-400 font-bold uppercase">No rules match the filtered query parameters</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 uppercase font-bold text-[9px]">
                        <th className="p-3.5 pl-5">Policy Rule Key / Name</th>
                        <th className="p-3.5">Category</th>
                        <th className="p-3.5">Severity</th>
                        <th className="p-3.5">Score Delta</th>
                        <th className="p-3.5">Confidence SLA</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 pr-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                      {filteredRules.map((rule) => {
                        const isCrit = rule.severity === "Critical";
                        const isHigh = rule.severity === "High";

                        return (
                          <tr key={rule.id} className="hover:bg-slate-50/40 transition duration-150">
                            <td className="p-3.5 pl-5">
                              <div>
                                <p className="font-bold text-slate-900 text-xs">{rule.name}</p>
                                <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{rule.rule_key}</p>
                              </div>
                            </td>
                            <td className="p-3.5 text-slate-500">{rule.category}</td>
                            <td className="p-3.5">
                              <Badge
                                className={
                                  isCrit
                                    ? "bg-red-50 text-red-600 border-red-100"
                                    : isHigh
                                    ? "bg-amber-50 text-amber-600 border-amber-100"
                                    : "bg-blue-50 text-blue-600 border-blue-100"
                                }
                              >
                                {rule.severity}
                              </Badge>
                            </td>
                            <td className="p-3.5 text-slate-900 font-bold">+{rule.score_delta}</td>
                            <td className="p-3.5">
                              <div className="flex items-center gap-1.5">
                                <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                                  <div
                                    className="h-full bg-blue-600 rounded-full"
                                    style={{ width: `${(rule.rule_confidence ?? 0.8) * 100}%` }}
                                  />
                                </div>
                                <span>{Math.round((rule.rule_confidence ?? 0.8) * 100)}%</span>
                              </div>
                            </td>
                            <td className="p-3.5">
                              <button
                                onClick={() => handleToggle(rule.id, rule.enabled, rule.name)}
                                className="text-slate-400 hover:text-slate-600 transition"
                                title="Toggle Rule Status"
                              >
                                {rule.enabled ? (
                                  <ToggleRight size={22} className="text-emerald-500" />
                                ) : (
                                  <ToggleLeft size={22} className="text-slate-300" />
                                )}
                              </button>
                            </td>
                            <td className="p-3.5 pr-5 text-right">
                              <div className="flex justify-end gap-2.5">
                                <button
                                  onClick={() => handleEditClick(rule)}
                                  className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                                  title="Edit Policy"
                                >
                                  <Edit3 size={12} />
                                </button>
                                <button
                                  onClick={() => handleCloneClick(rule)}
                                  className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                                  title="Clone Policy"
                                >
                                  <Copy size={12} />
                                </button>
                                <button
                                  onClick={() => handleDelete(rule.id, rule.name)}
                                  className="p-1 rounded hover:bg-slate-100 text-red-500 hover:text-red-600 transition"
                                  title="Delete Policy"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* RULE ENGINE ANALYTICS */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-5 text-left">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp size={13} className="text-blue-500" /> Rule Engine Analytics
                  </h3>
                  <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
                    Real-time fraud detection telemetry and rule execution insights.
                  </p>
                </div>
                
                <div className="flex items-center gap-2">
                  <select className="h-8 text-[11px] font-bold border border-slate-200 rounded-xl px-2.5 bg-white text-slate-600 outline-none hover:bg-slate-50 transition cursor-pointer">
                    <option>Last 7 Days</option>
                    <option>Last 30 Days</option>
                    <option>Last 90 Days</option>
                  </select>
                  <button
                    onClick={loadData}
                    className="p-2 border border-slate-200 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition"
                    title="Refresh Telemetry"
                  >
                    <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
                  </button>
                  <button className="flex items-center gap-1 h-8 text-[11px] font-bold border border-slate-200 rounded-xl px-3 text-slate-600 hover:bg-slate-50 transition">
                    <FileDown size={12} />
                    Export
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* LEFT SIDE (30% Split -> 4 Columns): Top Triggered Rules */}
                <div className="lg:col-span-4 space-y-3">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                    Top Triggered Rules
                  </h4>
                  
                  <div className="space-y-1.5">
                    {[
                      { name: "Blacklist Match", count: 420, severity: "Critical", color: "#DC2626", percentage: "34.4%", icon: ShieldAlert },
                      { name: "FASTag Cloning", count: 310, severity: "High", color: "#F59E0B", percentage: "25.4%", icon: Layers },
                      { name: "Plate Spoofing", count: 220, severity: "Medium", color: "#2563EB", percentage: "18.0%", icon: AlertTriangle },
                      { name: "Tailgating", count: 180, severity: "Medium", color: "#2563EB", percentage: "14.7%", icon: Activity },
                      { name: "Low Balance Alert", count: 90, severity: "Low", color: "#16A34A", percentage: "7.4%", icon: Clock },
                    ].map((rule) => {
                      const IconComponent = rule.icon;
                      return (
                        <div
                          key={rule.name}
                          className="p-2 rounded-xl transition duration-200 hover:bg-slate-50 border border-transparent hover:border-slate-100 flex flex-col gap-1 cursor-pointer"
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                              <IconComponent size={13} className="text-slate-500 shrink-0" />
                              <span className="font-bold text-slate-800 text-[11px]">{rule.name}</span>
                            </div>
                            <span
                              className="text-[9px] font-black px-1.5 py-0.5 rounded"
                              style={{ color: rule.color, backgroundColor: `${rule.color}12` }}
                            >
                              {rule.percentage}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 flex-grow bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(rule.count / 420) * 100}%` }}
                                transition={{ duration: 0.8, ease: "easeOut" }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: rule.color }}
                              />
                            </div>
                            <span className="text-[10px] font-black text-slate-500 shrink-0 w-6 text-right">
                              {rule.count}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT SIDE (70% Split -> 8 Columns): Weekly Fraud Detection Trend */}
                <div className="lg:col-span-8 space-y-3">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                    Weekly Fraud Detection Trend
                  </h4>
                  
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={[
                          { day: "Mon", totalAlerts: 142, confirmed: 95, falsePositives: 47 },
                          { day: "Tue", totalAlerts: 158, confirmed: 110, falsePositives: 48 },
                          { day: "Wed", totalAlerts: 162, confirmed: 122, falsePositives: 40 },
                          { day: "Thu", totalAlerts: 135, confirmed: 88, falsePositives: 47 },
                          { day: "Fri", totalAlerts: 178, confirmed: 130, falsePositives: 48 },
                          { day: "Sat", totalAlerts: 190, confirmed: 142, falsePositives: 48 },
                          { day: "Sun", totalAlerts: 148, confirmed: 105, falsePositives: 43 },
                        ]}
                        margin={{ top: 10, right: 5, left: -20, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="colorTotalAlerts" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} vertical={false} />
                        <XAxis dataKey="day" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', borderColor: '#e5e7eb', fontSize: '10px', fontWeight: 'bold', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
                          cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '3 3' }}
                        />
                        <Legend verticalAlign="top" align="right" height={36} iconType="circle" iconSize={6} wrapperStyle={{ fontSize: '10px', fontWeight: '700', paddingBottom: '10px' }} />
                        <Area type="monotone" dataKey="totalAlerts" stroke="#2563EB" strokeWidth={2} fillOpacity={1} fill="url(#colorTotalAlerts)" name="Total Fraud Alerts" />
                        <Area type="monotone" dataKey="confirmed" stroke="#DC2626" strokeWidth={1.5} fillOpacity={0} name="Confirmed Frauds" />
                        <Area type="monotone" dataKey="falsePositives" stroke="#F59E0B" strokeWidth={1.5} fillOpacity={0} name="False Positives" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

              </div>
            </Card>

          </div>

        </div>

      </div>

      {/* ── CREATE / EDIT RULE MODAL DIALOG WITH VISUAL BUILDER ── */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 w-full max-w-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-black text-slate-900 uppercase">
                  {editingId ? "Modify Security Policy" : "Configure New Fraud Detection Rule"}
                </h3>
                <button onClick={resetForm} className="text-slate-400 hover:text-slate-600 transition">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 text-left">
                
                {/* General Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormInput
                    label="Rule Unique Key *"
                    placeholder="e.g. WATCHLIST_DETECT_PLATE"
                    value={form.rule_key || ""}
                    onChange={(e) => setForm((p) => ({ ...p, rule_key: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                  <FormInput
                    label="Policy Display Name *"
                    placeholder="e.g. Hotspot vehicle watch list flag"
                    value={form.name || ""}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormSelect
                    label="Category"
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  >
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </FormSelect>
                  <FormSelect
                    label="Severity Level"
                    value={form.severity}
                    onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  >
                    {SEVERITIES.map((s) => <option key={s}>{s}</option>)}
                  </FormSelect>
                  <FormInput
                    label="Priority Value (1-100)"
                    type="number"
                    value={form.priority || 50}
                    onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormInput
                    label="Fraud Score Delta *"
                    type="number"
                    value={form.score_delta || 10}
                    onChange={(e) => setForm((p) => ({ ...p, score_delta: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                  <FormInput
                    label="Confidence Threshold (0.1 - 1.0)"
                    type="number"
                    step="0.05"
                    value={form.rule_confidence || 0.8}
                    onChange={(e) => setForm((p) => ({ ...p, rule_confidence: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                  <FormInput
                    label="Trigger Limit Threshold"
                    type="number"
                    value={form.threshold || 0}
                    onChange={(e) => setForm((p) => ({ ...p, threshold: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200 h-10 text-xs font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Policy Description</label>
                  <textarea
                    className="w-full min-h-16 text-xs font-semibold border border-slate-200 rounded-xl p-3.5 outline-none focus:border-blue-400 bg-slate-50/50 hover:bg-slate-50 transition"
                    placeholder="Provide a detailed description of the fraud rule logic..."
                    value={form.description || ""}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>

                {/* ── VISUAL DRAG-AND-DROP RULE BUILDER ── */}
                <div className="space-y-3.5 border-t border-slate-100 pt-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Visual Conditions Builder</label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={addConditionBlock}
                      className="h-8 text-[10px] font-bold rounded-lg border-slate-200 gap-1"
                    >
                      <Plus size={11} /> Add Condition
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {visualConditions.length === 0 ? (
                      <div className="text-center py-6 border border-dashed border-slate-200 bg-slate-50/50 rounded-2xl text-[10px] text-slate-400 font-bold uppercase">
                        No conditions defined. Rule will always execute on category match.
                      </div>
                    ) : (
                      visualConditions.map((cond, idx) => (
                        <div key={idx} className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-2xl p-2 px-3">
                          <span className="text-[10px] font-black text-slate-400 uppercase shrink-0">
                            {idx === 0 ? "IF" : "AND"}
                          </span>
                          
                          {/* Field Select */}
                          <FormSelect
                            value={cond.field}
                            onChange={(e) => handleConditionChange(idx, "field", e.target.value)}
                            className="h-8 text-[10.5px] font-semibold border-slate-200 rounded-lg bg-white w-32 md:w-44"
                          >
                            <option value="plate_number">License Plate</option>
                            <option value="detection_confidence">Detection Accuracy</option>
                            <option value="vehicle_type">Vehicle Type</option>
                            <option value="speed">Speed Limit</option>
                            <option value="lane_number">Lane Identifier</option>
                            <option value="fastag_balance">FASTag Balance</option>
                            <option value="is_blacklisted">Blacklisted State</option>
                          </FormSelect>

                          {/* Operator Select */}
                          <FormSelect
                            value={cond.operator}
                            onChange={(e) => handleConditionChange(idx, "operator", e.target.value)}
                            className="h-8 text-[10.5px] font-semibold border-slate-200 rounded-lg bg-white w-20"
                          >
                            <option value="==">==</option>
                            <option value="!=">!=</option>
                            <option value=">">&gt;</option>
                            <option value="<">&lt;</option>
                            <option value="contains">contains</option>
                          </FormSelect>

                          {/* Value Input */}
                          <input
                            type="text"
                            value={cond.value}
                            onChange={(e) => handleConditionChange(idx, "value", e.target.value)}
                            placeholder="Value"
                            className="h-8 text-[10.5px] font-semibold border border-slate-200 rounded-lg px-2 outline-none focus:border-blue-400 bg-white flex-grow"
                          />

                          {/* Delete condition */}
                          <button
                            onClick={() => removeConditionBlock(idx)}
                            className="p-1.5 hover:bg-slate-200/50 rounded-lg text-red-500 transition shrink-0"
                            title="Remove condition"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {formError && (
                  <p className="p-2.5 rounded-xl border border-red-200 bg-red-50 text-[10.5px] font-bold text-red-600">
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-3.5 pt-3.5 border-t border-slate-100">
                  <Button variant="ghost" size="sm" onClick={resetForm} className="h-10 text-xs font-bold rounded-xl">
                    Discard
                  </Button>
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="h-10 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-5 shadow-sm"
                  >
                    {saving ? <RefreshCw size={12} className="animate-spin mr-1" /> : null}
                    Save Policy Configuration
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

// ── KPI CARD COMPONENT ──
function KpiBox({
  label,
  value,
  detail,
  icon: Icon,
  color = "text-blue-600 bg-blue-50",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: any;
  color?: string;
}) {
  return (
    <Card className="p-4 border-slate-200/80 bg-white shadow-sm rounded-2xl flex flex-col justify-between hover:border-slate-300 transition duration-300">
      <div className="flex justify-between items-start">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
        <div className={`p-1.5 rounded-lg shrink-0 ${color}`}>
          <Icon size={13} />
        </div>
      </div>
      <div className="mt-3">
        <p className="text-[20px] font-extrabold text-slate-900 tracking-tight">{value}</p>
        <p className="text-[9.5px] font-bold text-slate-400 mt-0.5">{detail}</p>
      </div>
    </Card>
  );
}
