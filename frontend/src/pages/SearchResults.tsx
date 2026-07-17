import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Clock, Database, FileSearch, Search, ShieldAlert } from "lucide-react";
import { fetchSearchHistory, fetchSearchResults } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function SearchResults() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get("q") ?? "";

  const { data, isLoading, error } = useQuery({
    queryKey: ["search-results", query],
    queryFn: () => fetchSearchResults(query),
    enabled: Boolean(query),
  });

  const historyQuery = useQuery({
    queryKey: ["search-history"],
    queryFn: fetchSearchHistory,
    staleTime: 1000 * 60 * 5,
  });

  const results = data?.results ?? [];
  const noResults = !isLoading && !results.length;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Global intelligence search</p>
              <h1 className="mt-2 text-2xl font-semibold text-slate-950">{query ? `Results for ${query}` : "Search toll intelligence"}</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Search vehicles, FASTag IDs, transaction records, alerts, cases, and platform events from one operational workspace.
              </p>
            </div>
            <Badge tone="teal">{data?.type ?? "global"}</Badge>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <SummaryTile icon={Database} label="Indexed records" value={String(data?.total ?? results.length)} />
            <SummaryTile icon={ShieldAlert} label="Risk signals" value={String(results.filter((item) => item.type?.toLowerCase().includes("alert")).length)} />
            <SummaryTile icon={Clock} label="Recent queries" value={String((historyQuery.data ?? []).length)} />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Search size={17} className="text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-950">Recent searches</h2>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {(historyQuery.data ?? []).length ? (
              (historyQuery.data ?? []).map((item) => (
                <Button key={item.query} variant="secondary" size="sm" onClick={() => navigate(`/search?q=${encodeURIComponent(item.query)}`)}>
                  {item.query}
                </Button>
              ))
            ) : (
              <p className="text-sm text-slate-500">No recent search history.</p>
            )}
          </div>
        </Card>
      </section>

      {isLoading ? (
        <Card className="p-5">
          <div className="space-y-3">
            <div className="h-4 w-1/4 animate-pulse rounded bg-slate-200" />
            <div className="h-5 w-full animate-pulse rounded bg-slate-200" />
            <div className="h-28 animate-pulse rounded bg-slate-200" />
          </div>
        </Card>
      ) : error || noResults ? (
        <Card className="p-8 text-center">
          <FileSearch className="mx-auto text-slate-400" size={32} />
          <p className="mt-3 text-sm font-semibold text-slate-800">No matching results found.</p>
          <p className="mt-1 text-sm text-slate-500">Try a vehicle number, FASTag, transaction ID, plaza name, or alert keyword.</p>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {["FASTag ID", "Transaction ID", "Toll plaza"].map((hint) => (
              <div key={hint} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                Search by {hint}
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <section className="space-y-3">
          {results.map((item, index) => (
            <Card key={`${item.type}-${index}`} className="p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{item.type}</span>
                    <h3 className="truncate text-lg font-semibold text-slate-950">{item.title}</h3>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{item.subtitle}</p>
                </div>
                <div className="flex max-w-xl flex-wrap justify-start gap-2 md:justify-end">
                  {Object.entries(item.details || {}).slice(0, 5).map(([key, value]) => (
                    <span key={key} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-600">
                      {key}: {String(value)}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </section>
      )}
    </motion.div>
  );
}

function SummaryTile({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Database }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <Icon size={16} className="text-teal-600" />
      <p className="mt-2 text-xl font-semibold text-slate-950">{value}</p>
      <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{label}</p>
    </div>
  );
}
