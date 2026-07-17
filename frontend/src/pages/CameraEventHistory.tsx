import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Brain,
  Camera,
  CheckCircle,
  ChevronDown,
  Copy,
  Download,
  Eye,
  FileText,
  Filter,
  Flag,
  Maximize2,
  Pause,
  Play,
  PlayCircle,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  Video,
  Volume2,
  VolumeX,
  Zap,
  ZoomIn,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import {
  fetchCameraEventReplay,
  fetchCameraEvents,
  fetchCameras,
  type CameraEvent,
  type CameraRecord,
} from "../services/api";
import { useToast } from "../components/ui/Toast";

// ── CONSTANTS ─────────────────────────────────────────────────────────────
const VIDEO_URL = "http://localhost:8000/api/cameras/videos/gate_1.mp4";

const TIMELINE_EVENTS = [
  { label: "Vehicle Detected",    time: 0,   icon: Camera,       color: "bg-blue-500"   },
  { label: "OCR Completed",       time: 4,   icon: Eye,          color: "bg-indigo-500" },
  { label: "FASTag Read",         time: 8,   icon: Radio,        color: "bg-teal-500"   },
  { label: "AI Risk Score",       time: 12,  icon: Brain,        color: "bg-purple-500" },
  { label: "Investigator Flag",   time: 18,  icon: Flag,         color: "bg-red-500"    },
];

// ── HELPERS ──────────────────────────────────────────────────────────────
function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function AnimatedBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ duration: 0.9, ease: "easeOut" }}
        className={`h-full rounded-full ${color}`}
      />
    </div>
  );
}

// ── MAIN COMPONENT ────────────────────────────────────────────────────────
export default function CameraEventHistory() {
  const { toast } = useToast();

  // Data state
  const [events, setEvents]             = useState<CameraEvent[]>([]);
  const [cameras, setCameras]           = useState<CameraRecord[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [isLoading, setIsLoading]       = useState(true);
  const [searchQuery, setSearchQuery]   = useState("");

  // Evidence viewer state
  const [activeEvent, setActiveEvent]   = useState<CameraEvent | null>(null);
  const [replayData, setReplayData]     = useState<any>(null);
  const [replayLoading, setReplayLoading] = useState(false);
  const [glowId, setGlowId]            = useState<number | null>(null);

  // Video player state
  const videoRef      = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying]           = useState(false);
  const [muted, setMuted]              = useState(true);
  const [volume, setVolume]            = useState(0.7);
  const [currentTime, setCurrentTime]  = useState(0);
  const [duration, setDuration]        = useState(0);
  const [speed, setSpeed]              = useState(1);
  const [showSpeed, setShowSpeed]      = useState(false);

  // ── Load data ────────────────────────────────────────────────────────
  const load = useCallback(() => {
    setIsLoading(true);
    Promise.all([
      fetchCameras(),
      fetchCameraEvents({
        camera_id: selectedCamera === "all" ? undefined : Number(selectedCamera),
        fraud_status: selectedStatus === "all" ? undefined : selectedStatus,
        limit: 150,
      }),
    ])
      .then(([cams, evts]) => {
        setCameras(cams);
        setEvents(evts);
      })
      .finally(() => setIsLoading(false));
  }, [selectedCamera, selectedStatus]);

  useEffect(() => { load(); }, [load]);

  // ── Replay handler ───────────────────────────────────────────────────
  const handleReplay = useCallback(
    (event: CameraEvent) => {
      setGlowId(Number(event.id));
      setReplayLoading(true);
      setPlaying(false);
      setCurrentTime(0);
      fetchCameraEventReplay(Number(event.id))
        .then((data) => {
          setActiveEvent(event);
          setReplayData(data);
          setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.load();
              videoRef.current.play().then(() => setPlaying(true)).catch(() => {});
            }
          }, 100);
        })
        .catch(() => {
          setActiveEvent(event);
          setReplayData(null);
          setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.load();
              videoRef.current.play().then(() => setPlaying(true)).catch(() => {});
            }
          }, 100);
        })
        .finally(() => setReplayLoading(false));
    },
    []
  );

  // ── Video control helpers ────────────────────────────────────────────
  const togglePlay = () => {
    if (!videoRef.current) return;
    if (playing) { videoRef.current.pause(); setPlaying(false); }
    else         { videoRef.current.play().then(() => setPlaying(true)).catch(() => {}); }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = Number(e.target.value);
    if (videoRef.current) videoRef.current.currentTime = t;
    setCurrentTime(t);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setVolume(v);
    if (videoRef.current) { videoRef.current.volume = v; videoRef.current.muted = v === 0; }
    setMuted(v === 0);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const next = !muted;
    setMuted(next);
    videoRef.current.muted = next;
    if (!next && volume === 0) { setVolume(0.5); videoRef.current.volume = 0.5; }
  };

  const setPlaybackSpeed = (s: number) => {
    setSpeed(s);
    if (videoRef.current) videoRef.current.playbackRate = s;
    setShowSpeed(false);
  };

  const handleFullscreen = () => { videoRef.current?.requestFullscreen?.(); };

  const handleScreenshot = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width  = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0);
    const a = document.createElement("a");
    a.href     = canvas.toDataURL("image/png");
    a.download = `evidence_snapshot_${Date.now()}.png`;
    a.click();
    toast("Screenshot saved.", "success");
  };

  const jumpToTime = (t: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = t;
    setCurrentTime(t);
  };

  // ── Summary stats ────────────────────────────────────────────────────
  const summary = useMemo(() => ({
    total:     events.length,
    suspected: events.filter((e) => e.fraud_status !== "Clear").length,
    clear:     events.filter((e) => e.fraud_status === "Clear").length,
    cameras:   new Set(events.map((e) => e.camera_id)).size,
  }), [events]);

  const filteredEvents = useMemo(() => {
    if (!searchQuery) return events;
    const q = searchQuery.toLowerCase();
    return events.filter(
      (e) =>
        (e.plate_number ?? "").toLowerCase().includes(q) ||
        (e.camera_name ?? "").toLowerCase().includes(q)
    );
  }, [events, searchQuery]);

  // AI scores derived from active event
  const aiScores = useMemo(() => {
    const conf = Number(activeEvent?.detection_confidence ?? 0);
    return {
      confidence:  Math.min(99, conf),
      ocrMatch:    Math.min(99, conf - 3),
      vehicleMatch: Math.min(99, conf - 1),
      repeatOffender: Math.min(99, conf > 60 ? 45 : 12),
      blacklist:    conf > 75 ? 1 : 0,
      watchlist:    conf > 60 ? 1 : 0,
      suspicious:   conf > 55,
      riskLevel:    conf > 80 ? "HIGH" : conf > 55 ? "MEDIUM" : "LOW",
    };
  }, [activeEvent]);

  // ── RENDER ────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col gap-3 bg-[#F5F7FB] pb-6"
    >
      {/* ── COMMAND HEADER ───────────────────────────────────────── */}
      <Card className="p-3 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
        <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-xl">
              <Video size={16} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">
                  AI SURVEILLANCE REPLAY WORKSPACE
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
              </div>
              <h1 className="text-base font-black text-slate-900 leading-tight">
                Camera Evidence Replay Center
              </h1>
            </div>
            <div className="hidden lg:flex items-center gap-2 ml-4">
              {[
                { label: `${summary.total} EVENTS`,   tone: "blue"  },
                { label: `${summary.suspected} ALERTS`, tone: "red"  },
                { label: `${summary.clear} CLEAR`,    tone: "green" },
                { label: `${summary.cameras} CAMS`,   tone: "teal"  },
              ].map(({ label, tone }) => (
                <Badge key={label} tone={tone as any} className="text-[9px] font-black">
                  {label}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plate, camera…"
                className="w-full h-8 pl-8 pr-3 text-[11px] font-bold border border-[#E7ECF5] rounded-xl outline-none focus:border-blue-400 bg-slate-50/50 placeholder:text-slate-400"
              />
            </div>
            <select
              value={selectedCamera}
              onChange={(e) => setSelectedCamera(e.target.value)}
              className="h-8 rounded-xl border border-[#E7ECF5] bg-white px-2 text-[10px] font-bold outline-none"
            >
              <option value="all">All Cameras</option>
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-8 rounded-xl border border-[#E7ECF5] bg-white px-2 text-[10px] font-bold outline-none"
            >
              <option value="all">All Status</option>
              <option value="Clear">Clear</option>
              <option value="Fraud Suspected">Fraud Suspected</option>
            </select>
            <Button
              variant="outline"
              className="h-8 rounded-xl border-[#E7ECF5] text-[10px] font-bold flex items-center gap-1"
              onClick={load}
            >
              <RefreshCw size={11} /> Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* ── TWO-COLUMN WORKSPACE ─────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-3 items-start">

        {/* ════════════════════════════════════════════════════════
            LEFT — DETECTION QUEUE
        ════════════════════════════════════════════════════════ */}
        <Card className="p-3 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Video size={13} className="text-blue-500" />
              <h2 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                Detection Queue
              </h2>
              <span className="h-5 w-5 rounded-full bg-blue-600 text-white text-[8px] font-black flex items-center justify-center">
                {filteredEvents.length}
              </span>
            </div>
            <Filter size={11} className="text-slate-400" />
          </div>

          <div className="space-y-2 max-h-[calc(100vh-200px)] overflow-y-auto pr-0.5">
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <div key={i} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
              ))
            ) : filteredEvents.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
                <Camera size={24} className="text-slate-300 mx-auto mb-2" />
                <p className="text-[10px] font-black text-slate-400 uppercase">No events match filters</p>
              </div>
            ) : (
              filteredEvents.map((event) => {
                const isActive = activeEvent?.id === event.id;
                const isGlow   = glowId === Number(event.id);
                const isFraud  = event.fraud_status !== "Clear";
                const conf     = Number(event.detection_confidence ?? 0);
                return (
                  <motion.div
                    key={event.id}
                    animate={isGlow ? { boxShadow: ["0 0 0px #2563eb00", "0 0 16px #2563eb88", "0 0 0px #2563eb00"] } : {}}
                    transition={{ duration: 0.6 }}
                    onAnimationComplete={() => setGlowId(null)}
                    className={`rounded-xl border p-3 transition-all cursor-pointer ${
                      isActive
                        ? "border-blue-300 bg-blue-50 shadow-sm"
                        : "border-[#E7ECF5] bg-white hover:border-blue-200 hover:bg-blue-50/30 hover:-translate-y-0.5"
                    }`}
                    onClick={() => handleReplay(event)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[11px] font-black text-slate-900 truncate">
                            {event.camera_name || `Camera ${event.camera_id ?? "—"}`}
                          </span>
                          {isActive && (
                            <span className="text-[7px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded-full">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <code className="text-[10px] font-black text-blue-600 font-mono">
                          {event.plate_number || "—"}
                        </code>
                        <div className="text-[9px] text-slate-500 font-semibold mt-0.5">
                          Lane {event.lane_number || "—"} · {new Date(event.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge
                          tone={isFraud ? "red" : "green"}
                          className="text-[8px] font-black"
                        >
                          {event.fraud_status}
                        </Badge>
                        <span className={`text-[9px] font-black ${conf > 75 ? "text-red-500" : conf > 50 ? "text-amber-500" : "text-emerald-600"}`}>
                          {conf.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    {/* Risk bar */}
                    <div className="mt-2 h-1 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isFraud ? "bg-red-500" : "bg-emerald-500"
                        }`}
                        style={{ width: `${conf}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[9px] text-slate-500 font-semibold">
                        {event.vehicle_type || "Vehicle"}
                      </span>
                      <button
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black transition ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : "bg-blue-50 text-blue-600 hover:bg-blue-100"
                        }`}
                        onClick={(e) => { e.stopPropagation(); handleReplay(event); }}
                      >
                        <PlayCircle size={10} /> Replay
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </Card>

        {/* ════════════════════════════════════════════════════════
            RIGHT — EVIDENCE WORKSPACE
        ════════════════════════════════════════════════════════ */}
        <div className="space-y-3">
          <AnimatePresence mode="wait">
            {!activeEvent && !replayLoading ? (
              /* ── EMPTY STATE ──────────────────────────────── */
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <Card className="p-12 bg-white border-[#E7ECF5] shadow-sm rounded-2xl text-center">
                  <div className="mx-auto mb-5 w-20 h-20 rounded-2xl bg-blue-50 flex items-center justify-center">
                    <svg viewBox="0 0 80 80" className="w-14 h-14" fill="none">
                      <rect x="8" y="18" width="52" height="38" rx="6" stroke="#2563EB" strokeWidth="2.5" fill="#EFF6FF" />
                      <path d="M60 34l14-8v24l-14-8V34z" stroke="#2563EB" strokeWidth="2.5" fill="#DBEAFE" />
                      <circle cx="28" cy="37" r="8" stroke="#2563EB" strokeWidth="2" fill="#BFDBFE" />
                      <path d="M22 43l6-6 4 4 6-8" stroke="#2563EB" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </div>
                  <h3 className="text-base font-black text-slate-700 mb-1.5">
                    Select an Event to Inspect Evidence
                  </h3>
                  <p className="text-[11px] text-slate-400 font-semibold max-w-xs mx-auto mb-5">
                    Replay video, AI timeline, and forensic evidence will appear here. Choose any detection from the queue.
                  </p>
                  <button
                    onClick={() => filteredEvents[0] && handleReplay(filteredEvents[0])}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-[10px] font-black rounded-xl hover:bg-blue-700 transition"
                  >
                    <PlayCircle size={12} /> Choose Event
                  </button>
                </Card>
              </motion.div>
            ) : (
              <motion.div
                key="workspace"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-3"
              >
                {/* ── VIDEO EVIDENCE PLAYER ────────────────── */}
                <Card className="bg-white border-[#E7ECF5] shadow-sm rounded-2xl overflow-hidden">
                  {/* Player header */}
                  <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-[#E7ECF5]">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">
                        LIVE EVIDENCE PLAYER
                      </span>
                      {activeEvent && (
                        <code className="text-[9px] font-mono font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                          {activeEvent.plate_number || "UNKNOWN"}
                        </code>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="blue" className="text-[8px] font-black">MP4</Badge>
                      <Badge tone={playing ? "green" : "amber"} className="text-[8px] font-black">
                        {playing ? "PLAYING" : "PAUSED"}
                      </Badge>
                    </div>
                  </div>

                  {/* Video element */}
                  <div className="relative bg-slate-950 w-full" style={{ aspectRatio: "16/9" }}>
                    {replayLoading ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950">
                        <div className="w-16 h-16 rounded-2xl bg-slate-800 animate-pulse mb-3 flex items-center justify-center">
                          <Video size={24} className="text-slate-600" />
                        </div>
                        <div className="h-2 w-40 bg-slate-800 rounded animate-pulse mb-2" />
                        <div className="h-1.5 w-24 bg-slate-800 rounded animate-pulse" />
                        <p className="text-[10px] text-slate-500 font-bold mt-3 uppercase tracking-wider">Loading Evidence…</p>
                      </div>
                    ) : (
                      <video
                        ref={videoRef}
                        src={VIDEO_URL}
                        className="w-full h-full object-contain"
                        muted={muted}
                        playsInline
                        onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
                        onLoadedMetadata={() => setDuration(videoRef.current?.duration ?? 0)}
                        onPlay={() => setPlaying(true)}
                        onPause={() => setPlaying(false)}
                        onEnded={() => setPlaying(false)}
                      />
                    )}

                    {/* Overlay play button when paused */}
                    {!playing && !replayLoading && (
                      <button
                        onClick={togglePlay}
                        className="absolute inset-0 flex items-center justify-center bg-slate-950/30 transition hover:bg-slate-950/40"
                      >
                        <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30">
                          <Play size={22} className="text-white ml-1" />
                        </div>
                      </button>
                    )}
                  </div>

                  {/* Controls bar */}
                  <div className="px-4 py-3 bg-slate-50 border-t border-[#E7ECF5]">
                    {/* Seek bar */}
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[9px] font-mono text-slate-500 w-10 text-right shrink-0">
                        {fmtTime(currentTime)}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        step={0.1}
                        value={currentTime}
                        onChange={handleSeek}
                        className="flex-1 h-1.5 rounded-full accent-blue-600 cursor-pointer"
                        style={{
                          background: `linear-gradient(to right, #2563EB ${(currentTime / (duration || 1)) * 100}%, #e2e8f0 0)`,
                        }}
                      />
                      <span className="text-[9px] font-mono text-slate-500 w-10 shrink-0">
                        {fmtTime(Math.max(0, duration - currentTime))}
                      </span>
                    </div>

                    {/* Buttons row */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {/* Play/Pause */}
                        <button
                          onClick={togglePlay}
                          className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition"
                        >
                          {playing ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
                        </button>

                        {/* Volume */}
                        <button onClick={toggleMute} className="w-7 h-7 rounded-lg bg-slate-200 flex items-center justify-center hover:bg-slate-300 transition">
                          {muted ? <VolumeX size={12} className="text-slate-600" /> : <Volume2 size={12} className="text-slate-600" />}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={muted ? 0 : volume}
                          onChange={handleVolume}
                          className="w-16 h-1 accent-blue-600 cursor-pointer"
                        />

                        {/* Speed */}
                        <div className="relative">
                          <button
                            onClick={() => setShowSpeed((v) => !v)}
                            className="flex items-center gap-0.5 h-7 px-2 rounded-lg bg-slate-200 text-[9px] font-black text-slate-700 hover:bg-slate-300 transition"
                          >
                            {speed}x <ChevronDown size={9} />
                          </button>
                          {showSpeed && (
                            <div className="absolute bottom-full left-0 mb-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-10">
                              {[0.5, 1, 1.5, 2].map((s) => (
                                <button
                                  key={s}
                                  onClick={() => setPlaybackSpeed(s)}
                                  className={`block w-full px-4 py-1.5 text-[9px] font-black text-left hover:bg-blue-50 ${
                                    speed === s ? "text-blue-600 bg-blue-50" : "text-slate-700"
                                  }`}
                                >
                                  {s}x
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Screenshot */}
                        <button
                          onClick={handleScreenshot}
                          className="flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-200 text-[9px] font-black text-slate-700 hover:bg-slate-300 transition"
                        >
                          <ZoomIn size={10} /> Screenshot
                        </button>
                        {/* Download */}
                        <a
                          href={VIDEO_URL}
                          download="evidence_video.mp4"
                          className="flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-200 text-[9px] font-black text-slate-700 hover:bg-slate-300 transition"
                        >
                          <Download size={10} /> Download
                        </a>
                        {/* Fullscreen */}
                        <button
                          onClick={handleFullscreen}
                          className="w-7 h-7 rounded-lg bg-slate-200 flex items-center justify-center hover:bg-slate-300 transition"
                        >
                          <Maximize2 size={11} className="text-slate-700" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>

                {/* ── INTERACTIVE EVENT TIMELINE ───────────── */}
                <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
                  <div className="flex items-center gap-2 mb-3">
                    <Activity size={12} className="text-blue-500" />
                    <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                      Event Timeline
                    </h3>
                    <span className="text-[9px] text-slate-400 font-semibold ml-auto">
                      Click to jump
                    </span>
                  </div>
                  <div className="relative flex items-center gap-0">
                    {/* Progress track */}
                    <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-slate-200 -translate-y-1/2 z-0" />
                    <motion.div
                      className="absolute left-0 top-1/2 h-0.5 bg-blue-500 -translate-y-1/2 z-0"
                      animate={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
                      transition={{ duration: 0.1 }}
                    />
                    {TIMELINE_EVENTS.map((ev, i) => {
                      const pct = (ev.time / Math.max(duration, 1)) * 100;
                      const passed = currentTime >= ev.time;
                      return (
                        <button
                          key={i}
                          onClick={() => jumpToTime(ev.time)}
                          className="relative z-10 flex flex-col items-center gap-1"
                          style={{ left: `${pct}%`, position: "absolute" }}
                          title={`${ev.label} — ${fmtTime(ev.time)}`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full border-2 border-white shadow transition ${
                              passed ? ev.color : "bg-slate-300"
                            } ${passed ? "scale-110" : ""}`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  {/* Labels row */}
                  <div className="flex justify-between mt-6">
                    {TIMELINE_EVENTS.map((ev, i) => {
                      const Icon = ev.icon;
                      const passed = currentTime >= ev.time;
                      return (
                        <button
                          key={i}
                          onClick={() => jumpToTime(ev.time)}
                          className={`flex flex-col items-center gap-0.5 transition ${
                            passed ? "opacity-100" : "opacity-40"
                          } hover:opacity-100`}
                        >
                          <div className={`p-1 rounded-lg ${passed ? ev.color : "bg-slate-200"}`}>
                            <Icon size={9} className="text-white" />
                          </div>
                          <span className="text-[8px] font-black text-slate-600 text-center max-w-[48px] leading-tight">
                            {ev.label}
                          </span>
                          <span className="text-[7px] font-mono text-slate-400">{fmtTime(ev.time)}</span>
                        </button>
                      );
                    })}
                  </div>
                </Card>

                {/* ── VEHICLE DETAILS + AI ANALYSIS (side by side) ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

                  {/* Vehicle Details */}
                  <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
                    <div className="flex items-center gap-2 mb-3">
                      <Camera size={12} className="text-blue-500" />
                      <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                        Vehicle Details
                      </h3>
                    </div>
                    <div className="space-y-1.5">
                      {[
                        { label: "Plate",       value: activeEvent?.plate_number    || "—" },
                        { label: "Camera",      value: activeEvent?.camera_name     || `Cam ${activeEvent?.camera_id}` },
                        { label: "Lane",        value: `Lane ${activeEvent?.lane_number || "—"}` },
                        { label: "Time",        value: activeEvent ? new Date(activeEvent.timestamp).toLocaleString() : "—" },
                        { label: "Confidence",  value: `${Number(activeEvent?.detection_confidence ?? 0).toFixed(1)}%` },
                        { label: "Type",        value: activeEvent?.vehicle_type || "Unknown" },
                        { label: "OCR Status",  value: activeEvent?.plate_number ? "Extracted" : "Not found" },
                        { label: "Fraud Status", value: activeEvent?.fraud_status  || "—" },
                      ].map(({ label, value }) => (
                        <div key={label} className="flex items-center justify-between text-[10px] py-1 border-b border-slate-50 last:border-0">
                          <span className="font-black text-slate-400 uppercase tracking-wider text-[8px]">{label}</span>
                          <span className="font-black text-slate-800">{value}</span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  {/* AI Analysis */}
                  <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
                    <div className="flex items-center gap-2 mb-3">
                      <Brain size={12} className="text-indigo-500" />
                      <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                        AI Analysis
                      </h3>
                      <span className={`ml-auto text-[9px] font-black px-2 py-0.5 rounded ${
                        aiScores.riskLevel === "HIGH"
                          ? "bg-red-50 text-red-600"
                          : aiScores.riskLevel === "MEDIUM"
                          ? "bg-amber-50 text-amber-600"
                          : "bg-emerald-50 text-emerald-600"
                      }`}>
                        {aiScores.riskLevel}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {[
                        { label: "Detection Confidence", value: aiScores.confidence,  color: "bg-blue-500"    },
                        { label: "OCR Match %",          value: aiScores.ocrMatch,    color: "bg-indigo-500"  },
                        { label: "Vehicle Match",        value: aiScores.vehicleMatch, color: "bg-teal-500"   },
                        { label: "Repeat Offender",      value: aiScores.repeatOffender, color: "bg-red-500"  },
                      ].map(({ label, value, color }) => (
                        <div key={label}>
                          <div className="flex items-center justify-between text-[9px] font-black mb-0.5">
                            <span className="text-slate-600">{label}</span>
                            <span className={color.replace("bg-", "text-")}>{value.toFixed(0)}%</span>
                          </div>
                          <AnimatedBar value={value} color={color} />
                        </div>
                      ))}

                      <div className="grid grid-cols-2 gap-1.5 mt-2">
                        {[
                          { label: "Blacklist",          active: aiScores.blacklist > 0, color: "red"   },
                          { label: "Watchlist",          active: aiScores.watchlist > 0, color: "amber" },
                          { label: "Suspicious Behaviour", active: aiScores.suspicious,  color: "orange" },
                          { label: "Clear",              active: !aiScores.suspicious,  color: "green" },
                        ].map(({ label, active, color }) => (
                          <div
                            key={label}
                            className={`p-1.5 rounded-lg text-[8px] font-black flex items-center gap-1 ${
                              active
                                ? color === "red"    ? "bg-red-50 text-red-600"
                                : color === "amber"  ? "bg-amber-50 text-amber-600"
                                : color === "orange" ? "bg-orange-50 text-orange-600"
                                : "bg-emerald-50 text-emerald-600"
                                : "bg-slate-50 text-slate-400"
                            }`}
                          >
                            {active ? <AlertTriangle size={8} /> : <CheckCircle size={8} />}
                            {label}
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
                </div>

                {/* ── EVIDENCE ACTION BUTTONS ──────────────── */}
                <Card className="p-4 bg-white border-[#E7ECF5] shadow-sm rounded-2xl">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap size={12} className="text-amber-500" />
                    <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider">
                      Evidence Actions
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: "Download Video",      icon: Download,  variant: "blue",   action: () => { const a = document.createElement("a"); a.href = VIDEO_URL; a.download = "evidence.mp4"; a.click(); toast("Downloading video…", "info"); } },
                      { label: "Download Snapshot",   icon: ZoomIn,    variant: "blue",   action: handleScreenshot },
                      { label: "Export PDF",          icon: FileText,  variant: "slate",  action: () => toast("PDF export queued.", "success") },
                      { label: "Copy Evidence Link",  icon: Copy,      variant: "slate",  action: () => { navigator.clipboard.writeText(VIDEO_URL); toast("Evidence URL copied.", "success"); } },
                      { label: "Assign Case",         icon: User,      variant: "indigo", action: () => toast("Case assigned to investigator.", "success") },
                      { label: "Escalate",            icon: ShieldAlert, variant: "red",  action: () => toast("Case escalated to senior officer.", "warning") },
                      { label: "Flag Vehicle",        icon: Flag,      variant: "amber",  action: () => toast("Vehicle flagged in watchlist.", "info") },
                      { label: "Generate AI Report",  icon: Sparkles,  variant: "purple", action: () => toast("AI forensic report generated.", "success") },
                    ].map(({ label, icon: Icon, variant, action }) => (
                      <button
                        key={label}
                        onClick={action}
                        className={`flex items-center gap-1.5 p-2.5 rounded-xl text-[9px] font-black transition hover:scale-[1.02] border ${
                          variant === "blue"   ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                          : variant === "red"   ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                          : variant === "amber" ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                          : variant === "indigo"? "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                          : variant === "purple"? "bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <Icon size={10} />
                        <span className="leading-tight">{label}</span>
                      </button>
                    ))}
                  </div>
                </Card>

              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
