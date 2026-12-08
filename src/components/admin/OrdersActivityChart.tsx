"use client";

import { useState } from "react";

export interface DayBucket {
  label: string;
  shortDate: string;
  fullLabel: string;
  count: number;
}

/**
 * Lightweight HTML/CSS flex bar chart — crisp geometry across all screen
 * widths with interactive hover tooltip, Y-axis gridlines, and readable dates.
 */
export function OrdersActivityChart({
  data,
  totalRevenueFormatted,
}: {
  data: DayBucket[];
  totalRevenueFormatted?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const totalOrders = data.reduce((sum, d) => sum + d.count, 0);
  const avgPerDay = data.length > 0 ? (totalOrders / data.length).toFixed(1) : "0.0";
  const max = Math.max(1, ...data.map((d) => d.count));
  const midTick = Math.ceil(max / 2);

  return (
    <div className="bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-sm font-semibold text-[#1c1917]">Order Volume</h2>
          <p className="text-xs text-[#78716c] mt-0.5">
            Daily orders placed over the last {data.length} days
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div>
            <p className="text-[11px] font-medium text-[#78716c]">14-day orders</p>
            <p className="text-lg font-semibold text-[#1c1917] tabular-nums leading-tight mt-0.5">
              {totalOrders}
            </p>
          </div>
          <div className="h-7 w-px bg-[#efe9e2] hidden sm:block" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-medium text-[#78716c]">Daily avg</p>
            <p className="text-lg font-semibold text-[#1c1917] tabular-nums leading-tight mt-0.5">
              {avgPerDay}/day
            </p>
          </div>
          {totalRevenueFormatted && (
            <>
              <div className="h-7 w-px bg-[#efe9e2] hidden sm:block" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-medium text-[#78716c]">14-day value</p>
                <p className="text-lg font-semibold text-[#1c1917] tabular-nums leading-tight mt-0.5">
                  {totalRevenueFormatted}
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        {/* Y-axis ticks */}
        <div
          className="h-44 flex flex-col justify-between items-end pr-1 text-[11px] text-stone-400 tabular-nums select-none shrink-0"
          aria-hidden="true"
        >
          <span>{max}</span>
          <span>{midTick}</span>
          <span>0</span>
        </div>

        {/* Plot container */}
        <div className="flex-1 min-w-0">
          <div
            className="relative h-44 flex items-end gap-1.5 sm:gap-2"
            role="img"
            aria-label={`${data.length}-day order volume bar chart`}
          >
            {/* Horizontal gridlines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none" aria-hidden="true">
              <div className="border-t border-dashed border-[#efe9e2]" />
              <div className="border-t border-dashed border-[#efe9e2]" />
              <div className="border-t border-[#e7e2da]" />
            </div>

            {data.map((d, i) => {
              const pct = (d.count / max) * 100;
              const isToday = i === data.length - 1;
              const isHovered = hoveredIdx === i;

              return (
                <div
                  key={d.fullLabel}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative flex-1 h-full flex items-end justify-center group cursor-default z-10"
                >
                  {isHovered && (
                    <div
                      className={`absolute -top-9 z-20 bg-[#1c1917] text-white text-xs px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none tabular-nums ${
                        i === 0
                          ? "left-0"
                          : i === data.length - 1
                            ? "right-0"
                            : "left-1/2 -translate-x-1/2"
                      }`}
                    >
                      <span className="font-medium">{d.fullLabel}</span>
                      <span className="text-stone-400 mx-1.5">·</span>
                      <span>
                        {d.count} order{d.count === 1 ? "" : "s"}
                      </span>
                    </div>
                  )}

                  {d.count > 0 ? (
                    <div
                      style={{ height: `${Math.max(pct, 6)}%` }}
                      className={`w-full max-w-[32px] rounded-t-md transition-colors duration-150 ${
                        isHovered || isToday
                          ? "bg-[#b8860b]"
                          : "bg-[#3d4f5f] group-hover:bg-[#b8860b]"
                      }`}
                    />
                  ) : (
                    <div
                      className={`w-full max-w-[32px] h-[2px] rounded-full transition-colors duration-150 ${
                        isHovered ? "bg-stone-400" : "bg-[#e7e2da]"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* X-axis short dates */}
          <div className="flex gap-1.5 sm:gap-2 mt-2.5">
            {data.map((d, i) => {
              const showLabel =
                i === 0 || i === data.length - 1 || i === 4 || i === 9;
              return (
                <div key={d.fullLabel} className="flex-1 text-center min-w-0">
                  {showLabel && (
                    <span className="text-[11px] text-stone-400 tabular-nums whitespace-nowrap">
                      {d.shortDate}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
