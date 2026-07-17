import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { 
  Camera, 
  RefreshCw, 
  Save, 
  Trash2, 
  Video,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  LayoutGrid,
  List,
  Plus,
  Play,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Activity,
  Edit2,
  Settings,
  Power,
  Info,
  Check,
  ShieldCheck,
  VideoOff,
  Copy,
  ChevronDown,
  Sparkles,
  Brain,
  Radio,
  ShieldAlert,
  Cpu,
  Heart,
  Bell,
  Server,
  Network,
  Laptop,
  Volume2,
  Maximize2,
  Terminal,
  AlertTriangle,
  PlayCircle,
  Clock,
  Layers,
  ChevronRight,
  TrendingUp,
  FileText,
  User,
  Sliders,
  Database
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useToast } from "../components/ui/Toast";
import {
  createCamera,
  deleteCamera,
  fetchCameras,
  testCameraConnection,
  toggleCamera,
  updateCamera,
  type CameraRecord,
} from "../services/api";
import { motion, AnimatePresence } from "framer-motion";

// Local videos served from backend/videos/
const VIDEOS = ["gate_1.mp4", "gate_2.mp4", "gate_3.mp4", "gate_4.mp4"];

function getCameraVideoUrl(id: number): string {
  const index = id % VIDEOS.length;
  return `http://localhost:8000/api/cameras/videos/${VIDEOS[index]}`;
}

// Custom smooth counting counter
function AnimatedCounter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    if (start === end) {
      setCount(end);
      return;
    }
    const totalDuration = 800;
    const incrementTime = Math.abs(Math.floor(totalDuration / (end - start || 1)));
    const timer = setInterval(() => {
      start += 1;
      setCount(start);
      if (start >= end) {
        clearInterval(timer);
        setCount(end);
      }
    }, Math.max(incrementTime, 16));

    return () => clearInterval(timer);
  }, [value]);

  return <span>{count}{suffix}</span>;
}

// Sparkline graph
function MiniSparkline({ color = "#2563EB" }: { color?: string }) {
  return (
    <svg className="w-16 h-6 overflow-visible" viewBox="0 0 100 30">
      <path
        d="M0,25 Q15,5 30,20 T60,10 T90,22 T100,12"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function CameraConfiguration() {
  const { toast } = useToast();
  
  // Fleet list state
  const [cameras, setCameras] = useState<CameraRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Wizard state
  const [wizardStep, setWizardStep] = useState(1);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form State matching setup wizard requirements
  const [cameraName, setCameraName] = useState("");
  const [cameraIdVal, setCameraIdVal] = useState("");
  const [location, setLocation] = useState("");
  const [stateVal, setStateVal] = useState("Haryana");
  const [highway, setHighway] = useState("NH-44");
  const [lane, setLane] = useState("");
  const [direction, setDirection] = useState("Northbound");
  const [cameraType, setCameraType] = useState("LPR Bullet");
  const [manufacturer, setManufacturer] = useState("Hikvision");

  // RTSP config states
  const [rtspUrl, setRtspUrl] = useState("");
  const [rtspUsername, setRtspUsername] = useState("admin");
  const [rtspPassword, setRtspPassword] = useState("");
  const [pingStatus, setPingStatus] = useState("Active - 12ms");
  const [bandwidth, setBandwidth] = useState("3.8 Mbps");
  const [codec, setCodec] = useState("H.264");
  const [resolution, setResolution] = useState("1080p");
  const [fps, setFps] = useState("30");
  const [bitrate, setBitrate] = useState("2048 Kbps");

  // AI Config states
  const [detConfidence, setDetConfidence] = useState(35);
  const [ocrConfidence, setOcrConfidence] = useState(40);
  const [aiVehicle, setAiVehicle] = useState(true);
  const [aiHelmet, setAiHelmet] = useState(false);
  const [aiFastag, setAiFastag] = useState(true);
  const [aiWrongLane, setAiWrongLane] = useState(true);
  const [aiBlacklist, setAiBlacklist] = useState(true);
  const [aiColor, setAiColor] = useState("White");
  const [aiMake, setAiMake] = useState("Maruti Suzuki");
  const [aiType, setAiType] = useState("LMV");
  const [frameSkip, setFrameSkip] = useState(2);
  const [batchSize, setBatchSize] = useState(4);
  const [inferenceInterval, setInferenceInterval] = useState(100);
  const [gpuDevice, setGpuDevice] = useState("GPU-0 (NVIDIA RTX 4090)");

  // Health config states
  const [heartbeatEnabled, setHeartbeatEnabled] = useState(true);
  const [autoReconnect, setAutoReconnect] = useState(true);
  const [failureThreshold, setFailureThreshold] = useState(3);
  const [autoRestart, setAutoRestart] = useState(true);
  const [alertEmail, setAlertEmail] = useState("alerts@plaza.gov.in");
  const [slackWebhook, setSlackWebhook] = useState("https://hooks.slack.com/services/...");

  // Search & Filter & Sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterState, setFilterState] = useState<"all" | "online" | "offline" | "recording" | "ai" | "ocr">("all");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [selectedStateFilter, setSelectedStateFilter] = useState("all");
  const [sortField, setSortField] = useState<"name" | "lane" | "confidence">("name");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Detailed inspect drawer state
  const [drawerCamera, setDrawerCamera] = useState<CameraRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Connection testing local state
  const [testingId, setTestingId] = useState<number | null>(null);
  const [actioningId, setActioningId] = useState<number | null>(null);

  // Floating live camera preview
  const [previewVideoOpen, setPreviewVideoOpen] = useState(false);
  const [previewCameraName, setPreviewCameraName] = useState("");
  const [previewVideoUrl, setPreviewVideoUrl] = useState("");
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  // Sync / Load cameras from backend
  const loadData = useCallback(() => {
    setLoading(true);
    setSyncing(true);
    fetchCameras()
      .then((data) => {
        setCameras(data);
      })
      .catch(() => {
        toast("Connection to API failed. Showing local workspace.", "error");
      })
      .finally(() => {
        setLoading(false);
        setSyncing(false);
      });
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Form Reset
  const resetForm = () => {
    setEditingId(null);
    setCameraName("");
    setCameraIdVal("");
    setLocation("");
    setStateVal("Haryana");
    setHighway("NH-44");
    setLane("");
    setDirection("Northbound");
    setCameraType("LPR Bullet");
    setManufacturer("Hikvision");
    setRtspUrl("");
    setRtspUsername("admin");
    setRtspPassword("");
    setDetConfidence(35);
    setOcrConfidence(40);
    setFrameSkip(2);
    setBatchSize(4);
    setInferenceInterval(100);
    setWizardStep(1);
    toast("Configuration form reset completed.", "info");
  };

  // Register or Save configuration
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!cameraName || !rtspUrl) {
      toast("Camera Name and RTSP URL are required.", "warning");
      return;
    }

    const payload: Partial<CameraRecord> = {
      name: cameraName,
      rtsp_url: rtspUrl,
      location: location || "NH-44 Plaza",
      lane_number: lane || "1",
      enabled: true,
      frame_skip: Number(frameSkip),
      process_every_nth_frame: 2,
      ai_conf_threshold: Number(detConfidence) / 100,
      ocr_conf_threshold: Number(ocrConfidence) / 100,
    };

    try {
      if (editingId) {
        const updated = await updateCamera(editingId, payload);
        setCameras((prev) => prev.map((item) => (item.id === editingId ? updated : item)));
        toast(`Camera "${cameraName}" updated successfully`, "success");
      } else {
        const created = await createCamera(payload);
        setCameras((prev) => [created, ...prev]);
        toast(`Camera "${cameraName}" registered successfully`, "success");
      }
      resetForm();
      loadData();
    } catch (err) {
      toast("Error saving camera settings", "error");
    }
  };

  // Clone Configuration helper
  const handleClone = () => {
    if (!cameraName) {
      toast("Enter a configuration to clone.", "warning");
      return;
    }
    setCameraName((prev) => `${prev} (Copy)`);
    setEditingId(null);
    toast("Surveillance configuration cloned.", "info");
  };

  // Save Draft helper
  const handleSaveDraft = () => {
    toast(`Configuration draft for "${cameraName || "New Camera"}" saved locally.`, "success");
  };

  // Edit action
  const handleEdit = (camera: CameraRecord) => {
    setEditingId(camera.id);
    setCameraName(camera.name);
    setRtspUrl(camera.rtsp_url);
    setLocation(camera.location || "");
    setLane(camera.lane_number || "");
    setDetConfidence(Math.round((camera.ai_conf_threshold ?? 0.35) * 100));
    setOcrConfidence(Math.round((camera.ocr_conf_threshold ?? 0.4) * 100));
    setFrameSkip(camera.frame_skip ?? 2);
    setWizardStep(1);
    toast(`SURVEILLANCE CONFIG CH-${camera.id} loaded into Wizard`, "info");
  };

  // Delete Action
  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to remove the camera "${name}"?`)) return;
    try {
      setActioningId(id);
      await deleteCamera(id);
      setCameras((prev) => prev.filter((item) => item.id !== id));
      toast(`Camera "${name}" removed from config`, "success");
      if (editingId === id) resetForm();
    } catch (err) {
      toast("Failed to delete camera", "error");
    } finally {
      setActioningId(null);
    }
  };

  // Connection testing logic
  const handleTestLink = async (id: number, name: string) => {
    try {
      setTestingId(id);
      toast(`Testing connectivity to stream "${name}"...`, "info");
      const result = await testCameraConnection(id);
      if (result.ok) {
        toast(`Connection established. Stream nominal.`, "success");
        loadData();
      } else {
        toast(`Connection failed: ${result.message || "Endpoint offline"}`, "error");
      }
    } catch (err) {
      toast("Failed to execute connection test", "error");
    } finally {
      setTestingId(null);
    }
  };

  // Restart feed simulation
  const handleRestart = (id: number, name: string) => {
    toast(`Initiating hard restart of camera feed for "${name}"...`, "info");
    setTimeout(() => {
      toast(`Camera feed "${name}" restarted successfully.`, "success");
    }, 1200);
  };

  // Reconnect feed simulation
  const handleReconnect = (id: number, name: string) => {
    toast(`Re-establishing RTSP link with ${name}...`, "info");
    setTimeout(() => {
      toast(`RTSP channel handshake complete. Feed active.`, "success");
    }, 1000);
  };

  // Trigger floating video preview
  const handlePreviewStream = (name: string, id: number) => {
    setPreviewCameraName(name);
    setPreviewVideoUrl(getCameraVideoUrl(id));
    setPreviewVideoOpen(true);
    setTimeout(() => {
      if (previewVideoRef.current) {
        previewVideoRef.current.load();
        previewVideoRef.current.play().catch(() => {});
      }
    }, 100);
  };

  // Open Drawer details panel
  const handleOpenDrawer = (camera: CameraRecord) => {
    setDrawerCamera(camera);
    setDrawerOpen(true);
  };

  // Compute fleet counts
  const fleet = useMemo(() => {
    const total = cameras.length;
    const online = cameras.filter((c) => c.is_online && c.enabled).length;
    const offline = cameras.filter((c) => !c.is_online && c.enabled).length;
    const aiEnabled = cameras.filter((c) => c.enabled).length;
    return {
      total,
      online,
      offline,
      aiEnabled,
      regions: new Set(cameras.map((c) => c.location).filter(Boolean)).size,
      laneCoverage: total > 0 ? Math.round((online / total) * 100) : 0
    };
  }, [cameras]);

  // Extract locations / states
  const uniqueZones = useMemo(() => {
    const set = new Set<string>();
    cameras.forEach((c) => c.location && set.add(c.location));
    return Array.from(set);
  }, [cameras]);

  // Filtered cameras based on search and filters
  const filteredCameras = useMemo(() => {
    let result = [...cameras];

    // Search query filter
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.location && c.location.toLowerCase().includes(q)) ||
          (c.lane_number && c.lane_number.toLowerCase().includes(q))
      );
    }

    // Quick filters
    if (filterState === "online") {
      result = result.filter((c) => c.is_online && c.enabled);
    } else if (filterState === "offline") {
      result = result.filter((c) => !c.is_online && c.enabled);
    } else if (filterState === "recording") {
      result = result.filter((c) => c.enabled && c.id % 2 === 0);
    } else if (filterState === "ai") {
      result = result.filter((c) => c.enabled && (c.ai_conf_threshold ?? 0) > 0.3);
    } else if (filterState === "ocr") {
      result = result.filter((c) => c.enabled && (c.ocr_conf_threshold ?? 0) > 0.35);
    }

    // Zone filter
    if (zoneFilter !== "all") {
      result = result.filter((c) => c.location === zoneFilter);
    }

    // Sort
    result.sort((a, b) => {
      if (sortField === "name") {
        return a.name.localeCompare(b.name);
      } else if (sortField === "lane") {
        return (a.lane_number || "").localeCompare(b.lane_number || "");
      } else if (sortField === "confidence") {
        return (b.ai_conf_threshold ?? 0) - (a.ai_conf_threshold ?? 0);
      }
      return 0;
    });

    // Remove duplicates by name
    const seen = new Set<string>();
    return result.filter((c) => {
      const key = c.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [cameras, searchQuery, filterState, zoneFilter, sortField]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col gap-4 bg-[#F8FAFC] pb-12"
    >
      {/* ── TOP HERO HEADER ────────────────────────────────────────── */}
      <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
        <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-2xl text-white">
              <Server size={22} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded-full">
                  NATIONAL HIGHWAY SECURITY OPERATIONS
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              </div>
              <h1 className="text-2xl font-black text-slate-900 leading-tight">
                Surveillance Configuration Command Center
              </h1>
              <p className="text-xs text-slate-500 font-semibold mt-0.5">
                Configure local RTSP streams, specify toll lane mappings, and calibrate deep-learning YOLO/OCR detection thresholds.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              className="h-9 px-3 rounded-xl border-[#E7ECF5] text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 shadow-sm"
              onClick={loadData}
              disabled={syncing}
            >
              <RefreshCw size={13} className={syncing ? "animate-spin text-blue-500" : "text-slate-500"} />
              Sync Fleet
            </Button>
            <Button
              className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-lg shadow-blue-500/10 flex items-center gap-1"
              onClick={resetForm}
            >
              <Plus size={14} /> New Camera
            </Button>
          </div>
        </div>
      </Card>

      {/* ── METRIC TILES SECTION ───────────────────────────────────── */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {/* Fleet Coverage */}
        <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Fleet Coverage</span>
              <div className="text-2xl font-black text-slate-900 leading-none">
                <AnimatedCounter value={fleet.total} />
              </div>
              <p className="text-[10px] font-semibold text-slate-500">
                {fleet.regions} Active Zones · {fleet.laneCoverage}% Lanes
              </p>
            </div>
            <div className="p-3 bg-blue-50 rounded-xl text-blue-600 flex flex-col items-center gap-1">
              <Camera size={20} className="animate-bounce" />
              <MiniSparkline color="#2563EB" />
            </div>
          </div>
        </Card>

        {/* Online Cameras */}
        <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl transition hover:shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Online Handshake</span>
              <div className="text-2xl font-black text-emerald-600 leading-none flex items-center gap-2">
                <AnimatedCounter value={fleet.online} />
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="text-[10px] font-semibold text-slate-500">
                Uptime 99.98% · Latency 12ms
              </p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600 flex flex-col items-center gap-1">
              <Activity size={20} />
              <MiniSparkline color="#16A34A" />
            </div>
          </div>
        </Card>

        {/* Offline Cameras */}
        <Card className={`p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl transition hover:shadow-md ${fleet.offline > 0 ? "ring-2 ring-red-500/20" : ""}`}>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Critical Offline</span>
              <div className={`text-2xl font-black leading-none ${fleet.offline > 0 ? "text-red-600" : "text-slate-400"}`}>
                <AnimatedCounter value={fleet.offline} />
              </div>
              <p className="text-[10px] font-semibold text-slate-500">
                Heartbeat Nominal · 5 Retries
              </p>
            </div>
            <div className={`p-3 rounded-xl flex flex-col items-center gap-1 ${fleet.offline > 0 ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-400"}`}>
              <VideoOff size={20} className={fleet.offline > 0 ? "animate-pulse" : ""} />
              <MiniSparkline color={fleet.offline > 0 ? "#EF4444" : "#94A3B8"} />
            </div>
          </div>
        </Card>

        {/* AI Processing Metrics */}
        <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">AI Inference Engine</span>
              <div className="text-2xl font-black text-indigo-600 leading-none">
                <AnimatedCounter value={120} suffix=" FPS" />
              </div>
              <p className="text-[10px] font-semibold text-slate-500">
                OCR 45/s · GPU Load 72% · 8ms
              </p>
            </div>
            <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 flex flex-col items-center gap-1">
              <Brain size={20} />
              <MiniSparkline color="#4F46E5" />
            </div>
          </div>
        </Card>
      </div>

      {/* ── MAIN WORKSPACE split grid ──────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-4 items-start">
        
        {/* ════════════════════════════════════════════════════════
            LEFT COLUMN — SURVEILLANCE SETUP WIZARD
        ════════════════════════════════════════════════════════ */}
        <Card className="bg-white border-[#E7ECF5] shadow-sm rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-[#E7ECF5] bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders size={16} className="text-blue-600" />
              <div>
                <h3 className="text-sm font-black text-slate-800">Surveillance Setup Wizard</h3>
                <p className="text-[10px] text-slate-500 font-semibold">Step {wizardStep} of 4</p>
              </div>
            </div>
            {editingId && (
              <Badge tone="amber" className="text-[9px] font-black">EDITING MODE</Badge>
            )}
          </div>

          {/* Stepper progress indicator */}
          <div className="flex justify-between items-center px-6 py-3 bg-white border-b border-[#E7ECF5]">
            {[1, 2, 3, 4].map((step) => (
              <React.Fragment key={step}>
                <button
                  type="button"
                  onClick={() => setWizardStep(step)}
                  className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center transition-all ${
                    wizardStep === step
                      ? "bg-blue-600 text-white ring-4 ring-blue-100"
                      : wizardStep > step
                      ? "bg-blue-50 text-blue-600 border border-blue-200"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {step}
                </button>
                {step < 4 && <div className={`flex-1 h-0.5 mx-2 ${wizardStep > step ? "bg-blue-300" : "bg-slate-200"}`} />}
              </React.Fragment>
            ))}
          </div>

          {/* Form wizard body */}
          <div className="p-5 space-y-4">
            <AnimatePresence mode="wait">
              {wizardStep === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <div className="border-b border-slate-100 pb-2 mb-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Camera size={11} /> 1. Camera Information
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Camera Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={cameraName}
                      onChange={(e) => setCameraName(e.target.value)}
                      placeholder="e.g. Toll Plaza Main Front-Ch-1"
                      className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Camera ID
                      </label>
                      <input
                        type="text"
                        value={cameraIdVal || (editingId ? `CAM-0${editingId}` : "CAM-09")}
                        onChange={(e) => setCameraIdVal(e.target.value)}
                        placeholder="CAM-09"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none bg-slate-100 text-slate-500 cursor-not-allowed"
                        disabled
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Location / Toll Plaza
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Panchkula Plaza"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        State Mappings
                      </label>
                      <select
                        value={stateVal}
                        onChange={(e) => setStateVal(e.target.value)}
                        className="w-full h-9 px-2 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none bg-slate-50/50"
                      >
                        <option value="Haryana">Haryana</option>
                        <option value="Delhi">Delhi</option>
                        <option value="Uttar Pradesh">Uttar Pradesh</option>
                        <option value="Rajasthan">Rajasthan</option>
                        <option value="Punjab">Punjab</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Highway Corridor
                      </label>
                      <input
                        type="text"
                        value={highway}
                        onChange={(e) => setHighway(e.target.value)}
                        placeholder="NH-44"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Lane Identifier
                      </label>
                      <input
                        type="text"
                        value={lane}
                        onChange={(e) => setLane(e.target.value)}
                        placeholder="e.g. Lane 02"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Direction Vector
                      </label>
                      <select
                        value={direction}
                        onChange={(e) => setDirection(e.target.value)}
                        className="w-full h-9 px-2 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none bg-slate-50/50"
                      >
                        <option value="Northbound">Northbound</option>
                        <option value="Southbound">Southbound</option>
                        <option value="Eastbound">Eastbound</option>
                        <option value="Westbound">Westbound</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Camera Hardware Type
                      </label>
                      <select
                        value={cameraType}
                        onChange={(e) => setCameraType(e.target.value)}
                        className="w-full h-9 px-2 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none bg-slate-50/50"
                      >
                        <option value="LPR Bullet">LPR Bullet (ANPR)</option>
                        <option value="Speed PTZ">Speed PTZ Dome</option>
                        <option value="Fixed Overview">Fixed Overview Camera</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Manufacturer
                      </label>
                      <input
                        type="text"
                        value={manufacturer}
                        onChange={(e) => setManufacturer(e.target.value)}
                        placeholder="e.g. Hikvision"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {wizardStep === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <div className="border-b border-slate-100 pb-2 mb-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Network size={11} /> 2. RTSP Configuration
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      RTSP Connection URL <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={rtspUrl}
                      onChange={(e) => setRtspUrl(e.target.value)}
                      placeholder="rtsp://10.200.12.44:554/h264/ch1/main"
                      className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-mono font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        value={rtspUsername}
                        onChange={(e) => setRtspUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        value={rtspPassword}
                        onChange={(e) => setRtspPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border border-slate-100 bg-slate-50/60 p-3 rounded-xl">
                    <div className="flex flex-col text-[10px] font-bold text-slate-500">
                      <span>Ping latency</span>
                      <span className="text-slate-800">{pingStatus}</span>
                    </div>
                    <div className="flex flex-col text-[10px] font-bold text-slate-500">
                      <span>Bandwidth draw</span>
                      <span className="text-slate-800">{bandwidth}</span>
                    </div>
                    <div className="flex flex-col text-[10px] font-bold text-slate-500 mt-2">
                      <span>Video Codec</span>
                      <span className="text-slate-800">{codec}</span>
                    </div>
                    <div className="flex flex-col text-[10px] font-bold text-slate-500 mt-2">
                      <span>Stream profile</span>
                      <span className="text-slate-800">{resolution} @ {fps} FPS</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-9 rounded-xl border-[#E7ECF5] text-xs font-bold hover:bg-slate-50 flex items-center justify-center gap-1"
                      onClick={() => handleTestLink(editingId ?? 1, cameraName || "Surveillance Stream")}
                    >
                      <CheckCircle2 size={13} className="text-emerald-500" />
                      Test Handshake
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-9 rounded-xl border-[#E7ECF5] text-xs font-bold hover:bg-slate-50 flex items-center justify-center gap-1"
                      onClick={() => handlePreviewStream(cameraName || "Toll Stream Feed", editingId ?? 1)}
                    >
                      <PlayCircle size={13} className="text-blue-500" />
                      Preview Stream
                    </Button>
                  </div>
                </motion.div>
              )}

              {wizardStep === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <div className="border-b border-slate-100 pb-2 mb-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Brain size={11} /> 3. AI Core Configuration
                    </span>
                  </div>

                  {/* Range Sliders */}
                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        <span>Detection Confidence</span>
                        <span className="text-blue-600 font-bold">{detConfidence}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={detConfidence}
                        onChange={(e) => setDetConfidence(Number(e.target.value))}
                        className="w-full h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        <span>OCR Extraction Confidence</span>
                        <span className="text-blue-600 font-bold">{ocrConfidence}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={ocrConfidence}
                        onChange={(e) => setOcrConfidence(Number(e.target.value))}
                        className="w-full h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                  </div>

                  {/* AI Feature checkboxes */}
                  <div className="grid grid-cols-2 gap-2 py-2 border-t border-b border-slate-100 my-2">
                    {[
                      { label: "Vehicle Detection",  state: aiVehicle,  setter: setAiVehicle  },
                      { label: "Helmet Check",       state: aiHelmet,   setter: setAiHelmet   },
                      { label: "FASTag Recognition", state: aiFastag,   setter: setAiFastag   },
                      { label: "Wrong Lane Guard",   state: aiWrongLane, setter: setAiWrongLane },
                      { label: "Blacklist Matcher",  state: aiBlacklist, setter: setAiBlacklist },
                    ].map(({ label, state, setter }) => (
                      <label key={label} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={state}
                          onChange={(e) => setter(e.target.checked)}
                          className="rounded border-[#E7ECF5] text-blue-600 focus:ring-blue-500 h-4 w-4"
                        />
                        <span className="text-[11px] font-semibold text-slate-700">{label}</span>
                      </label>
                    ))}
                  </div>

                  {/* Fine tuning target filters */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider mb-1">Color</label>
                      <input
                        type="text"
                        value={aiColor}
                        onChange={(e) => setAiColor(e.target.value)}
                        placeholder="White"
                        className="w-full h-8 px-2 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider mb-1">Make</label>
                      <input
                        type="text"
                        value={aiMake}
                        onChange={(e) => setAiMake(e.target.value)}
                        placeholder="Maruti"
                        className="w-full h-8 px-2 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider mb-1">Vehicle Type</label>
                      <select
                        value={aiType}
                        onChange={(e) => setAiType(e.target.value)}
                        className="w-full h-8 px-1.5 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none bg-slate-50/50"
                      >
                        <option value="LMV">LMV (Car)</option>
                        <option value="HMV">HMV (Truck)</option>
                        <option value="MiniBus">MiniBus</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider mb-1">Frame Skip</label>
                      <input
                        type="number"
                        value={frameSkip}
                        onChange={(e) => setFrameSkip(Number(e.target.value))}
                        className="w-full h-8 px-2 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider mb-1">Batch Size</label>
                      <input
                        type="number"
                        value={batchSize}
                        onChange={(e) => setBatchSize(Number(e.target.value))}
                        className="w-full h-8 px-2 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider mb-1">Interval (ms)</label>
                      <input
                        type="number"
                        value={inferenceInterval}
                        onChange={(e) => setInferenceInterval(Number(e.target.value))}
                        className="w-full h-8 px-2 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Target GPU Processing Device
                    </label>
                    <select
                      value={gpuDevice}
                      onChange={(e) => setGpuDevice(e.target.value)}
                      className="w-full h-9 px-2 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none bg-slate-50/50"
                    >
                      <option value="GPU-0 (NVIDIA RTX 4090)">GPU-0 (NVIDIA RTX 4090) · active</option>
                      <option value="GPU-1 (NVIDIA T4)">GPU-1 (NVIDIA T4) · backup</option>
                      <option value="CPU Host Core">CPU Host Core · fallback</option>
                    </select>
                  </div>
                </motion.div>
              )}

              {wizardStep === 4 && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <div className="border-b border-slate-100 pb-2 mb-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Heart size={11} /> 4. Health & Alerts
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-2 bg-slate-50/60 p-3 rounded-xl border border-slate-100">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={heartbeatEnabled}
                        onChange={(e) => setHeartbeatEnabled(e.target.checked)}
                        className="rounded border-[#E7ECF5] text-blue-600 focus:ring-blue-500 h-4 w-4"
                      />
                      <span className="text-[11px] font-semibold text-slate-700">Heartbeat check</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoReconnect}
                        onChange={(e) => setAutoReconnect(e.target.checked)}
                        className="rounded border-[#E7ECF5] text-blue-600 focus:ring-blue-500 h-4 w-4"
                      />
                      <span className="text-[11px] font-semibold text-slate-700">Auto reconnect</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer mt-2">
                      <input
                        type="checkbox"
                        checked={autoRestart}
                        onChange={(e) => setAutoRestart(e.target.checked)}
                        className="rounded border-[#E7ECF5] text-blue-600 focus:ring-blue-500 h-4 w-4"
                      />
                      <span className="text-[11px] font-semibold text-slate-700">Auto restart feed</span>
                    </label>

                    <div className="flex flex-col mt-2">
                      <span className="text-[9px] font-black text-slate-400 uppercase">Limit</span>
                      <input
                        type="number"
                        value={failureThreshold}
                        onChange={(e) => setFailureThreshold(Number(e.target.value))}
                        className="w-16 h-7 border border-[#E7ECF5] rounded-lg text-xs font-bold outline-none text-center bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Alert Broadcast Email
                    </label>
                    <input
                      type="email"
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                      placeholder="alerts@highwayops.gov"
                      className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Slack Broadcast Webhook
                    </label>
                    <input
                      type="text"
                      value={slackWebhook}
                      onChange={(e) => setSlackWebhook(e.target.value)}
                      placeholder="https://hooks.slack.com/services/..."
                      className="w-full h-9 px-3 border border-[#E7ECF5] rounded-xl text-xs font-mono font-bold outline-none focus:border-blue-400 bg-slate-50/50"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Setup wizard action buttons */}
          <div className="p-4 border-t border-[#E7ECF5] bg-slate-50/50 flex flex-wrap gap-2 justify-end">
            <Button
              variant="outline"
              className="h-9 px-3 rounded-xl border-[#E7ECF5] text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100"
              onClick={resetForm}
            >
              Reset
            </Button>
            <Button
              variant="outline"
              className="h-9 px-3 rounded-xl border-[#E7ECF5] text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100"
              onClick={handleClone}
            >
              Clone Config
            </Button>
            <Button
              variant="outline"
              className="h-9 px-3 rounded-xl border-[#E7ECF5] text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100"
              onClick={handleSaveDraft}
            >
              Save Draft
            </Button>

            {wizardStep < 4 ? (
              <Button
                className="h-9 px-4 bg-blue-600 text-white rounded-xl text-xs font-black shadow-md hover:bg-blue-700 transition"
                onClick={() => setWizardStep((prev) => prev + 1)}
              >
                Next Step
              </Button>
            ) : (
              <Button
                className="h-9 px-4 bg-blue-600 text-white rounded-xl text-xs font-black shadow-md hover:bg-blue-700 transition"
                onClick={handleSave}
              >
                {editingId ? "Update Camera" : "Register Camera"}
              </Button>
            )}
          </div>
        </Card>

        {/* ════════════════════════════════════════════════════════
            RIGHT COLUMN — REGISTERED SURVEILLANCE CAMERAS
        ════════════════════════════════════════════════════════ */}
        <div className="space-y-3">
          {/* SEARCH & FILTERS TOOLBAR */}
          <Card className="p-3 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
            <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
              
              {/* Search Bar */}
              <div className="relative w-full md:w-72">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search cameras, zones, lanes…"
                  className="w-full h-9 pl-9 pr-3 text-xs font-bold border border-[#E7ECF5] rounded-xl outline-none focus:border-blue-400 bg-slate-50/50"
                />
              </div>

              {/* Filtering Toggles */}
              <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
                {[
                  { label: "All Status",  value: "all"       },
                  { label: "Online",      value: "online"    },
                  { label: "Offline",     value: "offline"   },
                  { label: "Recording",   value: "recording" },
                  { label: "AI Match",    value: "ai"        },
                  { label: "OCR Core",    value: "ocr"       },
                ].map((item) => (
                  <button
                    key={item.value}
                    onClick={() => setFilterState(item.value as any)}
                    className={`h-7 px-3 text-[10px] font-black rounded-lg transition-all ${
                      filterState === item.value
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* View / Sort controls */}
              <div className="flex items-center gap-1.5 self-end md:self-auto">
                <select
                  value={zoneFilter}
                  onChange={(e) => setZoneFilter(e.target.value)}
                  className="h-8 border border-[#E7ECF5] rounded-lg text-[10px] font-black px-2 bg-white"
                >
                  <option value="all">All Zones</option>
                  {uniqueZones.map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>

                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as any)}
                  className="h-8 border border-[#E7ECF5] rounded-lg text-[10px] font-black px-2 bg-white"
                >
                  <option value="name">Sort: Name</option>
                  <option value="lane">Sort: Lane</option>
                  <option value="confidence">Sort: Confidence</option>
                </select>

                <div className="flex border border-[#E7ECF5] rounded-lg overflow-hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`p-1.5 ${viewMode === "grid" ? "bg-slate-100 text-blue-600" : "bg-white text-slate-400 hover:bg-slate-50"}`}
                  >
                    <LayoutGrid size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`p-1.5 ${viewMode === "list" ? "bg-slate-100 text-blue-600" : "bg-white text-slate-400 hover:bg-slate-50"}`}
                  >
                    <List size={13} />
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* CAMERAS LIST GRID */}
          <div className="max-h-[calc(100vh-270px)] overflow-y-auto pr-0.5">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-48 rounded-2xl bg-white border border-[#E7ECF5] p-4 animate-pulse space-y-3">
                    <div className="flex justify-between">
                      <div className="h-4 w-32 bg-slate-200 rounded" />
                      <div className="h-4 w-12 bg-slate-200 rounded-full" />
                    </div>
                    <div className="h-20 bg-slate-100 rounded-xl" />
                    <div className="h-3 w-40 bg-slate-200 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredCameras.length === 0 ? (
              /* ── EMPTY STATE ────────────────────────────── */
              <Card className="p-12 text-center bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
                <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <Camera size={28} />
                </div>
                <h4 className="text-base font-black text-slate-700">Register your first AI Camera</h4>
                <p className="text-[11px] text-slate-400 font-semibold max-w-xs mx-auto mt-1 mb-4">
                  Surveillance feeds configured with RTSP URLs will show live video streams and alert logs here.
                </p>
                <Button
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-lg"
                  onClick={() => { resetForm(); setWizardStep(1); }}
                >
                  Add Camera
                </Button>
              </Card>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <AnimatePresence>
                  {filteredCameras.map((camera) => {
                    const isOnline = camera.is_online;
                    const latency = isOnline ? "12ms" : "—";
                    const loss = isOnline ? "0.0%" : "—";
                    const healthVal = isOnline ? 98 : 0;
                    
                    return (
                      <motion.div
                        key={camera.id}
                        layout
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        whileHover={{ y: -2 }}
                        className="bg-white border-[#E7ECF5] shadow-sm rounded-2xl overflow-hidden group flex flex-col justify-between"
                      >
                        {/* Top info */}
                        <div className="p-3 pb-2 flex items-start justify-between border-b border-[#E7ECF5]/60 bg-slate-50/50">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-black text-slate-900 leading-tight">
                                {camera.name}
                              </span>
                              {camera.id % 2 === 0 && (
                                <Badge tone="red" className="text-[7px] font-black py-0.5">REC</Badge>
                              )}
                            </div>
                            <span className="text-[9px] text-slate-400 font-bold block mt-0.5">
                              {camera.location || "Corridor Zone"} · Lane {camera.lane_number || "—"}
                            </span>
                          </div>

                          <Badge
                            tone={isOnline ? "green" : "red"}
                            className="text-[8px] font-black shrink-0"
                          >
                            {isOnline ? "ONLINE" : "OFFLINE"}
                          </Badge>
                        </div>

                        {/* Thumbnail */}
                        <div
                          className="relative overflow-hidden cursor-pointer"
                          style={{ aspectRatio: "16/9" }}
                          onClick={() => handleOpenDrawer(camera)}
                        >
                          <video
                            src={getCameraVideoUrl(camera.id)}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover transition duration-500 ease-out group-hover:scale-105"
                          />
                          <div className="absolute top-2 left-2 bg-slate-900/60 text-[8px] font-black text-white px-2 py-0.5 rounded-lg flex items-center gap-1 backdrop-blur-sm">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                            LIVE FEED
                          </div>
                        </div>

                        {/* Details overlay */}
                        <div className="p-3 space-y-2">
                          <code className="block text-[9px] font-mono text-slate-500 truncate bg-slate-50 p-1 rounded-lg">
                            {camera.rtsp_url}
                          </code>

                          {/* Stats Grid */}
                          <div className="grid grid-cols-3 gap-1.5 text-[9px] font-black text-slate-500">
                            <div className="flex flex-col border-r border-slate-100 pr-1">
                              <span className="text-[7px] text-slate-400 uppercase tracking-wider">Resolution</span>
                              <span className="text-slate-800">1080p @ 30 FPS</span>
                            </div>
                            <div className="flex flex-col border-r border-slate-100 pr-1 pl-0.5">
                              <span className="text-[7px] text-slate-400 uppercase tracking-wider">Latency / Loss</span>
                              <span className="text-slate-800">{latency} / {loss}</span>
                            </div>
                            <div className="flex flex-col pl-0.5">
                              <span className="text-[7px] text-slate-400 uppercase tracking-wider">AI / OCR Conf</span>
                              <span className="text-slate-800">
                                {Math.round((camera.ai_conf_threshold ?? 0.35) * 100)}% / {Math.round((camera.ocr_conf_threshold ?? 0.4) * 100)}%
                              </span>
                            </div>
                          </div>

                          {/* Health bar */}
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[8px] font-black text-slate-400">
                              <span>CORE CHANNEL HEALTH</span>
                              <span className="text-slate-700">{healthVal}%</span>
                            </div>
                            <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isOnline ? "bg-emerald-500" : "bg-red-500"
                                }`}
                                style={{ width: `${healthVal}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Action buttons row */}
                        <div className="px-3 py-2 bg-slate-50 border-t border-[#E7ECF5]/60 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => handlePreviewStream(camera.name, camera.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white hover:shadow-sm transition"
                            title="Preview Stream"
                          >
                            <Play size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(camera)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white hover:shadow-sm transition"
                            title="Edit Config"
                          >
                            <Edit2 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRestart(camera.id, camera.name)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-white hover:shadow-sm transition"
                            title="Restart camera stream"
                          >
                            <RefreshCw size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReconnect(camera.id, camera.name)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-white hover:shadow-sm transition"
                            title="Reconnect RTSP feed"
                          >
                            <Power size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDrawer(camera)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white hover:shadow-sm transition"
                            title="Recent logs and alerts"
                          >
                            <FileText size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(camera.id, camera.name)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 hover:shadow-sm transition"
                            title="Delete camera config"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            ) : (
              /* ── LIST VIEW ──────────────────────────────── */
              <div className="space-y-2">
                <AnimatePresence>
                  {filteredCameras.map((camera) => {
                    const isOnline = camera.is_online;
                    return (
                      <motion.div
                        key={camera.id}
                        layout
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0 }}
                        className="bg-white border border-[#E7ECF5] shadow-sm rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className="h-10 w-14 rounded-lg overflow-hidden shrink-0 cursor-pointer relative"
                            onClick={() => handleOpenDrawer(camera)}
                          >
                            <video
                              src={getCameraVideoUrl(camera.id)}
                              autoPlay
                              loop
                              muted
                              playsInline
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 border border-white"></span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-900 truncate">
                                {camera.name}
                              </span>
                              <Badge
                                tone={isOnline ? "green" : "red"}
                                className="text-[7px] font-black px-1.5"
                              >
                                {isOnline ? "ONLINE" : "OFFLINE"}
                              </Badge>
                            </div>
                            <div className="text-[10px] text-slate-500 font-semibold mt-0.5 truncate">
                              Zone: {camera.location || "Corridor"} · Lane: {camera.lane_number || "—"} · Codec: H.264
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-auto border-t sm:border-t-0 pt-2 sm:pt-0 w-full sm:w-auto justify-end">
                          <button
                            onClick={() => handlePreviewStream(camera.name, camera.id)}
                            className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition"
                          >
                            <Play size={12} />
                          </button>
                          <button
                            onClick={() => handleEdit(camera)}
                            className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition"
                          >
                            <Edit2 size={12} />
                          </button>
                          <button
                            onClick={() => handleOpenDrawer(camera)}
                            className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition"
                          >
                            <FileText size={12} />
                          </button>
                          <button
                            onClick={() => handleDelete(camera.id, camera.name)}
                            className="p-1 rounded-lg text-red-500 hover:bg-red-50 transition"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── FLOATING STREAM PREVIEW OVERLAY ───────────────────────── */}
      <AnimatePresence>
        {previewVideoOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              className="bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-2xl overflow-hidden max-w-2xl w-full"
            >
              <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-[10px] font-black tracking-widest text-slate-400 uppercase">
                    SURVEILLANCE STREAM PREVIEW
                  </span>
                  <code className="text-[9px] font-mono bg-slate-800 text-blue-400 px-2 py-0.5 rounded">
                    {previewCameraName}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewVideoOpen(false)}
                  className="text-slate-400 hover:text-white font-black text-xs px-2"
                >
                  ✕ Close
                </button>
              </div>

              <div className="relative bg-black" style={{ aspectRatio: "16/9" }}>
                <video
                  ref={previewVideoRef}
                  src={previewVideoUrl}
                  className="w-full h-full object-contain"
                  muted
                  playsInline
                  controls
                />
              </div>

              <div className="p-3 bg-slate-950 border-t border-slate-800 flex justify-between items-center text-[10px] font-semibold text-slate-500">
                <span>RTSP Endpoint handshake active</span>
                <span className="font-mono">1920x1080 @ 30 FPS · H.264</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── SLIDING RIGHT SURVEILLANCE DRAWER ─────────────────────── */}
      <AnimatePresence>
        {drawerOpen && drawerCamera && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-slate-950/20 backdrop-blur-xs z-40"
            />

            {/* Drawer */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="fixed top-0 right-0 bottom-0 w-full sm:w-[460px] bg-white border-l border-[#E7ECF5] shadow-2xl z-50 flex flex-col justify-between"
            >
              {/* Header */}
              <div className="p-4 border-b border-[#E7ECF5] bg-slate-50/50 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      CAMERA PROFILE & INTELLIGENCE
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-slate-800 mt-0.5">{drawerCamera.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Live stream section */}
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-950 relative" style={{ aspectRatio: "16/9" }}>
                  <video
                    src={getCameraVideoUrl(drawerCamera.id)}
                    autoPlay
                    muted
                    playsInline
                    loop
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 bg-slate-900/60 text-[8px] font-mono text-white px-2 py-0.5 rounded backdrop-blur-sm">
                    LIVE Dossier {drawerCamera.id}
                  </div>
                </div>

                {/* Performance Health parameters */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Health status</span>
                    <span className="font-black text-emerald-600 mt-1 block">98.4% Nominal</span>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Core Temperature</span>
                    <span className="font-black text-slate-800 mt-1 block">42°C Safe</span>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Bandwidth Consumption</span>
                    <span className="font-black text-slate-800 mt-1 block">3.8 Mbps draw</span>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Active Pipeline</span>
                    <span className="font-black text-indigo-600 mt-1 block flex items-center gap-1">
                      <Sparkles size={11} /> YOLO + OCR
                    </span>
                  </div>
                </div>

                {/* Recent Alerts log */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Bell size={11} className="text-red-500" /> Recent Alerts Log
                  </h4>
                  <div className="space-y-1.5">
                    {[
                      { msg: "Blacklisted vehicle flagged at corridor", time: "14:12:05", type: "critical" },
                      { msg: "Wrong lane transaction recorded", time: "13:58:22", type: "warning" },
                      { msg: "Stream link drop heartbeat retry-1", time: "11:22:44", type: "info" }
                    ].map((alert, idx) => (
                      <div key={idx} className="flex gap-2 items-start text-[11px] p-2 bg-slate-50 rounded-lg">
                        <span className={`h-1.5 w-1.5 rounded-full mt-1.5 shrink-0 ${
                          alert.type === "critical" ? "bg-red-500" : alert.type === "warning" ? "bg-amber-500" : "bg-blue-500"
                        }`} />
                        <div className="flex-1">
                          <p className="font-bold text-slate-700">{alert.msg}</p>
                          <span className="text-[9px] text-slate-400 font-mono">{alert.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Event Timeline */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock size={11} className="text-blue-500" /> Camera Event History
                  </h4>
                  <div className="border-l-2 border-slate-100 pl-3 ml-1.5 space-y-3 py-1">
                    {[
                      { title: "Configuration Updated", desc: "AI thresholds tweaked by admin", time: "1 hour ago" },
                      { title: "Reconnection Handshake", desc: "RTSP connection re-established", time: "3 hours ago" },
                      { title: "Device Registered", desc: "Initial configuration upload", time: "2 days ago" }
                    ].map((ev, i) => (
                      <div key={i} className="relative">
                        <div className="absolute -left-[18px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 border border-white" />
                        <p className="text-[11px] font-black text-slate-700 leading-tight">{ev.title}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{ev.desc}</p>
                        <span className="text-[8px] text-slate-400 font-bold block mt-0.5">{ev.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actions footer */}
              <div className="p-4 border-t border-[#E7ECF5] bg-slate-50/50 grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  className="h-9 text-[10px] font-black rounded-xl border-[#E7ECF5]"
                  onClick={() => handleRestart(drawerCamera.id, drawerCamera.name)}
                >
                  Restart Feed
                </Button>
                <Button
                  variant="outline"
                  className="h-9 text-[10px] font-black rounded-xl border-[#E7ECF5]"
                  onClick={() => handleReconnect(drawerCamera.id, drawerCamera.name)}
                >
                  Reconnect Link
                </Button>
                <Button
                  variant="outline"
                  className="h-9 text-[10px] font-black rounded-xl border-[#E7ECF5]"
                  onClick={() => { setDrawerOpen(false); toast("Surveillance logs loaded.", "info"); }}
                >
                  Open Logs
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
