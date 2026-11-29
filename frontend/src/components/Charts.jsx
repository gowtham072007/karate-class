import React from "react";
import { formatCurrency } from "../utils/format";

export function AttendanceBarChart({ data = [] }) {
  const maxVal = Math.max(
    1,
    ...data.map((d) => (d.present || 0) + (d.absent || 0))
  );

  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-4 mb-3 text-xs font-medium text-zinc-600">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-zinc-900 dark:bg-zinc-200 inline-block" />
          Present
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
          Absent
        </span>
      </div>
      <div className="grid grid-cols-10 gap-2 items-end h-44 pt-2 border-b border-zinc-200 pb-1">
        {data.map((item) => {
          const p = item.present || 0;
          const a = item.absent || 0;
          const pHeight = Math.round((p / maxVal) * 100);
          const aHeight = Math.round((a / maxVal) * 100);
          return (
            <div
              key={item.date}
              className="flex flex-col items-center justify-end h-full group"
              title={`${item.label}: ${p} Present, ${a} Absent`}
            >
              <div className="w-full flex items-end justify-center gap-1 h-32">
                <div
                  className="w-2.5 sm:w-3 bg-zinc-900 dark:bg-zinc-200 rounded-t-sm transition-all duration-300 group-hover:bg-zinc-700 dark:group-hover:bg-white"
                  style={{ height: `${Math.max(pHeight, p > 0 ? 6 : 0)}%` }}
                />
                <div
                  className="w-2.5 sm:w-3 bg-red-600 rounded-t-sm transition-all duration-300 group-hover:bg-red-500"
                  style={{ height: `${Math.max(aHeight, a > 0 ? 6 : 0)}%` }}
                />
              </div>
              <span className="text-[10px] text-zinc-500 mt-1.5 font-medium truncate max-w-full">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FeeCollectionChart({ data = [], currency = "₹" }) {
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.collected || 0, (d.collected || 0) + (d.pending || 0)))
  );

  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-4 mb-3 text-xs font-medium text-zinc-600">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
          Collected
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-zinc-300 inline-block" />
          Pending
        </span>
      </div>
      <div className="grid grid-cols-6 gap-3 items-end h-44 pt-2 border-b border-zinc-200 pb-1">
        {data.map((item) => {
          const c = item.collected || 0;
          const p = item.pending || 0;
          const cPct = Math.round((c / maxVal) * 100);
          const pPct = Math.round((p / maxVal) * 100);
          return (
            <div
              key={item.month}
              className="flex flex-col items-center justify-end h-full group"
              title={`${item.label}: Collected ${formatCurrency(c, currency)}, Pending ${formatCurrency(p, currency)}`}
            >
              <div className="w-full max-w-[36px] flex flex-col justify-end h-32 rounded-t-md overflow-hidden bg-zinc-100">
                {p > 0 && (
                  <div
                    className="w-full bg-zinc-300 transition-all duration-300"
                    style={{ height: `${Math.max(pPct, 4)}%` }}
                  />
                )}
                {c > 0 && (
                  <div
                    className="w-full bg-red-600 group-hover:bg-red-700 transition-all duration-300"
                    style={{ height: `${Math.max(cPct, 4)}%` }}
                  />
                )}
              </div>
              <span className="text-[11px] text-zinc-600 mt-1.5 font-semibold">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
