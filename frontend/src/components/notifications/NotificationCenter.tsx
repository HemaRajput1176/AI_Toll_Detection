import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Blocks,
  Camera,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cog,
  FileText,
  History,
  LucideIcon,
  Microscope,
  Monitor,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Undo2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "../ui/utils";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { api, clearAllNotifications, deleteNotification, fetchNotifications, fetchUnreadNotificationsCount, markAllNotificationsRead, markNotificationRead, markNotificationUnread } from "../../services/api";
import type { AppNotification } from "../../types";

type Props = {
  open: boolean;
  onClose: () => void;
};

type TabKey = "all" | "unread" | "critical" | "fraud" | "system" | "users" | "reports" | "cases" | "ai" | "camera";

type NotificationSettings = {
  fraudAlerts: boolean;
  cameraAlerts: boolean;
  aiAlerts: boolean;
  reports: boolean;
  browserNotifications: boolean;
  desktopNotifications: boolean;
  criticalSoundAlerts: boolean;
  dailySummary: boolean;
  weeklySummary: boolean;
};

type NotificationGroup = {
  id: string;
  signature: string;
  items: AppNotification[];
  count: number;
  unreadCount: number;
  criticalCount: number;
};

const tabs: Array<{ key: TabKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "critical", label: "Critical" },
  { key: "fraud", label: "Fraud Alerts" },
  { key: "system", label: "System" },
  { key: "users", label: "Users" },
  { key: "reports", label: "Reports" },
  { key: "cases", label: "Cases" },
  { key: "ai", label: "AI" },
  { key: "camera", label: "Camera" },
];

const DEFAULT_SETTINGS: NotificationSettings = {
  fraudAlerts: true,
  cameraAlerts: true,
  aiAlerts: true,
  reports: true,
  browserNotifications: true,
  desktopNotifications: true,
  criticalSoundAlerts: true,
  dailySummary: true,
  weeklySummary: false,
};

const STORAGE_KEY = "notification-center-settings";

function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function isCritical(item: AppNotification) {
  return normalizeText(item.priority ?? "").includes("critical") || normalizeText(item.category).includes("security");
}

function categoryTone(category: string) {
  const normalized = normalizeText(category);
  if (normalized.includes("fraud")) return "red";
  if (normalized.includes("camera")) return "teal";
  if (normalized.includes("ai")) return "purple";
  if (normalized.includes("report")) return "blue";
  if (normalized.includes("user") || normalized.includes("security")) return "amber";
  if (normalized.includes("system")) return "slate";
  return "slate";
}

function categoryIcon(category: string): LucideIcon {
  const normalized = normalizeText(category);
  if (normalized.includes("fraud")) return ShieldAlert;
  if (normalized.includes("camera")) return Camera;
  if (normalized.includes("ai")) return Sparkles;
  if (normalized.includes("report")) return FileText;
  if (normalized.includes("user")) return Users;
  if (normalized.includes("security")) return UserCog;
  if (normalized.includes("case")) return Microscope;
  if (normalized.includes("system")) return Monitor;
  return Bell;
}

function formatRelativeTime(value: string) {
  const ts = new Date(value);
  if (Number.isNaN(ts.getTime())) return "just now";
  const delta = Date.now() - ts.getTime();
  const sec = Math.floor(delta / 1000);
  if (sec < 60) return `${Math.max(1, sec)} sec ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  return ts.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function matchesTab(item: AppNotification, tab: TabKey) {
  const cat = normalizeText(item.category);
  const title = normalizeText(item.title);
  if (tab === "all") return true;
  if (tab === "unread") return item.status === "unread";
  if (tab === "critical") return isCritical(item);
  if (tab === "fraud") return cat.includes("fraud") || title.includes("vehicle") || title.includes("plate") || title.includes("fastag");
  if (tab === "system") return cat.includes("system");
  if (tab === "users") return cat.includes("user") || cat.includes("security");
  if (tab === "reports") return cat.includes("report");
  if (tab === "cases") return cat.includes("case");
  if (tab === "ai") return cat.includes("ai");
  if (tab === "camera") return cat.includes("camera");
  return true;
}

function signatureFor(item: AppNotification) {
  return `${normalizeText(item.category)}|${normalizeText(item.title)}|${normalizeText(item.message).slice(0, 56)}`;
}

export function NotificationCenter({ open, onClose }: Props) {
  const queryClient = useQueryClient();
  const panelRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? { ...DEFAULT_SETTINGS, ...(JSON.parse(stored) as Partial<NotificationSettings>) } : DEFAULT_SETTINGS;
  });
  const [pageSize, setPageSize] = useState(25);
  const [undoSnapshot, setUndoSnapshot] = useState<AppNotification[] | null>(null);
  const [undoTimer, setUndoTimer] = useState<number | null>(null);
  const [didMount, setDidMount] = useState(false);
  const [lastUnread, setLastUnread] = useState(0);
  const [badgeBump, setBadgeBump] = useState(false);

  const { data: notifications = [], refetch, isLoading } = useQuery({
    queryKey: ["notifications", pageSize],
    queryFn: () => fetchNotifications(pageSize, 0),
    staleTime: 15_000,
    enabled: open,
  });
  const { data: unreadResp } = useQuery({
    queryKey: ["notifications", "unread_count"],
    queryFn: fetchUnreadNotificationsCount,
    staleTime: 10_000,
  });

  const unread = unreadResp?.unread ?? 0;

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) setSettings((current) => ({ ...current, ...(JSON.parse(stored) as Partial<NotificationSettings>) }));
    setDidMount(true);
  }, []);

  useEffect(() => {
    if (!didMount) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings, didMount]);

  useEffect(() => {
    if (!open) return;
    refetch();
  }, [open, refetch]);

  useEffect(() => {
    if (unread > lastUnread) {
      setBadgeBump(true);
      const timer = window.setTimeout(() => setBadgeBump(false), 700);
      return () => window.clearTimeout(timer);
    }
    setLastUnread(unread);
  }, [unread, lastUnread]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (!open) return;
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) onClose();
    };
    if (!open) return;
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [open, onClose]);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const url = `${protocol}://${window.location.host}/api/ws/notifications`;
    const socket = new WebSocket(url);
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type?: string };
        if (payload?.type === "notification.new") {
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
          queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
        }
      } catch {
        // ignore malformed payloads
      }
    };
    return () => socket.close();
  }, [queryClient]);

  const filtered = useMemo(() => {
    const needle = normalizeText(search);
    return notifications.filter((item) => {
      if (!matchesTab(item, tab)) return false;
      if (!needle) return true;
      const haystack = [item.title, item.message, item.category, item.meta ?? ""].map(normalizeText).join(" ");
      return haystack.includes(needle);
    });
  }, [notifications, search, tab]);

  const grouped = useMemo<NotificationGroup[]>(() => {
    const map = new Map<string, NotificationGroup>();
    for (const item of filtered) {
      const signature = signatureFor(item);
      const existing = map.get(signature);
      if (existing) {
        existing.items.push(item);
        existing.count += 1;
        existing.unreadCount += item.status === "unread" ? 1 : 0;
        existing.criticalCount += isCritical(item) ? 1 : 0;
      } else {
        map.set(signature, {
          id: String(item.id),
          signature,
          items: [item],
          count: 1,
          unreadCount: item.status === "unread" ? 1 : 0,
          criticalCount: isCritical(item) ? 1 : 0,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const ta = new Date(a.items[0]?.created_at ?? 0).getTime();
      const tb = new Date(b.items[0]?.created_at ?? 0).getTime();
      return tb - ta;
    });
  }, [filtered]);

  const visibleGroups = grouped.slice(0, pageSize);

  const markAllMut = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
    },
  });
  const clearAllMut = useMutation({
    mutationFn: () => clearAllNotifications(),
    onSuccess: () => {
      setUndoSnapshot(notifications);
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
      if (undoTimer) window.clearTimeout(undoTimer);
      const timer = window.setTimeout(() => setUndoSnapshot(null), 5000);
      setUndoTimer(timer);
    },
  });

  const totalUnread = grouped.reduce((sum, group) => sum + group.unreadCount, 0);
  const criticalUnread = grouped.reduce((sum, group) => sum + (group.items.some((item) => item.status === "unread" && isCritical(item)) ? 1 : 0), 0);

  const openNotification = (item: AppNotification) => {
    if (item.status === "unread") {
      markNotificationRead(item.id).finally(() => {
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
        queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
      });
    }
    if (item.action_url) {
      if (item.action_url.startsWith("/")) {
        window.location.assign(item.action_url);
      } else {
        window.open(item.action_url, "_blank", "noopener,noreferrer");
      }
    }
  };

  const toggleExpanded = (id: number) => {
    setExpandedIds((current) => ({ ...current, [id]: !current[id] }));
  };

  const restoreNotifications = async () => {
    if (!undoSnapshot) return;
    await Promise.all(
      undoSnapshot.map((item) =>
        api.post("/notifications", {
          title: item.title,
          message: item.message,
          category: item.category,
          icon: item.icon,
          priority: item.priority,
          action_url: item.action_url,
          meta: item.meta,
        }),
      ),
    );
    setUndoSnapshot(null);
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
  };

  const categoryClassMap: Record<string, string> = {
    red: "bg-red-500/10 text-red-700 border-red-500/15",
    teal: "bg-teal-500/10 text-teal-700 border-teal-500/15",
    purple: "bg-violet-500/10 text-violet-700 border-violet-500/15",
    blue: "bg-sky-500/10 text-sky-700 border-sky-500/15",
    amber: "bg-amber-500/10 text-amber-700 border-amber-500/15",
    slate: "bg-slate-500/10 text-slate-700 border-slate-200",
  };

  const center = (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80]"
          aria-hidden={!open}
        >
          <div className="absolute inset-0 bg-slate-950/25 backdrop-blur-[2px]" />
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: -20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
            className="absolute right-4 top-4 w-[min(460px,calc(100vw-1rem))] overflow-hidden rounded-[28px] border border-slate-200/80 bg-white/85 shadow-[0_30px_120px_rgba(15,23,42,0.22)] backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Notification Center"
          >
            <div className="border-b border-slate-200/80 bg-gradient-to-br from-slate-50/95 via-white/90 to-sky-50/80 px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Notification Center</div>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Real-Time AI Events</h2>
                  <p className="mt-1 text-sm text-slate-600">{totalUnread} unread, {criticalUnread} critical</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close notification center">
                    <X size={16} />
                  </Button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <ActionPill label="Mark all as read" icon={CheckCheck} onClick={() => markAllMut.mutate()} />
                <ActionPill label="Clear all" icon={Trash2} onClick={() => clearAllMut.mutate()} />
                <ActionPill label="Notification settings" icon={Cog} onClick={() => setSettingsOpen(true)} />
                <ActionPill label="Refresh" icon={History} onClick={() => refetch()} />
              </div>
            </div>

            <div className="space-y-4 px-4 py-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/90 px-3 py-2 shadow-sm">
                <div className="flex items-center gap-2">
                  <Search size={16} className="text-slate-400" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search vehicle, FASTag, camera, alert type, operator, title"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                    aria-label="Search notifications"
                  />
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {tabs.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setTab(item.key)}
                    className={cn(
                      "relative whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition",
                      tab === item.key ? "bg-slate-950 text-white shadow-lg shadow-slate-950/10" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                    )}
                  >
                    {item.label}
                    {tab === item.key ? <span className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-sky-500" /> : null}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Stat label="Unread" value={String(totalUnread)} icon={Bell} tone="red" />
                <Stat label="Critical" value={String(criticalUnread)} icon={ShieldAlert} tone="amber" />
                <Stat label="Groups" value={String(grouped.length)} icon={Blocks} tone="blue" />
              </div>

              {undoSnapshot ? (
                <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <span>{undoSnapshot.length} notifications cleared.</span>
                  <Button variant="ghost" size="sm" className="h-8 gap-1 border border-amber-200 bg-white/70" onClick={restoreNotifications}>
                    <Undo2 size={14} /> Undo
                  </Button>
                </div>
              ) : null}

              <div className="max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                <div className="space-y-3">
                  {isLoading ? (
                    <LoadingState />
                  ) : visibleGroups.length === 0 ? (
                    <EmptyState />
                  ) : (
                    visibleGroups.map((group) => {
                      const primary = group.items[0];
                      const expanded = expandedIds[primary.id] ?? group.items.length === 1;
                      return (
                        <motion.div
                          key={group.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={cn(
                            "overflow-hidden rounded-3xl border bg-white/80 shadow-[0_10px_30px_rgba(15,23,42,0.06)]",
                            primary.status === "unread" ? "border-slate-200" : "border-slate-100",
                            isCritical(primary) ? "ring-1 ring-red-500/20" : "",
                          )}
                        >
                          <button
                            type="button"
                            className="flex w-full items-start gap-3 p-4 text-left"
                            onClick={() => toggleExpanded(primary.id)}
                            aria-expanded={expanded}
                          >
                            <div className={cn("mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border", categoryClassMap[categoryTone(primary.category)])}>
                              {(() => {
                                const Icon = categoryIcon(primary.category);
                                return <Icon size={18} />;
                              })()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h3 className="truncate text-sm font-semibold text-slate-950">{primary.title}</h3>
                                    {primary.status === "unread" ? <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,0.12)]" /> : null}
                                  </div>
                                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{primary.message}</p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1 text-slate-400">
                                  {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                </div>
                              </div>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <Badge tone={categoryTone(primary.category) as never}>{primary.category}</Badge>
                                {isCritical(primary) ? <Badge tone="red">Critical</Badge> : null}
                                <Badge tone={primary.status === "unread" ? "blue" : "slate"}>{primary.status === "unread" ? "Unread" : "Read"}</Badge>
                                <span className="text-xs text-slate-500">{formatRelativeTime(primary.created_at)}</span>
                                {group.count > 1 ? <Badge tone="slate">{group.count} grouped</Badge> : null}
                              </div>
                            </div>
                          </button>

                          <AnimatePresence initial={false}>
                            {expanded ? (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="border-t border-slate-200/80 px-4 py-4"
                              >
                                <div className="grid gap-3 sm:grid-cols-2">
                                  {group.items.map((item) => (
                                    <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-2">
                                            <p className="truncate text-sm font-semibold text-slate-950">{item.title}</p>
                                            {item.status === "unread" ? <span className="h-2 w-2 rounded-full bg-red-500" /> : null}
                                          </div>
                                          <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                                        </div>
                                        <span className="whitespace-nowrap text-[11px] text-slate-500">{formatRelativeTime(item.created_at)}</span>
                                      </div>

                                      <div className="mt-3 flex flex-wrap gap-2">
                                        <Button size="sm" variant="outline" className="h-8" onClick={() => openNotification(item)}>
                                          Open
                                        </Button>
                                        <Button size="sm" variant="ghost" className="h-8" onClick={() => markNotificationRead(item.id).finally(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }))}>
                                          Mark read
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-8"
                                          onClick={() =>
                                            markNotificationUnread(item.id).finally(() => {
                                              queryClient.invalidateQueries({ queryKey: ["notifications"] });
                                              queryClient.invalidateQueries({ queryKey: ["notifications", "unread_count"] });
                                            })
                                          }
                                        >
                                          Mark unread
                                        </Button>
                                        <Button size="sm" variant="danger" className="h-8" onClick={() => deleteNotification(item.id).finally(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }))}>
                                          Delete
                                        </Button>
                                      </div>

                                      {item.meta ? <p className="mt-3 truncate text-xs text-slate-500">Meta: {item.meta}</p> : null}
                                    </div>
                                  ))}
                                </div>

                                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                                  <Button variant="primary" className="h-9" onClick={() => openNotification(primary)}>
                                    View details
                                  </Button>
                                  <Button variant="outline" className="h-9" onClick={() => markAllMut.mutate()}>
                                    Mark group read
                                  </Button>
                                  <Button variant="ghost" className="h-9" onClick={() => setPageSize((v) => v + 20)}>
                                    Load more
                                  </Button>
                                </div>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200/80 bg-slate-50/80 px-4 py-3">
              <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                <span>{notifications.length} loaded</span>
                <span>{unread} unread total</span>
              </div>
            </div>

            <AnimatePresence>
              {settingsOpen ? (
                <SettingsModal
                  settings={settings}
                  onClose={() => setSettingsOpen(false)}
                  onChange={setSettings}
                />
              ) : null}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(center, document.body);
}

function ActionPill({ label, icon: Icon, onClick }: { label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
    >
      <Icon size={14} className="text-slate-500 transition group-hover:text-slate-900" />
      {label}
    </button>
  );
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: string; icon: LucideIcon; tone: "red" | "blue" | "amber" }) {
  const toneClasses =
    tone === "red"
      ? "bg-red-500/10 text-red-700 border-red-500/15"
      : tone === "amber"
        ? "bg-amber-500/10 text-amber-700 border-amber-500/15"
        : "bg-sky-500/10 text-sky-700 border-sky-500/15";
  return (
    <div className={cn("rounded-2xl border p-3", toneClasses)}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] opacity-70">{label}</div>
          <div className="mt-1 text-xl font-semibold text-slate-950">{value}</div>
        </div>
        <Icon size={16} />
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-3">
      <div className="h-24 animate-pulse rounded-3xl bg-slate-100" />
      <div className="h-24 animate-pulse rounded-3xl bg-slate-100" />
      <div className="h-24 animate-pulse rounded-3xl bg-slate-100" />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-slate-200 bg-white/70 p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <CheckCircle2 size={22} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-950">You&apos;re all caught up.</h3>
      <p className="mt-1 text-sm text-slate-500">No new AI events match the current filters.</p>
    </div>
  );
}

function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: NotificationSettings;
  onChange: (value: NotificationSettings) => void;
  onClose: () => void;
}) {
  const update = (key: keyof NotificationSettings) => onChange({ ...settings, [key]: !settings[key] });
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.98, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.98, y: 10 }}
        className="w-full max-w-lg overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_30px_120px_rgba(15,23,42,0.26)]"
        role="dialog"
        aria-modal="true"
        aria-label="Notification settings"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Notification Settings</div>
              <h3 className="mt-1 text-lg font-semibold text-slate-950">Delivery and summary controls</h3>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X size={16} />
            </Button>
          </div>
        </div>
        <div className="space-y-2 px-5 py-4">
          {[
            ["fraudAlerts", "Fraud Alerts", "Vehicle blacklisted, spoofing, mismatch, and suspicious travel."],
            ["cameraAlerts", "Camera Alerts", "Offline, low FPS, blocked lens, and reconnect events."],
            ["aiAlerts", "AI Alerts", "Model updates, OCR failure, inference completion, and accuracy shifts."],
            ["reports", "Reports", "PDF/CSV generation and distribution notifications."],
            ["browserNotifications", "Browser Notifications", "Permission-based web notifications."],
            ["desktopNotifications", "Desktop Notifications", "System tray popups for critical events."],
            ["criticalSoundAlerts", "Critical Sound Alerts", "Subtle chime for critical unread items."],
            ["dailySummary", "Daily Summary", "End-of-day rollup by shift."],
            ["weeklySummary", "Weekly Summary", "Weekly operations digest."],
          ].map(([key, label, description]) => (
            <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-950">{label}</div>
                <div className="mt-1 text-sm text-slate-600">{description}</div>
              </div>
              <input
                type="checkbox"
                checked={settings[key as keyof NotificationSettings]}
                onChange={() => update(key as keyof NotificationSettings)}
                className="mt-1 h-5 w-5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
            </label>
          ))}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
