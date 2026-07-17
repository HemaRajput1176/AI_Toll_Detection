import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Cable, CarFront, Loader2, ScanLine, ShieldAlert, UploadCloud } from "lucide-react";
import { useState } from "react";
import { ChartFrame } from "../components/charts/ChartFrame";
import { FraudBarChart } from "../components/charts/FraudBarChart";
import { HighRiskCasesTable } from "../components/tables/HighRiskCasesTable";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { fetchFraud, uploadAndDetectPlate } from "../services/api";

export function FraudDetection() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["fraud"], queryFn: fetchFraud });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detectionResult, setDetectionResult] = useState<any>(null);

  const mutation = useMutation({
    mutationFn: (file: File) => uploadAndDetectPlate(file),
    onSuccess: (res) => {
      setDetectionResult(res);
      queryClient.invalidateQueries({ queryKey: ["fraud"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setDetectionResult(null);
  };

  if (!data) return <div className="text-sm text-slate-500">Loading fraud data...</div>;

  const icons = [Cable, ScanLine, CarFront, ShieldAlert];
  const metrics = data.categories.map((category, index) => ({
    label: category.name,
    value: `${category.value}%`,
    icon: icons[index % icons.length],
    tone: category.name.toLowerCase().includes("tail") || category.name.toLowerCase().includes("black") ? "red" : "amber",
  }));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">AI fraud detection</p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-950">Plate verification and risk scoring</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              Upload vehicle evidence, run YOLO and OCR, review explainability, and convert model output into fraud investigation signals.
            </p>
          </div>
          <Badge tone="teal">Model assisted</Badge>
        </div>
      </Card>

      <section className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">Evidence upload</h2>
              <p className="mt-1 text-sm text-slate-600">Run single-image plate detection against the trained backend model.</p>
            </div>
            <UploadCloud size={19} className="text-teal-700" />
          </div>

          <div className="relative flex min-h-72 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 transition hover:border-teal-500">
            <input type="file" accept="image/*" onChange={handleFileChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            {previewUrl ? (
              <img src={previewUrl} alt="Selected upload" className="max-h-64 rounded-md object-contain" />
            ) : (
              <div className="text-center">
                <UploadCloud className="mx-auto mb-3 text-slate-400" size={34} />
                <span className="block text-sm font-semibold text-slate-600">Click or drag vehicle evidence here</span>
                <span className="mt-1 block text-xs text-slate-500">JPG and PNG supported</span>
              </div>
            )}
          </div>

          <Button onClick={() => selectedFile && mutation.mutate(selectedFile)} disabled={!selectedFile || mutation.isPending} className="mt-4 w-full gap-2">
            {mutation.isPending ? <Loader2 className="animate-spin" size={16} /> : <ScanLine size={16} />}
            Analyze with AI model
          </Button>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <ShieldAlert size={18} className="text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-950">Detection result</h2>
          </div>
          {mutation.isPending ? (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
              <Loader2 className="mb-3 animate-spin text-teal-700" size={26} />
              <span className="text-sm font-semibold text-slate-600">Running YOLO and OCR...</span>
            </div>
          ) : detectionResult ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Plate number</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-slate-950">{detectionResult.plate || "UNKNOWN"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ResultRow label="YOLO confidence" value={`${detectionResult.confidence}%`} />
                <ResultRow label="OCR confidence" value={`${detectionResult.ocr_confidence ?? 0}%`} />
                <ResultRow label="AI confidence" value={`${detectionResult.ai_confidence ?? 0}%`} />
                <ResultRow label="Risk score" value={`${detectionResult.risk_score}/100`} />
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-950">Risk assessment</span>
                  <Badge tone={detectionResult.risk_band === "Critical" || detectionResult.risk_band === "High" ? "red" : detectionResult.risk_band === "Medium" ? "amber" : "green"}>
                    {detectionResult.risk_band || "Low"} | {detectionResult.category}
                  </Badge>
                </div>

                {/* Database Vehicle Owner Record */}
                {detectionResult.vehicle_db_record ? (
                  <div className="mt-2 p-2.5 rounded-lg bg-blue-50/60 border border-blue-100 text-xs space-y-1">
                    <p className="font-bold text-blue-900 uppercase tracking-wider text-[10px]">Registered Database Record</p>
                    <div className="flex justify-between text-slate-700">
                      <span>Owner: <strong>{detectionResult.vehicle_db_record.owner_name}</strong></span>
                      <span>Class: <strong>{detectionResult.vehicle_db_record.vehicle_class}</strong></span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>FASTag ID: <strong className="font-mono">{detectionResult.vehicle_db_record.fastag_id || "NO_TAG"}</strong></span>
                      <span>Blacklisted: <strong className={detectionResult.vehicle_db_record.is_blacklisted ? "text-red-600" : "text-emerald-600"}>{detectionResult.vehicle_db_record.is_blacklisted ? "YES" : "NO"}</strong></span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-100 text-[11px] text-amber-800 font-medium">
                    Vehicle plate not found in database registry. Marked as Unregistered / Unknown Visitor.
                  </div>
                )}

                <div className="mt-3 space-y-2">
                  {(detectionResult.explanations || []).map((item: string) => (
                    <p key={item} className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700 font-medium border border-slate-100">
                      {item}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-h-72 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
              Upload evidence to generate a model result.
            </div>
          )}
        </Card>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.length ? (
          metrics.map(({ icon: Icon, ...metric }) => <FraudMetric key={metric.label} {...metric} icon={Icon} />)
        ) : (
          <Card className="p-4 text-sm text-slate-500 sm:col-span-2 xl:col-span-4">No fraud alert categories found yet.</Card>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1.2fr]">
        <ChartFrame title="Fraud detection trend" description="From saved transaction records" badge="Database">
          <FraudBarChart data={data.hourlyDetections} />
        </ChartFrame>
        <HighRiskCasesTable cases={data.cases} />
      </section>
    </motion.div>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function FraudMetric({ label, value, icon: Icon, tone }: { label: string; value: string; icon: typeof Cable; tone: string }) {
  return (
    <Card className="p-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-teal-700">
        <Icon size={17} />
      </div>
      <p className="mt-3 text-xl font-semibold text-slate-950">{value}</p>
      <p className="text-sm text-slate-600">{label}</p>
      <Badge tone={tone as "red" | "amber"} className="mt-3">Saved alerts</Badge>
    </Card>
  );
}
