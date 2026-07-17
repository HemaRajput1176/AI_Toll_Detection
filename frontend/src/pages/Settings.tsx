import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  SlidersHorizontal,
  Bell,
  Cpu,
  Camera,
  Search,
  Database,
  RefreshCw,
  Clock,
  History,
  ShieldCheck,
  Smartphone,
  Eye,
  Sliders,
  Settings2,
  HardDrive,
  Activity,
  Terminal,
  RotateCcw,
  Zap,
  Globe2,
  Compass,
  AlertTriangle,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Filter,
  Download,
  FileDown,
  FileText,
  Check,
  Calendar,
  Share2,
} from "lucide-react";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { api } from "../services/api";

type CategoryId =
  | "ai_detection"
  | "live_camera"
  | "ocr"
  | "fastag"
  | "fraud_engine"
  | "notifications"
  | "security"
  | "database"
  | "appearance";

interface Category {
  id: CategoryId;
  label: string;
  description: string;
  icon: any;
}

export function Settings() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>("ai_detection");
  const [searchQuery, setSearchQuery] = useState("");
  const [config, setConfig] = useState<any>(null);
  const [originalConfig, setOriginalConfig] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Redesigned Audit Trail state variables
  const [auditSearch, setAuditSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All time");
  const [expandedLogId, setExpandedLogId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [diffModalLog, setDiffModalLog] = useState<any | null>(null);

  // Load Settings and History from backend
  const loadConfigData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [configRes, historyRes] = await Promise.all([
        api.get("/settings/config"),
        api.get("/settings/history"),
      ]);
      setConfig(configRes.data);
      setOriginalConfig(JSON.parse(JSON.stringify(configRes.data))); // Deep copy
      setHistory(historyRes.data || []);
    } catch (err) {
      console.error("Failed to load global config:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // WebSocket Live Connection subscription
  useEffect(() => {
    const apiBase = api.defaults.baseURL || "http://localhost:8000";
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${wsProto}//${apiBase.replace(/^https?:\/\//, "")}/ws/audit`;

    let socket: WebSocket | null = null;
    let reconnectTimeout: any = null;

    const connect = () => {
      socket = new WebSocket(wsUrl);

      socket.onmessage = (event) => {
        try {
          const newLog = JSON.parse(event.data);
          // Only add to history if it's not already in it
          setHistory((prev) => {
            if (prev.some((l) => l.id === newLog.id)) return prev;
            return [newLog, ...prev];
          });
        } catch (err) {
          console.error("Failed to parse websocket audit log:", err);
        }
      };

      socket.onclose = () => {
        reconnectTimeout = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      if (socket) socket.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

  useEffect(() => {
    loadConfigData();
  }, []);

  // Filter audit logs based on Search, Category, and Date range
  const filteredHistory = useMemo(() => {
    return history.filter((log) => {
      // 1. Search Query Match
      const searchLower = auditSearch.toLowerCase();
      const matchesSearch =
        (log.description || "").toLowerCase().includes(searchLower) ||
        (log.username || "").toLowerCase().includes(searchLower) ||
        (log.role || "").toLowerCase().includes(searchLower) ||
        (log.action || "").toLowerCase().includes(searchLower) ||
        (log.module || "").toLowerCase().includes(searchLower);

      if (!matchesSearch) return false;

      // 2. Category Filter
      if (categoryFilter !== "All") {
        const moduleMap: Record<string, string[]> = {
          "Configuration": ["system_configurations", "settings", "database"],
          "AI Model": ["ai_models", "fraud_rules"],
          "Camera": ["camera"],
          "Security": ["auth", "security", "admin_users"],
          "System": ["database", "system"],
          "Network": ["network"],
          "Alerts": ["notification"]
        };
        const allowedModules = moduleMap[categoryFilter] || [];
        if (!allowedModules.includes(log.module)) return false;
      }

      // 3. Date Filter
      if (dateFilter !== "All time") {
        const logDate = new Date(log.timestamp);
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
        const last7Days = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000);
        const last30Days = new Date(startOfToday.getTime() - 30 * 24 * 60 * 60 * 1000);

        if (dateFilter === "Today" && logDate < startOfToday) return false;
        if (dateFilter === "Yesterday" && (logDate < startOfYesterday || logDate >= startOfToday)) return false;
        if (dateFilter === "Last 7 Days" && logDate < last7Days) return false;
        if (dateFilter === "Last 30 Days" && logDate < last30Days) return false;
      }

      return true;
    });
  }, [history, auditSearch, categoryFilter, dateFilter]);

  // Compute top summary stats dynamically
  const summaryStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let todayChanges = 0;
    let configChanges = 0;
    let securityChanges = 0;
    let aiChanges = 0;

    history.forEach((log) => {
      const logDate = new Date(log.timestamp);
      if (logDate >= startOfToday) {
        todayChanges++;
      }

      if (["system_configurations", "settings", "database"].includes(log.module)) {
        configChanges++;
      }
      if (["auth", "security", "admin_users"].includes(log.module)) {
        securityChanges++;
      }
      if (["ai_models", "fraud_rules"].includes(log.module)) {
        aiChanges++;
      }
    });

    return { todayChanges, configChanges, securityChanges, aiChanges };
  }, [history]);

  // Pagination calculations
  const itemsPerPage = 8;
  const totalPages = Math.ceil(filteredHistory.length / itemsPerPage);

  const paginatedHistory = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredHistory.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredHistory, currentPage]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await loadConfigData(true);
    setTimeout(() => setIsRefreshing(false), 800);
  };

  const exportToCSV = () => {
    const headers = ["ID", "Timestamp", "Username", "Role", "Action", "Module", "Description", "IP Address", "Browser", "OS", "Severity", "Status"];
    const rows = filteredHistory.map((log) => [
      log.id,
      log.timestamp,
      log.username || "System",
      log.role || "Operator",
      log.action,
      log.module,
      (log.description || "").replace(/"/g, '""'),
      log.ip_address || "",
      log.browser || "",
      log.operating_system || "",
      log.severity || "",
      log.status || ""
    ]);

    const csvContent = [headers.join(","), ...rows.map(e => e.map(val => `"${val}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `audit_trail_export_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToExcel = () => {
    let html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Audit Trail</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>
      <body><table>
        <tr>
          <th>ID</th><th>Timestamp</th><th>Username</th><th>Role</th><th>Action</th><th>Module</th><th>Description</th><th>IP Address</th><th>Browser</th><th>OS</th><th>Severity</th><th>Status</th>
        </tr>
    `;

    filteredHistory.forEach((log) => {
      html += `
        <tr>
          <td>${log.id}</td>
          <td>${log.timestamp}</td>
          <td>${log.username || ""}</td>
          <td>${log.role || ""}</td>
          <td>${log.action || ""}</td>
          <td>${log.module || ""}</td>
          <td>${log.description || ""}</td>
          <td>${log.ip_address || ""}</td>
          <td>${log.browser || ""}</td>
          <td>${log.operating_system || ""}</td>
          <td>${log.severity || ""}</td>
          <td>${log.status || ""}</td>
        </tr>
      `;
    });

    html += `</table></body></html>`;

    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `audit_trail_export_${new Date().toISOString().slice(0,10)}.xls`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    let html = `
      <html>
      <head>
        <title>Audit Trail Export - ${new Date().toLocaleDateString()}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 20px; color: #1e293b; }
          h1 { font-size: 20px; margin-bottom: 5px; }
          .meta { font-size: 11px; color: #64748b; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; font-size: 11px; }
          th { background-color: #f8fafc; font-weight: bold; }
          .badge { padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; text-transform: uppercase; }
          .success { background-color: #dcfce7; color: #15803d; }
          .failed { background-color: #fee2e2; color: #b91c1c; }
        </style>
      </head>
      <body>
        <h1>AI Systems Audit Trail Log</h1>
        <div class="meta">Exported on: ${new Date().toLocaleString()} | Total Records: ${filteredHistory.length}</div>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>User</th>
              <th>Role</th>
              <th>Action</th>
              <th>Description</th>
              <th>IP Address</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
    `;

    filteredHistory.forEach((log) => {
      const statusClass = log.status === "failed" ? "failed" : "success";
      html += `
        <tr>
          <td>${new Date(log.timestamp).toLocaleString()}</td>
          <td>${log.username || "System"}</td>
          <td>${log.role || "Operator"}</td>
          <td>${log.action || ""}</td>
          <td>${log.description || ""}</td>
          <td>${log.ip_address || "N/A"}</td>
          <td><span class="badge ${statusClass}">${log.status || "SUCCESS"}</span></td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
        <script>
          window.onload = function() { window.print(); window.close(); }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const renderValueDiff = (oldVal: any, newVal: any) => {
    if (!oldVal && !newVal) return null;

    const formatValue = (val: any) => {
      if (val === null || val === undefined) return "None";
      if (typeof val === "object") {
        return JSON.stringify(val, null, 2);
      }
      return String(val);
    };

    const oldStr = formatValue(oldVal);
    const newStr = formatValue(newVal);

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-[10.5px] mt-2">
        <div className="p-3 bg-red-50 border border-red-100 rounded-xl">
          <p className="text-red-700 font-bold mb-1 uppercase tracking-wider text-[9px]">Previous Value</p>
          <pre className="text-red-650 overflow-x-auto whitespace-pre-wrap max-h-40 leading-relaxed">{oldStr}</pre>
        </div>
        <div className="p-3 bg-emerald-50/20 border border-emerald-100 rounded-xl">
          <p className="text-emerald-700 font-bold mb-1 uppercase tracking-wider text-[9px]">New Value</p>
          <pre className="text-emerald-600 overflow-x-auto whitespace-pre-wrap max-h-40 leading-relaxed">{newStr}</pre>
        </div>
      </div>
    );
  };

  const categories: Category[] = [
    {
      id: "ai_detection",
      label: "AI Detection Engine",
      description: "YOLO thresholds, frame parameters & hardware accelerators",
      icon: Cpu,
    },
    {
      id: "live_camera",
      label: "Live Cameras",
      description: "FPS settings, RTSP streams & buffers",
      icon: Camera,
    },
    {
      id: "ocr",
      label: "OCR Processing",
      description: "EasyOCR configs, threads & confidence levels",
      icon: Sliders,
    },
    {
      id: "fastag",
      label: "FASTag Verification",
      description: "RFID timeout, synchronizers & retry loops",
      icon: RefreshCw,
    },
    {
      id: "fraud_engine",
      label: "Fraud Rules Manager",
      description: "Class mismatch flags, blacklist rules & speed SLA",
      icon: ShieldCheck,
    },
    {
      id: "notifications",
      label: "Notifications",
      description: "Email integrations, Slack webhooks & critical alerts",
      icon: Bell,
    },
    {
      id: "security",
      label: "Access Security",
      description: "Audit trail status, JWT token session timers",
      icon: Settings2,
    },
    {
      id: "database",
      label: "Database & Backups",
      description: "Vacuum intervals, pool configurations & backup storage",
      icon: Database,
    },
    {
      id: "appearance",
      label: "Appearance & Localization",
      description: "Theme styling, Indian Standard Time options & currency parameters",
      icon: Globe2,
    },
  ];

  // Filter Categories by search
  const filteredCategories = useMemo(() => {
    return categories.filter((c) =>
      c.label.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  // Compute Unsaved Changes
  const unsavedChangesList = useMemo(() => {
    if (!config || !originalConfig) return [];
    const changes: { path: string; old: any; new: any }[] = [];

    Object.keys(config).forEach((catKey) => {
      Object.keys(config[catKey]).forEach((settingKey) => {
        const oldVal = originalConfig[catKey][settingKey];
        const newVal = config[catKey][settingKey];
        if (oldVal !== newVal) {
          changes.push({
            path: `${catKey} -> ${settingKey}`,
            old: oldVal,
            new: newVal,
          });
        }
      });
    });
    return changes;
  }, [config, originalConfig]);

  const hasUnsavedChanges = unsavedChangesList.length > 0;

  // Handle Setting Change
  const updateSetting = (category: CategoryId, key: string, value: any) => {
    setConfig((prev: any) => {
      const copy = { ...prev };
      copy[category] = { ...copy[category], [key]: value };
      return copy;
    });
  };

  // Reset category settings to original loaded state
  const resetCategory = (category: CategoryId) => {
    if (!originalConfig) return;
    setConfig((prev: any) => {
      const copy = { ...prev };
      copy[category] = { ...originalConfig[category] };
      return copy;
    });
  };

  // Save Settings Config
  const handleSaveConfig = async () => {
    if (!config) return;
    setSaveStatus("saving");
    try {
      await api.put("/settings/config", config);
      setOriginalConfig(JSON.parse(JSON.stringify(config)));
      setShowReviewModal(false);
      setSaveStatus("saved");
      loadConfigData(); // Reload history
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch (err) {
      console.error("Failed to save configuration:", err);
      setSaveStatus("idle");
    }
  };

  // Rollback Configuration
  const handleRollback = async (auditId: number) => {
    if (!window.confirm(`Are you sure you want to rollback to configuration version #${auditId}?`)) return;
    setLoading(true);
    try {
      await api.post(`/settings/rollback/${auditId}`);
      loadConfigData();
    } catch (err) {
      alert("Failed to rollback configuration");
    } finally {
      setLoading(false);
    }
  };

  if (loading && !config) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <RefreshCw className="mx-auto text-blue-600 animate-spin" size={32} />
          <p className="text-sm font-bold text-slate-500">Loading Configuration Command Center...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-900 bg-slate-50">
      
      {/* ── HEADER ── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-950 flex items-center gap-2">
            <SlidersHorizontal size={22} className="text-blue-600" /> AI Systems Command Center
          </h1>
          <p className="text-sm text-slate-500">Persist YOLO thresholds, RTSP frames, EasyOCR engines, and database vacuums globally.</p>
        </div>

        {hasUnsavedChanges && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200/80 px-3.5 py-2 rounded-2xl animate-pulse">
              ⚠️ {unsavedChangesList.length} Unsaved Modifications Detected
            </span>
            <Button variant="outline" className="h-10 text-xs font-bold bg-white" onClick={() => setConfig(JSON.parse(JSON.stringify(originalConfig)))}>
              Discard
            </Button>
            <Button variant="primary" className="h-10 text-xs font-bold" onClick={() => setShowReviewModal(true)}>
              Review & Apply
            </Button>
          </div>
        )}
      </div>

      {/* ── TWO-PANEL ARCHITECTURE ── */}
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-6 p-6 items-stretch">
        
        {/* PANEL 1: LEFT SIDEBAR NAVIGATION */}
        <div className="flex flex-col gap-4">
          <div className="relative flex items-center bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 shadow-sm shrink-0">
            <Search size={14} className="text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search setting modules..."
              className="w-full bg-transparent text-xs outline-none text-slate-800 placeholder:text-slate-400 font-semibold"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-3xl p-3 shadow-sm space-y-1 flex-grow">
            {filteredCategories.map((c) => {
              const Icon = c.icon;
              const isActive = activeCategory === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setActiveCategory(c.id)}
                  className={`w-full text-left flex items-start gap-3 p-3 rounded-2xl transition duration-200 ${
                    isActive
                      ? "bg-blue-50 border border-blue-100 text-blue-700"
                      : "hover:bg-slate-50 border border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon size={16} className={`mt-0.5 shrink-0 ${isActive ? "text-blue-600" : "text-slate-400"}`} />
                  <div>
                    <p className="text-xs font-extrabold">{c.label}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{c.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* PANEL 2: CENTER ACTIVE PANEL EDIT CONTROLS */}
        <div className="flex flex-col">
          {config && (
            <Card className="p-6 border-slate-200 bg-white shadow-sm space-y-6 flex-grow">
              
              <div className="flex justify-between items-start border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {categories.find((c) => c.id === activeCategory)?.label}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {categories.find((c) => c.id === activeCategory)?.description}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="h-8 text-[10px] font-bold" onClick={() => resetCategory(activeCategory)}>
                    <RotateCcw size={11} className="mr-1" /> Reset Tab
                  </Button>
                </div>
              </div>

              {/* DYNAMIC FORM INJECTION BASED ON MODULE */}
              {activeCategory === "ai_detection" && (
                <div className="space-y-5">
                  <FormSection title="Core AI Filters">
                    <ToggleSwitch
                      label="Enable Vehicle Detection"
                      description="Process video feed for vehicle category indexing using YOLO"
                      checked={config.ai_detection.enable_vehicle_detection}
                      onChange={(val) => updateSetting("ai_detection", "enable_vehicle_detection", val)}
                    />
                    <ToggleSwitch
                      label="Enable License Plate Detection"
                      description="Extract license plate crops automatically using submodel filters"
                      checked={config.ai_detection.enable_plate_detection}
                      onChange={(val) => updateSetting("ai_detection", "enable_plate_detection", val)}
                    />
                    <ToggleSwitch
                      label="Enable OCR Processing"
                      description="Transcribe characters from license plate crops using EasyOCR"
                      checked={config.ai_detection.enable_ocr}
                      onChange={(val) => updateSetting("ai_detection", "enable_ocr", val)}
                    />
                    <ToggleSwitch
                      label="Enable FASTag Balance Verification"
                      description="Check RFID balances and cross-verify values with FASTag database logs"
                      checked={config.ai_detection.enable_fastag}
                      onChange={(val) => updateSetting("ai_detection", "enable_fastag", val)}
                    />
                  </FormSection>

                  <FormSection title="Confidence Threshold Tuning">
                    <RangeSlider
                      label="Model Confidence Threshold"
                      description="Reject detections below this confidence score (Value: 0.1 to 1.0)"
                      min={0.1}
                      max={1.0}
                      step={0.05}
                      value={config.ai_detection.confidence_threshold}
                      onChange={(val) => updateSetting("ai_detection", "confidence_threshold", val)}
                    />
                    <RangeSlider
                      label="Intersection Over Union (IOU) Threshold"
                      description="Determine overlap threshold criteria during detection segmentation"
                      min={0.1}
                      max={1.0}
                      step={0.05}
                      value={config.ai_detection.iou_threshold}
                      onChange={(val) => updateSetting("ai_detection", "iou_threshold", val)}
                    />
                  </FormSection>

                  <FormSection title="Hardware Accelerators">
                    <SelectField
                      label="Active System GPU Target"
                      description="Specify target hardware device for running PyTorch models"
                      value={config.ai_detection.gpu_selection}
                      options={[
                        { value: "cpu", label: "CPU Only" },
                        { value: "cuda:0", label: "NVIDIA Cuda:0 (RTX 4090)" },
                        { value: "cuda:1", label: "NVIDIA Cuda:1 (RTX 4090)" },
                      ]}
                      onChange={(val) => updateSetting("ai_detection", "gpu_selection", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "live_camera" && (
                <div className="space-y-5">
                  <FormSection title="RTSP Stream Profiles">
                    <RangeSlider
                      label="Camera Frame Rate Target (FPS)"
                      description="Set process target frames per second"
                      min={1}
                      max={60}
                      step={1}
                      value={config.live_camera.fps}
                      onChange={(val) => updateSetting("live_camera", "fps", val)}
                    />
                    <SelectField
                      label="Stream Resolution"
                      description="Process dimension limits for incoming camera RTSP signals"
                      value={config.live_camera.resolution}
                      options={[
                        { value: "720p", label: "HD (1280x720)" },
                        { value: "1080p", label: "Full HD (1920x1080)" },
                        { value: "4k", label: "Ultra HD (3840x2160)" },
                      ]}
                      onChange={(val) => updateSetting("live_camera", "resolution", val)}
                    />
                  </FormSection>

                  <FormSection title="Reconnection & Buffer Defaults">
                    <RangeSlider
                      label="RTSP Connection Timeout"
                      description="Seconds to wait before declaring RTSP signal offline"
                      min={5}
                      max={60}
                      step={5}
                      value={config.live_camera.rtsp_timeout}
                      onChange={(val) => updateSetting("live_camera", "rtsp_timeout", val)}
                    />
                    <RangeSlider
                      label="Frame Skip Counter"
                      description="Process every Nth frame to reduce GPU load (1 = process all)"
                      min={1}
                      max={10}
                      step={1}
                      value={config.live_camera.frame_skip}
                      onChange={(val) => updateSetting("live_camera", "frame_skip", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "ocr" && (
                <div className="space-y-5">
                  <FormSection title="OCR Engines">
                    <SelectField
                      label="OCR Transcription Engine"
                      description="EasyOCR is default. Tesseract runs locally on system CPU."
                      value={config.ocr.engine}
                      options={[
                        { value: "EasyOCR", label: "EasyOCR (PyTorch Model)" },
                        { value: "Tesseract", label: "Tesseract OCR Engine" },
                      ]}
                      onChange={(val) => updateSetting("ocr", "engine", val)}
                    />
                    <ToggleSwitch
                      label="Enable GPU Acceleration for OCR"
                      description="Accelerate extraction using CUDA"
                      checked={config.ocr.use_gpu}
                      onChange={(val) => updateSetting("ocr", "use_gpu", val)}
                    />
                  </FormSection>

                  <FormSection title="OCR Confidence Filter">
                    <RangeSlider
                      label="Minimum Transcription Confidence"
                      description="Reject plate OCR reads below this confidence threshold"
                      min={0.1}
                      max={1.0}
                      step={0.05}
                      value={config.ocr.confidence_threshold}
                      onChange={(val) => updateSetting("ocr", "confidence_threshold", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "fastag" && (
                <div className="space-y-5">
                  <FormSection title="Sync & Offline Modes">
                    <ToggleSwitch
                      label="Verification Loop Enabled"
                      description="Call external toll registers to verify class matches"
                      checked={config.fastag.verification_enabled}
                      onChange={(val) => updateSetting("fastag", "verification_enabled", val)}
                    />
                    <ToggleSwitch
                      label="Toll Cache Mode (Offline Mode)"
                      description="Allow offline transaction logs queueing during signal drops"
                      checked={config.fastag.offline_mode}
                      onChange={(val) => updateSetting("fastag", "offline_mode", val)}
                    />
                  </FormSection>

                  <FormSection title="Timeout parameters">
                    <RangeSlider
                      label="FASTag Sync Timeout (Seconds)"
                      description="Network timeout limit for third-party balance APIs"
                      min={1}
                      max={15}
                      step={1}
                      value={config.fastag.timeout_seconds}
                      onChange={(val) => updateSetting("fastag", "timeout_seconds", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "fraud_engine" && (
                <div className="space-y-5">
                  <FormSection title="Smart Survelliance Rules">
                    <ToggleSwitch
                      label="Enforce Duplicate Plate Rules"
                      description="Trigger alerts if identical plate is scanned at different plazas within 10 minutes"
                      checked={config.fraud_engine.duplicate_plate_rule}
                      onChange={(val) => updateSetting("fraud_engine", "duplicate_plate_rule", val)}
                    />
                    <ToggleSwitch
                      label="Enforce Blacklisted Vehicle Lists"
                      description="Immediately block lane gates on blacklist plate extraction matches"
                      checked={config.fraud_engine.blacklisted_vehicle_rule}
                      onChange={(val) => updateSetting("fraud_engine", "blacklisted_vehicle_rule", val)}
                    />
                    <ToggleSwitch
                      label="Auto evidence capture"
                      description="Save telemetry crop snapshots to audit evidence folder"
                      checked={config.fraud_engine.evidence_capture}
                      onChange={(val) => updateSetting("fraud_engine", "evidence_capture", val)}
                    />
                  </FormSection>

                  <FormSection title="Vehicle SLA Limits">
                    <RangeSlider
                      label="Min Process Speed Threshold (km/h)"
                      description="Flag anomaly speeds below this limit"
                      min={10}
                      max={120}
                      step={5}
                      value={config.fraud_engine.minimum_speed}
                      onChange={(val) => updateSetting("fraud_engine", "minimum_speed", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "notifications" && (
                <div className="space-y-5">
                  <FormSection title="Active Channels">
                    <ToggleSwitch
                      label="Email Dispatcher"
                      description="Send security logs daily by email"
                      checked={config.notifications.email_enabled}
                      onChange={(val) => updateSetting("notifications", "email_enabled", val)}
                    />
                    <ToggleSwitch
                      label="SMS Gateways"
                      description="Send urgent fraud alerts via cellular gateways"
                      checked={config.notifications.sms_enabled}
                      onChange={(val) => updateSetting("notifications", "sms_enabled", val)}
                    />
                    <ToggleSwitch
                      label="Slack Webhooks Integration"
                      description="Publish alerts directly inside designated NOC channels"
                      checked={config.notifications.slack_enabled}
                      onChange={(val) => updateSetting("notifications", "slack_enabled", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "security" && (
                <div className="space-y-5">
                  <FormSection title="Governance Settings">
                    <ToggleSwitch
                      label="Force Two-Factor Authentication"
                      description="Require OTP validation codes for administrative role modifications"
                      checked={config.security.two_factor_auth}
                      onChange={(val) => updateSetting("security", "two_factor_auth", val)}
                    />
                    <RangeSlider
                      label="Audit Session Time Limit (Minutes)"
                      description="Force operators logout after N inactivity minutes"
                      min={5}
                      max={180}
                      step={5}
                      value={config.security.session_timeout}
                      onChange={(val) => updateSetting("security", "session_timeout", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "database" && (
                <div className="space-y-5">
                  <FormSection title="PostgreSQL Pools">
                    <RangeSlider
                      label="Connection Pool Limit"
                      description="Max simultaneous PostgreSQL sessions allocated (SLA tuning)"
                      min={5}
                      max={100}
                      step={5}
                      value={config.database.connection_pool_size}
                      onChange={(val) => updateSetting("database", "connection_pool_size", val)}
                    />
                    <ToggleSwitch
                      label="Automatic Daily Backups"
                      description="Create local postgres schema dumps at 02:00 AM daily"
                      checked={config.database.auto_backup}
                      onChange={(val) => updateSetting("database", "auto_backup", val)}
                    />
                  </FormSection>
                </div>
              )}

              {activeCategory === "appearance" && (
                <div className="space-y-5">
                  <FormSection title="Localization settings">
                    <SelectField
                      label="Operating Currency"
                      description="Represent financial logs using this currency symbol"
                      value={config.appearance.currency}
                      options={[
                        { value: "INR", label: "₹ - INR Indian Rupee" },
                        { value: "USD", label: "$ - USD US Dollar" },
                      ]}
                      onChange={(val) => updateSetting("appearance", "currency", val)}
                    />
                    <SelectField
                      label="Operating Timezone"
                      description="Normalize timestamp charts"
                      value={config.appearance.timezone}
                      options={[
                        { value: "Asia/Kolkata", label: "Asia/Kolkata (UTC +5:30)" },
                        { value: "UTC", label: "UTC (Coordinated Universal Time)" },
                      ]}
                      onChange={(val) => updateSetting("appearance", "timezone", val)}
                    />
                  </FormSection>
                </div>
              )}

            </Card>
          )}
        </div>
      </div>

      {/* ── ENTERPRISE AUDIT TRAIL & CONFIGURATION REVISION LOG ── */}
      <div className="px-6 pb-12 space-y-6">
        
        {/* TOP SUMMARY STATISTICS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/80 border border-slate-200/60 rounded-3xl p-4 shadow-sm flex items-center gap-4 hover:shadow-md transition">
            <div className="h-10 w-10 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
              <Clock size={16} className="text-blue-600 animate-pulse" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Today's Changes</p>
              <h4 className="text-lg font-black text-slate-900 mt-0.5">{summaryStats.todayChanges}</h4>
            </div>
          </div>
          
          <div className="bg-white/80 border border-slate-200/60 rounded-3xl p-4 shadow-sm flex items-center gap-4 hover:shadow-md transition">
            <div className="h-10 w-10 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center shrink-0">
              <Database size={16} className="text-purple-600" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Configuration Revisions</p>
              <h4 className="text-lg font-black text-slate-900 mt-0.5">{summaryStats.configChanges}</h4>
            </div>
          </div>

          <div className="bg-white/80 border border-slate-200/60 rounded-3xl p-4 shadow-sm flex items-center gap-4 hover:shadow-md transition">
            <div className="h-10 w-10 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} className="text-rose-600" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Security Events</p>
              <h4 className="text-lg font-black text-slate-900 mt-0.5">{summaryStats.securityChanges}</h4>
            </div>
          </div>

          <div className="bg-white/80 border border-slate-200/60 rounded-3xl p-4 shadow-sm flex items-center gap-4 hover:shadow-md transition">
            <div className="h-10 w-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
              <Cpu size={16} className="text-amber-600" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">AI Model Updates</p>
              <h4 className="text-lg font-black text-slate-900 mt-0.5">{summaryStats.aiChanges}</h4>
            </div>
          </div>
        </div>

        {/* MAIN AUDIT TRAIL WORKSPACE */}
        <Card className="rounded-[22px] border-slate-200/80 bg-white/75 backdrop-blur-md shadow-lg overflow-hidden flex flex-col p-6 space-y-6">
          
          {/* HEADER ROW */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600 shrink-0">
                <History size={16} />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-950 flex items-center gap-2">
                  Config Revision Log
                  <span className="bg-slate-100 text-slate-600 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                    {filteredHistory.length} Revisions
                  </span>
                </h3>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">Auto Refresh • Live</span>
                </div>
              </div>
            </div>

            {/* EXPORTS & UTILITIES */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={handleManualRefresh}
                className={`p-2 border border-slate-200 rounded-xl hover:bg-slate-50 transition text-slate-500 ${isRefreshing ? "animate-spin" : ""}`}
                title="Refresh log feed"
              >
                <RefreshCw size={14} />
              </button>

              <div className="relative group">
                <button className="h-9 px-3.5 border border-slate-200 rounded-xl hover:bg-slate-50 transition text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <FileDown size={14} className="text-slate-500" /> Export Data <ChevronDown size={12} />
                </button>
                <div className="absolute right-0 top-full mt-1.5 w-40 bg-white border border-slate-100 rounded-2xl shadow-xl py-1.5 hidden group-hover:block z-40">
                  <button onClick={exportToCSV} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                    <FileText size={12} className="text-slate-400" /> Export CSV (.csv)
                  </button>
                  <button onClick={exportToExcel} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                    <FileDown size={12} className="text-slate-400" /> Export Excel (.xls)
                  </button>
                  <button onClick={exportToPDF} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                    <CheckCircle2 size={12} className="text-slate-400" /> Print Summary (.pdf)
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEARCH & FILTERS CONTROLS */}
          <div className="space-y-4">
            
            {/* Search Input Box */}
            <div className="relative flex items-center bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3 shadow-inner">
              <Search size={14} className="text-slate-400 mr-2.5 shrink-0" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => { setAuditSearch(e.target.value); setCurrentPage(1); }}
                placeholder="Search configuration changes, parameters, operators, and actions..."
                className="w-full bg-transparent text-xs outline-none text-slate-800 placeholder:text-slate-400 font-semibold"
              />
              {auditSearch && (
                <button onClick={() => { setAuditSearch(""); setCurrentPage(1); }} className="text-slate-400 hover:text-slate-600 transition">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* QUICK CATEGORY FILTERS & DATE LIMITERS */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Category Filters */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-1.5">Category:</span>
                {["All", "Configuration", "AI Model", "Camera", "Security", "System", "Network", "Alerts"].map((cat) => {
                  const isActive = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => { setCategoryFilter(cat); setCurrentPage(1); }}
                      className={`px-3 py-1.5 rounded-xl text-[10.5px] font-bold transition ${
                        isActive
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Date Filters */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-1.5">Date Range:</span>
                {["All time", "Today", "Yesterday", "Last 7 Days", "Last 30 Days"].map((rng) => {
                  const isActive = dateFilter === rng;
                  return (
                    <button
                      key={rng}
                      onClick={() => { setDateFilter(rng); setCurrentPage(1); }}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition border ${
                        isActive
                          ? "border-blue-500 bg-blue-50 text-blue-700 shadow-sm"
                          : "border-slate-200 hover:border-slate-350 text-slate-500 hover:text-slate-800 bg-white"
                      }`}
                    >
                      {rng}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* TIMELINE LIST */}
          <div className="space-y-4">
            
            {paginatedHistory.map((h) => {
              const isExpanded = expandedLogId === h.id;
              
              // Map module/action to Category indicators
              const categoryDetails = (mod: string, act: string) => {
                const map: Record<string, { color: string; label: string; tone: "blue" | "teal" | "green" | "amber" | "red" | "purple" | "slate" }> = {
                  system_configurations: { color: "border-purple-500 bg-purple-50 text-purple-600", label: "Configuration", tone: "purple" },
                  settings: { color: "border-purple-500 bg-purple-50 text-purple-600", label: "Configuration", tone: "purple" },
                  ai_models: { color: "border-amber-500 bg-amber-50 text-amber-600", label: "AI Model", tone: "amber" },
                  fraud_rules: { color: "border-rose-500 bg-rose-50/50 text-rose-600", label: "Security Rule", tone: "red" },
                  camera: { color: "border-blue-500 bg-blue-50 text-blue-600", label: "Camera Status", tone: "blue" },
                  auth: { color: "border-rose-500 bg-rose-50/50 text-rose-600", label: "Security Action", tone: "red" },
                  security: { color: "border-rose-500 bg-rose-50/50 text-rose-600", label: "Access Incident", tone: "red" },
                  admin_users: { color: "border-teal-500 bg-teal-50 text-teal-600", label: "Admin Policy", tone: "teal" },
                  database: { color: "border-slate-500 bg-slate-50 text-slate-500", label: "System Maintenance", tone: "slate" },
                  notification: { color: "border-cyan-500 bg-cyan-50 text-cyan-600", label: "Alert Dispatch", tone: "teal" }
                };
                
                return map[mod] || { color: "border-slate-500 bg-slate-50 text-slate-500", label: "System Log", tone: "slate" };
              };

              const details = categoryDetails(h.module, h.action);
              
              // Check if values have changed (is config delta revision)
              const hasDiff = h.old_value !== null || h.new_value !== null;
              
              // Color bar for statuses
              const getStatusBarColor = (status: string, severity: string) => {
                if (status === "failed") return "bg-rose-500";
                if (severity === "critical" || severity === "high") return "bg-amber-500";
                return "bg-emerald-500";
              };

              return (
                <div
                  key={h.id}
                  className="group relative border border-slate-150/80 rounded-2xl hover:border-slate-300 bg-white hover:shadow-md transition-all duration-200 overflow-hidden"
                >
                  {/* LEFT COLORED STATUS BAR */}
                  <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${getStatusBarColor(h.status, h.severity)}`} />

                  <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 pl-6 cursor-pointer select-none" onClick={() => setExpandedLogId(isExpanded ? null : h.id)}>
                    
                    {/* INFO BLOCK */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border ${details.color}`}>
                        <Sliders size={13} />
                      </div>
                      
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-black text-slate-900 group-hover:text-blue-600 transition truncate">{h.description}</p>
                          <Badge tone={details.tone}>{details.label}</Badge>
                        </div>
                        
                        <p className="text-[10px] text-slate-400 font-semibold">
                          Changed by <span className="font-extrabold text-slate-600">{h.username || "System"}</span> ({h.role || "Operator"}) • 
                          <span className="ml-1 text-slate-500">{h.timestamp ? new Date(h.timestamp).toLocaleString() : "-"}</span>
                        </p>
                      </div>
                    </div>

                    {/* STATUSES & TOGGLE */}
                    <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 self-stretch md:self-auto border-t md:border-t-0 border-slate-100 pt-2.5 md:pt-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${h.status === "failed" ? "bg-red-500" : "bg-emerald-500"}`} />
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-600">{h.status || "SUCCESS"}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {h.module === "system_configurations" && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleRollback(h.id); }}
                            className="h-7 px-2.5 rounded-lg border border-blue-200 text-[10px] font-black text-blue-600 hover:bg-blue-50 transition flex items-center gap-0.5 shadow-sm"
                          >
                            ↩ Rollback
                          </button>
                        )}
                        <div className="h-7 w-7 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 group-hover:text-slate-600 transition">
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* EXPANDABLE SECTION */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="border-t border-slate-100 bg-slate-50/50"
                      >
                        <div className="p-5 pl-6 space-y-4">
                          
                          {/* VALUE DIFF IF APPLICABLE */}
                          {hasDiff && renderValueDiff(h.old_value, h.new_value)}

                          {/* FORENSICS METADATA DETAILS */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[10.5px] border-t border-slate-200/50 pt-4">
                            <div>
                              <p className="text-slate-400 font-bold">Client IP Address</p>
                              <p className="text-slate-800 font-black mt-0.5">{h.ip_address || "Internal Loopback"}</p>
                            </div>
                            <div>
                              <p className="text-slate-400 font-bold">Browser & Device</p>
                              <p className="text-slate-800 font-black mt-0.5">{h.browser || "Chrome"} ({h.device || "Desktop"})</p>
                            </div>
                            <div>
                              <p className="text-slate-400 font-bold">Operating System</p>
                              <p className="text-slate-800 font-black mt-0.5">{h.operating_system || "Windows Server"}</p>
                            </div>
                            <div>
                              <p className="text-slate-400 font-bold">Database ID</p>
                              <p className="text-slate-800 font-black mt-0.5">AuditLog #{h.id}</p>
                            </div>
                          </div>

                          {/* ACTION ACTIONS SECTION */}
                          <div className="flex items-center justify-between border-t border-slate-200/50 pt-4 mt-2">
                            <span className="text-[10px] text-slate-400 font-bold">
                              Affected module segment: <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-mono">{h.module}</code>
                            </span>
                            
                            <div className="flex items-center gap-2">
                              {hasDiff && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 text-[10px] font-bold"
                                  onClick={(e) => { e.stopPropagation(); setDiffModalLog(h); }}
                                >
                                  View Full Code Difference
                                </Button>
                              )}
                              {h.module === "system_configurations" && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="h-8 text-[10px] font-bold"
                                  onClick={(e) => { e.stopPropagation(); handleRollback(h.id); }}
                                >
                                  Restore Previous Version
                                </Button>
                              )}
                            </div>
                          </div>

                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                </div>
              );
            })}

            {/* EMPTY STATE */}
            {filteredHistory.length === 0 && (
              <div className="bg-white border border-slate-150/80 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4">
                <div className="h-16 w-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-slate-300">
                  <Compass size={32} />
                </div>
                <div className="max-w-sm space-y-1">
                  <h4 className="text-sm font-black text-slate-900">No Configuration Changes Yet</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Configuration updates, AI model changes, camera settings, security policies and system modifications will automatically appear here.
                  </p>
                </div>
                <Button variant="outline" size="sm" className="h-8 px-4 text-[10px] font-black" onClick={handleManualRefresh}>
                  <RefreshCw size={11} className="mr-1" /> Refresh Feeds
                </Button>
              </div>
            )}

          </div>

          {/* PAGINATION NAVIGATION */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center border-t border-slate-100 pt-4 mt-2">
              <span className="text-[10px] text-slate-400 font-bold">
                Showing Page <span className="text-slate-700 font-extrabold">{currentPage}</span> of <span className="text-slate-700 font-extrabold">{totalPages}</span> ({filteredHistory.length} entries)
              </span>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  className="h-7 text-[10px] font-bold"
                  onClick={() => setCurrentPage((c) => Math.max(1, c - 1))}
                >
                  Previous
                </Button>
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pNum = idx + 1;
                  const isCurrent = currentPage === pNum;
                  return (
                    <button
                      key={pNum}
                      onClick={() => setCurrentPage(pNum)}
                      className={`h-7 w-7 rounded-lg text-[10px] font-bold transition ${
                        isCurrent
                          ? "bg-blue-600 text-white"
                          : "hover:bg-slate-100 text-slate-500"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  className="h-7 text-[10px] font-bold"
                  onClick={() => setCurrentPage((c) => Math.min(totalPages, c + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}

        </Card>

      </div>

      {/* ── VISUAL DIFFERENCE VIEWER MODAL ── */}
      <AnimatePresence>
        {diffModalLog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-4xl overflow-hidden rounded-[24px] border-0 bg-white p-6 shadow-2xl flex flex-col max-h-[85vh] space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <History size={14} />
                  </div>
                  <h3 className="text-sm font-black text-slate-950">
                    Detailed Configuration Diff: Version #{diffModalLog.id}
                  </h3>
                </div>
                <button
                  onClick={() => setDiffModalLog(null)}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex-grow overflow-y-auto space-y-4 pr-1">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1 text-xs">
                  <p className="text-slate-700 font-bold">{diffModalLog.description}</p>
                  <p className="text-[10px] text-slate-400 font-semibold">
                    Authorized operator: {diffModalLog.username} ({diffModalLog.role}) | Address: {diffModalLog.ip_address} | {new Date(diffModalLog.timestamp).toLocaleString()}
                  </p>
                </div>

                <div className="border border-slate-200/80 rounded-2xl overflow-hidden font-mono text-[10.5px]">
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider text-[9px] flex justify-between">
                    <span>Baseline Config (Old)</span>
                    <span>Applied Config (New)</span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-slate-100 max-h-[50vh] overflow-y-auto">
                    <pre className="p-4 bg-rose-50/20 text-rose-700 overflow-x-auto leading-relaxed whitespace-pre">
                      {JSON.stringify(diffModalLog.old_value, null, 2)}
                    </pre>
                    <pre className="p-4 bg-emerald-50/25 text-emerald-700 overflow-x-auto leading-relaxed whitespace-pre">
                      {JSON.stringify(diffModalLog.new_value, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-2">
                <Button variant="outline" className="h-9 text-xs font-bold" onClick={() => setDiffModalLog(null)}>
                  Close Viewer
                </Button>
                {diffModalLog.module === "system_configurations" && (
                  <Button
                    variant="primary"
                    className="h-9 text-xs font-bold"
                    onClick={() => {
                      const logId = diffModalLog.id;
                      setDiffModalLog(null);
                      handleRollback(logId);
                    }}
                  >
                    Restore This Version
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── UNSAVED CHANGES REVIEW MODAL ── */}
      <AnimatePresence>
        {showReviewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg overflow-hidden rounded-[28px] border-0 bg-white p-6 shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-slate-950 flex items-center gap-1.5">
                  <AlertTriangle className="text-amber-500" size={18} /> Review Configuration Changes
                </h3>
                <button
                  onClick={() => setShowReviewModal(false)}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-3 font-mono text-[10.5px]">
                {unsavedChangesList.map((c, i) => (
                  <div key={i} className="p-3 border border-slate-100 bg-slate-50/50 rounded-xl space-y-1.5">
                    <p className="font-bold text-slate-700">{c.path}</p>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div className="text-rose-600 bg-rose-50 p-1.5 rounded border border-rose-100 truncate">
                        - {String(c.old)}
                      </div>
                      <div className="text-emerald-600 bg-emerald-50 p-1.5 rounded border border-emerald-100 truncate">
                        + {String(c.new)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-2">
                <Button variant="outline" className="h-10 text-xs font-bold" onClick={() => setShowReviewModal(false)}>
                  Cancel
                </Button>
                <Button variant="primary" className="h-10 text-xs font-bold" onClick={handleSaveConfig} disabled={saveStatus === "saving"}>
                  {saveStatus === "saving" ? "Applying Changes..." : "Apply & Restart Services"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

// ── FORM COMPONENT WRAPPERS ──
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-50 pb-1.5">
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function ToggleSwitch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-2xl border border-slate-150/70 bg-slate-50/20 px-4 py-3 hover:bg-slate-50/50 transition cursor-pointer">
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-800">{label}</p>
        <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed truncate">{description}</p>
      </div>
      <input
        type="checkbox"
        className="h-4.5 w-4.5 rounded-lg border-slate-350 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

function RangeSlider({
  label,
  description,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="p-4 border border-slate-150/70 bg-slate-50/20 rounded-2xl space-y-2">
      <div className="flex justify-between items-start gap-4">
        <div>
          <p className="text-xs font-bold text-slate-800">{label}</p>
          <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{description}</p>
        </div>
        <span className="font-extrabold text-blue-600 text-xs bg-blue-50 border border-blue-100 px-2 py-0.5 rounded shrink-0">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-lg bg-slate-200 accent-blue-600 cursor-pointer"
      />
    </div>
  );
}

function SelectField({
  label,
  description,
  value,
  options,
  onChange,
}: {
  label: string;
  description: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (val: string) => void;
}) {
  return (
    <div className="p-4 border border-slate-150/70 bg-slate-50/20 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <p className="text-xs font-bold text-slate-800">{label}</p>
        <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{description}</p>
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none min-w-[150px] shadow-sm"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
