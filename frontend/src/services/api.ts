import axios from "axios";
import type {
  AlertRecord,
  AlertRule,
  AlertsMeta,
  AlertNotificationConfig,
  AlertTimelineEvent,
  CaseRecord,
  DashboardPayload,
  EscalationMatrix,
  ExportFilters,
  ExportJob,
  SearchHistoryItem,
  SearchResult,
  SearchSuggestion,
  TollMarker,
} from "../types";
import type { AppNotification } from "../types";

import { getAccessToken, getRefreshToken, setAuthTokens } from "./authToken";

export type ReportSummary = {
  total_transactions: number;
  total_revenue: number;
  success_count: number;
  failed_count: number;
  top_plaza: string;
  top_plaza_count: number;
  recent_transactions: Array<{ plate: string; status: string; plaza: string; amount: number; detected_at: string }>;
};

export type PlazaRecord = {
  id: number;
  plaza_uid?: string | null;
  name: string;
  state?: string | null;
  city?: string | null;
  highway_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  status: string;
  manager?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  total_lanes?: number;
  active_lanes?: number;
  total_vehicles?: number;
  total_revenue?: number;
  total_fraud_cases?: number;
  active_alerts?: number;
};

export type LaneRecord = {
  id: number;
  lane_uid?: string | null;
  plaza_id: number;
  plaza_name?: string;
  lane_number: string;
  lane_type: string;
  status: string;
  assigned_camera_id?: number | null;
  operator?: string | null;
  queue_length?: number;
  average_waiting_time?: number;
  is_active?: boolean;
};

export type PlazaDashboardStats = {
  total_plazas: number;
  online_plazas: number;
  offline_plazas: number;
  total_active_lanes: number;
  congested_lanes: number;
  highest_revenue_plaza?: { name: string; total_revenue: number } | null;
  highest_fraud_plaza?: { name: string; total_fraud_cases: number } | null;
};

function getApiBaseUrl() {
  const env = import.meta.env.VITE_API_BASE_URL;
  let url = "http://localhost:8000";
  if (env && /^https?:\/\//i.test(env)) {
    url = env.replace(/\/$/, "");
  }
  // Strip trailing /api to prevent Axios combineURLs from producing /api/api/...
  return url.replace(/\/api$/, "");
}

export const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 8000,
});


api.interceptors.request.use((config) => {
  if (config.url && !config.url.startsWith("/api") && !config.url.startsWith("http")) {
    config.url = `/api${config.url}`;
  }
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    // Backend expects: Authorization: Bearer <jwt>
    (config.headers as any).Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry) {
      original._retry = true;
      const refreshToken = getRefreshToken();
      if (refreshToken) {
        const refreshed = await api.post("/api/auth/refresh", { refresh_token: refreshToken });
        const accessToken = refreshed.data.access_token;
        const newRefreshToken = refreshed.data.refresh_token;
        if (accessToken) {
          setAuthTokens(accessToken, newRefreshToken);
          original.headers = original.headers ?? {};
          original.headers.Authorization = `Bearer ${accessToken}`;
          return api(original);
        }
      }
    }
    return Promise.reject(error);
  },
);


export const fetchDashboard = () =>
  api.get<DashboardPayload>("/dashboard").then((res) => res.data);

export const fetchFraud = () =>
  Promise.all([api.get<DashboardPayload>("/dashboard"), api.get<CaseRecord[]>("/cases")]).then(
    ([dashboard, cases]) => ({
      categories: dashboard.data.fraudCategories,
      cases: cases.data,
      hourlyDetections: dashboard.data.revenueTrend.map((point) => ({
        name: point.name,
        detections: point.fraud ?? 0,
      })),
    }),
  );

export const fetchMapMarkers = () =>
  api.get<TollMarker[]>("/map/markers").then((res) => res.data);

export const fetchPlazaDashboardStats = () =>
  api.get<PlazaDashboardStats>("/plazas/dashboard-stats").then((res) => res.data);

export const fetchPlazaDirectory = (params?: { q?: string; status?: string; limit?: number; offset?: number }) =>
  api.get<{ total: number; items: PlazaRecord[] }>("/plazas", { params }).then((res) => res.data);

export const createPlaza = (payload: Partial<PlazaRecord>) => api.post<PlazaRecord>("/plazas", payload).then((res) => res.data);
export const updatePlaza = (id: number, payload: Partial<PlazaRecord>) => api.put<PlazaRecord>(`/plazas/${id}`, payload).then((res) => res.data);
export const deletePlaza = (id: number) => api.delete(`/plazas/${id}`).then((res) => res.data);
export const fetchPlazaStats = (id: number) => api.get(`/plazas/${id}/stats`).then((res) => res.data);
export const fetchLanes = (params?: {
  plaza_id?: number;
  q?: string;
  status?: string;
  lane_type?: string;
  operator?: string;
  limit?: number;
  offset?: number;
}) =>
  api.get<{ total: number; items: LaneRecord[] }>("/lanes", { params }).then((res) => res.data);


export const createLane = (payload: Partial<LaneRecord>) => api.post<LaneRecord>("/lanes", payload).then((res) => res.data);
export const updateLane = (id: number, payload: Partial<LaneRecord>) => api.put<LaneRecord>(`/lanes/${id}`, payload).then((res) => res.data);
export const deleteLane = (id: number) => api.delete(`/lanes/${id}`).then((res) => res.data);

export const fetchSystemHealth = () =>
  api.get("/system/health").then((res) => res.data);

export const fetchAlerts = (params?: { severity?: string; status?: string; limit?: number }) =>
  api.get<AlertRecord[]>("/alerts", { params }).then((res) => res.data);

// ── Alert Quick Actions ─────────────────────────────────────────────────────

export const fetchAlertsMeta = () =>
  api.get<AlertsMeta>("/alerts/meta").then((res) => res.data);

export const fetchAlertPlazas = () =>
  api.get<{ name: string; lanes: number }[]>("/alerts/plazas").then((res) => res.data);

export const fetchAlertRules = () =>
  api.get<AlertRule[]>("/alerts/rules").then((res) => res.data);

export const createAlertRule = (rule: AlertRule) =>
  api.post("/alerts/rules", rule).then((res) => res.data);

export const updateAlertRule = (ruleId: string, rule: AlertRule) =>
  api.put(`/alerts/rules/${ruleId}`, rule).then((res) => res.data);

export const toggleAlertRule = (ruleId: string) =>
  api.patch(`/alerts/rules/${ruleId}/toggle`).then((res) => res.data);

export const deleteAlertRule = (ruleId: string) =>
  api.delete(`/alerts/rules/${ruleId}`).then((res) => res.data);

export const fetchEscalationMatrix = () =>
  api.get<EscalationMatrix>("/alerts/escalation").then((res) => res.data);

export const saveEscalationMatrix = (matrix: EscalationMatrix) =>
  api.put("/alerts/escalation", matrix).then((res) => res.data);

export const testEscalationWorkflow = () =>
  api.post<{ timeline: Array<Record<string, unknown>> }>("/alerts/escalation/test").then((res) => res.data);

export const fetchAlertNotificationSettings = () =>
  api.get<AlertNotificationConfig>("/alerts/notification-settings").then((res) => res.data);

export const saveAlertNotificationSettings = (config: AlertNotificationConfig) =>
  api.put("/alerts/notification-settings", config).then((res) => res.data);

export const testAlertNotification = (channel: string) =>
  api.post("/alerts/notification-settings/test", null, { params: { channel } }).then((res) => res.data);

export const exportAlerts = (format: string, filters: ExportFilters) =>
  api.post("/alerts/export", filters, { params: { format }, responseType: "blob" }).then((res) => res.data);

export const fetchExportHistory = () =>
  api.get<ExportJob[]>("/alerts/export/history").then((res) => res.data);

export const acknowledgeAlert = (alertId: string) =>
  api.patch(`/alerts/${alertId}/acknowledge`).then((res) => res.data);

export const assignInvestigator = (alertId: string, investigator: string) =>
  api.patch(`/alerts/${alertId}/assign`, { investigator }).then((res) => res.data);

export const markFalsePositive = (alertId: string) =>
  api.patch(`/alerts/${alertId}/false-positive`).then((res) => res.data);

export const blockVehicle = (alertId: string, reason?: string) =>
  api.post(`/alerts/${alertId}/block-vehicle`, { reason }).then((res) => res.data);

export const getVideoReplay = (alertId: string) =>
  api.get(`/alerts/${alertId}/video-replay`).then((res) => res.data);

export const getLiveCamera = (alertId: string) =>
  api.get(`/alerts/${alertId}/live-camera`).then((res) => res.data);

export const generateAIReport = (alertId: string) =>
  api.post(`/alerts/${alertId}/ai-report`).then((res) => res.data);

export const raiseMaintenanceTicket = (alertId: string, title: string, description: string, priority?: string) =>
  api.post(`/alerts/${alertId}/maintenance-ticket`, { title, description, priority }).then((res) => res.data);

export const createInvestigation = (alertId: string) =>
  api.post(`/alerts/${alertId}/investigation`).then((res) => res.data);

export const fetchAlertTimeline = (alertId: string) =>
  api.get<AlertTimelineEvent[]>(`/alerts/${alertId}/timeline`).then((res) => res.data);

export const exportReportExcel = () =>
  api.get("/reports/export", { params: { format: "excel" }, responseType: "blob" }).then((res) => res.data);

export const generateDailyFraudPDF = () =>
  api.get("/reports/daily-fraud", { responseType: "blob" }).then((res) => res.data);

export const generateExecutiveSummaryPDF = () =>
  api.get("/reports/summary", { responseType: "blob" }).then((res) => res.data);

export const fetchReportSummary = () =>
  api.get<ReportSummary>("/reports/summary-data").then((res) => res.data);

export const fetchSearchSuggestions = (q: string) =>
  api.get<SearchSuggestion[]>("/search/suggestions", { params: { q } }).then((res) => res.data);

export const fetchSearchResults = (q: string, start = 0, limit = 25) =>
  api
    .get<{ query: string; type: string; total: number; results: SearchResult[] }>("/search", {
      params: { q, start, limit },
    })
    .then((res) => res.data);

export const fetchSearchHistory = () =>
  api.get<SearchHistoryItem[]>("/search/history").then((res) => res.data);

export const saveSearchHistory = (query: string) =>
  api.post("/search/history", { query }).then((res) => res.data);

export const fetchNotifications = (limit = 50, offset = 0) =>
  api.get<AppNotification[]>("/notifications", { params: { limit, offset } }).then((res) => res.data);

export const fetchUnreadNotificationsCount = () =>
  api.get<{ unread: number }>("/notifications/unread_count").then((res) => res.data);

export const markNotificationRead = (id: number) => api.put(`/notifications/${id}/read`).then((res) => res.data);
export const markNotificationUnread = (id: number) => api.put(`/notifications/${id}/unread`).then((res) => res.data);

export const markAllNotificationsRead = () => api.put(`/notifications/mark_all_read`).then((res) => res.data);

export const deleteNotification = (id: number) => api.delete(`/notifications/${id}`).then((res) => res.data);

export const clearAllNotifications = () => api.delete(`/notifications/clear_all`).then((res) => res.data);

export const fetchCases = () =>
  api.get<CaseRecord[]>("/cases").then((res) => res.data);

export const fetchVehicle = (plate: string) =>
  api.get(`/vehicle/${encodeURIComponent(plate)}`).then((res) => res.data);

export const fetchVehicleHistory = (plate: string) =>
  api.get(`/vehicle/${encodeURIComponent(plate)}/history`).then((res) => res.data);

export const uploadAndDetectPlate = (
  file: File,
  fastagId?: string,
  plaza?: string,
  lane?: string,
) => {
  const formData = new FormData();
  formData.append("file", file);
  if (fastagId) formData.append("fastag_id", fastagId);
  if (plaza) formData.append("plaza", plaza);
  if (lane) formData.append("lane", lane);

  return api.post("/detect", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  }).then((res) => res.data);
};

export type CameraRecord = {
  id: number;
  name: string;
  rtsp_url: string;
  location?: string | null;
  lane_number?: string | null;
  enabled: boolean;
  is_online: boolean;
  last_seen_at?: string | null;
  last_error?: string | null;
  frame_skip?: number;
  process_every_nth_frame?: number;
  ai_conf_threshold?: number;
  ocr_conf_threshold?: number;
};

export type CameraEvent = {
  id: number;
  camera_id?: number;
  camera_name?: string;
  lane_number?: string | null;
  vehicle_type: string;
  plate_number: string;
  detection_confidence: number;
  fraud_status: string;
  timestamp: string;
  bbox?: [number, number, number, number] | null;
  image_path?: string | null;
  plate_crop_path?: string | null;
  frame_jpeg?: string | null;
};

export type AiDashboardPayload = {
  total_detections: number;
  fraud_rate: number;
  false_positives: number;
  detection_accuracy: number;
  average_processing_time_ms: number;
  ai_confidence_distribution: Array<{ range: string; count: number }>;
  risk_score_distribution: Array<{ range: string; count: number }>;
};

export type FraudRuleRecord = {
  id: number;
  rule_key: string;
  name: string;
  description?: string | null;
  category: string;
  severity: string;
  priority: number;
  score_delta: number;
  threshold?: number | null;
  rule_confidence: number;
  enabled: boolean;
  conditions?: string | null;
  updated_at?: string | null;
};

export type AiMetricSnapshot = {
  id: number;
  metric_date: string;
  total_detections: number;
  fraud_detections: number;
  false_positives: number;
  average_processing_time_ms: number;
  average_ai_confidence: number;
  average_risk_score: number;
  ai_confidence_distribution: Array<{ range: string; count: number }>;
  risk_score_distribution: Array<{ range: string; count: number }>;
};

export const fetchCameras = () => api.get<CameraRecord[]>("/api/cameras").then((res) => res.data);
export const fetchCameraHealth = () => api.get<{ cameras: Array<CameraRecord & { last_event?: CameraEvent | null }> }>("/api/cameras/health").then((res) => res.data);
export const createCamera = (camera: Partial<CameraRecord>) => api.post<CameraRecord>("/api/cameras", camera).then((res) => res.data);
export const updateCamera = (id: number, camera: Partial<CameraRecord>) => api.put<CameraRecord>(`/api/cameras/${id}`, camera).then((res) => res.data);
export const deleteCamera = (id: number) => api.delete(`/api/cameras/${id}`).then((res) => res.data);
export const toggleCamera = (id: number) => api.patch<CameraRecord>(`/api/cameras/${id}/toggle`).then((res) => res.data);
export const testCameraConnection = (id: number) => api.post(`/api/cameras/${id}/test`).then((res) => res.data);
export const fetchCameraEvents = (params?: { camera_id?: number; fraud_status?: string; plate_number?: string; limit?: number }) =>
  api.get<CameraEvent[]>("/api/cameras/events", { params }).then((res) => res.data);
export const fetchCameraEventReplay = (eventId: number) => api.get(`/api/cameras/events/${eventId}/replay`).then((res) => res.data);
export const fetchAiDashboard = () => api.get<AiDashboardPayload>("/api/ai/dashboard").then((res) => res.data);
export const fetchFraudRules = () => api.get<FraudRuleRecord[]>("/api/ai/rules").then((res) => res.data);
export const createFraudRule = (rule: Partial<FraudRuleRecord> & { conditions?: any }) => api.post("/api/ai/rules", rule).then((res) => res.data);
export const updateFraudRule = (id: number, rule: Partial<FraudRuleRecord> & { conditions?: any }) => api.put(`/api/ai/rules/${id}`, rule).then((res) => res.data);
export const toggleFraudRule = (id: number) => api.patch(`/api/ai/rules/${id}/toggle`).then((res) => res.data);
export const deleteFraudRule = (id: number) => api.delete(`/api/ai/rules/${id}`).then((res) => res.data);
export const fetchAiMetricsHistory = () => api.get<AiMetricSnapshot[]>("/api/ai/metrics/history").then((res) => res.data);
