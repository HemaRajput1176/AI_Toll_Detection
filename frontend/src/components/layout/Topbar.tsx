import { Bell, ChevronLeft, ChevronRight, Mic, Search, Settings2 } from "lucide-react";
import type { ReactNode, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { navItems } from "../../routes/routes";
import { fetchNotifications, fetchSearchSuggestions, saveSearchHistory, fetchUnreadNotificationsCount } from "../../services/api";
import type { SearchSuggestion } from "../../types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NotificationCenter } from "../notifications/NotificationCenter";
import { useAuth } from "../../auth/AuthContext";
import { cn } from "../ui/utils";

type TopbarProps = {
  collapsed: boolean;
  onToggleCollapse: () => void;
  children?: ReactNode;
};

// ── Live Clock ────────────────────────────────────────────────────────────────

function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const dateStr = now.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
  return (
    <div className="hidden flex-col items-end leading-none lg:flex">
      <span
        style={{
          fontSize: "12.5px",
          fontWeight: 700,
          color: "#0F172A",
          fontVariantNumeric: "tabular-nums",
          letterSpacing: "0.01em",
          lineHeight: 1.3,
        }}
      >
        {timeStr}
      </span>
      <span style={{ fontSize: "10px", color: "#94A3B8", marginTop: "2px", letterSpacing: "0.02em" }}>
        {dateStr}
      </span>
    </div>
  );
}

// ── Divider ───────────────────────────────────────────────────────────────────

function VDivider() {
  return <div style={{ width: "1px", height: "24px", background: "#E2E8F0", flexShrink: 0 }} />;
}

// ── Page meta maps ────────────────────────────────────────────────────────────

const pagePlaceholders: Record<string, string> = {
  "/": "Search by Vehicle / FASTag / Plate No.",
  "/live-monitoring": "Search by Vehicle / FASTag / Plate No.",
  "/fraud-detection": "Search by Vehicle / FASTag / Alert ID",
  "/vehicle-intelligence": "Search by Vehicle / FASTag / Plate No. / VIN",
  "/maps-analytics": "Search by Vehicle / FASTag / Plate No. / Plaza",
  "/investigation": "Search by Case ID / Vehicle / FASTag / Plate No.",
  "/alerts": "Search by Vehicle / FASTag / Plate No. / Alert ID",
  "/system-health": "Search platform health metrics...",
  "/reports": "Search by Report / Date / Category",
  "/settings": "Search by setting or preference key...",
};

const subtitles: Record<string, string> = {
  "/": "AI-powered toll fraud analytics",
  "/live-monitoring": "Real-time toll plaza monitoring",
  "/fraud-detection": "AI-powered fraud detection",
  "/vehicle-intelligence": "Vehicle profiling & risk assessment",
  "/maps-analytics": "Geospatial insights & advanced analytics",
  "/investigation": "Case management & investigation",
  "/alerts": "Real-time alert monitoring",
  "/system-health": "Backend service & server health",
  "/reports": "Generate, view & export reports",
  "/settings": "Platform preferences & configuration",
};

// ── Topbar Component ──────────────────────────────────────────────────────────

export function Topbar({ collapsed, onToggleCollapse, children }: TopbarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const navItem = navItems.find((item) => item.path === pathname);
  const title = navItem?.title ?? "Executive Dashboard";
  const placeholder = pagePlaceholders[pathname] ?? "Search cameras, lanes, vehicles...";

  const [searchText, setSearchText] = useState("");
  const [debouncedText, setDebouncedText] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [voiceActive, setVoiceActive] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [badgeBump, setBadgeBump] = useState(false);
  const [criticalPulse, setCriticalPulse] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const queryClient = useQueryClient();
  const { data: unreadResp } = useQuery({
    queryKey: ["notifications", "unread_count"],
    queryFn: fetchUnreadNotificationsCount,
    staleTime: 1000 * 10,
  });
  const { data: notificationPreview = [] } = useQuery({
    queryKey: ["notifications", "preview"],
    queryFn: () => fetchNotifications(25, 0),
    staleTime: 1000 * 15,
  });
  const unread = (unreadResp as { unread?: number } | undefined)?.unread ?? 0;

  useEffect(() => {
    const previous = Number(window.localStorage.getItem("topbar-unread-count") ?? "0");
    if (unread > previous) {
      setBadgeBump(true);
      window.setTimeout(() => setBadgeBump(false), 700);
    }
    setCriticalPulse(
      notificationPreview.some(
        (item) =>
          item.status === "unread" &&
          (String(item.priority ?? "").toLowerCase().includes("critical") || String(item.category ?? "").toLowerCase().includes("security")),
      ),
    );
    window.localStorage.setItem("topbar-unread-count", String(unread));
  }, [unread, notificationPreview]);

  const avatarInitials = (user?.username ?? "A")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // Load recent searches
  useEffect(() => {
    const saved = window.localStorage.getItem("search-history");
    if (saved) setRecentSearches(JSON.parse(saved));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        inputRef.current?.focus();
      }
      if (event.key === "/" && document.activeElement !== inputRef.current) {
        event.preventDefault();
        setOpen(true);
        inputRef.current?.focus();
      }
      if (event.key === "Escape") {
        setOpen(false);
        setActiveIndex(-1);
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  // Debounce search
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedText(searchText.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchText]);

  // Fetch suggestions
  useEffect(() => {
    if (!debouncedText) {
      setSuggestions([]);
      return;
    }
    let canceled = false;
    fetchSearchSuggestions(debouncedText)
      .then((data) => {
        if (!canceled) {
          setSuggestions(data);
          setOpen(true);
          setActiveIndex(-1);
        }
      })
      .catch(() => {
        if (!canceled) setSuggestions([]);
      });
    return () => {
      canceled = true;
    };
  }, [debouncedText]);

  // Click outside to close search
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!searchRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
      if (!profileRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const saveRecentSearch = (query: string) => {
    setRecentSearches((current) => {
      const updated = [query, ...current.filter((item) => item !== query)].slice(0, 10);
      window.localStorage.setItem("search-history", JSON.stringify(updated));
      return updated;
    });
  };

  const performSearch = async (query: string) => {
    const normalized = query.trim();
    if (!normalized) return;
    setSearchText(normalized);
    setOpen(false);
    setActiveIndex(-1);
    saveRecentSearch(normalized);
    try {
      await saveSearchHistory(normalized);
    } catch {
      // ignore
    }
    navigate(`/search?q=${encodeURIComponent(normalized)}`);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, suggestions.length - 1));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        performSearch(suggestions[activeIndex].value);
      } else {
        performSearch(searchText);
      }
    }
  };

  const startVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setVoiceActive(true);
    recognition.onerror = () => setVoiceActive(false);
    recognition.onend = () => setVoiceActive(false);
    recognition.onresult = (event: any) => {
      const text = event.results?.[0]?.[0]?.transcript;
      if (text) {
        setSearchText(text);
        performSearch(text);
      }
    };
    recognition.start();
  };

  const hasSuggestions = open && (suggestions.length > 0 || recentSearches.length > 0);

  return (
    <>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          height: "64px",
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(18px)",
          borderBottom: "1px solid rgba(226,232,240,0.8)",
          boxShadow: "0 4px 24px rgba(15,23,42,0.05)",
          display: "flex",
          alignItems: "center",
          padding: "0 20px",
          gap: "0",
          fontFamily: "'Inter','Segoe UI',system-ui,sans-serif",
        }}
      >
        {/* ── Mobile hamburger (slot) ── */}
        {children}

        {/* ── Collapse toggle ── */}
        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          onClick={onToggleCollapse}
          aria-label="Toggle sidebar"
          className="hidden lg:flex"
          style={{
            width: "34px",
            height: "34px",
            borderRadius: "9px",
            border: "1px solid #E2E8F0",
            background: "#F8FAFC",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#64748B",
            flexShrink: 0,
            transition: "all 0.18s ease",
            marginRight: "14px",
          }}
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </motion.button>

        {/* ── Page title ── */}
        <div className="hidden min-w-0 shrink-0 lg:block" style={{ marginRight: "20px" }}>
          <h1
            style={{
              fontSize: "14px",
              fontWeight: 700,
              color: "#0F172A",
              lineHeight: 1.25,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: "200px",
            }}
          >
            {title}
          </h1>
          <p
            style={{
              fontSize: "10.5px",
              color: "#94A3B8",
              marginTop: "1px",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: "200px",
            }}
          >
            {subtitles[pathname] ?? ""}
          </p>
        </div>

        {/* ── Search bar (centered) ── */}
        <div
          ref={searchRef}
          style={{
            position: "relative",
            width: "420px",
            maxWidth: "420px",
            flexShrink: 0,
            margin: "0 auto",
          }}
          className="hidden md:block"
        >
          <div
            style={{
              display: "flex",
              height: "40px",
              alignItems: "center",
              gap: "8px",
              borderRadius: "12px",
              border: searchFocused ? "1.5px solid #93C5FD" : "1.5px solid #E2E8F0",
              boxShadow: searchFocused ? "0 0 0 3px rgba(59,130,246,0.1)" : "none",
              background: searchFocused ? "#FFFFFF" : "#F8FAFC",
              padding: "0 12px",
              transition: "all 0.2s ease",
            }}
          >
            <Search size={15} style={{ color: "#94A3B8", flexShrink: 0 }} />
            <input
              ref={inputRef}
              style={{
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                fontSize: "13px",
                color: "#1E293B",
                fontFamily: "inherit",
              }}
              placeholder={placeholder}
              value={searchText}
              onFocus={() => { setOpen(true); setSearchFocused(true); }}
              onBlur={() => setSearchFocused(false)}
              onChange={(event) => setSearchText(event.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Global search"
            />
            {/* Voice */}
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={startVoiceSearch}
              title="Voice search"
              style={{
                background: voiceActive ? "#DBEAFE" : "none",
                border: "none",
                cursor: "pointer",
                color: voiceActive ? "#3B82F6" : "#94A3B8",
                display: "flex",
                padding: "3px",
                borderRadius: "6px",
                transition: "all 0.15s ease",
              }}
            >
              <Mic size={14} />
            </motion.button>
            {/* Ctrl+K badge */}
            <span
              style={{
                fontSize: "10px",
                fontWeight: 600,
                color: "#94A3B8",
                background: "#F1F5F9",
                border: "1px solid #E2E8F0",
                borderRadius: "5px",
                padding: "1px 5px",
                whiteSpace: "nowrap",
                letterSpacing: "0.02em",
                flexShrink: 0,
              }}
            >
              ⌘K
            </span>
          </div>

          {/* Suggestions dropdown */}
          <AnimatePresence>
            {hasSuggestions && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  zIndex: 50,
                  marginTop: "6px",
                  maxHeight: "310px",
                  overflowY: "auto",
                  borderRadius: "14px",
                  border: "1px solid #E2E8F0",
                  background: "#FFFFFF",
                  boxShadow: "0 20px 60px rgba(15,23,42,0.12)",
                }}
              >
                <div style={{ padding: "8px" }}>
                  {suggestions.length > 0 ? (
                    suggestions.map((item, index) => (
                      <button
                        key={`${item.type}-${item.value}-${index}`}
                        style={{
                          display: "flex",
                          width: "100%",
                          alignItems: "center",
                          gap: "10px",
                          padding: "8px 10px",
                          borderRadius: "10px",
                          border: "none",
                          cursor: "pointer",
                          background: index === activeIndex ? "#F1F5F9" : "transparent",
                          textAlign: "left",
                          fontFamily: "inherit",
                          transition: "background 0.12s ease",
                        }}
                        onMouseDown={() => performSearch(item.value)}
                        onMouseEnter={() => setActiveIndex(index)}
                      >
                        <span style={{ fontSize: "18px", flexShrink: 0 }}>{item.icon}</span>
                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.label}
                          </p>
                          <p style={{ fontSize: "11px", color: "#64748B", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.subtitle || item.type}
                          </p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div style={{ padding: "12px 10px", fontSize: "13px", color: "#64748B" }}>
                      No live suggestions. Try a vehicle number, FASTag, or transaction ID.
                    </div>
                  )}
                </div>

                {recentSearches.length > 0 && (
                  <div style={{ borderTop: "1px solid #F1F5F9", padding: "8px 10px 10px" }}>
                    <p style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: "6px" }}>
                      Recent searches
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {recentSearches.map((query) => (
                        <button
                          key={query}
                          style={{
                            borderRadius: "20px",
                            border: "1px solid #E2E8F0",
                            background: "#F8FAFC",
                            padding: "3px 10px",
                            fontSize: "11.5px",
                            color: "#334155",
                            cursor: "pointer",
                            fontFamily: "inherit",
                            transition: "all 0.12s ease",
                          }}
                          onMouseDown={() => performSearch(query)}
                        >
                          {query}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Right Actions Group ── */}
        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexShrink: 0,
          }}
        >
          {/* Settings quick action */}
          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            title="Settings"
            onClick={() => navigate("/settings")}
            style={iconBtnStyle}
            className="hidden sm:flex"
          >
            <Settings2 size={15} />
          </motion.button>

          <VDivider />

          {/* Live status pill */}
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              height: "30px",
              padding: "0 10px",
              borderRadius: "20px",
              border: "1px solid rgba(34,197,94,0.2)",
              background: "rgba(34,197,94,0.07)",
              fontSize: "11px",
              fontWeight: 600,
              color: "#16A34A",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
            className="hidden sm:flex"
          >
            <span
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                background: "#22C55E",
                display: "inline-block",
                flexShrink: 0,
                animation: "topbar-pulse 2s ease-in-out infinite",
              }}
            />
            Live
          </span>

          <VDivider />

          {/* Live clock */}
          <LiveClock />

          <VDivider />

          {/* Notifications */}
          <div style={{ position: "relative" }}>
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              aria-label="Notifications"
              onClick={() => {
                setDrawerOpen((s) => !s);
                queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
              }}
              style={iconBtnStyle}
            >
              <motion.span animate={badgeBump ? { scale: [1, 1.25, 1] } : { scale: 1 }} transition={{ duration: 0.55 }}>
                <Bell size={15} />
              </motion.span>
            </motion.button>
            {unread > 0 && (
              <motion.span
                initial={false}
                animate={criticalPulse ? { scale: [1, 1.12, 1], boxShadow: ["0 0 0 0 rgba(239,68,68,0.0)", "0 0 0 6px rgba(239,68,68,0.08)", "0 0 0 0 rgba(239,68,68,0.0)"] } : { scale: 1 }}
                transition={criticalPulse ? { duration: 1.8, repeat: Infinity, repeatDelay: 0.7 } : { duration: 0.2 }}
                style={{
                  position: "absolute",
                  top: "-3px",
                  right: "-3px",
                  minWidth: "16px",
                  height: "16px",
                  borderRadius: "10px",
                  background: "#EF4444",
                  color: "#fff",
                  fontSize: "9px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "0 3px",
                  border: "2px solid #fff",
                }}
              >
                {unread}
              </motion.span>
            )}
          </div>
          <NotificationCenter open={drawerOpen} onClose={() => setDrawerOpen(false)} />

          {/* Profile */}
          <div style={{ position: "relative" }} ref={profileRef}>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setProfileOpen((v) => !v)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "4px 6px",
                borderRadius: "10px",
                transition: "background 0.15s ease",
              }}
              className="topbar-profile-btn"
            >
              {/* Avatar circle */}
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#fff",
                  flexShrink: 0,
                  boxShadow: "0 2px 8px rgba(37,99,235,0.25)",
                }}
              >
                {avatarInitials}
              </div>
              {/* Name + role */}
              <div className="hidden xl:flex" style={{ flexDirection: "column", alignItems: "flex-start", lineHeight: 1 }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#0F172A", whiteSpace: "nowrap" }}>
                  {user?.username ?? "Admin"}
                </span>
                <span style={{ fontSize: "10px", color: "#22C55E", marginTop: "2px", fontWeight: 500 }}>
                  Online
                </span>
              </div>
            </motion.button>

            {/* Profile Dropdown */}
            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -6 }}
                  transition={{ duration: 0.15 }}
                  style={{
                    position: "absolute",
                    top: "calc(100% + 8px)",
                    right: 0,
                    zIndex: 100,
                    width: "200px",
                    background: "#FFFFFF",
                    borderRadius: "14px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 20px 50px rgba(15,23,42,0.12)",
                    overflow: "hidden",
                  }}
                >
                  <div style={{ padding: "12px 14px", borderBottom: "1px solid #F1F5F9" }}>
                    <p style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A" }}>
                      {user?.username ?? "Administrator"}
                    </p>
                    <p style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
                      {user?.is_super_admin ? "Super Administrator" : "Administrator"}
                    </p>
                  </div>
                  {[
                    { label: "Profile Settings", path: "/settings" },
                    { label: "Admin Security", path: "/admin/security" },
                  ].map((item) => (
                    <button
                      key={item.path}
                      onClick={() => { navigate(item.path); setProfileOpen(false); }}
                      style={{
                        display: "block",
                        width: "100%",
                        padding: "9px 14px",
                        textAlign: "left",
                        background: "none",
                        border: "none",
                        fontSize: "13px",
                        color: "#334155",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        transition: "background 0.12s ease",
                      }}
                      className="topbar-dropdown-item"
                    >
                      {item.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ── Topbar global styles ── */}
      <style>{`
        @keyframes topbar-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.55; transform: scale(0.85); }
        }
        .topbar-profile-btn:hover {
          background: #F8FAFC !important;
        }
        .topbar-dropdown-item:hover {
          background: #F8FAFC !important;
          color: #0F172A !important;
        }
      `}</style>
    </>
  );
}

// ── Shared icon button style ───────────────────────────────────────────────────

const iconBtnStyle: React.CSSProperties = {
  width: "36px",
  height: "36px",
  borderRadius: "9px",
  border: "1px solid #E2E8F0",
  background: "#F8FAFC",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  color: "#475569",
  flexShrink: 0,
  transition: "all 0.15s ease",
};
