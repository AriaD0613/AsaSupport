"use client";

import React, { useState } from "react";
import { ActivityCategory, CATEGORIES, EfficiencySlice } from "@/lib/scoring";
import { formatCapitalMillions } from "@/lib/jalali";

interface ActivityBarChartProps {
  title: string;
  subtitle?: string;
  counts: Record<ActivityCategory, number>;
}

export function ActivityBarChart({ title, subtitle, counts }: ActivityBarChartProps) {
  // برای مقیاس‌بندی منصفانه میله‌ها، جذب سرمایه را جداگانه نرمال می‌کنیم تا میله‌های عددی محو نشوند
  const nonCapitalMax = Math.max(
    1,
    ...CATEGORIES.filter((c) => c.key !== "capital").map((c) => Number(counts[c.key] || 0))
  );

  return (
    <div className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{title}</h4>
        {subtitle && (
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{subtitle}</span>
        )}
      </div>

      <div className="space-y-2">
        {CATEGORIES.map((cat) => {
          const val = Number(counts[cat.key] || 0);
          const isCapital = cat.key === "capital";
          const pct = isCapital
            ? Math.min(100, (val / 1500) * 100)
            : Math.min(100, (val / nonCapitalMax) * 100);

          return (
            <div key={cat.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate text-zinc-700 dark:text-zinc-300">
                    {cat.shortLabel}
                  </span>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {isCapital
                    ? val > 0
                      ? formatCapitalMillions(val)
                      : "۰"
                    : val.toLocaleString("fa-IR")}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${val > 0 ? Math.max(pct, 4) : 0}%`,
                    backgroundColor: cat.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface EfficiencyDonutChartProps {
  slices: EfficiencySlice[];
  totalActivitiesCount: number;
}

export function EfficiencyDonutChart({
  slices,
  totalActivitiesCount,
}: EfficiencyDonutChartProps) {
  const [hoveredKey, setHoveredKey] = useState<ActivityCategory | null>(null);

  const radius = 58;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = slices.map((slice) => {
    const startPct = cumulativePercent;
    cumulativePercent += slice.percent;
    const dashLength = (slice.percent / 100) * circumference;
    const dashOffset = -(startPct / 100) * circumference;
    return {
      ...slice,
      dashLength,
      dashOffset,
    };
  });

  const activeSlice = hoveredKey
    ? slices.find((s) => s.key === hoveredKey) || slices[0]
    : slices[0];

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          دایره بازدهی (۱۰۰٪)
        </h4>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          کل ثبت‌ها: {totalActivitiesCount.toLocaleString("fa-IR")}
        </span>
      </div>

      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <div className="mb-2 h-28 w-28 rounded-full border-[14px] border-zinc-200 dark:border-zinc-800" />
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            هنوز فعالیتی در این بازه ثبت نشده است
          </p>
        </div>
      ) : (
        <>
          <div className="relative mx-auto my-2 flex h-44 w-44 items-center justify-center">
            <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-zinc-200 dark:text-zinc-800"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.key}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredKey === seg.key ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              {activeSlice && (
                <>
                  <span
                    className="text-xl font-extrabold tabular-nums"
                    style={{ color: activeSlice.color }}
                  >
                    {activeSlice.percent.toLocaleString("fa-IR")}٪
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    {activeSlice.shortLabel}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pl-1">
            {slices.map((s) => (
              <div
                key={s.key}
                onMouseEnter={() => setHoveredKey(s.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-xs transition-colors ${
                  hoveredKey === s.key
                    ? "bg-zinc-200/80 dark:bg-zinc-800"
                    : "hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate text-zinc-700 dark:text-zinc-300">
                    {s.shortLabel}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span className="text-[11px] text-zinc-500">
                    ({s.count.toLocaleString("fa-IR")})
                  </span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">
                    {s.percent.toLocaleString("fa-IR")}٪
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
