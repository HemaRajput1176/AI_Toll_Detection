import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./utils";

type PageHeaderProps = {
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconTone?: "blue" | "teal" | "green" | "amber" | "red" | "purple" | "slate";
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

const iconTones = {
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
  teal: "bg-teal-500/10 text-teal-600 dark:text-teal-300",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
  red: "bg-red-500/10 text-red-600 dark:text-red-300",
  purple: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

export function PageHeader({
  title,
  description,
  icon: Icon,
  iconTone = "teal",
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "panel flex flex-wrap items-center justify-between gap-4",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        {Icon && (
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              iconTones[iconTone],
            )}
          >
            <Icon size={20} />
          </div>
        )}
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {title}
          </h1>
          {description && (
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
      </div>
      {(badge || actions) && (
        <div className="flex items-center gap-2">
          {badge}
          {actions}
        </div>
      )}
    </div>
  );
}
