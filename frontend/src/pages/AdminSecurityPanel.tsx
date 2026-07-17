import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  ShieldAlert,
  Users,
  Terminal,
  Monitor,
  Power,
  Ban,
  RefreshCw,
  Search,
  Database,
  Wifi,
  X,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Globe,
  Clock,
  Eye,
  Camera,
  Car,
  Fingerprint,
  Cpu,
  Laptop,
  Chrome,
  MapPin,
  Lock,
} from "lucide-react";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { api } from "../services/api";

type TabId = "users" | "sessions" | "audit";

export default function AdminSecurityPanel() {
  const [users, setUsers] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Users Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Sessions Filters & Search
  const [sessionSearch, setSessionSearch] = useState("");
  const [sessionRoleFilter, setSessionRoleFilter] = useState("");
  const [sessionStatusFilter, setSessionStatusFilter] = useState("");

  // Audit Logs Filters
  const [auditSearch, setAuditSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [statusFilterLog, setStatusFilterLog] = useState("");

  // Modals / Actions states
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Slide-over session details drawer
  const [selectedSession, setSelectedSession] = useState<any | null>(null);
  const [showSessionDrawer, setShowSessionDrawer] = useState(false);

  // WebSocket Live Connection Status
  const [wsStatus, setWsStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");

  // Load Initial Dataset
  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        api.get("/admin/users"),
        api.get("/admin/sessions"),
        api.get("/admin/audit-logs"),
      ]);

      if (results[0].status === "fulfilled") {
        setUsers(results[0].value.data || []);
      } else {
        console.error("Failed to load users:", results[0].reason);
      }

      if (results[1].status === "fulfilled") {
        setSessions(results[1].value.data || []);
      } else {
        console.error("Failed to load sessions:", results[1].reason);
      }

      if (results[2].status === "fulfilled") {
        setAuditLogs(results[2].value.data || []);
      } else {
        console.error("Failed to load audit logs:", results[2].reason);
      }
    } catch (err) {
      console.error("Failed to load security data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ── WEBSOCKET EVENT LISTENER ───────────────────────────────────────
  useEffect(() => {
    const apiBase = api.defaults.baseURL || "http://localhost:8000";
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsHost = apiBase.replace(/^https?:\/\//i, "");
    const wsUrl = `${wsProto}//${wsHost}/ws/audit`;

    let socket: WebSocket | null = null;
    let reconnectTimeout: any = null;

    const connect = () => {
      setWsStatus("connecting");
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        setWsStatus("connected");
        console.log("[WS SIEM] Connected to live audit stream.");
      };

      socket.onmessage = (event) => {
        try {
          const newLog = JSON.parse(event.data);
          // Prepend new log
          setAuditLogs((prev) => [newLog, ...prev]);
        } catch (err) {
          console.error("[WS SIEM] Parse failed:", err);
        }
      };

      socket.onclose = () => {
        setWsStatus("disconnected");
        console.warn("[WS SIEM] Disconnected, retrying in 5 seconds...");
        reconnectTimeout = setTimeout(connect, 5000);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      if (socket) socket.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

  // ── USER CONTROLS ───────────────────────────────────────────────────
  const handleToggleActive = async (userId: number, currentActive: boolean) => {
    try {
      await api.patch(`/admin/users/${userId}`, { is_active: !currentActive });
      loadData();
    } catch (err) {
      alert("Failed to update user status");
    }
  };

  const handleLockUser = async (userId: number) => {
    if (!window.confirm("Are you sure you want to lock this user out of the system?")) return;
    try {
      await api.post(`/admin/users/${userId}/disable`, { reason: "Forced lock from active session monitoring" });
      loadData();
    } catch (err) {
      alert("Failed to lock user");
    }
  };

  const handleResetPassword = async () => {
    if (!selectedUser) return;
    try {
      const res = await api.post(`/admin/users/${selectedUser.id}/reset-password`, {
        password: newPassword || undefined,
      });
      setGeneratedPassword(res.data.temporary_password);
      setNewPassword("");
      loadData();
    } catch (err) {
      alert("Failed to reset password");
    }
  };

  const handleRevokeSession = async (sessionId: number) => {
    if (!window.confirm("Are you sure you want to force logout this session and revoke its token?")) return;
    try {
      await api.post("/admin/sessions/revoke", { session_id: sessionId });
      loadData();
      setShowSessionDrawer(false);
    } catch (err) {
      alert("Failed to terminate session");
    }
  };

  const handleSeedDemoSessions = async () => {
    try {
      await api.post("/admin/sessions/seed-demo");
      loadData();
    } catch (err) {
      alert("Failed to generate demo sessions");
    }
  };

  // ── COMPUTED STATS ────────────────────────────────────────────────
  const stats = useMemo(() => {
    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.is_active).length;
    const onlineSessions = sessions.filter((s) => s.is_active).length;
    const failedLogins = auditLogs.filter((l) => l.action === "failed_login" || l.action === "failed").length;
    const securityAlerts = auditLogs.filter((l) => l.severity === "high" || l.severity === "critical").length;
    const auditToday = auditLogs.filter((l) => {
      const date = new Date(l.timestamp);
      const today = new Date();
      return date.toDateString() === today.toDateString();
    }).length;

    // Detailed Sessions KPI
    const adminsOnline = sessions.filter((s) => s.is_active && s.role === "SuperAdmin").length;
    const operatorsOnline = sessions.filter((s) => s.is_active && s.role === "Operator").length;
    const idleUsers = sessions.filter((s) => s.is_active && s.session_status === "Idle").length;

    return {
      totalUsers,
      activeUsers,
      onlineSessions,
      failedLogins,
      securityAlerts,
      auditToday,
      adminsOnline,
      operatorsOnline,
      idleUsers,
    };
  }, [users, sessions, auditLogs]);

  // Filtered Users List
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter ? u.role === roleFilter : true;
      const matchesStatus =
        statusFilter === "active"
          ? u.is_active
          : statusFilter === "disabled"
          ? !u.is_active
          : true;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  // Filtered Sessions List
  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      // 1. Status Filter
      if (sessionStatusFilter && s.session_status !== sessionStatusFilter) {
        // If status filter is "Offline", match is_active = false
        if (sessionStatusFilter === "Offline" && s.is_active) return false;
        if (sessionStatusFilter !== "Offline" && s.session_status !== sessionStatusFilter) return false;
      }
      // 2. Role Filter
      if (sessionRoleFilter && s.role !== sessionRoleFilter) return false;
      // 3. Search Matching
      if (!sessionSearch) return true;
      const term = sessionSearch.toLowerCase();
      return (
        s.username.toLowerCase().includes(term) ||
        (s.browser && s.browser.toLowerCase().includes(term)) ||
        (s.operating_system && s.operating_system.toLowerCase().includes(term)) ||
        (s.ip_address && s.ip_address.includes(term)) ||
        (s.location && s.location.toLowerCase().includes(term))
      );
    });
  }, [sessions, sessionSearch, sessionRoleFilter, sessionStatusFilter]);

  // Filtered Audit Logs (Advanced filters for SIEM timeline)
  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((l) => {
      if (severityFilter && l.severity !== severityFilter) return false;
      if (moduleFilter && l.module !== moduleFilter) return false;
      if (statusFilterLog && l.status !== statusFilterLog) return false;
      
      if (!auditSearch) return true;
      const term = auditSearch.toLowerCase();
      return (
        (l.username && l.username.toLowerCase().includes(term)) ||
        (l.action && l.action.toLowerCase().includes(term)) ||
        (l.module && l.module.toLowerCase().includes(term)) ||
        (l.description && l.description.toLowerCase().includes(term)) ||
        (l.plaza_name && l.plaza_name.toLowerCase().includes(term)) ||
        (l.camera_name && l.camera_name.toLowerCase().includes(term)) ||
        (l.vehicle_number && l.vehicle_number.toLowerCase().includes(term)) ||
        (l.ip_address && l.ip_address.includes(term))
      );
    });
  }, [auditLogs, auditSearch, severityFilter, moduleFilter, statusFilterLog]);

  return (
    <div className="space-y-6 pb-12 text-slate-900 bg-slate-50 min-h-screen">
      {/* ── TOP HEADER SECTION ────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className={`flex h-2 w-2 rounded-full ${wsStatus === "connected" ? "bg-emerald-500 animate-ping" : "bg-amber-500 animate-pulse"}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${wsStatus === "connected" ? "text-emerald-600" : "text-amber-600"}`}>
              {wsStatus === "connected" ? "SIEM Live Stream Online" : "Connecting Live Stream..."}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Security Operations & Governance (SOC)</h1>
          <p className="text-sm text-slate-500">IAM user sessions monitor, forced logouts, credentials management, and SIEM timeline audits.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
            <Database size={13} className="text-slate-400" />
            Database: <span className="text-emerald-600 font-bold">Online</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
            <Wifi size={13} className="text-slate-400" />
            WS SIEM: <span className={`font-bold ${wsStatus === "connected" ? "text-emerald-600" : "text-amber-600"}`}>
              {wsStatus === "connected" ? "Connected" : "Reconnecting"}
            </span>
          </div>
          <Button variant="outline" className="h-9 gap-1.5 text-xs font-bold" onClick={loadData} disabled={loading}>
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="px-6 space-y-6">
        {/* ── KPI METRICS CARDS ─────────────────────────────────────────── */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard title="Total Accounts" value={stats.totalUsers} trend="+4 new this month" icon={Users} color="blue" />
          <KpiCard title="Active Sessions" value={stats.onlineSessions} trend="Real-time active" icon={Monitor} color="green" />
          <KpiCard title="Security Alerts" value={stats.securityAlerts} trend="High severity warnings" icon={ShieldAlert} color="red" />
          <KpiCard title="Audit Logs Total" value={auditLogs.length} trend="Total SIEM buffer" icon={Terminal} color="slate" />
        </div>

        {/* ── MAIN WORKSPACE split ── */}
        <div className="grid gap-6 lg:grid-cols-3">
          
          {/* Left Columns: User Registry and Sessions monitoring */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Active Sessions Monitoring Console (Azure AD style) */}
            <Card className="p-0 overflow-hidden border-slate-200/80 bg-white shadow-sm flex flex-col">
              <div className="border-b border-slate-100 px-5 py-4 bg-slate-50/50 flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">IAM Live Session Monitor</h3>
                  <p className="text-xs text-slate-500">Track and manage active operators, terminal devices, and lock access keys</p>
                </div>
                {sessions.length === 0 && (
                  <Button variant="outline" size="sm" className="h-8 text-xs font-bold" onClick={handleSeedDemoSessions}>
                    Generate Demo Sessions
                  </Button>
                )}
              </div>

              {/* Session KPI ribbon */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-100 bg-slate-50/20 text-xs font-bold text-slate-500">
                <div className="p-3.5 border-r border-slate-100 text-center">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Active Sessions</p>
                  <p className="text-base text-slate-800 font-extrabold mt-0.5">{stats.onlineSessions}</p>
                </div>
                <div className="p-3.5 border-r border-slate-100 text-center">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Admins Online</p>
                  <p className="text-base text-blue-600 font-extrabold mt-0.5">{stats.adminsOnline}</p>
                </div>
                <div className="p-3.5 border-r border-slate-100 text-center">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Operators Online</p>
                  <p className="text-base text-emerald-600 font-extrabold mt-0.5">{stats.operatorsOnline}</p>
                </div>
                <div className="p-3.5 text-center">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Failed Logins (24h)</p>
                  <p className="text-base text-red-500 font-extrabold mt-0.5">{stats.failedLogins}</p>
                </div>
              </div>

              {/* Sessions Search and Filter Stack */}
              <div className="p-4 border-b border-slate-100 flex flex-wrap gap-3">
                <div className="flex-1 min-w-[200px] relative flex items-center bg-slate-100 rounded-xl px-3.5 py-2">
                  <Search size={14} className="text-slate-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    placeholder="Search active sessions by user, browser, IP..."
                    className="w-full bg-transparent text-xs outline-none text-slate-800"
                  />
                </div>

                <select
                  value={sessionStatusFilter}
                  onChange={(e) => setSessionStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none shadow-sm"
                >
                  <option value="">All Status</option>
                  <option value="Online">Online</option>
                  <option value="Idle">Idle</option>
                  <option value="Offline">Offline</option>
                </select>

                <select
                  value={sessionRoleFilter}
                  onChange={(e) => setSessionRoleFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none shadow-sm"
                >
                  <option value="">All Roles</option>
                  <option value="SuperAdmin">SuperAdmin</option>
                  <option value="Operator">Operator</option>
                  <option value="Analyst">Analyst</option>
                </select>
              </div>

              {/* Live Session List Cards / High-Density Grid */}
              <div className="p-4 grid gap-4 sm:grid-cols-2">
                {filteredSessions.map((s) => {
                  const statusTones: Record<string, "green" | "amber" | "slate"> = {
                    Online: "green",
                    Idle: "amber",
                    Offline: "slate",
                  };
                  const tone = (statusTones[s.session_status as string] ?? "slate") as "green" | "amber" | "slate";

                  return (
                    <div
                      key={s.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between space-y-4 hover:shadow-md transition-all duration-200 ${
                        s.is_active
                          ? "border-slate-200/80 bg-white shadow-sm"
                          : "border-slate-100 bg-slate-50/50 opacity-60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-xl bg-blue-50 border border-blue-100 p-2 text-blue-600 shrink-0">
                            <Laptop size={16} />
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900 text-[13px]">{s.username}</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{s.role || "Operator"}</p>
                          </div>
                        </div>
                        <Badge tone={tone}>{s.session_status || "Online"}</Badge>
                      </div>

                      {/* Device & environment metadata */}
                      <div className="text-[11px] text-slate-600 space-y-1 bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                        <div className="flex justify-between">
                          <span>🌐 OS & Browser:</span>
                          <span className="font-bold text-slate-800">{s.operating_system || "Windows"} • {s.browser || "Chrome"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>📍 Location:</span>
                          <span className="font-semibold text-slate-700 truncate max-w-[120px]">{s.location || "Delhi, India"}</span>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                          <span>IP: {s.ip_address || "127.0.0.1"}</span>
                          <span>Last seen: {new Date(s.last_seen_at).toLocaleTimeString()}</span>
                        </div>
                      </div>

                      {/* Operations controls bar */}
                      <div className="flex gap-1.5 border-t border-slate-100 pt-3">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1 h-8 text-[11px] font-bold"
                          onClick={() => {
                            setSelectedSession(s);
                            setShowSessionDrawer(true);
                          }}
                        >
                          <Eye size={12} className="mr-1" /> Details
                        </Button>
                        {s.is_active && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-[11px] font-bold text-rose-600 hover:bg-rose-50 border-rose-200"
                            onClick={() => handleRevokeSession(s.id)}
                          >
                            <Power size={12} className="mr-1" /> Revoke
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-slate-400 hover:text-red-600"
                          onClick={() => handleLockUser(s.user_id)}
                        >
                          <Lock size={12} />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {filteredSessions.length === 0 && (
                  <div className="col-span-2 flex flex-col items-center justify-center text-center py-16 space-y-4">
                    <Monitor size={36} className="text-slate-300 animate-bounce" />
                    <div>
                      <p className="font-bold text-slate-900 text-sm">No active user sessions found.</p>
                      <p className="text-xs text-slate-400 mt-0.5">Please generate demo sessions to test the governance monitor.</p>
                    </div>
                    <Button variant="primary" size="sm" className="h-9 font-bold text-xs" onClick={handleSeedDemoSessions}>
                      Generate Demo Sessions
                    </Button>
                  </div>
                )}
              </div>
            </Card>

            {/* Users Database Registry */}
            <Card className="p-0 overflow-hidden border-slate-200/80 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-slate-900">User Access Management</h3>
                  <p className="text-xs text-slate-500">Toggle active states, change roles, and trigger password resets</p>
                </div>
              </div>

              {/* Table search & filter stack */}
              <div className="p-4 flex flex-wrap gap-3 border-b border-slate-100">
                <div className="flex-1 min-w-[200px] relative flex items-center bg-slate-100 rounded-xl px-3.5 py-2">
                  <Search size={14} className="text-slate-400 mr-2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search users..."
                    className="w-full bg-transparent text-sm outline-none text-slate-800 placeholder:text-slate-400"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none"
                >
                  <option value="">All Roles</option>
                  <option value="SuperAdmin">SuperAdmin</option>
                  <option value="Operator">Operator</option>
                  <option value="Analyst">Analyst</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none"
                >
                  <option value="">All Status</option>
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>

              {/* Users Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/30 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">2FA</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-semibold text-slate-900">{u.username}</p>
                            <p className="text-[11px] text-slate-400">{u.email}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge tone={u.role === "SuperAdmin" ? "purple" : "slate"}>
                            {u.role || "Operator"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge tone={u.is_active ? "green" : "red"}>
                            {u.is_active ? "Active" : "Disabled"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-500">
                          {u.two_factor_enabled ? "🔒 Enabled" : "🔓 Off"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs font-bold gap-1"
                              onClick={() => handleToggleActive(u.id, u.is_active)}
                            >
                              {u.is_active ? <Ban size={12} /> : <CheckCircle2 size={12} />}
                              {u.is_active ? "Disable" : "Enable"}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              className="h-8 text-xs font-bold"
                              onClick={() => {
                                setSelectedUser(u);
                                setGeneratedPassword("");
                                setShowPasswordModal(true);
                              }}
                            >
                              Reset Pass
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                          No users found matching the filter criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

          </div>

          {/* Right Column: Live SIEM Console Panel */}
          <div className="space-y-6">
            
            {/* Live Audit Log Feed (Dark SIEM Console Theme) */}
            <Card className="p-0 overflow-hidden border-slate-800 bg-slate-950 shadow-2xl flex flex-col h-[760px] text-slate-100">
              
              {/* SIEM Title Header */}
              <div className="border-b border-slate-800 px-5 py-4 bg-slate-900/60 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-100 flex items-center gap-1.5">
                    <Terminal size={16} className="text-blue-400 animate-pulse" /> Realtime Audit Log Feed
                  </h3>
                  <p className="text-[11px] text-slate-400">Live SIEM chronological event log stream</p>
                </div>
                <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Live Stream
                </div>
              </div>

              {/* SIEM Log Search & Filters */}
              <div className="p-3.5 border-b border-slate-800 bg-slate-900/40 grid gap-2.5">
                <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5">
                  <Search size={13} className="text-slate-500 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Search logs by action, vehicle, plaza..."
                    className="w-full bg-transparent text-xs outline-none text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 outline-none"
                  >
                    <option value="">All Severity</option>
                    <option value="info">Info</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>

                  <select
                    value={moduleFilter}
                    onChange={(e) => setModuleFilter(e.target.value)}
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 outline-none"
                  >
                    <option value="">All Modules</option>
                    <option value="auth">Auth</option>
                    <option value="admin_users">Users</option>
                    <option value="camera">Camera</option>
                    <option value="ai_models">AI Models</option>
                    <option value="fraud_rules">Fraud Rules</option>
                    <option value="security">Security</option>
                  </select>

                  <select
                    value={statusFilterLog}
                    onChange={(e) => setStatusFilterLog(e.target.value)}
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 outline-none"
                  >
                    <option value="">All Status</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
              </div>

              {/* SIEM Log Stream Console */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 font-mono text-[11px] bg-slate-950">
                {filteredAuditLogs.slice(0, 100).map((log) => {
                  const sevColors = {
                    critical: "bg-rose-500/20 text-rose-400 border-rose-500/30",
                    high: "bg-amber-500/20 text-amber-400 border-amber-500/30",
                    medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
                    info: "bg-blue-500/20 text-blue-400 border-blue-500/30",
                  };
                  const colors = sevColors[log.severity as keyof typeof sevColors] || sevColors.info;

                  return (
                    <div key={log.id} className="border-b border-slate-900/60 pb-3 space-y-1.5 transition hover:bg-slate-900/10 rounded p-1">
                      <div className="flex justify-between items-center text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock size={11} className="text-slate-600" />
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${colors}`}>
                            {log.severity}
                          </span>
                          <span className="text-blue-400 font-bold text-[10px]">{log.module.toUpperCase()}</span>
                        </div>
                      </div>
                      
                      <p className="text-slate-100 font-semibold leading-relaxed">
                        {log.description}
                      </p>

                      <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 pt-1">
                        {log.plaza_name && (
                          <span className="bg-slate-900/50 px-2 py-0.5 rounded border border-slate-800">
                            🏢 {log.plaza_name}
                          </span>
                        )}
                        {log.camera_name && (
                          <span className="bg-slate-900/50 px-2 py-0.5 rounded border border-slate-800 flex items-center gap-1">
                            <Camera size={9} /> {log.camera_name}
                          </span>
                        )}
                        {log.vehicle_number && (
                          <span className="bg-slate-900/50 px-2 py-0.5 rounded border border-slate-800 flex items-center gap-1 text-slate-300 font-bold">
                            <Car size={9} /> {log.vehicle_number}
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] text-slate-600 flex justify-between pt-1 font-semibold">
                        <span>User: <strong className="text-slate-400">{log.username}</strong> ({log.role})</span>
                        <span>IP: {log.ip_address || "local"}</span>
                      </div>
                    </div>
                  );
                })}
                {filteredAuditLogs.length === 0 && (
                  <div className="flex flex-col h-full items-center justify-center space-y-3 py-16 text-center text-slate-500">
                    <Terminal size={32} className="text-slate-700 animate-pulse" />
                    <p className="font-semibold text-sm">No audit events matched the current filters.</p>
                  </div>
                )}
              </div>
            </Card>

          </div>
        </div>
      </div>

      {/* ── PASSWORD RESET DIALOG MODAL ────────────────────────────────── */}
      <AnimatePresence>
        {showPasswordModal && selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md overflow-hidden rounded-[28px] border-0 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-slate-950">Reset Password</h3>
                <button
                  onClick={() => setShowPasswordModal(false)}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <p className="text-sm text-slate-600">
                  Generate temporary password for user: <strong className="text-slate-900">{selectedUser.username}</strong>
                </p>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500">Specify Custom Password (Optional)</label>
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Leave empty for auto-generated"
                    className="w-full h-10 border border-slate-200 rounded-xl px-3 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                {generatedPassword && (
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-center">
                    <p className="text-xs font-semibold text-emerald-800">Temporary Password Generated</p>
                    <p className="mt-2 text-xl font-mono font-black text-emerald-600 tracking-wider">
                      {generatedPassword}
                    </p>
                    <p className="mt-1.5 text-[10px] text-emerald-600/80">Copy and share securely with the operator</p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" className="h-10 text-xs font-bold" onClick={() => setShowPasswordModal(false)}>
                    Close
                  </Button>
                  <Button variant="primary" className="h-10 text-xs font-bold" onClick={handleResetPassword}>
                    Generate Temporary
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── SESSION DETAILS SLIDE-OVER DRAWER ── */}
      <AnimatePresence>
        {showSessionDrawer && selectedSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-sm">
            {/* Backdrop click close */}
            <div className="absolute inset-0" onClick={() => setShowSessionDrawer(false)} />
            
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full max-w-md h-full bg-white shadow-2xl flex flex-col justify-between z-10 border-l border-slate-200"
            >
              {/* Header */}
              <div className="border-b border-slate-100 p-5 flex items-center justify-between bg-slate-50/50">
                <div>
                  <h3 className="font-extrabold text-slate-900">Session Profile</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">IAM token registry information</p>
                </div>
                <button
                  onClick={() => setShowSessionDrawer(false)}
                  className="rounded-full bg-slate-150 p-1.5 text-slate-400 hover:text-slate-600 transition"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-600">
                
                <div className="flex items-center gap-3 p-3 border border-slate-100 rounded-2xl bg-slate-50/50">
                  <div className="h-12 w-12 bg-blue-50 text-blue-600 border border-blue-100 rounded-xl flex items-center justify-center shrink-0">
                    <Laptop size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{selectedSession.username}</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-bold uppercase tracking-wider">{selectedSession.role}</p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-1">
                    Environment Details
                  </h4>
                  <DetailsRow label="User Agent" value={selectedSession.device_name} />
                  <DetailsRow label="Operating System" value={selectedSession.operating_system} />
                  <DetailsRow label="Browser Brand" value={selectedSession.browser} />
                  <DetailsRow label="Client IP Address" value={selectedSession.ip_address} />
                  <DetailsRow label="IP Location Geotag" value={selectedSession.location} />
                </div>

                <div className="space-y-3.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-1">
                    Activity & Tokens
                  </h4>
                  <DetailsRow label="Session ID" value={`#${selectedSession.id}`} />
                  <DetailsRow label="JWT Token ID (JTI)" value={selectedSession.jwt_jti || "N/A"} />
                  <DetailsRow label="Active Page Route" value={selectedSession.current_page} />
                  <DetailsRow label="Status" value={selectedSession.session_status} />
                  <DetailsRow label="Login Time" value={new Date(selectedSession.created_at).toLocaleString()} />
                  <DetailsRow label="Last Active Time" value={new Date(selectedSession.last_seen_at).toLocaleString()} />
                </div>

              </div>

              {/* Actions Footer */}
              <div className="border-t border-slate-100 p-5 bg-slate-50/50 flex gap-2.5">
                <Button
                  variant="outline"
                  className="flex-1 h-10 text-xs font-bold bg-white"
                  onClick={() => {
                    setAuditSearch(selectedSession.username);
                    setShowSessionDrawer(false);
                    // Scroll to SIEM panel
                    const logsEl = document.querySelector(".divide-y");
                    if (logsEl) logsEl.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  View Audit Logs
                </Button>
                {selectedSession.is_active && (
                  <Button
                    variant="danger"
                    className="flex-1 h-10 text-xs font-bold gap-1.5"
                    onClick={() => handleRevokeSession(selectedSession.id)}
                  >
                    <Power size={14} /> Revoke Token
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

// ── COMPONENT HELPERS ────────────────────────────────────────────────
function KpiCard({
  title,
  value,
  trend,
  icon: Icon,
  color = "blue",
}: {
  title: string;
  value: number | string;
  trend: string;
  icon: any;
  color?: "blue" | "green" | "red" | "slate";
}) {
  const themes = {
    blue: "from-blue-500/10 to-indigo-500/5 text-blue-600 border-blue-100",
    green: "from-emerald-500/10 to-green-500/5 text-emerald-600 border-emerald-100",
    red: "from-rose-500/10 to-red-500/5 text-red-600 border-red-100",
    slate: "from-slate-500/10 to-slate-600/5 text-slate-700 border-slate-200",
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.02)] flex items-start gap-4 hover:shadow-md transition">
      <div className={`rounded-2xl bg-gradient-to-br ${themes[color]} p-3 shrink-0`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-2xl font-black text-slate-900 tracking-tight">{value}</p>
        <p className="text-xs font-semibold text-slate-950 mt-0.5">{title}</p>
        <p className="text-[10px] text-slate-400 mt-1 font-semibold">{trend}</p>
      </div>
    </div>
  );
}

function DetailsRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-slate-100 gap-4">
      <span className="text-slate-400 font-bold">{label}</span>
      <span className="text-slate-800 font-extrabold text-right truncate max-w-[200px]">{value}</span>
    </div>
  );
}
