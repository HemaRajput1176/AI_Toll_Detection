import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BadgeAlert,
  Bell,
  Box,
  Brain,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  Disc,
  Download,
  Eye,
  FastForward,
  FileText,
  Filter,
  Flame,
  Grid,
  HardDrive,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  Maximize,
  Maximize2,
  Mic,
  Pause,
  Play,
  Power,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  TrendingUp,
  Truck,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap,
  ZoomIn
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { Progress } from "../components/ui/Progress";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import {
  fetchCameraEvents,
  fetchCameraHealth,
  type CameraEvent,
  type CameraRecord
} from "../services/api";

// ── PLAYLIST & SERVER CONSTANTS ──────────────────────────────────────────────
const VIDEO_FILES = ["gate_1.mp4", "gate_2.mp4", "gate_3.mp4", "gate_4.mp4"];

function getBackendVideoUrl(filename: string): string {
  return `http://localhost:8000/api/cameras/videos/${filename}`;
}

// ── TYPES & INTERFACES ────────────────────────────────────────────────────────
type CameraSnapshot = CameraRecord & { last_event?: CameraEvent | null };

interface SimulatedEvent {
  id: string;
  timestamp: string;
  cameraName: string;
  cameraLane: string;
  eventType: string;
  plate: string;
  confidence: number;
  priority: "critical" | "warning" | "info" | "success";
  message: string;
}

interface DetectionBox {
  id: string;
  x: number; // percentage
  y: number; // percentage
  w: number; // percentage
  h: number; // percentage
  label: string;
  plate: string;
  confidence: number;
  type: string;
  lane: string;
  fraudScore: number;
}

// ── INITIAL MOCK DATA GENERATORS ─────────────────────────────────────────────
const INITIAL_DETECTION_BOXES: DetectionBox[] = [
  {
    id: "box-1",
    x: 28,
    y: 42,
    w: 32,
    h: 36,
    label: "Vehicle Detected",
    plate: "DL-01-AX-9921",
    confidence: 97.4,
    type: "Commercial LMV",
    lane: "Lane 02",
    fraudScore: 88,
  },
  {
    id: "box-2",
    x: 65,
    y: 35,
    w: 22,
    h: 28,
    label: "FASTag Scanned",
    plate: "HR-26-DQ-1140",
    confidence: 94.1,
    type: "Private HMV",
    lane: "Lane 01",
    fraudScore: 12,
  },
];

export default function LiveMonitoring() {
  const { toast } = useToast();

  // ── CORE DATA STATES ───────────────────────────────────────────────────────
  const [cameras, setCameras] = useState<CameraSnapshot[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<number | null>(null);
  const [layoutMode, setLayoutMode] = useState<1 | 2 | 4 | 6 | 9>(1);

  // ── VIDEO LOOP & PLAYER STATES ─────────────────────────────────────────────
  const [videoIndex, setVideoIndex] = useState<number>(0);
  const [cameraMemory, setCameraMemory] = useState<Record<number, { videoIndex: number; currentTime: number }>>({});
  const [videoLoading, setVideoLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(0.8);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // ── CLOCK & REALTIME METRICS ──────────────────────────────────────────────
  const [liveTime, setLiveTime] = useState<Date>(new Date());
  const [vehicleCounter, setVehicleCounter] = useState<number>(14290);
  const [fraudCounter, setFraudCounter] = useState<number>(148);
  const [activeEvents, setActiveEvents] = useState<SimulatedEvent[]>([]);
  const [activeTab, setActiveTab] = useState<
    "recent_detections" | "suspicious" | "ocr_results" | "fastag_logs" | "fraud_timeline" | "operator_notes" | "evidence_queue"
  >("recent_detections");

  // ── FILTER STATES ──────────────────────────────────────────────────────────
  const [alertPriorityFilter, setAlertPriorityFilter] = useState<"all" | "critical" | "warning" | "info">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // ── SNAPSHOT & EVIDENCE PREVIEW ─────────────────────────────────────────────
  const [snapshotPreview, setSnapshotPreview] = useState<string | null>(null);
  const [selectedAlertForModal, setSelectedAlertForModal] = useState<SimulatedEvent | null>(null);

  // ── REFS ───────────────────────────────────────────────────────────────────
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  // ── LIVE CLOCK TICKER ──────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // ── LOAD INITIAL CAMERA HEALTH ─────────────────────────────────────────────
  useEffect(() => {
    fetchCameraHealth()
      .then((data) => {
        setCameras(data.cameras);
        if (data.cameras.length > 0) {
          const firstCam = data.cameras.find((c) => c.is_online) || data.cameras[0];
          setSelectedCameraId(firstCam.id);
        }
      })
      .catch(() => {
        // Fallback dummy cameras if backend health fails
        const mockCams: CameraSnapshot[] = [
          { id: 1, name: "NH44 Toll Plaza - Lane 1 (North)", rtsp_url: "rtsp://10.0.0.1/stream1", location: "Panchkula, HR", lane_number: "01", enabled: true, is_online: true },
          { id: 2, name: "NH44 Toll Plaza - Lane 2 (North)", rtsp_url: "rtsp://10.0.0.2/stream1", location: "Panchkula, HR", lane_number: "02", enabled: true, is_online: true },
          { id: 3, name: "Agra Expressway - Gate 3", rtsp_url: "rtsp://10.0.0.3/stream1", location: "Agra, UP", lane_number: "03", enabled: true, is_online: true },
          { id: 4, name: "Delhi Border - Cargo Gate", rtsp_url: "rtsp://10.0.0.4/stream1", location: "Singhu Border", lane_number: "04", enabled: true, is_online: true },
        ];
        setCameras(mockCams);
        setSelectedCameraId(1);
      });
  }, []);

  // ── CURRENT CAMERA SELECTION ──────────────────────────────────────────────
  const currentCamera = useMemo(() => {
    return cameras.find((c) => c.id === selectedCameraId) || cameras[0] || null;
  }, [cameras, selectedCameraId]);

  // ── HANDLE CAMERA SWITCHING WITH MEMORY ──────────────────────────────────
  const handleSelectCamera = useCallback((camId: number) => {
    if (camId === selectedCameraId) return;

    if (selectedCameraId && mainVideoRef.current) {
      setCameraMemory((prev) => ({
        ...prev,
        [selectedCameraId]: {
          videoIndex,
          currentTime: mainVideoRef.current?.currentTime || 0,
        },
      }));
    }

    setVideoLoading(true);
    setSelectedCameraId(camId);

    const saved = cameraMemory[camId];
    if (saved) {
      setVideoIndex(saved.videoIndex);
    } else {
      setVideoIndex((camId - 1) % VIDEO_FILES.length);
    }

    setTimeout(() => setVideoLoading(false), 300);
  }, [selectedCameraId, videoIndex, cameraMemory]);

  // ── PLAYLIST INFINITE LOOP LOGIC ─────────────────────────────────────────
  const handleVideoEnded = useCallback(() => {
    setVideoLoading(true);
    setVideoIndex((prev) => (prev + 1) % VIDEO_FILES.length);
    setTimeout(() => {
      setVideoLoading(false);
      if (mainVideoRef.current) {
        mainVideoRef.current.currentTime = 0;
        mainVideoRef.current.play().catch(() => {});
      }
    }, 150);
  }, []);

  // ── AUTO-GENERATING CONTINUOUS LIVE EVENTS ─────────────────────────────────
  useEffect(() => {
    const samplePlates = ["DL-01-AK-2918", "HR-26-CM-0092", "UP-14-BZ-8821", "PB-65-AX-4410", "RJ-02-CC-1904"];
    const eventTypes: Array<{ type: string; priority: "critical" | "warning" | "info" | "success"; msg: string }> = [
      { type: "FASTag Match", priority: "success", msg: "FASTag account validated instantly." },
      { type: "Blacklist Match", priority: "critical", msg: "VEHICLE ON POLICE WATCHLIST DETECTED." },
      { type: "Wrong Lane Entry", priority: "warning", msg: "Heavy vehicle entered express car lane." },
      { type: "OCR High Conf", priority: "info", msg: "ANPR engine read plate at 99.4% confidence." },
      { type: "Suspicious Route", priority: "warning", msg: "Repeat toll bypass anomaly flagged." },
    ];

    const generateEvent = () => {
      const idx = Math.floor(Math.random() * eventTypes.length);
      const ev = eventTypes[idx];
      const newEv: SimulatedEvent = {
        id: `ev-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toLocaleTimeString(),
        cameraName: currentCamera?.name || "Toll Gate CH-1",
        cameraLane: currentCamera?.lane_number || "02",
        eventType: ev.type,
        plate: samplePlates[Math.floor(Math.random() * samplePlates.length)],
        confidence: Math.floor(88 + Math.random() * 11),
        priority: ev.priority,
        message: ev.msg,
      };

      setActiveEvents((prev) => [newEv, ...prev].slice(0, 40));
      setVehicleCounter((c) => c + 1);
      if (ev.priority === "critical" || ev.priority === "warning") {
        setFraudCounter((f) => f + 1);
      }
    };

    for (let i = 0; i < 6; i++) generateEvent();
    const interval = setInterval(generateEvent, 3500);
    return () => clearInterval(interval);
  }, [currentCamera]);

  // ── PLAYER CONTROL ACTIONS ─────────────────────────────────────────────────
  const togglePlayPause = () => {
    if (!mainVideoRef.current) return;
    if (isPlaying) {
      mainVideoRef.current.pause();
      setIsPlaying(false);
    } else {
      mainVideoRef.current.play();
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    if (!mainVideoRef.current) return;
    mainVideoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const seekRelative = (seconds: number) => {
    if (!mainVideoRef.current) return;
    mainVideoRef.current.currentTime += seconds;
  };

  const changePlaybackSpeed = (speed: number) => {
    if (!mainVideoRef.current) return;
    mainVideoRef.current.playbackRate = speed;
    setPlaybackRate(speed);
    toast(`Playback speed set to ${speed}x`, "info");
  };

  const captureSnapshot = () => {
    if (!mainVideoRef.current) return;
    const video = mainVideoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");
      setSnapshotPreview(dataUrl);
      toast("Snapshot captured. Opening evidence viewer.", "success");
    }
  };

  const toggleFullscreen = () => {
    if (!playerContainerRef.current) return;
    if (!document.fullscreenElement) {
      playerContainerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const downloadClip = () => {
    toast("Exporting current evidence clip (H.264 MP4)...", "info");
    setTimeout(() => {
      toast("Clip downloaded to local evidence cache.", "success");
    }, 1500);
  };

  // ── FILTERED EVENTS BY PRIORITY ───────────────────────────────────────────
  const filteredEvents = useMemo(() => {
    return activeEvents.filter((ev) => {
      if (alertPriorityFilter !== "all" && ev.priority !== alertPriorityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return ev.plate.toLowerCase().includes(q) || ev.eventType.toLowerCase().includes(q) || ev.cameraName.toLowerCase().includes(q);
      }
      return true;
    });
  }, [activeEvents, alertPriorityFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 p-3 lg:p-4 font-sans space-y-3 select-none">
      
      {/* ══════════════════════════════════════════════════════════════════════
          1. LIGHT THEME COMMAND HEADER & LAYOUT CONTROLS
      ══════════════════════════════════════════════════════════════════════ */}
      <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm flex flex-col xl:flex-row items-center justify-between gap-3">
        {/* Left Branding */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-600">
            <Radio size={20} className="animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                NATIONAL SURVEILLANCE VMS CORE v4.2
              </span>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-[10px] font-mono font-bold text-emerald-600">GRID NOMINAL</span>
            </div>
            <h1 className="text-lg font-black tracking-tight text-slate-900 mt-0.5">
              Toll Operations AI Command Center
            </h1>
          </div>
        </div>

        {/* Center Live Clock & System Counters */}
        <div className="flex items-center gap-4 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
          <div className="flex items-center gap-2 border-r border-slate-200 pr-4">
            <Clock size={15} className="text-blue-600" />
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">SYSTEM TIME (IST)</span>
              <span className="text-xs font-mono font-black text-slate-900">{liveTime.toLocaleTimeString()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 border-r border-slate-200 pr-4">
            <Truck size={15} className="text-indigo-600" />
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">VEHICLES PROCESSED</span>
              <span className="text-xs font-mono font-black text-indigo-600">{vehicleCounter.toLocaleString()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ShieldAlert size={15} className="text-red-500 animate-pulse" />
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">ALERT THREAT LEVEL</span>
              <span className="text-xs font-mono font-black text-red-600">{fraudCounter} CRITICAL</span>
            </div>
          </div>
        </div>

        {/* Right Grid Layout Switcher */}
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <span className="text-[10px] font-black uppercase text-slate-500 mr-1">GRID LAYOUT:</span>
          {[
            { label: "1×1", mode: 1 },
            { label: "2×1", mode: 2 },
            { label: "4×2", mode: 4 },
            { label: "6×2", mode: 6 },
            { label: "9×3", mode: 9 },
          ].map(({ label, mode }) => (
            <button
              key={mode}
              onClick={() => setLayoutMode(mode as any)}
              className={`h-8 px-2.5 rounded-lg text-xs font-bold transition-all border ${
                layoutMode === mode
                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                  : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
          <Button
            variant="outline"
            className="h-8 px-3 bg-white border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            onClick={() => {
              toast("Refreshing live camera feeds & neural models...", "info");
              fetchCameraHealth().then((d) => setCameras(d.cameras));
            }}
          >
            <RefreshCw size={13} /> Sync Streams
          </Button>
        </div>
      </Card>

      {/* ══════════════════════════════════════════════════════════════════════
          2. MAIN MONITORING DASHBOARD (3-COLUMN SYSTEM WORKSPACE)
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        
        {/* ── LEFT PANEL (COL-3): SYSTEM TELEMETRY & CAMERA FLEET LIST ───────── */}
        <div className="xl:col-span-3 space-y-3">
          
          {/* Infrastructure Health Card */}
          <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Cpu size={13} className="text-blue-600" /> INFRASTRUCTURE HEALTH
              </span>
              <Badge tone="green" className="text-[8px] font-black">99.8% ONLINE</Badge>
            </div>

            <div className="space-y-2 text-xs font-medium">
              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                  <span>GPU NEURAL LOAD (RTX 4090)</span>
                  <span className="text-emerald-600 font-mono">68%</span>
                </div>
                <Progress value={68} className="h-1.5 bg-slate-100" />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                  <span>CPU HOST CORES (32 THREADS)</span>
                  <span className="text-blue-600 font-mono">42%</span>
                </div>
                <Progress value={42} className="h-1.5 bg-slate-100" />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                  <span>RTSP LATENCY / BUFFER</span>
                  <span className="text-teal-600 font-mono">14ms</span>
                </div>
                <Progress value={14} className="h-1.5 bg-slate-100" />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                  <span>ANPR OCR INFERENCE PIPELINE</span>
                  <span className="text-indigo-600 font-mono">8.5ms / frame</span>
                </div>
                <Progress value={85} className="h-1.5 bg-slate-100" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[9px] font-bold text-slate-600 border-t border-slate-100">
              <div className="bg-slate-50 p-1.5 rounded-lg flex justify-between border border-slate-100">
                <span>RTSP Delay</span>
                <span className="text-emerald-600 font-mono">14 ms</span>
              </div>
              <div className="bg-slate-50 p-1.5 rounded-lg flex justify-between border border-slate-100">
                <span>Drop Rate</span>
                <span className="text-emerald-600 font-mono">0.00%</span>
              </div>
              <div className="bg-slate-50 p-1.5 rounded-lg flex justify-between border border-slate-100">
                <span>DB Latency</span>
                <span className="text-blue-600 font-mono">1.2 ms</span>
              </div>
              <div className="bg-slate-50 p-1.5 rounded-lg flex justify-between border border-slate-100">
                <span>Broker Msg</span>
                <span className="text-indigo-600 font-mono">1.4k/s</span>
              </div>
            </div>
          </Card>

          {/* Camera Fleet Directory */}
          <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Camera size={13} className="text-blue-600" /> CAMERA FLEET DIRECTORY
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-400">{cameras.length} CHANNELS</span>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
              {cameras.map((cam, idx) => {
                const isSelected = cam.id === selectedCameraId;
                const camVideoUrl = getBackendVideoUrl(VIDEO_FILES[idx % VIDEO_FILES.length]);
                return (
                  <motion.div
                    key={cam.id}
                    whileHover={{ scale: 1.01 }}
                    onClick={() => handleSelectCamera(cam.id)}
                    className={`p-2 rounded-xl border cursor-pointer transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? "bg-blue-50 border-blue-300 shadow-sm"
                        : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100 hover:border-slate-300"
                    }`}
                  >
                    {/* Thumbnail Loop */}
                    <div className="relative w-16 h-10 bg-black rounded-lg overflow-hidden shrink-0 border border-slate-800">
                      <video
                        src={camVideoUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      <span className={`absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full border border-black ${
                        cam.is_online ? "bg-emerald-500" : "bg-red-500"
                      }`} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-black truncate ${isSelected ? "text-blue-700" : "text-slate-900"}`}>
                          {cam.name}
                        </span>
                        <span className="text-[9px] font-mono text-slate-400 shrink-0">CH-0{cam.id}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold truncate mt-0.5">
                        {cam.location || "Panchkula Corridor"} · Lane {cam.lane_number || "01"}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[8px] font-mono text-slate-500">
                        <span className="text-emerald-600 font-bold">1080p @ 30fps</span>
                        <span>·</span>
                        <span>{cam.is_online ? "12ms" : "ERR"}</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* ── CENTER PANEL (COL-6): MAIN PLAYER OR MULTI-CAM MATRIX ────────── */}
        <div className="xl:col-span-6 space-y-3">
          
          {layoutMode === 1 ? (
            /* SINGLE PRIMARY CCTV PLAYER WORKSPACE */
            <div ref={playerContainerRef}>
              <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm space-y-3">
                
                {/* Camera Channel Title Header */}
                <div className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-xs font-black text-slate-900 truncate max-w-sm">
                      {currentCamera?.name || "Toll Gate Surveillance Feed"}
                    </span>
                    <Badge tone="blue" className="text-[8px] font-black">ACTIVE FEED</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedCameraId ?? ""}
                      onChange={(e) => handleSelectCamera(Number(e.target.value))}
                      className="bg-white border border-slate-200 text-xs font-bold text-blue-600 rounded-lg px-2 py-1 outline-none"
                    >
                      {cameras.map((c) => (
                        <option key={c.id} value={c.id}>Switch: {c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Dark Video Container */}
                <div className="relative bg-black rounded-xl overflow-hidden border border-slate-800 shadow-lg group" style={{ aspectRatio: "16/9" }}>
                  
                  {/* Skeleton Loading State */}
                  {videoLoading && (
                    <div className="absolute inset-0 bg-[#070B14] z-30 flex flex-col items-center justify-center gap-2">
                      <RefreshCw size={24} className="text-blue-500 animate-spin" />
                      <span className="text-xs font-mono font-bold text-slate-400 animate-pulse">
                        Handshaking RTSP Stream & Syncing Models...
                      </span>
                    </div>
                  )}

                  {/* Main Video Stream Element */}
                  <video
                    ref={mainVideoRef}
                    src={getBackendVideoUrl(VIDEO_FILES[videoIndex])}
                    autoPlay
                    muted={isMuted}
                    playsInline
                    onEnded={handleVideoEnded}
                    onTimeUpdate={() => {
                      if (mainVideoRef.current) {
                        setCurrentTime(mainVideoRef.current.currentTime);
                        setDuration(mainVideoRef.current.duration || 0);
                      }
                    }}
                    className="w-full h-full object-cover"
                  />

                  {/* Realtime Bounding Boxes */}
                  {INITIAL_DETECTION_BOXES.map((box) => (
                    <motion.div
                      key={box.id}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="absolute border-2 border-emerald-400/90 bg-emerald-500/10 rounded-lg pointer-events-none z-10 shadow-[0_0_15px_rgba(52,211,153,0.3)]"
                      style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
                    >
                      <div className="absolute -top-6 left-0 bg-emerald-950/90 text-emerald-300 font-mono text-[9px] font-bold px-2 py-0.5 rounded border border-emerald-500/50 flex items-center gap-1.5 backdrop-blur-md">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                        <span>{box.plate}</span>
                        <span className="text-white">({box.confidence}%)</span>
                      </div>
                    </motion.div>
                  ))}

                  {/* CCTV HUD Overlay */}
                  <div className="absolute top-3 left-3 z-20 flex items-center gap-2 pointer-events-none">
                    <div className="bg-red-600 text-white font-mono font-black text-[9px] px-2 py-0.5 rounded flex items-center gap-1 shadow">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                      LIVE
                    </div>
                    <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700/60 text-white font-mono text-[9px] px-2 py-0.5 rounded">
                      REC · 30 FPS · 1080p
                    </div>
                  </div>

                  <div className="absolute top-3 right-3 z-20 pointer-events-none text-right">
                    <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700/60 text-emerald-400 font-mono text-[9px] font-black px-2 py-0.5 rounded">
                      AI ACTIVE (YOLOv8 + OCR)
                    </div>
                  </div>
                </div>

                {/* Video Controls Bar */}
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-2">
                  {/* Timeline Slider */}
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono text-slate-500 font-bold">
                      {Math.floor(currentTime / 60)}:{String(Math.floor(currentTime % 60)).padStart(2, "0")}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={(e) => {
                        if (mainVideoRef.current) {
                          mainVideoRef.current.currentTime = Number(e.target.value);
                        }
                      }}
                      className="w-full h-1 bg-slate-200 rounded appearance-none cursor-pointer accent-blue-600"
                    />
                    <span className="text-[9px] font-mono text-slate-500 font-bold">
                      {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}
                    </span>
                  </div>

                  {/* Buttons Row */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={togglePlayPause}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-800 transition"
                        title={isPlaying ? "Pause" : "Play"}
                      >
                        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                      </button>
                      <button
                        onClick={() => seekRelative(-5)}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 transition"
                        title="-5 seconds"
                      >
                        <RotateCcw size={13} />
                      </button>
                      <button
                        onClick={() => seekRelative(5)}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 transition"
                        title="+5 seconds"
                      >
                        <FastForward size={13} />
                      </button>
                      <button
                        onClick={toggleMute}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 transition"
                        title={isMuted ? "Unmute" : "Mute"}
                      >
                        {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                      </button>

                      <div className="h-4 w-px bg-slate-200 mx-1" />

                      {[0.5, 1.0, 1.5, 2.0].map((rate) => (
                        <button
                          key={rate}
                          onClick={() => changePlaybackSpeed(rate)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                            playbackRate === rate ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={captureSnapshot}
                        className="h-7 text-[10px] bg-white border-slate-200 text-slate-700 hover:bg-slate-100 gap-1 font-bold"
                      >
                        <Camera size={12} /> Snapshot
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={downloadClip}
                        className="h-7 text-[10px] bg-white border-slate-200 text-slate-700 hover:bg-slate-100 gap-1 font-bold"
                      >
                        <Download size={12} /> Export Clip
                      </Button>
                      <button
                        onClick={toggleFullscreen}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 transition"
                        title="Fullscreen"
                      >
                        <Maximize2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          ) : (
            /* MULTI-CAMERA MATRIX VIEW MODE */
            <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Grid size={13} className="text-blue-600" /> MULTI-CAMERA MATRIX ({layoutMode} CHANNELS)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-[10px] bg-white border-slate-200 text-slate-700 font-bold"
                  onClick={() => setLayoutMode(1)}
                >
                  Return to Single Feed
                </Button>
              </div>

              {/* Grid Container structured with clean layout */}
              <div className={`grid gap-2.5 ${
                layoutMode === 2 ? "grid-cols-2" :
                layoutMode === 4 ? "grid-cols-2" :
                layoutMode === 6 ? "grid-cols-3" : "grid-cols-3"
              }`}>
                {cameras.slice(0, layoutMode).map((cam, idx) => {
                  const camVideoUrl = getBackendVideoUrl(VIDEO_FILES[idx % VIDEO_FILES.length]);
                  return (
                    <div
                      key={cam.id}
                      onClick={() => { setSelectedCameraId(cam.id); setLayoutMode(1); }}
                      className="relative bg-black rounded-xl overflow-hidden border border-slate-800 cursor-pointer group hover:border-blue-500 transition shadow-sm"
                      style={{ aspectRatio: "16/9" }}
                    >
                      <video
                        src={camVideoUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 bg-slate-900/85 text-[9px] font-black text-white px-2 py-0.5 rounded backdrop-blur-sm border border-slate-700/60">
                        {cam.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              BOTTOM INTELLIGENCE MULTI-TAB WORKSPACE (NO OVERFLOW SLIDERS)
          ══════════════════════════════════════════════════════════════════ */}
          <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm space-y-3">
            {/* Wrap tabs naturally without horizontal overflow sliders */}
            <div className="flex flex-wrap gap-1 border-b border-slate-100 pb-2">
              {[
                { key: "recent_detections", label: "Recent Detections" },
                { key: "suspicious",         label: "Suspicious Flagged" },
                { key: "ocr_results",        label: "OCR Extraction Logs" },
                { key: "fastag_logs",        label: "FASTag Ledger" },
                { key: "fraud_timeline",     label: "Fraud Timeline" },
                { key: "operator_notes",     label: "Operator Log" },
                { key: "evidence_queue",     label: "Evidence Triage" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`h-7 px-2.5 rounded-lg text-[10px] font-black transition-all border ${
                    activeTab === tab.key
                      ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Clean Light Intelligence Table */}
            <div className="max-h-52 overflow-y-auto pr-0.5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[9px] font-black uppercase text-slate-400 bg-slate-50/60">
                    <th className="py-2 px-2">TIME</th>
                    <th className="py-2 px-2">PLATE NUMBER</th>
                    <th className="py-2 px-2">VEHICLE TYPE</th>
                    <th className="py-2 px-2">STATUS / RESULT</th>
                    <th className="py-2 px-2">CONFIDENCE</th>
                    <th className="py-2 px-2 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {activeEvents.slice(0, 7).map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50 transition">
                      <td className="py-2 px-2 font-mono text-[10px] text-slate-500">{ev.timestamp}</td>
                      <td className="py-2 px-2 font-bold text-slate-900">{ev.plate}</td>
                      <td className="py-2 px-2 text-slate-600">Commercial LMV</td>
                      <td className="py-2 px-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black ${
                          ev.priority === "critical" ? "bg-red-50 text-red-600 border border-red-200" :
                          ev.priority === "warning" ? "bg-amber-50 text-amber-600 border border-amber-200" :
                          "bg-emerald-50 text-emerald-600 border border-emerald-200"
                        }`}>
                          {ev.eventType}
                        </span>
                      </td>
                      <td className="py-2 px-2 font-mono text-emerald-600 font-bold">{ev.confidence}%</td>
                      <td className="py-2 px-2 text-right">
                        <button
                          onClick={() => setSelectedAlertForModal(ev)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white rounded-md text-[10px] font-bold transition border border-blue-200"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

        </div>

        {/* ── RIGHT PANEL (COL-3): REALTIME CONTINUOUS EVENT STREAM & ALERTS ── */}
        <div className="xl:col-span-3 space-y-3">
          
          <Card className="bg-white border-[#E7ECF5] p-3 rounded-2xl shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Bell size={13} className="text-red-500 animate-pulse" /> LIVE STREAM ALERTS
              </span>
              <div className="flex gap-1">
                {(["all", "critical", "warning"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setAlertPriorityFilter(p as any)}
                    className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase border ${
                      alertPriorityFilter === p ? "bg-blue-600 text-white border-blue-600" : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrolling Events Feed */}
            <div className="space-y-2 max-h-[580px] overflow-y-auto pr-0.5">
              <AnimatePresence>
                {filteredEvents.map((ev) => (
                  <motion.div
                    key={ev.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    onClick={() => setSelectedAlertForModal(ev)}
                    className={`p-2.5 rounded-xl border cursor-pointer transition ${
                      ev.priority === "critical"
                        ? "bg-red-50/80 border-red-300 shadow-sm"
                        : ev.priority === "warning"
                        ? "bg-amber-50/80 border-amber-200"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-slate-400">{ev.timestamp}</span>
                      <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${
                        ev.priority === "critical" ? "bg-red-600 text-white" :
                        ev.priority === "warning" ? "bg-amber-500 text-white" : "bg-blue-600 text-white"
                      }`}>
                        {ev.priority}
                      </span>
                    </div>

                    <div className="text-xs font-black text-slate-900 mt-1 flex items-center justify-between">
                      <span>{ev.plate}</span>
                      <span className="text-emerald-600 font-mono text-[10px]">{ev.confidence}%</span>
                    </div>

                    <p className="text-[10px] text-slate-500 font-semibold mt-0.5 line-clamp-1">
                      {ev.message}
                    </p>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </Card>
        </div>

      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          3. EVIDENCE INSPECTION MODAL OVERLAY
      ══════════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {selectedAlertForModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-4 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={18} className="text-red-500" />
                  <h3 className="text-sm font-black text-slate-900">Surveillance Event Dossier</h3>
                </div>
                <button
                  onClick={() => setSelectedAlertForModal(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold text-xs"
                >
                  ✕ Close
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[9px] text-slate-400 uppercase font-black">Plate Number</span>
                  <span className="text-sm font-black text-slate-900 block mt-0.5">{selectedAlertForModal.plate}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[9px] text-slate-400 uppercase font-black">Event Classification</span>
                  <span className="text-sm font-black text-amber-600 block mt-0.5">{selectedAlertForModal.eventType}</span>
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                <div className="text-[9px] font-black text-slate-400 uppercase">Alert Summary</div>
                <p className="text-slate-700">{selectedAlertForModal.message}</p>
                <div className="text-[9px] font-mono text-slate-400 pt-1">Timestamp: {selectedAlertForModal.timestamp} · Channel: {selectedAlertForModal.cameraName}</div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  variant="outline"
                  className="h-8 text-xs bg-slate-50 border-slate-200 text-slate-700 font-bold"
                  onClick={() => setSelectedAlertForModal(null)}
                >
                  Dismiss
                </Button>
                <Button
                  className="h-8 text-xs bg-red-600 hover:bg-red-700 text-white font-bold"
                  onClick={() => {
                    toast(`Escalated case for vehicle ${selectedAlertForModal.plate} to Toll Control Authority`, "success");
                    setSelectedAlertForModal(null);
                  }}
                >
                  Escalate Alert
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════════════
          4. SNAPSHOT CAPTURE MODAL OVERLAY
      ══════════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {snapshotPreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-4 space-y-3 shadow-2xl"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-xs font-black text-slate-900 flex items-center gap-2">
                  <Camera size={14} className="text-blue-600" /> Frame Screenshot Evidence Capture
                </span>
                <button onClick={() => setSnapshotPreview(null)} className="text-slate-400 hover:text-slate-700 text-xs font-bold">
                  ✕ Close
                </button>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-800 bg-black">
                <img src={snapshotPreview} alt="Snapshot Evidence" className="w-full h-auto object-contain" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <a
                  href={snapshotPreview}
                  download={`evidence-snapshot-${Date.now()}.png`}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 shadow-sm"
                >
                  <Download size={13} /> Save Image
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
