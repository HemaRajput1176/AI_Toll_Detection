import { cn } from "./utils";
import type { ReactNode } from "react";

type Column<T> = {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
};

type SectionTableProps<T> = {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  emptyMessage?: string;
  className?: string;
};

export function SectionTable<T extends Record<string, unknown>>({
  columns,
  data,
  rowKey,
  emptyMessage = "No records found.",
  className,
}: SectionTableProps<T>) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-400 dark:border-slate-700/60">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn("pb-2 pr-3 font-semibold last:pr-0", col.className)}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 && (
            <tr>
              <td
                colSpan={columns.length}
                className="py-8 text-center text-slate-400 dark:text-slate-500"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
          {data.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn("py-2.5 pr-3 text-slate-700 last:pr-0 dark:text-slate-300", col.className)}
                >
                  {col.render ? col.render(row) : String(row[col.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
