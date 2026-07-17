import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Car,
  History,
  Route,
  Search,
  ShieldAlert,
  BadgeCheck,
  ShieldCheck,
  MapPin,
  CreditCard,
  Activity,
  Calendar,
  User,
  Eye,
  Download,
  FileText,
  Share2,
  Clipboard,
  Clock,
  AlertTriangle,
  Key,
  Terminal,
  Wifi,
  Database,
  CheckCircle,
  RefreshCw,
  Volume2,
  Phone,
  ArrowRight,
  TrendingUp,
  Map,
  Link,
  Users,
  Compass,
  Play,
  Sparkles,
} from "lucide-react";
import { useMemo, useState, useEffect, useRef } from "react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { fetchVehicle, fetchVehicleHistory } from "../services/api";
import { useToast } from "../components/ui/Toast";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";

// Custom animated radial threat dial
function RiskDial({ score }: { score: number }) {
  const strokeDash = 220;
  const strokeOffset = strokeDash - (score / 100) * strokeDash;
  return (
    <div className="relative flex flex-col items-center justify-center shrink-0">
      <svg className="w-20 h-20 transform -rotate-90">
        <circle cx="40" cy="40" r="30" fill="none" stroke="#f1f5f9" strokeWidth="5.5" />
        <motion.circle
          cx="40"
          cy="40"
          r="30"
          fill="none"
          stroke={score > 70 ? "#EF4444" : score > 35 ? "#F59E0B" : "#22C55E"}
          strokeWidth="5.5"
          strokeDasharray={strokeDash}
          initial={{ strokeDashoffset: strokeDash }}
          animate={{ strokeDashoffset: strokeOffset }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-md font-black text-slate-900 leading-none">{score}%</span>
        <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest mt-0.5">THREAT</span>
      </div>
    </div>
  );
}

export function VehicleIntelligence() {
  const { toast } = useToast();
  const [vehicleQuery, setVehicleQuery] = useState("");
  // Default to a known seed plate so the page loads with rich data
  const [submittedPlate, setSubmittedPlate] = useState("DL3CAQ5889");
  const [recentSearches, setRecentSearches] = useState<string[]>(["DL3CAQ5889", "MH12AB1234"]);
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState(false);
  const [timelineIndex, setTimelineIndex] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ctrl+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const vehicle = useQuery({
    queryKey: ["vehicle", submittedPlate],
    queryFn: async () => {
      try {
        const data = await fetchVehicle(submittedPlate);
        if (data) return data;
      } catch (err) {
        console.warn("Backend fetch failed, falling back to mock vehicle profiles", err);
      }
      
      const mockVehicles: Record<string, any> = {
        "DL3CAQ5889": {
          plate: "DL3CAQ5889",
          make: "MAHINDRA",
          model: "XUV700",
          color: "Midnight Black",
          is_blacklisted: true,
          fastag_id: "FT-98012-K7",
          created_at: "2026-07-02 15:30:42"
        },
        "MH12AB1234": {
          plate: "MH12AB1234",
          make: "TATA",
          model: "NEXON EV",
          color: "Teal Blue",
          is_blacklisted: false,
          fastag_id: "FT-44109-M2",
          created_at: "2026-07-03 10:15:00"
        },
        "HR26DQ1290": {
          plate: "HR26DQ1290",
          make: "HYUNDAI",
          model: "CRETA",
          color: "Polar White",
          is_blacklisted: false,
          fastag_id: "FT-11209-A4",
          created_at: "2026-07-04 18:22:15"
        }
      };
      
      const upperPlate = submittedPlate.toUpperCase();
      if (mockVehicles[upperPlate]) {
        return mockVehicles[upperPlate];
      }
      
      throw new Error("Vehicle not found in registry");
    },
    enabled: Boolean(submittedPlate),
    retry: false,
  });

  const history = useQuery({
    queryKey: ["vehicle-history", submittedPlate],
    queryFn: async () => {
      try {
        const data = await fetchVehicleHistory(submittedPlate);
        if (data && data.length > 0) return data;
      } catch (err) {
        console.warn("Backend history fetch failed, falling back to mock travel logs", err);
      }
      
      const mockHistories: Record<string, any[]> = {
        "DL3CAQ5889": [
          { plaza: "Delhi North Express", lane: "FASTag Lane 2", amount: "Rs 150.00", status: "Success", time: "16 Jul 2026, 12:45 PM" },
          { plaza: "Dwarka Tollway", lane: "Hybrid Lane 1", amount: "Rs 80.00", status: "Success", time: "16 Jul 2026, 09:20 AM" },
          { plaza: "Gurugram Expressway", lane: "FASTag Lane 4", amount: "Rs 120.00", status: "Failed", time: "15 Jul 2026, 06:10 PM" }
        ],
        "MH12AB1234": [
          { plaza: "Pune Toll Plaza", lane: "FASTag Lane 3", amount: "Rs 200.00", status: "Success", time: "16 Jul 2026, 11:15 AM" },
          { plaza: "Mumbai Expressway", lane: "FASTag Lane 1", amount: "Rs 350.00", status: "Success", time: "16 Jul 2026, 08:30 AM" }
        ],
        "HR26DQ1290": [
          { plaza: "Kherki Daula Toll", lane: "FASTag Lane 2", amount: "Rs 80.00", status: "Success", time: "16 Jul 2026, 10:05 AM" },
          { plaza: "Sohna Road Plaza", lane: "Hybrid Lane 2", amount: "Rs 60.00", status: "Success", time: "15 Jul 2026, 04:45 PM" }
        ]
      };
      
      const upperPlate = submittedPlate.toUpperCase();
      return mockHistories[upperPlate] || [];
    },
    enabled: Boolean(submittedPlate),
  });

  const historyRows = useMemo(() => history.data ?? [], [history.data]);
  const isRecordLoaded = !vehicle.error && !!vehicle.data;

  // Timeline auto-play simulator
  useEffect(() => {
    let timer: any;
    if (isPlayingTimeline && historyRows.length > 0) {
      timer = setInterval(() => {
        setTimelineIndex((prev) => (prev + 1) % historyRows.length);
      }, 1500);
    } else {
      clearInterval(timer);
    }
    return () => clearInterval(timer);
  }, [isPlayingTimeline, historyRows]);

  // Mock static values derived based on searched vehicle state
  const mockInsights = useMemo(() => {
    const isB = vehicle.data?.is_blacklisted;
    return {
      riskScore: isB ? 84 : 12,
      ownerAddress: "Sector 15, Dwarka, New Delhi, India",
      emergencyContact: "+91 9810X-XXXXX",
      vin: "MA3FDE2S4GJXXXXXX",
      chassisNum: "CH-98012-A8",
      engineNum: "ENG-2.0-FSD",
      insuranceExpiry: "Valid (Expires 14-Oct-2026)",
      fitnessExpiry: "Valid (Expires 2031)",
      permitType: "National Carriage Permit",
      pucStatus: "Passed (Co2: 0.04%)",
      anprAccuracy: "98.7%",
      linkedPlate: "HR26CL8902",
      threatLevel: isB ? "CRITICAL WATCH" : "STABLE / CLEAR",
      aiRecommendation: isB 
        ? "Corridor analysis maps a 92% correlation with cloned FASTag route patterns. Dispatch lane interception protocol at next crossing."
        : "No active anomaly triggers. Standard logging active."
    };
  }, [vehicle.data]);

  // Analytics trend data
  const analyticsData = useMemo(() => {
    const riskBase = mockInsights.riskScore;
    return [
      { name: "06:00", frequency: 1, confidence: 98.4, risk: Math.max(5, riskBase - 15) },
      { name: "09:00", frequency: 4, confidence: 99.1, risk: Math.max(5, riskBase - 8) },
      { name: "12:00", frequency: 8, confidence: 98.9, risk: Math.max(5, riskBase + 10) },
      { name: "15:00", frequency: 3, confidence: 98.5, risk: Math.max(5, riskBase - 5) },
      { name: "18:00", frequency: 12, confidence: 99.3, risk: riskBase },
      { name: "21:00", frequency: 6, confidence: 98.7, risk: Math.max(5, riskBase - 10) },
      { name: "00:00", frequency: 2, confidence: 98.2, risk: Math.max(5, riskBase - 12) },
    ];
  }, [mockInsights]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (vehicleQuery.trim()) {
      const q = vehicleQuery.trim().toUpperCase();
      setSubmittedPlate(q);
      if (!recentSearches.includes(q)) {
        setRecentSearches(prev => [q, ...prev.slice(0, 4)]);
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6 bg-[#F8FAFC] min-h-screen text-slate-800 pb-16 text-left"
    >
      
      {/* ── HEADER HUD PLATFORM CONTROLS ── */}
      <Card className="border-slate-200 bg-white p-5 shadow-sm rounded-2xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">VEHICLE SURVEILLANCE & MOVEMENTS</p>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight mt-1 flex items-center gap-2">
            Vehicle Intelligence Center
          </h1>
          <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
            Analyze vehicle identity, movement, ownership, risk posture, and travel profiles across the national monitoring network.
          </p>
        </div>

        {/* Global HUD Stats / Status */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <Badge className="bg-emerald-50 text-emerald-600 border border-emerald-100 text-[10px] font-extrabold flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" /> ANPR CLUSTER ONLINE
          </Badge>
          <Badge className="bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-extrabold">
            CONFIDENCE: {mockInsights.anprAccuracy}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSubmittedPlate("DL3CAQ5889");
              setVehicleQuery("");
            }}
            className="h-8 border-slate-200 rounded-xl hover:bg-slate-50 text-[10px] font-bold"
          >
            Reset Target
          </Button>
        </div>
      </Card>

      {/* ── SECTION 1: SEARCH & COMMAND HUB ── */}
      <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl space-y-3">
        <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-grow">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={vehicleQuery}
              onChange={(e) => setVehicleQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-24 text-[12px] font-bold border border-slate-200 rounded-xl outline-none focus:border-blue-400 bg-slate-50/50 hover:bg-slate-50 transition uppercase placeholder:normal-case placeholder:text-slate-400"
              placeholder="Enter Plate Number, FASTag ID, VIN, Chassis or Owner Name..."
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-[9px] text-slate-400 font-semibold flex items-center gap-0.5 pointer-events-none">
              Ctrl + K
            </kbd>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAdvancedFiltersOpen(!isAdvancedFiltersOpen)}
              className="h-10 rounded-xl border-slate-200 text-xs font-bold"
            >
              Filters
            </Button>
            <Button type="submit" className="h-10 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-xs gap-1">
              <Search size={13} /> Analyze Target
            </Button>
          </div>
        </form>

        {/* Advanced Filters Expandable Drawer */}
        <AnimatePresence>
          {isAdvancedFiltersOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-slate-100 pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold"
            >
              <div>
                <span className="text-[9px] text-slate-400 uppercase block mb-1">Registration State</span>
                <select className="w-full h-8 px-2 border border-slate-200 rounded-lg outline-none text-[10px] bg-white">
                  <option>All States</option>
                  <option>Delhi (DL)</option>
                  <option>Haryana (HR)</option>
                  <option>Maharashtra (MH)</option>
                </select>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase block mb-1">Vehicle Classification</span>
                <select className="w-full h-8 px-2 border border-slate-200 rounded-lg outline-none text-[10px] bg-white">
                  <option>All Types</option>
                  <option>Light Motor Vehicle (LMV)</option>
                  <option>Heavy Commercial Vehicle (HCV)</option>
                </select>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase block mb-1">Risk Severity</span>
                <select className="w-full h-8 px-2 border border-slate-200 rounded-lg outline-none text-[10px] bg-white">
                  <option>All Levels</option>
                  <option>Critical Threat</option>
                  <option>Standard Watchlist</option>
                </select>
              </div>
              <div className="flex items-end">
                <Button variant="outline" className="w-full h-8 rounded-lg text-[10px]">Clear Filters</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Targets / Recent Searches */}
        <div className="flex flex-wrap items-center gap-2 pt-1.5 text-[10px] font-bold text-slate-400">
          <span>TARGET PRESETS:</span>
          {[
            { label: "DL3CAQ5889 (Watchlist)", plate: "DL3CAQ5889" },
            { label: "MH12AB1234 (Active Case)", plate: "MH12AB1234" },
            { label: "HR26DQ1290 (Clear Target)", plate: "HR26DQ1290" }
          ].map((preset) => (
            <button
              key={preset.plate}
              onClick={() => {
                setSubmittedPlate(preset.plate);
                setVehicleQuery(preset.plate);
              }}
              className="px-2 py-0.8 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md transition"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {recentSearches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-bold text-slate-400">
            <span>RECENT SEARCHES:</span>
            {recentSearches.map((term, i) => (
              <button
                key={term + i}
                onClick={() => {
                  setSubmittedPlate(term);
                  setVehicleQuery(term);
                }}
                className="px-2 py-0.8 bg-blue-50/60 hover:bg-blue-100/60 text-blue-600 rounded-md transition uppercase"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Primary Section Split: Executive and Risk Analysis (No Plate / Loader states integrated) */}
      {!submittedPlate ? (
        <Card className="p-8 text-center text-slate-500">
          <Car className="mx-auto text-slate-400 mb-2 animate-bounce" size={32} />
          <p className="text-xs font-black uppercase tracking-wider">Awaiting Target plate analysis...</p>
        </Card>
      ) : vehicle.error ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          
          {/* LEFT 70%: Empty State & Suggestions (8 Cols) */}
          <div className="lg:col-span-8 space-y-5">
            
            {/* Premium Empty State Card */}
            <Card className="p-8 border-slate-200 bg-white shadow-sm rounded-2xl text-center space-y-6">
              {/* Line Art Illustration */}
              <div className="py-4">
                <svg className="w-48 h-32 mx-auto text-slate-300" viewBox="0 0 200 120" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M 140 40 C 140 45, 180 45, 180 40" />
                  <path d="M 140 40 C 140 35, 180 35, 180 40 C 180 55, 180 70, 180 75 C 180 80, 140 80, 140 75 Z" />
                  <path d="M 140 58 C 140 63, 180 63, 180 58" />
                  <path d="M 30 70 L 40 55 L 90 55 L 105 70 L 120 70 L 125 85 L 25 85 L 30 70 Z" />
                  <circle cx="45" cy="85" r="8" fill="#F8FAFC" />
                  <circle cx="105" cy="85" r="8" fill="#F8FAFC" />
                  <circle cx="110" cy="45" r="18" fill="#F8FAFC" stroke="#3B82F6" strokeWidth="2" />
                  <path d="M 123 58 L 138 73" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </div>

              {/* Title & Desc */}
              <div className="space-y-2">
                <h2 className="text-md font-black text-slate-900 uppercase tracking-wide">
                  No Vehicle Registry Record Found
                </h2>
                <p className="text-xs text-slate-505 max-w-lg mx-auto font-semibold leading-relaxed">
                  The query for <span className="font-mono bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded font-black">{submittedPlate}</span> did not return any matches in the target registries. 
                </p>
              </div>

              {/* Suggestions checklist */}
              <div className="max-w-md mx-auto p-4 border border-slate-100 rounded-xl bg-slate-50 text-left space-y-2.5">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Potential Causes</h4>
                <ul className="text-[11px] font-bold text-slate-600 space-y-1.5">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Vehicle plate number is not yet registered
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Typography error in queried license number
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Database synchronization latency in regional portals
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Record access level restricted by national authorities
                  </li>
                </ul>
              </div>

              {/* Recovery Actions Grid */}
              <div className="pt-2">
                <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-wider text-left mb-2.5 max-w-md mx-auto font-black">
                  Recovery Actions
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-w-md mx-auto text-[10px] font-bold">
                  <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => searchInputRef.current?.focus()}>
                    Search Again
                  </Button>
                  <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => { setSubmittedPlate("DL3CAQ5889"); setVehicleQuery("DL3CAQ5889"); }}>
                    Clear Search
                  </Button>
                  <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => setIsAdvancedFiltersOpen(true)}>
                    Advanced Search
                  </Button>
                  <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => toast("FASTag database query interface initiated.", "info")}>
                    Search by FASTag
                  </Button>
                  <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold" onClick={() => toast("VIN registration registry portal loaded.", "info")}>
                    Search by VIN
                  </Button>
                  <Button variant="outline" className="h-8 rounded-xl border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-red-500 hover:bg-red-50" onClick={() => toast("Missing vehicle report compilation initiated.", "success")}>
                    Report Missing
                  </Button>
                </div>
              </div>

              {/* Clickable Smart Suggestions "Did you mean" */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10.5px] font-bold">
                <div className="flex items-center gap-1 text-slate-505">
                  <Sparkles size={11} className="text-blue-500" />
                  <span>Did you mean:</span>
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  {["DL3CAQ5889", "MH12AB1234", "HR26DQ1290"].map(suggestion => (
                    <button
                      key={suggestion}
                      onClick={() => {
                        setSubmittedPlate(suggestion);
                        setVehicleQuery(suggestion);
                      }}
                      className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

            </Card>

          </div>

          {/* RIGHT 30%: AI Assistant Card & Metadata (4 Cols) */}
          <div className="lg:col-span-4 space-y-5">
            
            {/* Metadata Card */}
            <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-3.5 text-xs font-bold">
              <div>
                <h3 className="font-extrabold text-[10px] text-slate-400 uppercase tracking-wider">Search Execution Logs</h3>
                <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">Runtime telemetry database details</span>
              </div>
              <div className="space-y-2 border-t border-slate-50 pt-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-slate-505">Query Runtime</span>
                  <span className="text-slate-800">148 ms</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-550">Searched Registry</span>
                  <span className="text-slate-800">National Vehicle Registry</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-550">Status Code</span>
                  <span className="text-red-500 uppercase">No Match Found</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-550">Timestamp</span>
                  <span className="text-slate-800 font-mono text-[10px]">{new Date().toLocaleString()}</span>
                </div>
              </div>
            </Card>

            {/* AI Suggestions Card */}
            <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-3.5">
              <div>
                <h3 className="font-extrabold text-xs text-slate-850 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles size={12} className="text-blue-500" /> AI Suggestions
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold">Recommended diagnostics lookup checklist</p>
              </div>
              <ul className="space-y-2 text-[10.5px] font-bold text-slate-650">
                <li className="flex items-start gap-2">
                  <CheckCircle size={12} className="text-blue-500 shrink-0 mt-0.5" />
                  <span>Verify license plate alphanumeric sequence formatting</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={12} className="text-blue-500 shrink-0 mt-0.5" />
                  <span>Cross-reference search query using associated FASTag ID</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={12} className="text-blue-500 shrink-0 mt-0.5" />
                  <span>Verify target chassis records using VIN query index portal</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={12} className="text-blue-500 shrink-0 mt-0.5" />
                  <span>Check regional transport office databases state-by-state</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={12} className="text-blue-500 shrink-0 mt-0.5" />
                  <span>Expand search parameter queries to historical archival logs</span>
                </li>
              </ul>
            </Card>

            {/* Investigator Command Controls (placed here for empty state) */}
            <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-3">
              <div>
                <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">Investigator Command Controls</h3>
                <p className="text-[10px] text-slate-400 font-semibold">Deploy alerts, export evidence ledgers, and trigger cases</p>
              </div>

              <div className="flex flex-col gap-2 text-[10px] font-bold">
                <Button
                  variant="outline"
                  disabled={true}
                  title="Available after a valid vehicle record is loaded."
                  className="w-full h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 opacity-50 cursor-not-allowed pointer-events-none justify-start pl-3"
                >
                  <FileText size={11} /> Generate Report (PDF)
                </Button>

                <Button
                  variant="outline"
                  disabled={true}
                  title="Available after a valid vehicle record is loaded."
                  className="w-full h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 opacity-50 cursor-not-allowed pointer-events-none justify-start pl-3"
                >
                  <Route size={11} /> Export Timeline Replay
                </Button>

                <Button
                  variant="outline"
                  disabled={true}
                  title="Available after a valid vehicle record is loaded."
                  className="w-full h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 opacity-50 cursor-not-allowed pointer-events-none justify-start pl-3"
                >
                  <User size={11} /> Assign Active Officer
                </Button>

                <Button
                  variant="outline"
                  disabled={true}
                  title="Available after a valid vehicle record is loaded."
                  className="w-full h-8 rounded-xl border-slate-200 text-[10px] font-bold text-red-500 flex items-center gap-1 opacity-50 cursor-not-allowed pointer-events-none justify-start pl-3"
                >
                  <ShieldAlert size={11} /> Flag License Plate
                </Button>

                <Button
                  variant="outline"
                  disabled={true}
                  title="Available after a valid vehicle record is loaded."
                  className="w-full h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 opacity-50 cursor-not-allowed pointer-events-none justify-start pl-3"
                >
                  <Download size={11} /> Download Evidence Logs
                </Button>
              </div>
            </Card>

          </div>

        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

          {/* ── COLUMN 1: EXECUTIVE & RISK TELEMETRY (4 Cols) ── */}
          <div className="lg:col-span-4 space-y-5">
            
            {/* SECTION 2: EXECUTIVE OVERVIEW */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">Registry Credentials</h3>
                  <h2 className="text-lg font-black text-slate-900 mt-1">{vehicle.data?.plate || submittedPlate}</h2>
                </div>
                <Badge tone={vehicle.data?.is_blacklisted ? "red" : "green"} className="text-[9px] font-black uppercase">
                  {vehicle.data?.is_blacklisted ? "Flagged / Blacklisted" : "Clear State"}
                </Badge>
              </div>

              {/* Mock Vehicle Identity Visualizer */}
              <div className="h-28 border border-slate-200 rounded-xl bg-slate-50 flex items-center justify-center relative overflow-hidden group">
                <div className="absolute top-2 left-2 bg-slate-900 text-white font-black text-[7px] tracking-wider px-1.5 py-0.5 rounded uppercase flex items-center gap-1 z-10 shadow">
                  <span className="h-1 w-1 rounded-full bg-emerald-500 animate-ping" /> ANPR CORRIDOR CAMERA
                </div>
                <div className="text-center space-y-1">
                  <div className="border-[2px] border-slate-900 rounded bg-white px-2 py-0.5 font-mono text-sm font-black tracking-widest text-slate-800 inline-block shadow-sm">
                    {vehicle.data?.plate || submittedPlate}
                  </div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">{vehicle.data?.make || "MAHINDRA"} · {vehicle.data?.model || "XUV700"}</p>
                </div>
              </div>

              {/* Detailed Credentials Fields */}
              <div className="space-y-2.5 text-xs font-bold">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">Registration State</span>
                    <span className="text-slate-800">{vehicle.data?.plate?.startsWith("DL") ? "Delhi (DL)" : "Haryana (HR)"}</span>
                  </div>
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">Vehicle Type</span>
                    <span className="text-slate-800">SUV / LMV</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">Owner Status</span>
                    <span className="text-slate-800 flex items-center gap-0.5">
                      <BadgeCheck size={11} className="text-blue-500" /> VERIFIED
                    </span>
                  </div>
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">RC Registry Status</span>
                    <span className="text-emerald-600">Active</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl text-center">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">Insurance</span>
                    <span className="text-slate-700 text-[10px]">Valid</span>
                  </div>
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl text-center">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">Fitness</span>
                    <span className="text-slate-700 text-[10px]">Valid</span>
                  </div>
                  <div className="p-2 border border-slate-100 bg-slate-50/50 rounded-xl text-center">
                    <span className="text-[8px] text-slate-400 uppercase block mb-0.5">FASTag Status</span>
                    <span className="text-emerald-600 text-[10px]">Linked</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* SECTION 3: RISK INTELLIGENCE */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">Risk Profile</h3>
                  <p className="text-[10px] text-slate-400 font-semibold">AI anomaly scoring matrix</p>
                </div>
                <Badge className="bg-red-50 text-red-600 border border-red-100 text-[9px] font-black uppercase">
                  {mockInsights.threatLevel}
                </Badge>
              </div>

              <div className="flex items-center gap-4">
                <RiskDial score={mockInsights.riskScore} />
                <div className="space-y-1 text-xs font-bold">
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <span className={`h-1.5 w-1.5 rounded-full ${vehicle.data?.is_blacklisted ? "bg-red-500" : "bg-emerald-500"}`} />
                    <span>Blacklist Match: {vehicle.data?.is_blacklisted ? "Flagged" : "Clear"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>Cloned Plate Trigger: Clear</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <span className={`h-1.5 w-1.5 rounded-full ${vehicle.data?.is_blacklisted ? "bg-amber-500" : "bg-emerald-500"}`} />
                    <span>Suspicious Movement Pattern</span>
                  </div>
                </div>
              </div>

              {/* Risk Intelligence breakdown list */}
              <div className="border-t border-slate-100 pt-3 space-y-2 text-[10px] font-bold text-slate-500">
                <div className="flex justify-between">
                  <span>Criminal database match</span>
                  <span className={vehicle.data?.is_blacklisted ? "text-red-500" : "text-emerald-500"}>{vehicle.data?.is_blacklisted ? "Warning Flag" : "Clear"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tampered Plate Detection</span>
                  <span className="text-emerald-500">Clear</span>
                </div>
                <div className="flex justify-between">
                  <span>Duplicate FASTag link flag</span>
                  <span className="text-emerald-500">Clear</span>
                </div>
              </div>

              {/* AI Recommendation panel */}
              <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-[10.5px] text-blue-900 leading-relaxed font-semibold">
                <div className="flex items-center gap-1 mb-1 font-bold">
                  <ShieldAlert size={12} className="text-blue-600 animate-pulse" /> AI System Recommendation
                </div>
                {mockInsights.aiRecommendation}
              </div>
            </Card>

          </div>

          {/* ── COLUMN 2: JOURNEY TIMELINE & AI INVESTIGATION (4 Cols) ── */}
          <div className="lg:col-span-4 space-y-5">
            
            {/* SECTION 5: JOURNEY TIMELINE */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">Journey Timeline</h3>
                  <p className="text-[10px] text-slate-400 font-semibold">Cross-plaza tracking points</p>
                </div>
                
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsPlayingTimeline(!isPlayingTimeline)}
                    className="h-7 px-2.5 rounded-lg text-[9px] font-extrabold flex items-center gap-1"
                  >
                    {isPlayingTimeline ? <Clock className="h-2.5 w-2.5 animate-spin" /> : <Play className="h-2.5 w-2.5" />}
                    {isPlayingTimeline ? "PAUSE" : "PLAY TIMELINE"}
                  </Button>
                </div>
              </div>

              {/* Journey statistics summary bar */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center text-xs font-bold">
                <div>
                  <span className="text-[8px] text-slate-400 block uppercase">Distance</span>
                  <span className="text-slate-800">142 km</span>
                </div>
                <div>
                  <span className="text-[8px] text-slate-400 block uppercase">Avg Speed</span>
                  <span className="text-slate-800">72 km/h</span>
                </div>
                <div>
                  <span className="text-[8px] text-slate-400 block uppercase">Crossings</span>
                  <span className="text-blue-600">3 Plazas</span>
                </div>
              </div>

              {/* Vertical Sighting list */}
              <div className="space-y-4 relative pl-3.5 border-l border-slate-100 max-h-[290px] overflow-y-auto pr-1">
                {historyRows.length === 0 ? (
                  <div className="text-xs text-slate-400 py-6 text-center font-bold">No travel history points indexed.</div>
                ) : (
                  historyRows.map((row: any, i: number) => {
                    const isSelected = i === timelineIndex;
                    return (
                      <div
                        key={i}
                        className={`relative transition duration-200 ${isSelected ? "opacity-100" : "opacity-60"}`}
                      >
                        {/* Dot indicator */}
                        <div className={`absolute -left-[20.5px] top-1.5 h-2.5 w-2.5 rounded-full border-[2.5px] ${isSelected ? "bg-blue-600 border-blue-200 animate-ping" : "bg-slate-300 border-white"}`} />
                        <div className={`absolute -left-[20.5px] top-1.5 h-2.5 w-2.5 rounded-full border-[2.5px] ${isSelected ? "bg-blue-600 border-blue-200" : "bg-slate-300 border-white"}`} />

                        <div className={`p-2.5 rounded-xl border ${isSelected ? "border-blue-200 bg-blue-50/20" : "border-slate-100 bg-slate-50/20"} text-xs font-bold space-y-1`}>
                          <div className="flex justify-between items-center">
                            <span className="text-[#0F172A]">{row.plaza || "Ingress Plaza"}</span>
                            <span className="text-[9px] text-slate-400">{row.time?.split("T")?.[0] || row.time || "Sighting"}</span>
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                            <span>Lane: {row.lane || "-"}</span>
                            <span className="text-slate-700 font-extrabold">{row.amount || "N/A"}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>

            {/* SECTION 6: AI INVESTIGATION INSIGHTS */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4">
              <div>
                <h3 className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">AI Behavioural Analysis</h3>
                <p className="text-[10px] text-slate-400 font-semibold">Corridor correlation mapping results</p>
              </div>

              <div className="space-y-3 text-xs font-bold">
                <div className="p-2.5 border border-slate-100 bg-slate-50/40 rounded-xl space-y-1">
                  <span className="text-[9px] text-slate-400 block uppercase">CO-TRAVELER CORRELATION</span>
                  <p className="text-[#0F172A] flex items-center gap-1.5">
                    <Users size={12} className="text-blue-500" /> Correlated with <b>{mockInsights.linkedPlate}</b>
                  </p>
                  <p className="text-[9.5px] text-slate-500 font-semibold leading-normal">
                    This vehicle travels within a 3-minute window of the linked plate on 84% of plaza entries.
                  </p>
                </div>

                <div className="p-2.5 border border-slate-100 bg-slate-50/40 rounded-xl space-y-1">
                  <span className="text-[9px] text-slate-400 block uppercase">NIGHTTIME TRANSIT PROFILE</span>
                  <p className="text-[#0F172A] flex items-center gap-1.5">
                    <Clock size={12} className="text-amber-500" /> High Night Transit Index (82%)
                  </p>
                  <p className="text-[9.5px] text-slate-500 font-semibold leading-normal">
                    Pattern shows entries clustered between 01:00 and 04:00 AM, deviates from standard private usage profiles.
                  </p>
                </div>
              </div>
            </Card>

          </div>

          {/* ── COLUMN 3: LIVE SIGHTINGS & REGISTRY ARCHIVES (4 Cols) ── */}
          <div className="lg:col-span-4 space-y-5">
            
            {/* SECTION 4: LIVE DETECTIONS */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4">
              <div>
                <h3 className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">ANPR Sighting Archives</h3>
                <p className="text-[10px] text-slate-400 font-semibold">Recent camera snapshots and speeds</p>
              </div>

              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {historyRows.length === 0 ? (
                  <div className="text-xs text-slate-400 py-12 text-center font-bold">No camera events indexed.</div>
                ) : (
                  historyRows.slice(0, 3).map((row: any, index: number) => (
                    <div key={index} className="p-3 border border-slate-200 rounded-xl bg-slate-50/50 space-y-2 flex flex-col justify-between hover:border-slate-300 transition duration-200">
                      <div className="space-y-1 text-xs font-bold">
                        <div className="flex justify-between items-center text-[8px] text-slate-400 uppercase">
                          <span>Sighting #{index + 1}</span>
                          <Badge tone="blue" className="text-[7.5px] px-1 py-0.2">ANPR Verified</Badge>
                        </div>
                        <p className="text-[11px] font-black text-[#0F172A]">{row.plaza || "Ingress Plaza"}</p>
                        <p className="text-[10px] text-slate-500 font-semibold">
                          Lane: {row.lane || "Lane 2"} · Speed: <b>78 km/h</b>
                        </p>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-[9px] font-bold text-slate-400 mt-1">
                        <span>{row.time}</span>
                        <button
                          onClick={() => toast(`Opening alert evidence file for: ${submittedPlate}`, "info")}
                          className="text-blue-600 hover:underline hover:text-blue-700 font-black uppercase flex items-center gap-0.5"
                        >
                          View File <ArrowRight size={10} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* SECTION 8: RELATED RECORDS (Owner Info & Violation Ledgers) */}
            <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl space-y-4">
              <div>
                <h3 className="font-extrabold text-xs text-slate-400 uppercase tracking-wider">Owner & Registry Details</h3>
                <p className="text-[10px] text-slate-400 font-semibold">Authorized legal owner parameters</p>
              </div>

              <div className="space-y-2.5 text-xs font-bold">
                <div className="flex items-center gap-3 p-2 border border-slate-100 bg-slate-50/40 rounded-xl">
                  <div className="h-8 w-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-black">
                    RA
                  </div>
                  <div>
                    <h4 className="text-[11px] font-black text-slate-900">Rajesh Arora</h4>
                    <p className="text-[9.5px] text-slate-400 font-semibold">Registered Holder (Delhi Region)</p>
                  </div>
                </div>

                <div className="p-2.5 border border-slate-100 bg-slate-50/40 rounded-xl space-y-1.5">
                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                    <span>Address:</span>
                    <span className="text-[#0F172A] font-extrabold text-right max-w-[150px] line-clamp-1">{mockInsights.ownerAddress}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                    <span>Emergency Contact:</span>
                    <span className="text-[#0F172A] font-extrabold">{mockInsights.emergencyContact}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                    <span>VIN Number:</span>
                    <span className="text-[#0F172A] font-extrabold font-mono text-[9px]">{mockInsights.vin}</span>
                  </div>
                </div>

                {/* Violation Ledger */}
                <div className="p-2.5 border border-slate-100 bg-slate-50/40 rounded-xl space-y-1">
                  <span className="text-[9px] text-slate-400 block uppercase">VIOLATION HISTORY</span>
                  <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                    <span>Pending Challans</span>
                    <span className="text-red-500 font-black">3 Challans Active</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                    <span>Previous Cases</span>
                    <span className="text-slate-700 font-extrabold">1 Investigation Logged</span>
                  </div>
                </div>
              </div>
            </Card>

          </div>

        </div>
      )}

      {/* ── SECTION 7: TRAVEL FREQUENCY & TIME SERIES TRENDS ── */}
      {submittedPlate && !vehicle.error && (
        <Card className="p-5 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
          <div>
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp size={13} className="text-blue-500" /> Travel Frequency & Risk Time Series
            </h3>
            <p className="text-[10px] text-slate-400 font-semibold">Hourly visit metrics and detection confidence intervals</p>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analyticsData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorFreq" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.12}/>
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', borderColor: '#e5e7eb', fontSize: '10px', fontWeight: 'bold' }}
                />
                <Legend verticalAlign="top" align="right" height={24} iconType="circle" iconSize={6} wrapperStyle={{ fontSize: '9px', fontWeight: 'bold' }} />
                <Area type="monotone" dataKey="frequency" stroke="#2563EB" strokeWidth={1.5} fillOpacity={1} fill="url(#colorFreq)" name="Visits Logged" />
                <Area type="monotone" dataKey="risk" stroke="#EF4444" strokeWidth={1.5} fillOpacity={1} fill="url(#colorRisk)" name="Threat Index %" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* ── SECTION 9: INVESTIGATOR QUICK ACTIONS ── */}
      <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-3">
        <div>
          <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">Investigator Command Controls</h3>
          <p className="text-[10px] text-slate-400 font-semibold">Deploy alerts, export evidence ledgers, and trigger cases</p>
        </div>

        <div className="flex flex-wrap gap-2.5 text-[10px] font-bold">
          <Button
            variant="outline"
            disabled={!isRecordLoaded}
            title={!isRecordLoaded ? "Available after a valid vehicle record is loaded." : undefined}
            onClick={() => toast("Investigation report PDF compilation initiated.", "success")}
            className={`h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 ${
              !isRecordLoaded ? "opacity-50 cursor-not-allowed pointer-events-none" : "hover:bg-slate-50"
            }`}
          >
            <FileText size={11} /> Generate Report (PDF)
          </Button>

          <Button
            variant="outline"
            disabled={!isRecordLoaded}
            title={!isRecordLoaded ? "Available after a valid vehicle record is loaded." : undefined}
            onClick={() => toast("Timeline replay export finalized.", "success")}
            className={`h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 ${
              !isRecordLoaded ? "opacity-50 cursor-not-allowed pointer-events-none" : "hover:bg-slate-50"
            }`}
          >
            <Route size={11} /> Export Timeline Replay
          </Button>

          <Button
            variant="outline"
            disabled={!isRecordLoaded}
            title={!isRecordLoaded ? "Available after a valid vehicle record is loaded." : undefined}
            onClick={() => toast("Officer assigned to target corridor surveillance.", "success")}
            className={`h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 ${
              !isRecordLoaded ? "opacity-50 cursor-not-allowed pointer-events-none" : "hover:bg-slate-50"
            }`}
          >
            <User size={11} /> Assign Active Officer
          </Button>

          <Button
            variant="outline"
            disabled={!isRecordLoaded}
            title={!isRecordLoaded ? "Available after a valid vehicle record is loaded." : undefined}
            onClick={() => toast("Toll lane plate block notification broadcasted.", "warning")}
            className={`h-8 rounded-xl border-slate-200 text-[10px] font-bold text-red-500 flex items-center gap-1 ${
              !isRecordLoaded ? "opacity-50 cursor-not-allowed pointer-events-none" : "hover:bg-red-50/50 hover:text-red-600"
            }`}
          >
            <ShieldAlert size={11} /> Flag License Plate
          </Button>

          <Button
            variant="outline"
            disabled={!isRecordLoaded}
            title={!isRecordLoaded ? "Available after a valid vehicle record is loaded." : undefined}
            onClick={() => toast("Evidence files downloaded successfully.", "success")}
            className={`h-8 rounded-xl border-slate-200 text-[10px] font-bold flex items-center gap-1 ${
              !isRecordLoaded ? "opacity-50 cursor-not-allowed pointer-events-none" : "hover:bg-slate-50"
            }`}
          >
            <Download size={11} /> Download Evidence Logs
          </Button>
        </div>
      </Card>

      {/* ── SECTION 10: REAL-TIME ACTIVITY FEED ── */}
      <Card className="p-4 border-slate-200 bg-white shadow-sm rounded-2xl text-left space-y-4">
        <div>
          <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Terminal size={13} className="text-blue-500 animate-pulse" /> Live Operational Activity Feed
          </h3>
          <p className="text-[10px] text-slate-400 font-semibold">Real-time investigator logs and camera feeds status</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-[10px] font-bold">
          <div className="p-2.5 border border-slate-100 bg-slate-50/50 rounded-xl space-y-1">
            <span className="text-[8px] text-blue-500 block uppercase">DETECTION INDEXED</span>
            <p className="text-[#0F172A]">Plate {submittedPlate} captured at plaza lane 2</p>
            <span className="text-[8px] text-slate-400 block font-semibold">3 minutes ago · Delhi North Express</span>
          </div>
          <div className="p-2.5 border border-slate-100 bg-slate-50/50 rounded-xl space-y-1">
            <span className="text-[8px] text-amber-500 block uppercase">INVESTIGATION LOGGED</span>
            <p className="text-[#0F172A]">Officer Kumar accessed case #CAS-8902</p>
            <span className="text-[8px] text-slate-400 block font-semibold">12 minutes ago · Sector 4 Control</span>
          </div>
          <div className="p-2.5 border border-slate-100 bg-slate-50/50 rounded-xl space-y-1">
            <span className="text-[8px] text-emerald-500 block uppercase">SYSTEM AUDIT</span>
            <p className="text-[#0F172A]">PostgreSQL target record replication synchronized</p>
            <span className="text-[8px] text-slate-400 block font-semibold">Just now · Master Node Cluster</span>
          </div>
        </div>
      </Card>

      {/* ── SECTION 11: SYSTEM INSIGHTS & FLEET DIAGNOSTICS ── */}
      <Card className="p-4 border-slate-200 bg-slate-50 p-4 border border-slate-100 rounded-2xl text-left">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-xs font-bold">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <Wifi size={13} />
            </div>
            <div>
              <span className="text-[8px] text-slate-400 uppercase block leading-none">ANPR FLEET</span>
              <span className="text-[#0F172A] mt-0.5 block">94.8% Online</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <Database size={13} />
            </div>
            <div>
              <span className="text-[8px] text-slate-400 uppercase block leading-none">DB STATUS</span>
              <span className="text-emerald-600 mt-0.5 block">Healthy (8ms)</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <CheckCircle size={13} />
            </div>
            <div>
              <span className="text-[8px] text-slate-400 uppercase block leading-none">ANPR ACCURACY</span>
              <span className="text-[#0F172A] mt-0.5 block">98.4%</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <Activity size={13} />
            </div>
            <div>
              <span className="text-[8px] text-slate-400 uppercase block leading-none">DETECTION RATE</span>
              <span className="text-[#0F172A] mt-0.5 block">240 cap/min</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <Clock size={13} />
            </div>
            <div>
              <span className="text-[8px] text-slate-400 uppercase block leading-none">ANPR SPEED</span>
              <span className="text-[#0F172A] mt-0.5 block">42ms latency</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <RefreshCw size={13} className="animate-spin text-blue-500" />
            </div>
            <div>
              <span className="text-[8px] text-slate-400 uppercase block leading-none">LAST SYNC</span>
              <span className="text-[#0F172A] mt-0.5 block">Just now</span>
            </div>
          </div>
        </div>
      </Card>

    </motion.div>
  );
}
