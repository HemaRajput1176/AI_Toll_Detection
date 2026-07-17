import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Activity,
  Map as MapIcon,
  RadioTower,
  Route,
  Radar,
  Maximize2,
  X,
} from "lucide-react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { fetchDashboard, fetchMapMarkers } from "../services/api";
import { Card } from "../components/ui/Card";


export function MapsAnalytics() {
  const { data: markers = [], isLoading, error } = useQuery({ queryKey: ["map-markers"], queryFn: fetchMapMarkers });
  const { data: dashboard } = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard });
  const [isMapExpanded, setIsMapExpanded] = useState(false);

  // 4 KPI cards values mapping from dashboard data
  const mapInsights = useMemo(
    () => [
      { label: "Configured plazas", value: String(markers.length), icon: RadioTower, desc: "Active security gates", tone: "blue" as const },
      { label: "Live transactions", value: dashboard?.metrics.find((metric) => metric.label === "Transactions")?.value ?? "2.0K", icon: Activity, desc: "Processed vehicle streams", tone: "green" as const },
      { label: "Fraud alerts", value: dashboard?.metrics.find((metric) => metric.label === "Fraud Alerts")?.value ?? "2,000", icon: AlertTriangle, desc: "Unresolved AI triggers", tone: "red" as const },
      { label: "Map source", value: "Database", icon: MapIcon, desc: "Corridor telemetry layer", tone: "teal" as const },
    ],
    [dashboard?.metrics, markers.length],
  );

  // Highest risk plazas sorted
  const hotspotPlazas = useMemo(() => {
    return [...markers]
      .sort((a, b) => (b.risk ?? 0) - (a.risk ?? 0))
      .slice(0, 4)
      .map((marker) => ({
        name: marker.name,
        risk: marker.risk ?? 0,
        traffic: marker.transactions ?? "0",
        state: marker.state,
      }));
  }, [markers]);

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Loading spatial intelligence...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-64 items-center justify-center text-sm text-red-600">
        Map API is not available or coordinates could not be retrieved.
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pb-12">
      
      {/* ── TOP SECTION: SPATIAL INTELLIGENCE HERO GRID ── */}
      <Card className="overflow-hidden border border-slate-200 bg-white shadow-[0_4px_30px_rgba(0,0,0,0.02)] rounded-[12px] p-5">
        <div className="grid gap-6 grid-cols-1 lg:grid-cols-[1.3fr_0.7fr]">
          
          {/* Left Column: Text + Map-driven visual analytics */}
          <div className="space-y-5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-blue-600">SPATIAL INTELLIGENCE</span>
              <h1 className="mt-2 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">
                Command map for lane occupancy, risk, and traffic patterns
              </h1>
              <p className="mt-2 text-sm text-slate-500 max-w-2xl leading-relaxed">
                The map is treated as the primary canvas, with route concentration, risk hotspots, and plaza health surfaced beside it for rapid operational decisions.
              </p>
            </div>

            {/* Map-driven visual analytics layout (from image reference 1) */}
            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Map-driven visual analytics</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Recommended spatial views for operations and leadership review.</p>
              
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 mt-4">
                {[
                  { title: "Heatmap for congestion concentration", desc: "Corridor density intensity" },
                  { title: "Sankey for plaza-to-plaza vehicle movement", desc: "Trace traffic redistribution" },
                  { title: "Timeline for regional risk changes", desc: "Chronological anomaly history" },
                  { title: "Journey path for repeat offenders", desc: "Correlate toll evasion routes" },
                  { title: "Topology for camera and lane coverage", desc: "Operational capture percentages" },
                  { title: "Historical playback for incident review", desc: "NOC retrospective video mapping" }
                ].map((item) => (
                  <div 
                    key={item.title} 
                    className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/70 bg-slate-50/40 hover:bg-slate-50 transition cursor-pointer text-left shadow-sm group hover:border-blue-400/50"
                  >
                    <span className="h-2 w-2 rounded-full bg-blue-500 mt-1.5 shrink-0 group-hover:scale-125 transition-transform" />
                    <div>
                      <h4 className="text-[11px] font-semibold text-slate-800">{item.title}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Compact map container card */}
          <div className="flex flex-col h-full justify-between">
            <Card className="h-full border border-slate-200 rounded-xl overflow-hidden p-0 relative shadow-sm min-h-[350px] lg:min-h-[420px] group">
              {/* Overlay Control Header */}
              <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
                <div className="bg-slate-900/85 backdrop-blur-sm text-white px-2.5 py-1 rounded-lg text-[10px] font-semibold shadow-sm flex items-center gap-1.5 pointer-events-auto">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  NOC Fleet Tracker
                </div>
                <button
                  onClick={() => setIsMapExpanded(true)}
                  className="bg-white border border-slate-200/80 hover:bg-slate-50 shadow-md text-slate-600 hover:text-blue-600 transition px-2.5 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 pointer-events-auto active:scale-95"
                >
                  <Maximize2 size={11} />
                  Expand Map
                </button>
              </div>

              {/* Small Map Container */}
              {markers.length ? (
                <div className="h-full w-full absolute inset-0 z-0">
                  <MapContainer 
                    key="compact-map" 
                    center={[22.9734, 78.6569]} 
                    zoom={4} 
                    scrollWheelZoom={false} 
                    zoomControl={false}
                    style={{ height: "100%", width: "100%" }}
                  >
                    <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    {markers.slice(0, 8).map((marker) => (
                      <CircleMarker
                        key={`compact-${marker.name}`}
                        center={marker.position}
                        radius={7 + Math.min(marker.risk, 100) / 12}
                        pathOptions={{
                          color: marker.congested_lanes && marker.congested_lanes > 0 ? "#dc2626" : marker.risk > 80 ? "#dc2626" : marker.risk > 50 ? "#f59e0b" : "#0f766e",
                          fillOpacity: 0.35,
                          weight: 1.25,
                        }}
                      />
                    ))}
                  </MapContainer>
                </div>
              ) : (
                <div className="h-full w-full bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                  No map coordinates loaded.
                </div>
              )}
            </Card>
          </div>

        </div>
      </Card>

      {/* ── MIDDLE SECTION: PLAZA INSIGHTS GRID ── */}
      <section className="grid gap-6 grid-cols-1 lg:grid-cols-[1.3fr_0.7fr]">
        
        {/* Left Card: 4 KPI Cards replacing the old big map */}
        <Card className="border border-slate-200 bg-white/90 shadow-[0_8px_30px_rgb(0,0,0,0.02)] rounded-[12px] p-6 flex flex-col justify-between">
          <div className="flex flex-col h-full justify-between">
            <div className="border-b border-slate-100 pb-4 mb-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">SURVEILLANCE CONFIGURATION</span>
              <h2 className="text-base font-semibold text-slate-900 mt-0.5">Surveillance & Operational Assets</h2>
              <p className="text-xs text-slate-500 mt-0.5">Aggregated telemetry statistics from active endpoints</p>
            </div>

            {/* 4 KPI Cards in 2x2 grid (from second image reference) */}
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 flex-1">
              {mapInsights.map((item) => {
                const Icon = item.icon;
                const colors = {
                  blue: "text-blue-600 bg-blue-50/50 border-blue-100",
                  green: "text-emerald-600 bg-emerald-50/50 border-emerald-100",
                  red: "text-red-600 bg-red-50/50 border-red-100",
                  teal: "text-teal-600 bg-teal-50/50 border-teal-100",
                };
                return (
                  <div 
                    key={item.label} 
                    className="rounded-xl border border-slate-150 bg-slate-50/30 p-4 flex flex-col justify-between hover:bg-slate-50/60 transition shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div className={`p-2 rounded-lg border ${colors[item.tone]}`}>
                        <Icon size={16} />
                      </div>
                      <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">System Telemetry</span>
                    </div>
                    <div className="mt-5">
                      <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{item.value}</h3>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mt-1">{item.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Right Column: Hotspots and Overlays */}
        <div className="space-y-4 flex flex-col justify-between">
          <Card className="p-4 border border-slate-200 shadow-sm flex-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Hotspot ranking</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Highest-risk plazas from the current dataset</p>
            <div className="mt-4 space-y-2.5">
              {hotspotPlazas.length ? (
                hotspotPlazas.map((plaza, index) => (
                  <div key={plaza.name} className="rounded-lg border border-slate-200 bg-slate-50/40 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 text-xs truncate">{index + 1}. {plaza.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${riskTone(plaza.risk)}`}>{plaza.risk}% risk</span>
                    </div>
                    <div className="mt-2 h-1 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-teal-500 rounded-full" style={{ width: `${Math.min(plaza.risk, 100)}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-slate-500 text-center py-4">No hotspot data available.</div>
              )}
            </div>
          </Card>

          <Card className="p-4 border border-slate-200 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Operational overlays</h3>
            <div className="mt-3 space-y-2">
              <OverlayRow label="Vehicle journey" value="Cross-camera matching active" />
              <OverlayRow label="Lane occupancy" value="Real-time occupancy grids" />
              <OverlayRow label="Traffic density" value="Corridor load index" />
            </div>
          </Card>
        </div>
      </section>

      {/* ── BOTTOM SECTION: LANE AND PLAZA STATUS (FULL WIDTH) ── */}
      <section className="w-full">
        <Card className="p-5 border border-slate-200 bg-white/90 shadow-[0_8px_30px_rgb(0,0,0,0.02)] rounded-[12px]">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4 mb-5">
            <div className="rounded-lg bg-teal-50 p-2 text-teal-600">
              <Route size={18} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Lane and plaza status</h3>
              <p className="text-xs text-slate-500 mt-0.5">Real-time congestion metrics and lane statuses across all corridors</p>
            </div>
          </div>

          {/* Grid Layout taking full left & right space */}
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {markers.map((marker) => {
              const totalLanes = marker.lane_count ?? 0;
              const congestedLanes = marker.congested_lanes ?? 0;
              const openLanes = marker.open_lanes ?? 0;
              const congestion = totalLanes ? Math.round((congestedLanes / totalLanes) * 100) : 0;
              return (
                <div key={marker.name} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col justify-between hover:border-slate-300 transition">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 text-xs truncate">{marker.name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{marker.state}</p>
                    </div>
                    <BadgeTone congestion={congestion} />
                  </div>
                  
                  <div className="mt-4 grid grid-cols-3 gap-2 text-[10px]">
                    <StatChip label="Total" value={String(totalLanes)} />
                    <StatChip label="Open" value={String(openLanes)} />
                    <StatChip label="Congested" value={String(congestedLanes)} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </section>

      {/* ── FULL SCREEN INTERACTIVE EXPANDED MAP MODAL ── */}
      <AnimatePresence>
        {isMapExpanded && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            
            {/* Backdrop layer */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMapExpanded(false)}
              className="absolute inset-0 bg-slate-950/75 backdrop-blur-md"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative z-10 w-full max-w-6xl h-[85vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Header bar */}
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                    <Radar size={16} className="animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Toll Plaza Command Center Map</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">Interactive view of plazas, live traffic lanes, and risk hotspots</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsMapExpanded(false)}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:shadow-sm transition active:scale-95 flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5"
                >
                  <X size={14} />
                  Close map
                </button>
              </div>

              {/* Large Map Area */}
              <div className="flex-1 w-full bg-blue-50 relative overflow-hidden">
                <MapContainer 
                  key="modal-map" 
                  center={[22.9734, 78.6569]} 
                  zoom={5} 
                  scrollWheelZoom={true} 
                  style={{ height: "100%", width: "100%" }}
                >
                  <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  {markers.map((marker) => (
                    <CircleMarker
                      key={`modal-${marker.name}`}
                      center={marker.position}
                      radius={10 + Math.min(marker.risk, 100) / 7 + Math.min(marker.congested_lanes ?? 0, 6)}
                      pathOptions={{
                        color: marker.congested_lanes && marker.congested_lanes > 0 ? "#dc2626" : marker.risk > 80 ? "#dc2626" : marker.risk > 50 ? "#f59e0b" : "#0f766e",
                        fillOpacity: 0.35,
                        weight: 1.25,
                      }}
                    >
                      <Popup>
                        <div className="p-1 text-slate-800">
                          <strong className="text-xs text-slate-900 font-bold block mb-1">{marker.name}</strong>
                          <span className="text-[10px] text-slate-500 block mb-2">{marker.state}</span>
                          <div className="space-y-1 text-[10px] border-t border-slate-100 pt-1.5">
                            <div><span className="font-semibold text-slate-600">Risk intensity:</span> {marker.risk}%</div>
                            <div><span className="font-semibold text-slate-600">Transactions count:</span> {marker.transactions}</div>
                            <div><span className="font-semibold text-slate-600">Total lanes:</span> {marker.lane_count ?? 0}</div>
                            <div><span className="font-semibold text-slate-600">Open lanes:</span> {marker.open_lanes ?? 0}</div>
                            <div><span className="font-semibold text-slate-600">Congested:</span> {marker.congested_lanes ?? 0}</div>
                          </div>
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}
                </MapContainer>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}

function OverlayRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs">
      <span className="text-slate-600 font-medium">{label}</span>
      <span className="text-[11px] font-semibold text-slate-500">{value}</span>
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-100 py-1.5 text-center">
      <p className="text-[9px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-xs font-semibold text-slate-800 mt-0.5">{value}</p>
    </div>
  );
}

function BadgeTone({ congestion }: { congestion: number }) {
  const tone =
    congestion >= 50 ? "bg-red-500/10 text-red-600" : congestion >= 25 ? "bg-amber-500/10 text-amber-600" : "bg-emerald-500/10 text-emerald-600";
  return <span className={`rounded-full px-2.5 py-0.5 text-[9px] font-semibold ${tone}`}>{congestion}% congested</span>;
}

function riskTone(risk: number) {
  if (risk >= 80) return "bg-red-500/10 text-red-600";
  if (risk >= 50) return "bg-amber-500/10 text-amber-600";
  return "bg-emerald-500/10 text-emerald-600";
}
