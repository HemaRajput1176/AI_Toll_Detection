import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  CalendarClock,
  Download,
  FileBarChart2,
  FileText,
  LayoutGrid,
  PlayCircle,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardDescription, CardHeader, CardTitle } from "../components/ui/Card";
import {
  exportReportExcel,
  fetchReportSummary,
  generateDailyFraudPDF,
  generateExecutiveSummaryPDF,
} from "../services/api";

type ReportSummary = {
  total_transactions: number;
  total_revenue: number;
  success_count: number;
  failed_count: number;
  top_plaza: string;
  top_plaza_count: number;
  recent_transactions: Array<{ plate: string; status: string; plaza: string; amount: number; detected_at: string }>;
};

const reportTemplates = [
  {
    title: "Daily Fraud Dossier",
    body: "Operational summary of blocked tolls, suspicious vehicles, escalations, and AI evidence.",
    action: "Generate PDF",
    icon: FileText,
    handler: generateDailyFraudPDF,
    filename: "daily_fraud_report.pdf",
    cadence: "On-demand",
  },
  {
    title: "Revenue Reconciliation",
    body: "Plaza-wise reconciliation, leakage patterns, and exception handling for finance and audit.",
    action: "Export Excel",
    icon: FileBarChart2,
    handler: exportReportExcel,
    filename: "revenue_audit.xlsx",
    cadence: "Scheduled nightly",
  },
  {
    title: "Executive Board Pack",
    body: "Leadership-ready summary with trends, risk posture, and mission-critical platform movement.",
    action: "Create Summary",
    icon: ShieldAlert,
    handler: generateExecutiveSummaryPDF,
    filename: "executive_summary.pdf",
    cadence: "Weekly / monthly",
  },
];

const deliveryChannels = [
  { label: "Email distribution", value: "18 recipients" },
  { label: "Secure export", value: "Enabled" },
  { label: "Auto scheduling", value: "Active" },
  { label: "Retention", value: "180 days" },
];

function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

export function Reports() {
  const { data: summary, isLoading } = useQuery<ReportSummary>({
    queryKey: ["reportSummary"],
    queryFn: fetchReportSummary,
  });
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedView, setSelectedView] = useState<"executive" | "operations" | "audit">("executive");

  const exportStats = useMemo(
    () => [
      { label: "Total transactions", value: summary?.total_transactions ?? 0, suffix: "" },
      { label: "Total revenue", value: summary?.total_revenue ?? 0, suffix: "INR" },
      { label: "Successful", value: summary?.success_count ?? 0, suffix: "" },
      { label: "Flagged", value: summary?.failed_count ?? 0, suffix: "" },
    ],
    [summary],
  );

  const handleReportAction = async (handler: () => Promise<Blob>, filename: string) => {
    setLoading(filename);
    setMessage(null);
    try {
      const blob = await handler();
      downloadBlob(blob, filename);
      setMessage(`${filename} prepared successfully.`);
    } catch {
      setMessage("Report generation failed. Retry or inspect backend availability.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <Card className="overflow-hidden border border-slate-200/80 bg-white shadow-sm">
        <div className="grid gap-4 p-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <Badge tone="teal" className="w-fit">Reporting & export center</Badge>
            <div>
              <h1 className="text-2xl font-semibold text-slate-950">Mission reporting for operations, finance, and leadership</h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-600">
                Generate governed reports, manage recurring exports, and review the latest transaction and fraud activity from a single enterprise workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button className="gap-2" onClick={() => handleReportAction(generateExecutiveSummaryPDF, "executive_summary.pdf")}>
                <Download size={16} /> Generate executive pack
              </Button>
              <Button variant="secondary" className="gap-2" onClick={() => handleReportAction(generateDailyFraudPDF, "daily_fraud_report.pdf")}>
                <ShieldAlert size={16} /> Generate fraud dossier
              </Button>
              <Button
                variant="secondary"
                className="gap-2"
                onClick={() => setSelectedView((prev) => (prev === "executive" ? "operations" : prev === "operations" ? "audit" : "executive"))}
              >
                <LayoutGrid size={16} /> Switch view
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {deliveryChannels.map((item) => (
                <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{item.label}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <Card className="border-slate-200 bg-slate-50/80 p-4">
            <CardHeader className="px-0 pt-0">
              <div>
                <CardTitle>Selected reporting lens</CardTitle>
                <CardDescription>Optimized for different executive and operational audiences.</CardDescription>
              </div>
            </CardHeader>
            <div className="space-y-3">
              {[
                { key: "executive", title: "Executive", detail: "Board pack, trends, risk posture" },
                { key: "operations", title: "Operations", detail: "Shift actions, daily activity, alerts" },
                { key: "audit", title: "Audit", detail: "Exceptions, reconciliation, evidence" },
              ].map((item) => (
                <button
                  key={item.key}
                  className={`flex w-full items-start justify-between rounded-2xl border px-4 py-3 text-left transition ${
                    selectedView === item.key ? "border-teal-400 bg-teal-50" : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                  onClick={() => setSelectedView(item.key as typeof selectedView)}
                >
                  <div>
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-sm text-slate-600">{item.detail}</p>
                  </div>
                  <Sparkles className={selectedView === item.key ? "text-teal-600" : "text-slate-400"} size={16} />
                </button>
              ))}
            </div>
          </Card>
        </div>
      </Card>

      {message && (
        <Card className="border-l-4 border-teal-500 bg-teal-50 p-4 text-sm text-teal-900">
          {message}
        </Card>
      )}

      <section className="grid gap-4 xl:grid-cols-4">
        {exportStats.map((item) => (
          <Card key={item.label} className="p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{item.label}</p>
            <div className="mt-2 flex items-end justify-between gap-3">
              <p className="text-2xl font-semibold text-slate-950">
                {isLoading
                  ? "…"
                  : typeof item.value === "number" && item.label === "Total revenue"
                    ? `₹${item.value.toFixed(2)}`
                    : item.value.toString()}
              </p>
              <TrendingUp className="text-emerald-600" size={16} />
            </div>
            <p className="mt-2 text-xs text-slate-500">{item.suffix || "Live from backend summary"}</p>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        {reportTemplates.map((report) => (
          <Card key={report.title} className="flex h-full flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                <report.icon size={20} />
              </div>
              <Badge tone="slate">{report.cadence}</Badge>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-950">{report.title}</h2>
            <p className="mt-2 flex-1 text-sm text-slate-600">{report.body}</p>
            <Button className="mt-5 gap-2" onClick={() => handleReportAction(report.handler, report.filename)} disabled={loading !== null}>
              {loading === report.filename ? "Preparing…" : report.action}
            </Button>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Recent transaction stream</h2>
              <p className="text-sm text-slate-600">The latest activity that feeds report exports and exception review.</p>
            </div>
            <Button variant="secondary" size="sm" className="gap-2" onClick={() => setMessage("Refresh the report to pull the latest summary snapshot.")}>
              <CalendarClock size={16} /> Refresh
            </Button>
          </div>
          <div className="mt-4 space-y-3">
            {!summary?.recent_transactions.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-sm text-slate-500">No recent transaction data found.</div>
            ) : (
              summary.recent_transactions.map((transaction, index) => (
                <div
                  key={`${transaction.plate}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-slate-950">{transaction.plate || "Unknown vehicle"}</p>
                    <p className="text-sm text-slate-600">
                      {transaction.status} at {transaction.plaza}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-950">₹{transaction.amount.toFixed(2)}</p>
                    <p className="text-xs text-slate-500">{new Date(transaction.detected_at).toLocaleString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <PlayCircle size={18} className="text-teal-600" />
            <h2 className="text-lg font-semibold text-slate-950">Export workflow</h2>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Reports are now treated as governed operational outputs with fixed templates, scheduled distribution, and clear audience targeting.
          </p>
          <div className="mt-4 space-y-3">
            {[
              "Select a reporting lens",
              "Generate or schedule a report",
              "Review summary and evidence references",
              "Distribute through secure channels",
            ].map((step, index) => (
              <div key={step} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">{index + 1}</div>
                <p className="text-sm text-slate-700">{step}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </motion.div>
  );
}
