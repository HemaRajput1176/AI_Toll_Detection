# AI Toll Fraud Detection Enterprise UX Audit

## Product Positioning

The application is now structured as an enterprise command platform for toll fraud detection, surveillance monitoring, AI operations, investigation, and administration. The target benchmark is closer to Palantir Foundry, Microsoft Azure, NVIDIA Metropolis, Verkada, Cisco Meraki, Hikvision, and Genetec: dense operational surfaces, strong hierarchy, governed workflows, and fast access to mission-critical evidence.

## Primary Personas

- Operator: monitors live cameras, triages detections, validates OCR and FASTag mismatches, escalates urgent alerts.
- Fraud analyst: reviews patterns, tunes rules, studies anomaly trends, reduces false positives.
- Investigator: builds cases, reviews evidence, reconstructs vehicle journeys, exports findings.
- Supervisor: tracks mission health, workload, fraud exposure, and operational SLA.
- Administrator: manages users, cameras, plazas, lanes, governance, and policy controls.

## Information Architecture

Recommended navigation model:

- Overview: Executive Command, Search
- Live Operations: Live Monitoring, Alerts Inbox, Camera Fleet, Plaza & Lane Ops
- Detection: Fraud Detection, AI Operations, Rule Manager, AI History
- Investigation: Case Workspace, Vehicle Intelligence, Camera Events, Reports
- Analytics: Maps & Analytics
- Administration: Governance, Settings, Admin Security

Pages merged:

- AI Dashboard and AI Metrics are consolidated conceptually under AI Operations, with AI History retained for detailed historical review.
- System Health is routed into Governance to avoid duplicate administration surfaces.
- Alerts is replaced by Alerts Inbox.

Pages split:

- Live Monitoring remains a command center, while Camera Events handles replay and evidence history.
- Plaza and lane administration are separate because they represent different operational objects and lifecycle controls.

## Screen Audit

Executive Command:

- Business purpose: command-level mission visibility.
- User goal: understand fraud exposure, infrastructure health, traffic, and revenue status quickly.
- Primary user: supervisor.
- Issues addressed: replaced generic KPI-card dashboard with operational dashboard sections.
- Remaining recommendation: add drill-down links from every KPI to source records.

Live Monitoring:

- Business purpose: real-time surveillance and detection triage.
- User goal: monitor cameras, inspect detections, and escalate events.
- Primary user: operator.
- Issues addressed: command header, camera grid, evidence timeline, system KPIs, queue structure.
- Remaining recommendation: add keyboard shortcuts, multi-camera wall presets, and operator shift handoff.

Alerts Inbox:

- Business purpose: central triage queue.
- User goal: acknowledge, assign, escalate, or mark false positives.
- Primary user: operator and fraud analyst.
- Remaining recommendation: add bulk actions, SLA timers, and alert ownership locking.

Fraud Detection:

- Business purpose: model-assisted plate and fraud verification.
- User goal: upload evidence and review model result, confidence, risk, and explanations.
- Primary user: fraud analyst.
- Issues addressed: clearer AI verification flow and explainability panel.
- Remaining recommendation: persist upload sessions into investigation cases.

AI Operations:

- Business purpose: model performance and governance.
- User goal: monitor confidence, drift, false positives, thresholds, and risk distributions.
- Primary user: AI operator and administrator.
- Remaining recommendation: add model version comparison and threshold simulation.

Investigation Workspace:

- Business purpose: digital forensics case review.
- User goal: inspect evidence, timelines, vehicle profiles, and AI rationale.
- Primary user: investigator.
- Remaining recommendation: add multi-window evidence comparison and signed export packets.

Vehicle Intelligence:

- Business purpose: vehicle profile and journey analysis.
- User goal: search vehicle, inspect registry, blacklist, FASTag, and travel history.
- Primary user: investigator.
- Issues addressed: upgraded to profile, risk signals, and journey timeline layout.
- Remaining recommendation: add cross-camera matching graph.

Maps & Analytics:

- Business purpose: spatial operations awareness.
- User goal: identify plaza hotspots, congestion, and regional risk.
- Primary user: supervisor and analyst.
- Issues addressed: map-first command canvas, hotspot ranking, overlays, and visual analytics guidance.
- Remaining recommendation: add historical playback and vehicle route animation.

Reports:

- Business purpose: governed operational and executive export.
- User goal: generate fraud, revenue, and executive reports.
- Primary user: supervisor, finance, auditor.
- Issues addressed: reporting lens, templates, transaction stream, export workflow.
- Remaining recommendation: add scheduled report builder and approval workflow.

Camera Fleet:

- Business purpose: camera endpoint administration.
- User goal: register, test, enable, disable, and maintain cameras.
- Primary user: administrator.
- Issues addressed: fleet KPIs, endpoint controls, and cleaner edit workflow.
- Remaining recommendation: add camera health diagnostics and preview thumbnails.

Plaza Management:

- Business purpose: master data governance for plazas.
- User goal: maintain plaza records, lanes, managers, status, and revenue context.
- Primary user: administrator.
- Remaining recommendation: add audit trail for record changes.

Lane Management:

- Business purpose: lane operations and performance management.
- User goal: configure lanes, camera assignments, queue length, and maintenance state.
- Primary user: operator and administrator.
- Remaining recommendation: remove corrupted comment characters and align any remaining radius/spacing with the design system.

Governance:

- Business purpose: platform health, access, audit, and policy visibility.
- User goal: monitor services, users, sessions, audit logs, and control readiness.
- Primary user: administrator.
- Remaining recommendation: add role permission matrix editing.

Settings:

- Business purpose: platform preference and policy configuration.
- User goal: configure notifications, privacy, updates, and regional defaults.
- Primary user: administrator.
- Issues addressed: light-theme policy-oriented settings page.
- Remaining recommendation: split personal preferences from organization policy in a future release.

Search:

- Business purpose: unified intelligence retrieval.
- User goal: find vehicles, FASTag IDs, transactions, alerts, cases, and events quickly.
- Primary user: all operational users.
- Issues addressed: global search workspace with result metadata and recent queries.
- Remaining recommendation: add natural-language search and saved search filters.

## Design System

Theme:

- Light only.
- Background: cool operational gray-blue.
- Surfaces: white panels with slate borders.
- Accent: teal for primary action and live operational state.
- Risk: red for critical, amber for warning, green for clear, slate for neutral.

Typography:

- Compact dashboard hierarchy.
- Large type only for page headers and primary metrics.
- Uppercase tracking used for metadata labels only.

Components:

- Buttons: primary, secondary, danger, outline.
- Cards: use for bounded tools and repeated objects only.
- Badges: state, risk, SLA, model status.
- Tables: dense, sortable future target.
- Side panels: evidence, replay, queue detail.
- Empty states: actionable and domain-specific.
- Skeletons: route-level and data-level loading states.

Motion:

- Use small page fade/slide transitions.
- Use pulse only for live state.
- Chart animations should be short and non-decorative.
- Detection animations should communicate acquisition, confidence, and escalation.

## Recommended Advanced Features

Priority order:

1. Natural-language command search: high value, medium complexity.
2. AI alert summaries: high value, low-medium complexity.
3. Predictive fraud hotspot forecasting: high value, high complexity.
4. False-positive analysis: high value, medium complexity.
5. Model explainability timeline: medium-high value, medium complexity.
6. Vehicle relationship graph: high value, high complexity.
7. Incident prediction: medium value, high complexity.

## Frontend Architecture Recommendations

- Keep React, TypeScript, Vite, Tailwind, React Query, Recharts, Leaflet.
- Use lazy routes for heavy pages.
- Add virtualized tables for alerts, transactions, camera events, and cases.
- Split Live Monitoring into command, camera wall, detection queue, evidence panel, and system telemetry components.
- Add WebSocket state management for 100+ cameras and thousands of detections.
- Add route prefetching for adjacent workflows: alert to investigation, vehicle to case, map to plaza.

## Remaining Engineering Work

- Verify lazy-route build once the local Windows paging-file issue is resolved.
- Refactor Camera Event History into the same visual system as Investigation.
- Clean corrupted comment characters in Lane Management.
- Convert or remove inactive legacy pages: AiDashboard, Alerts, SystemHealth.
- Add browser QA for desktop, tablet, and mobile.
- Add accessibility QA for keyboard navigation, contrast, landmarks, and focus states.
