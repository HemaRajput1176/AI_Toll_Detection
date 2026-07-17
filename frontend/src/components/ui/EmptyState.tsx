import type { LucideIcon } from "lucide-react";
import { cn } from "./utils";

type EmptyStateProps = {
  message?: string;
  icon?: LucideIcon;
  className?: string;
};

export function EmptyState({ message = "No records found.", icon: Icon, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex min-h-36 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center dark:border-slate-700/60 dark:bg-slate-800/20",
        className,
      )}
    >
      {Icon && <Icon size={24} className="text-slate-300 dark:text-slate-600" />}
      <p className="text-sm text-slate-400 dark:text-slate-500">{message}</p>
    </div>
  );
}
