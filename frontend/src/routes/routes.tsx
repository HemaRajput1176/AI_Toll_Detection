import {
  Car,
  FileText,
  HeartPulse,
  LayoutDashboard,
  MapPinned,
  Radar,
  ShieldCheck,
  Video,
  Settings,
  Search,
  Bell,
  DatabaseZap,
  Layers3,
  ClipboardList,
} from "lucide-react";
import { lazy } from "react";
import type { NavItem } from "../types";
import { ProtectedRoute } from "../auth/ProtectedRoute";

const AlertsInbox = lazy(() => import("../pages/AlertsInbox").then((module) => ({ default: module.AlertsInbox })));
const AiOperations = lazy(() => import("../pages/AiOperations"));
const AdminSecurityPanel = lazy(() => import("../pages/AdminSecurityPanel"));
const CameraConfiguration = lazy(() => import("../pages/CameraConfiguration"));
const CameraEventHistory = lazy(() => import("../pages/CameraEventHistory"));
const FraudRuleManager = lazy(() => import("../pages/FraudRuleManager"));
const Governance = lazy(() => import("../pages/Governance"));
const PlazaManagement = lazy(() => import("../pages/PlazaManagement"));
const LaneManagement = lazy(() => import("../pages/LaneManagement"));
const Dashboard = lazy(() => import("../pages/Dashboard").then((module) => ({ default: module.Dashboard })));
const FraudDetection = lazy(() => import("../pages/FraudDetection").then((module) => ({ default: module.FraudDetection })));
const Investigation = lazy(() => import("../pages/Investigation").then((module) => ({ default: module.Investigation })));
const LiveMonitoring = lazy(() => import("../pages/LiveMonitoring"));
const MapsAnalytics = lazy(() => import("../pages/MapsAnalytics").then((module) => ({ default: module.MapsAnalytics })));
const Reports = lazy(() => import("../pages/Reports").then((module) => ({ default: module.Reports })));
const SearchResults = lazy(() => import("../pages/SearchResults").then((module) => ({ default: module.SearchResults })));
const SettingsPage = lazy(() => import("../pages/Settings").then((module) => ({ default: module.Settings })));
const VehicleIntelligence = lazy(() => import("../pages/VehicleIntelligence").then((module) => ({ default: module.VehicleIntelligence })));
const Login = lazy(() => import("../pages/Login").then((module) => ({ default: module.Login })));


export type NavSection = {
  label: string;
  items: NavItem[];
};

export const navSections: NavSection[] = [
  {
    label: "Overview",
    items: [
      { title: "Executive Command", path: "/", icon: LayoutDashboard },
      { title: "Search", path: "/search", icon: Search },
    ],
  },
  {
    label: "Live Operations",
    items: [
      { title: "Live Monitoring", path: "/live-monitoring", icon: DatabaseZap },
      { title: "Alerts Inbox", path: "/alerts", icon: Bell },
      { title: "Camera Fleet", path: "/camera-configuration", icon: Video },
      { title: "Plaza & Lane Ops", path: "/plazas", icon: Layers3 },
    ],
  },
  {
    label: "Detection",
    items: [
      { title: "Fraud Detection", path: "/fraud-detection", icon: Radar },
      { title: "AI Operations", path: "/ai-dashboard", icon: ShieldCheck },
      { title: "Rule Manager", path: "/ai-rules", icon: ClipboardList },
    ],
  },
  {
    label: "Investigation",
    items: [
      { title: "Case Workspace", path: "/investigation", icon: FileText },
      { title: "Vehicle Intelligence", path: "/vehicle-intelligence", icon: Car },
      { title: "Camera Events", path: "/camera-events", icon: FileText },
      { title: "Reports", path: "/reports", icon: FileText },
    ],
  },
  {
    label: "Analytics",
    items: [
      { title: "Maps & Analytics", path: "/maps-analytics", icon: MapPinned },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Governance", path: "/governance", icon: HeartPulse },
      { title: "Settings", path: "/settings", icon: Settings },
      { title: "Admin Security", path: "/admin/security", icon: ShieldCheck },
    ],
  },
];

export const navItems: NavItem[] = navSections.flatMap((section) => section.items);

export const appRoutes = [
  { path: "/login", element: <Login /> },
  { path: "/", element: <ProtectedRoute><Dashboard /></ProtectedRoute> },
  { path: "/live-monitoring", element: <ProtectedRoute><LiveMonitoring /></ProtectedRoute> },
  { path: "/camera-configuration", element: <ProtectedRoute><CameraConfiguration /></ProtectedRoute> },
  { path: "/camera-events", element: <ProtectedRoute><CameraEventHistory /></ProtectedRoute> },
  { path: "/fraud-detection", element: <ProtectedRoute><FraudDetection /></ProtectedRoute> },
  { path: "/ai-dashboard", element: <ProtectedRoute><AiOperations /></ProtectedRoute> },
  { path: "/ai-rules", element: <ProtectedRoute><FraudRuleManager /></ProtectedRoute> },
  { path: "/vehicle-intelligence", element: <ProtectedRoute><VehicleIntelligence /></ProtectedRoute> },
  { path: "/maps-analytics", element: <ProtectedRoute><MapsAnalytics /></ProtectedRoute> },
  { path: "/plazas", element: <ProtectedRoute><PlazaManagement /></ProtectedRoute> },
  { path: "/lanes", element: <ProtectedRoute><LaneManagement /></ProtectedRoute> },
  { path: "/investigation", element: <ProtectedRoute><Investigation /></ProtectedRoute> },
  { path: "/alerts", element: <ProtectedRoute><AlertsInbox /></ProtectedRoute> },
  { path: "/system-health", element: <ProtectedRoute><Governance /></ProtectedRoute> },
  { path: "/reports", element: <ProtectedRoute><Reports /></ProtectedRoute> },
  { path: "/search", element: <ProtectedRoute><SearchResults /></ProtectedRoute> },
  { path: "/settings", element: <ProtectedRoute><SettingsPage /></ProtectedRoute> },
  { path: "/governance", element: <ProtectedRoute><Governance /></ProtectedRoute> },
  { path: "/admin/security", element: <ProtectedRoute><AdminSecurityPanel /></ProtectedRoute> },
];
