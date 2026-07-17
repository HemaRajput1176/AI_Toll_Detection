import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Activity,
  Video,
  FileText,
  Radar,
  BrainCircuit,
  ListChecks,
  Car,
  Map,
  Building2,
  Rows3,
  SearchCode,
  BellDot,
  HeartPulse,
  ClipboardList,
  SlidersHorizontal,
  ShieldCheck,
  X,
  PlusCircle,
  ShieldAlert,
  Sliders,
  Search,
  FolderPlus,
  Upload,
  Download,
  MapPin,
  Eye,
  Play,
  ChevronLeft,
  ChevronRight,
  Zap,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import { useAlertsQuickActions, type QuickActionId } from "../../context/AlertsQuickActionsContext";
import { cn } from "../ui/utils";
import { Button } from "../ui/Button";

// ── Types ──────────────────────────────────────────────────────────────────────

type SidebarProps = {
  collapsed: boolean;
  mobileOpen: boolean;
  onClose: () => void;
  onToggleCollapse?: () => void;
};

type NavItemDef = {
  title: string;
  path: string;
  icon: React.ElementType;
  badge?: string | number;
};

type NavGroup = {
  label: string;
  items: NavItemDef[];
};

// ── Navigation Groups ─────────────────────────────────────────────────────────

const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Executive Dashboard", path: "/", icon: LayoutDashboard },
    ],
  },
  {
    label: "Surveillance",
    items: [
      { title: "Live Monitoring", path: "/live-monitoring", icon: Activity },
      { title: "Camera Config", path: "/camera-configuration", icon: Video },
      { title: "Event History", path: "/camera-events", icon: FileText },
    ],
  },
  {
    label: "Detection",
    items: [
      { title: "Fraud Detection", path: "/fraud-detection", icon: Radar },
      { title: "AI Operations", path: "/ai-dashboard", icon: BrainCircuit },
      { title: "Fraud Rules", path: "/ai-rules", icon: ListChecks },
      { title: "Investigation", path: "/investigation", icon: SearchCode },
    ],
  },
  {
    label: "Analytics",
    items: [
      { title: "Vehicle Intelligence", path: "/vehicle-intelligence", icon: Car },
      { title: "Maps & Analytics", path: "/maps-analytics", icon: Map },
      { title: "Plaza Management", path: "/plazas", icon: Building2 },
      { title: "Lane Management", path: "/lanes", icon: Rows3 },
      { title: "Reports", path: "/reports", icon: ClipboardList },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Alerts", path: "/alerts", icon: BellDot },
      { title: "System Health", path: "/system-health", icon: HeartPulse },
      { title: "Settings", path: "/settings", icon: SlidersHorizontal },
      { title: "Admin Security", path: "/admin/security", icon: ShieldCheck },
    ],
  },
];

// ── Quick Actions map ─────────────────────────────────────────────────────────

function getQuickActions(pathname: string) {
  if (pathname === "/alerts") {
    return [
      { label: "Create Alert Rule", icon: PlusCircle, action: "create-rule" as QuickActionId },
      { label: "Escalation Matrix", icon: ShieldAlert, action: "escalation-matrix" as QuickActionId },
      { label: "Notification Settings", icon: Sliders, action: "notification-settings" as QuickActionId },
      { label: "Export Alert Report", icon: FileText, action: "export-report" as QuickActionId },
    ];
  }
  if (pathname === "/system-health" || pathname === "/governance") {
    return [
      { label: "Health Report (PDF)", icon: FileText, action: "health-report" },
      { label: "System Diagnostics", icon: ShieldCheck, action: "diagnostics" },
      { label: "View All Logs", icon: FileText, action: "live-logs" },
      { label: "Maintenance Mode", icon: SlidersHorizontal, action: "maintenance" },
    ];
  }
  if (pathname === "/investigation") {
    return [
      { label: "Create New Case", icon: FolderPlus },
      { label: "Search Vehicle", icon: Search },
      { label: "Upload Evidence", icon: Upload },
      { label: "Export Report", icon: Download },
    ];
  }
  if (pathname === "/vehicle-intelligence") {
    return [
      { label: "Search Vehicle", icon: Search },
      { label: "Add to Watchlist", icon: ShieldAlert },
      { label: "Generate Report", icon: FileText },
      { label: "View Full History", icon: Eye },
    ];
  }
  if (pathname === "/maps-analytics") {
    return [
      { label: "Search Vehicle", icon: Search },
      { label: "Track Route", icon: MapPin },
      { label: "Compare Plazas", icon: Sliders },
      { label: "Heatmap View", icon: Eye },
      { label: "Export Analytics", icon: Download },
    ];
  }
  if (pathname === "/live-monitoring") {
    return [
      { label: "Open Barrier (Lane 4)", icon: Play },
      { label: "Search Vehicle", icon: Search },
      { label: "Export Logs", icon: Download },
      { label: "Generate Report", icon: FileText },
    ];
  }
  return null;
}

// ── Sidebar Component ─────────────────────────────────────────────────────────

export function Sidebar({ collapsed, mobileOpen, onClose, onToggleCollapse }: SidebarProps) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const alertsActions = useAlertsQuickActionsSafe();
  const quickActions = getQuickActions(location.pathname);

  const avatarInitials = (user?.username ?? "A")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const EXPANDED_W = 248;
  const COLLAPSED_W = 72;

  return (
    <>
      {/* ── Sidebar ── */}
      <aside
        style={{
          fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
          width: collapsed ? `${COLLAPSED_W}px` : `${EXPANDED_W}px`,
          background: "linear-gradient(180deg, #0C1628 0%, #091220 100%)",
          borderRight: "1px solid rgba(255,255,255,0.05)",
          display: "flex",
          flexDirection: "column",
          transition: "width 0.25s cubic-bezier(0.4,0,0.2,1)",
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-40 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* ── Brand Header ── */}
        <div
          style={{
            height: "64px",
            padding: collapsed ? "0" : "0 16px",
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            justifyContent: collapsed ? "center" : "flex-start",
            flexShrink: 0,
          }}
        >
          {/* Logo mark */}
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "9px",
              background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: "0 0 16px rgba(37,99,235,0.4)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>

          {/* Brand text */}
          {!collapsed && (
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: "12.5px", fontWeight: 700, color: "#F1F5F9", lineHeight: 1.2, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>
                AI Toll Fraud
              </p>
              <p style={{ fontSize: "9.5px", color: "#3B82F6", marginTop: "2px", letterSpacing: "0.08em", fontWeight: 600, textTransform: "uppercase" }}>
                Detection System
              </p>
            </div>
          )}

          {/* Mobile close */}
          <button
            className="ml-auto lg:hidden"
            onClick={onClose}
            aria-label="Close navigation"
            style={{
              background: "none",
              border: "none",
              color: "#475569",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: "4px",
              borderRadius: "6px",
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* ── Navigation ── */}
        <nav
          style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "8px 0" }}
          className="sidebar-scroll"
        >
          {navGroups.map((group) => (
            <div key={group.label} style={{ marginBottom: "2px" }}>
              {/* Section label */}
              {!collapsed && (
                <p
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#334155",
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    padding: "10px 16px 4px",
                  }}
                >
                  {group.label}
                </p>
              )}
              {collapsed && (
                <div
                  style={{
                    height: "1px",
                    background: "rgba(255,255,255,0.04)",
                    margin: "6px 14px",
                  }}
                />
              )}

              {/* Nav items */}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  title={collapsed ? item.title : undefined}
                  className="sidebar-nav-item"
                  style={({ isActive }) => ({
                    display: "flex",
                    alignItems: "center",
                    gap: collapsed ? 0 : "10px",
                    justifyContent: collapsed ? "center" : "flex-start",
                    padding: collapsed ? "10px 0" : "9px 12px",
                    margin: "1px 6px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontSize: "13px",
                    fontWeight: isActive ? 600 : 440,
                    color: isActive ? "#F1F5F9" : "#64748B",
                    background: isActive
                      ? "linear-gradient(90deg, rgba(37,99,235,0.28) 0%, rgba(37,99,235,0.09) 100%)"
                      : "transparent",
                    boxShadow: isActive ? "0 2px 10px rgba(37,99,235,0.18), inset 0 0 0 1px rgba(37,99,235,0.2)" : "none",
                    transition: "all 0.22s cubic-bezier(0.4,0,0.2,1)",
                    position: "relative",
                    whiteSpace: "nowrap",
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        size={17}
                        style={{
                          flexShrink: 0,
                          color: isActive ? "#60A5FA" : "#475569",
                          transition: "color 0.2s ease",
                        }}
                      />
                      {!collapsed && (
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", fontSize: "13px" }}>
                          {item.title}
                        </span>
                      )}
                      {!collapsed && item.badge && (
                        <span
                          style={{
                            marginLeft: "auto",
                            background: "#EF4444",
                            color: "#fff",
                            fontSize: "9px",
                            fontWeight: 700,
                            borderRadius: "10px",
                            padding: "1px 6px",
                            lineHeight: "15px",
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}

          {/* ── Quick Actions ── */}
          {!collapsed && quickActions && quickActions.length > 0 && (
            <div
              style={{
                margin: "8px 6px 0",
                borderRadius: "10px",
                border: "1px solid rgba(255,255,255,0.05)",
                background: "rgba(255,255,255,0.015)",
                padding: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
                <Zap size={10} style={{ color: "#F59E0B" }} />
                <p
                  style={{
                    fontSize: "9.5px",
                    fontWeight: 700,
                    color: "#475569",
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                  }}
                >
                  Quick Actions
                </p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                {quickActions.map((action, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      if ("action" in action && action.action) {
                        if (location.pathname === "/alerts" && alertsActions) {
                          alertsActions.openAction(action.action as any);
                        } else {
                          window.dispatchEvent(new CustomEvent("trigger-quick-action", {
                            detail: { actionName: action.action }
                          }));
                        }
                      }
                      onClose();
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "7px",
                      padding: "6px 8px",
                      borderRadius: "7px",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      width: "100%",
                      textAlign: "left",
                      fontSize: "11.5px",
                      color: "#4E6080",
                      transition: "all 0.15s ease",
                      fontFamily: "inherit",
                    }}
                    className="sidebar-qa-btn"
                  >
                    <action.icon size={12} style={{ flexShrink: 0, color: "#3D5068" }} />
                    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {action.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* ── Collapse Toggle ── */}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: collapsed ? "center" : "flex-start",
              margin: "0 6px 4px",
              padding: collapsed ? "8px 0" : "8px 12px",
              borderRadius: "9px",
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "#334155",
              transition: "all 0.18s ease",
              fontFamily: "inherit",
              gap: "8px",
              width: "calc(100% - 12px)",
            }}
            className="sidebar-collapse-btn"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={15} /> : (
              <>
                <ChevronLeft size={15} />
                <span style={{ fontSize: "11.5px", fontWeight: 500, color: "#334155" }}>Collapse</span>
              </>
            )}
          </button>
        )}

        {/* ── User Profile Card ── */}
        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.05)",
            padding: collapsed ? "10px 0" : "10px 12px",
            background: "rgba(0,0,0,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "flex-start",
            gap: "10px",
            flexShrink: 0,
          }}
        >
          {/* Avatar */}
          <div
            style={{
              width: "33px",
              height: "33px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "11px",
              fontWeight: 700,
              color: "#fff",
              flexShrink: 0,
              position: "relative",
              boxShadow: "0 2px 8px rgba(37,99,235,0.3)",
              letterSpacing: "0.02em",
            }}
          >
            {avatarInitials}
            <span
              style={{
                position: "absolute",
                bottom: "1px",
                right: "1px",
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: "#22C55E",
                border: "2px solid #091220",
              }}
            />
          </div>

          {/* User info */}
          {!collapsed && (
            <>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#F1F5F9",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    lineHeight: 1.3,
                  }}
                >
                  {user?.username ?? "Administrator"}
                </p>
                <p
                  style={{
                    fontSize: "10px",
                    color: "#22C55E",
                    display: "flex",
                    alignItems: "center",
                    gap: "3px",
                    marginTop: "1px",
                    fontWeight: 500,
                  }}
                >
                  <span
                    style={{
                      width: "5px",
                      height: "5px",
                      borderRadius: "50%",
                      background: "#22C55E",
                      display: "inline-block",
                      flexShrink: 0,
                    }}
                  />
                  {user?.is_super_admin ? "Super Admin" : "Admin"}
                </p>
              </div>
              {/* Logout */}
              <button
                onClick={() => logout?.()}
                title="Logout"
                style={{
                  background: "none",
                  border: "none",
                  color: "#334155",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  padding: "5px",
                  borderRadius: "7px",
                  transition: "all 0.15s ease",
                  flexShrink: 0,
                }}
                className="sidebar-logout-btn"
              >
                <LogOut size={14} />
              </button>
            </>
          )}
        </div>
      </aside>

      {/* ── Mobile Overlay ── */}
      {mobileOpen && (
        <button
          aria-label="Close navigation overlay"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 30,
            background: "rgba(2,6,23,0.72)",
            backdropFilter: "blur(3px)",
            border: "none",
            cursor: "pointer",
          }}
          className="lg:hidden"
          onClick={onClose}
        />
      )}

      {/* ── Global Sidebar Styles ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

        .sidebar-scroll::-webkit-scrollbar { width: 3px; }
        .sidebar-scroll::-webkit-scrollbar-track { background: transparent; }
        .sidebar-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.07); border-radius: 2px; }
        .sidebar-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.14); }

        .sidebar-nav-item:hover {
          background: rgba(30,41,59,0.75) !important;
          color: #E2E8F0 !important;
          transform: translateX(4px);
        }
        .sidebar-nav-item:hover svg { color: #94A3B8 !important; }

        .sidebar-qa-btn:hover {
          background: rgba(255,255,255,0.05) !important;
          color: #94A3B8 !important;
        }

        .sidebar-collapse-btn:hover {
          background: rgba(255,255,255,0.04) !important;
          color: #64748B !important;
        }

        .sidebar-logout-btn:hover {
          background: rgba(239,68,68,0.1) !important;
          color: #EF4444 !important;
        }
      `}</style>
    </>
  );
}

// ── Safe hook wrapper ─────────────────────────────────────────────────────────

function useAlertsQuickActionsSafe() {
  try {
    return useAlertsQuickActions();
  } catch {
    return null;
  }
}