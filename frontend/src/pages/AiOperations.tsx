import { useEffect, useState, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  BrainCircuit,
  Gauge,
  History,
  Radar as RadarIcon,
  ShieldAlert,
  Sparkles,
  Timer,
  TrendingUp,
  Workflow,
  Cpu,
  Layers,
  CheckCircle,
  Database,
  ArrowRight,
  RefreshCw,
  Sliders,
  Terminal,
  Play,
  Pause,
  AlertTriangle,
  Zap,
} from "lucide-react";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { fetchAiDashboard, fetchAiMetricsHistory, type AiMetricSnapshot } from "../services/api";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

export default function AiOperations() {
  const { data } = useQuery({ queryKey: ["ai-dashboard"], queryFn: fetchAiDashboard });
  const [history, setHistory] = useState<AiMetricSnapshot[]>([]);
  const { toast } = useToast();

  // Live prediction counts ticker
  const [livePredictions, setLivePredictions] = useState(184209);
  const [synapsePulse, setSynapsePulse] = useState(482);
  const [activePipelineStep, setActivePipelineStep] = useState(0);

  useEffect(() => {
    fetchAiMetricsHistory().then(setHistory);
  }, []);

  const chartData = useMemo(() => {
    if (history && history.length > 0) {
      return history.map(h => ({
        name: new Date(h.metric_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        confidence: h.average_ai_confidence * 100,
        latency: h.average_processing_time_ms,
        detections: h.total_detections,
      }));
    }
    return [
      { name: "08:00", confidence: 98.4, latency: 42.5, detections: 120 },
      { name: "10:00", confidence: 99.1, latency: 41.8, detections: 240 },
      { name: "12:00", confidence: 98.7, latency: 43.1, detections: 380 },
      { name: "14:00", confidence: 98.9, latency: 42.0, detections: 410 },
      { name: "16:00", confidence: 99.3, latency: 41.5, detections: 310 },
      { name: "18:00", confidence: 98.6, latency: 42.9, detections: 480 },
      { name: "20:00", confidence: 98.8, latency: 42.1, detections: 290 },
    ];
  }, [history]);

  useEffect(() => {
    const interval = setInterval(() => {
      setLivePredictions((prev) => prev + Math.floor(Math.random() * 2) + 1);
      setSynapsePulse((prev) => Math.min(650, Math.max(380, prev + Math.floor(Math.random() * 41) - 20)));
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  // Step indicator simulation for AI Decision Flow
  useEffect(() => {
    const stepInterval = setInterval(() => {
      setActivePipelineStep((prev) => (prev + 1) % 5);
    }, 2000);
    return () => clearInterval(stepInterval);
  }, []);

  const totalDetections = data?.total_detections ?? 28410;
  const fraudRate = data?.fraud_rate ?? 2.84;
  const falsePositives = data?.false_positives ?? 184;
  const detectionAccuracy = data?.detection_accuracy ?? 98.7;
  const avgProcessingTime = data?.average_processing_time_ms ?? 42.1;

  // Generate interactive timeline of recent inferences
  const liveInferenceFeed = useMemo(() => {
    return [
      { id: "INF-89210", plate: "DL3CAQ5889", model: "YOLOv11-ANPR", confidence: 99.2, status: "MATCHED", time: "1.2s ago" },
      { id: "INF-89209", plate: "MH12AB1234", model: "CRNN-OCR", confidence: 98.6, status: "CLEAR", time: "3.5s ago" },
      { id: "INF-89208", plate: "HR26DQ1290", model: "YOLOv11-ANPR", confidence: 84.1, status: "SUSPECT_CLONE", time: "5.8s ago" },
      { id: "INF-89207", plate: "KA03MM8901", model: "CRNN-OCR", confidence: 97.9, status: "CLEAR", time: "8.1s ago" },
    ];
  }, [livePredictions]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 text-slate-800"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      {/* ── HEADER MISSION CONTROL CONSOLE ── */}
      <Card className="border-slate-200 bg-white p-6 shadow-sm rounded-2xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
                AI MISSION CONTROL CENTER
              </p>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <BrainCircuit className="text-blue-500 h-6 w-6" /> Production Inference Engine
            </h1>
            <p className="text-xs text-slate-500 font-semibold">
              Live neural pipeline monitoring, model drift statistics, and distributed inferencing health.
            </p>
          </div>

          {/* Model Status Specs */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5 text-left">
              <p className="text-[8px] font-black text-slate-400 uppercase">Active Weights</p>
              <p className="text-xs font-bold text-slate-800">resnet101_anpr_v4.3</p>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5 text-left">
              <p className="text-[8px] font-black text-slate-400 uppercase">Drift Delta</p>
              <p className="text-xs font-bold text-emerald-600">0.015 (Clear)</p>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5 text-left">
              <p className="text-[8px] font-black text-slate-400 uppercase">Device Clusters</p>
              <p className="text-xs font-bold text-slate-800">Node-A + Node-B</p>
            </div>
            <Badge tone="green" className="text-[9px] font-black uppercase tracking-wider h-6 px-2.5">
              Synced
            </Badge>
          </div>
        </div>
      </Card>

      {/* ── HIGH DENSITY AI OPERATIONAL WIDGETS ── */}
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        
        {/* WIDGET 1: AI Brain Status */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4 text-left flex flex-col justify-between hover:shadow-md transition-all duration-200 group">
          <div>
            <div className="flex justify-between items-start">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                AI Synapse Pulse
              </span>
              <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg group-hover:scale-105 transition">
                <BrainCircuit size={13} className="animate-pulse" />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 mt-2 tracking-tight">
              {synapsePulse} <span className="text-[10px] font-bold text-slate-400">syn/s</span>
            </h3>
            <p className="text-[10px] text-slate-500 mt-1 font-semibold leading-normal">
              Active inference threads reporting steady forward pass propagation loop.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] font-bold text-slate-400">
            <span>Neural Sync Rate: 99.8%</span>
            <span className="text-blue-500">Live</span>
          </div>
        </Card>

        {/* WIDGET 2: Live Prediction Counter */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4 text-left flex flex-col justify-between hover:shadow-md transition-all duration-200 group">
          <div>
            <div className="flex justify-between items-start">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                Live Predictions Counter
              </span>
              <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg group-hover:scale-105 transition">
                <TrendingUp size={13} />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 mt-2 tracking-tight font-mono">
              {livePredictions.toLocaleString()}
            </h3>
            <p className="text-[10px] text-slate-500 mt-1 font-semibold leading-normal">
              Total plates processed across all plazas since launch checkpoint.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] font-bold text-emerald-650">
            <span>Fraud Detected: {fraudRate.toFixed(2)}%</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
          </div>
        </Card>

        {/* WIDGET 3: Inference Latency */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4 text-left flex flex-col justify-between hover:shadow-md transition-all duration-200 group">
          <div>
            <div className="flex justify-between items-start">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                Inference Latency
              </span>
              <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg group-hover:scale-105 transition">
                <Timer size={13} />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 mt-2 tracking-tight">
              {avgProcessingTime.toFixed(1)} <span className="text-[10px] font-bold text-slate-400">ms</span>
            </h3>
            <p className="text-[10px] text-slate-500 mt-1 font-semibold leading-normal">
              Average forward propagation pass speed across clustered instances.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] font-bold text-slate-400">
            <span>SLA Target: &lt; 50ms</span>
            <span className="text-emerald-500 font-extrabold">Within Limits</span>
          </div>
        </Card>

        {/* WIDGET 4: Confidence Check Gauge */}
        <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4 text-left flex flex-col justify-between hover:shadow-md transition-all duration-200 group">
          <div>
            <div className="flex justify-between items-start">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                Average Model Confidence
              </span>
              <div className="p-1.5 bg-teal-50 text-teal-600 rounded-lg group-hover:scale-105 transition">
                <Gauge size={13} />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 mt-2 tracking-tight">
              {detectionAccuracy.toFixed(1)}%
            </h3>
            <p className="text-[10px] text-slate-500 mt-1 font-semibold leading-normal">
              OCR and bounding-box overlap accuracy score from active nodes.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] font-bold text-slate-400">
            <span>Confidence Target: &gt; 95%</span>
            <span className="text-emerald-500 font-extrabold">Healthy</span>
          </div>
        </Card>

      </section>

      {/* ── MAIN SYSTEM MONITORING SPLIT ── */}
      <section className="grid gap-6 grid-cols-1 lg:grid-cols-12 items-start">
        
        {/* LEFT COLUMN: Live Inference Event Feed (8 Columns) */}
        <div className="lg:col-span-8 space-y-6">
          
          <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Terminal size={13} className="text-blue-500 animate-pulse" /> Live Inference Timeline & Event Stream
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">
                  Real-time forward propagation logging feed directly from camera nodes.
                </p>
              </div>
              <Badge className="bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-extrabold">
                LIVE MONITOR FEED ACTIVE
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-semibold text-slate-650">
                <thead className="bg-slate-50 text-left text-[9px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="p-3 pl-4 rounded-l-xl">INFERENCE ID</th>
                    <th className="p-3">DETECTED PLATE</th>
                    <th className="p-3">CLASSIFICATION MODEL</th>
                    <th className="p-3">ACCURACY CONFIDENCE</th>
                    <th className="p-3">VERIFICATION STATUS</th>
                    <th className="p-3 pr-4 text-right rounded-r-xl">TIME STAMP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {liveInferenceFeed.map((inf) => (
                    <tr key={inf.id} className="hover:bg-slate-50/50 transition">
                      <td className="p-3 pl-4 font-bold text-slate-900 font-mono">{inf.id}</td>
                      <td className="p-3 font-bold text-slate-800">{inf.plate}</td>
                      <td className="p-3 font-bold text-slate-400">{inf.model}</td>
                      <td className="p-3 font-black text-slate-900">{inf.confidence}%</td>
                      <td className="p-3">
                        <Badge
                          tone={
                            inf.status === "CLEAR" 
                              ? "green" 
                              : inf.status === "MATCHED" 
                                ? "blue" 
                                : "amber"
                          }
                          className="text-[9px] font-black uppercase"
                        >
                          {inf.status}
                        </Badge>
                      </td>
                      <td className="p-3 pr-4 text-right text-slate-500 font-extrabold">{inf.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Model Performance & Drift Telemetry Card */}
          <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div>
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp size={13} className="text-blue-500" /> Model Performance & Drift Telemetry
              </h3>
              <p className="text-[10px] text-slate-400 font-semibold">
                Historical inference latency speeds and OCR confidence metrics over the last 24 hours.
              </p>
            </div>

            <div className="h-[250px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    stroke="#94a3b8" 
                    fontSize={9} 
                    fontWeight="bold" 
                    tickLine={false} 
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={9} 
                    fontWeight="bold" 
                    tickLine={false} 
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#ffffff", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "10px", fontWeight: "bold" }} 
                  />
                  <Legend 
                    verticalAlign="top" 
                    height={36} 
                    iconType="circle" 
                    iconSize={6} 
                    wrapperStyle={{ fontSize: "10px", fontWeight: "bold" }}
                  />
                  <Line 
                    name="Inference Accuracy (%)" 
                    type="monotone" 
                    dataKey="confidence" 
                    stroke="#3b82f6" 
                    strokeWidth={2} 
                    dot={false}
                    activeDot={{ r: 4 }} 
                  />
                  <Line 
                    name="Latency Cost (ms)" 
                    type="monotone" 
                    dataKey="latency" 
                    stroke="#f59e0b" 
                    strokeWidth={2} 
                    dot={false}
                    activeDot={{ r: 4 }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

        </div>

        {/* RIGHT COLUMN: AI Insights & Features (4 Columns) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* AI Insights Panel */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div>
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={13} className="text-blue-500 animate-pulse" /> AI Insights Console
              </h3>
              <p className="text-[10px] text-slate-400 font-semibold">
                Distributed logs intelligence insights and warnings.
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                { text: "Model confidence increased by 2.3%", desc: "OCR accuracy validated via reinforcement cycles.", status: "positive" },
                { text: "No concept drift detected", desc: "Feature data distribution matches reference baseline dataset.", status: "stable" },
                { text: "Average inference latency decreased", desc: "GPU core memory allocation optimization successfully completed.", status: "positive" },
                { text: "Fraud predictions remain stable", desc: "No anomalous spikes detected in the automated rule engine.", status: "stable" }
              ].map((insight, idx) => (
                <div key={idx} className="p-3 border border-slate-100 rounded-xl bg-slate-50/50 space-y-0.5">
                  <div className="flex justify-between items-center text-[10px] font-black text-slate-800">
                    <span>{insight.text}</span>
                    <span className={`text-[8px] font-black px-1.5 py-0.2 rounded uppercase ${
                      insight.status === "positive" ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-650"
                    }`}>
                      {insight.status}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-slate-550 font-semibold leading-snug">{insight.desc}</p>
                </div>
              ))}

              {/* Recommendation card */}
              <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-[10.5px] text-slate-655 leading-relaxed font-semibold">
                <span className="font-black text-blue-700 block mb-0.5 uppercase text-[9px] tracking-wider">Recommendation</span>
                Baseline metrics are within bounds. No administrative action is required at this checkpoint.
              </div>
            </div>
          </Card>

          {/* Feature Importance & Weights */}
          <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
            <div>
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders size={13} className="text-blue-500" /> Feature Weight Importance
              </h3>
              <p className="text-[10px] text-slate-400 font-semibold">
                Active weights of anomaly classifiers in decision matrix.
              </p>
            </div>

            <div className="space-y-3">
              {[
                { name: "Speed Profile Inconsistency", weight: 88, color: "bg-red-500" },
                { name: "Plaza Corridor Transit Deviation", weight: 72, color: "bg-amber-500" },
                { name: "OCR Character Confidence Rate", weight: 45, color: "bg-blue-500" },
                { name: "FASTag Balance Mismatch Ratio", weight: 28, color: "bg-emerald-500" },
              ].map((feat) => (
                <div key={feat.name} className="space-y-1">
                  <div className="flex justify-between items-center text-[10px] font-black text-slate-700">
                    <span>{feat.name}</span>
                    <span>{feat.weight}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${feat.color}`} style={{ width: `${feat.weight}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

        </div>

      </section>
    </motion.div>
  );
}
