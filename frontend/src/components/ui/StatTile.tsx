import type { HTMLAttributes } from "react";
import { cn } from "./utils";

type StatTileProps = HTMLAttributes<HTMLDivElement> & {
  label: string;
  value: string;
  tone?: "default" | "blue" | "teal" | "green" | "amber" | "red";
};

const toneCls = {
  default: "bg-slate-50 dark:bg-slate-800/60",
  blue: "bg-blue-500/8 dark:bg-blue-500/10",
  teal: "bg-teal-500/8 dark:bg-teal-500/10",
  green: "bg-emerald-500/8 dark:bg-emerald-500/10",
  amber: "bg-amber-500/8 dark:bg-amber-500/10",
  red: "bg-red-500/8 dark:bg-red-500/10",
};

export function StatTile({ label, value, tone = "default", className, ...props }: StatTileProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200 p-3 dark:border-slate-700/60",
        toneCls[tone],
        className,
      )}
      {...props}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}
