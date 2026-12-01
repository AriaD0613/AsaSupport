"use client";

import React, { useState } from "react";
import { Award, ChevronDown, ChevronUp, Moon, Trophy, User } from "lucide-react";
import { AgentPerformanceSummary, CATEGORIES, TIER_UI } from "@/lib/scoring";
import { ActivityBarChart, EfficiencyDonutChart } from "./Charts";

interface LeaderboardViewProps {
  leaderboard: AgentPerformanceSummary[];
  activeRange: { startJalali: string; endJalali: string };
  todayJalali: string;
  currentAgentId?: string;
  onInspectAgent?: (agentId: string) => void;
}

export function LeaderboardView({
  leaderboard,
  activeRange,
  todayJalali,
  currentAgentId,
  onInspectAgent,
}: LeaderboardViewProps) {
  const [expandedScores, setExpandedScores] = useState<Record<string, boolean>>({});

  const toggleBreakdown = (id: string) => {
    setExpandedScores((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (leaderboard.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          هنوز هیچ اکانت پشتیبانی ثبت نشده است. ادمین می‌تواند از مسیر <code className="rounded bg-zinc-200 px-1.5 py-0.5 text-xs dark:bg-zinc-800">/admin</code> پشتیبان‌ها را اضافه کند.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* نوار رتبه‌بندی سریع رنک ۱ تا آخر */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              رده‌بندی زنده پشتیبان‌ها (بر اساس امتیاز کل)
            </h2>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            بازه محاسبه: {activeRange.startJalali} تا {activeRange.endJalali}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {leaderboard.map((agent) => {
            const isMe = currentAgentId === agent.agentId;
            const rankColors =
              agent.rank === 1
                ? "border-amber-400/70 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : agent.rank === 2
                ? "border-zinc-400/70 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300"
                : agent.rank === 3
                ? "border-orange-500/60 bg-orange-500/10 text-orange-600 dark:text-orange-400"
                : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300";

            return (
              <a
                key={agent.agentId}
                href={`#agent-card-${agent.agentId}`}
                className={`flex items-center justify-between rounded-xl border p-3 transition-colors hover:border-red-500/60 ${rankColors} ${
                  isMe ? "ring-2 ring-red-500/60" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/10 text-sm font-black dark:bg-white/10">
                    #{agent.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {agent.displayName}
                      </span>
                      {isMe && (
                        <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          شما
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span>امروز: {agent.todayActivitiesCount.toLocaleString("fa-IR")}</span>
                      {agent.isNightShift && (
                        <span className="inline-flex items-center gap-0.5 text-indigo-500 dark:text-indigo-400">
                          <Moon className="h-3 w-3" /> شیفت شب
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-base font-black tabular-nums text-zinc-900 dark:text-zinc-50">
                    {agent.totalScore.toLocaleString("fa-IR")}
                  </div>
                  <div className="text-[10px] text-zinc-500">امتیاز</div>
                </div>
              </a>
            );
          })}
        </div>
      </div>

      {/* کارت‌های کامل سه‌نموداره هر پشتیبان (مرتب‌شده از رنک ۱ به پایین) */}
      {leaderboard.map((agent) => {
        const isMe = currentAgentId === agent.agentId;
        const isExpanded = Boolean(expandedScores[agent.agentId]);

        return (
          <section
            id={`agent-card-${agent.agentId}`}
            key={agent.agentId}
            className={`overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-zinc-900 ${
              agent.rank === 1
                ? "border-amber-500/60"
                : isMe
                ? "border-red-500/60"
                : "border-zinc-200 dark:border-zinc-800"
            }`}
          >
            {/* هدر کارت */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-sm font-black ${
                    agent.rank === 1
                      ? "bg-amber-500 text-zinc-950"
                      : agent.rank === 2
                      ? "bg-zinc-300 text-zinc-900 dark:bg-zinc-600 dark:text-white"
                      : agent.rank === 3
                      ? "bg-orange-500 text-white"
                      : "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  <Award className="h-4 w-4" />
                  رنک {agent.rank.toLocaleString("fa-IR")}
                </span>

                <h3 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">
                  {agent.displayName}
                </h3>

                {isMe && (
                  <span className="rounded-full bg-red-600/15 px-2.5 py-0.5 text-xs font-bold text-red-600 dark:text-red-400">
                    پنل شما
                  </span>
                )}

                {agent.isNightShift && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    <Moon className="h-3.5 w-3.5" />
                    شیفت شب (امتیاز ×۲)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div>
                    <div className="text-[10px] text-zinc-500">امتیاز کل</div>
                    <div className="text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                      {agent.totalScore.toLocaleString("fa-IR")}
                    </div>
                  </div>
                  {agent.manualAdjustmentsSum !== 0 && (
                    <div className="border-r border-zinc-200 pr-2.5 text-[11px] dark:border-zinc-700">
                      <div className="text-zinc-500">تغییر دستی ادمین</div>
                      <div
                        className={`font-bold tabular-nums ${
                          agent.manualAdjustmentsSum > 0
                            ? "text-emerald-500"
                            : "text-red-500"
                        }`}
                      >
                        {agent.manualAdjustmentsSum > 0 ? "+" : ""}
                        {agent.manualAdjustmentsSum.toLocaleString("fa-IR")}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleBreakdown(agent.agentId)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  جزئیات امتیاز
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {onInspectAgent && (
                  <button
                    type="button"
                    onClick={() => onInspectAgent(agent.agentId)}
                    className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                  >
                    مشاهده ریزفعالیت‌ها
                  </button>
                )}
              </div>
            </div>

            {/* جدول بازشونده تفکیک امتیاز و رده هر بخش */}
            {isExpanded && (
              <div className="border-b border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {CATEGORIES.map((c) => {
                    const tier = agent.monthlyTiers[c.key];
                    const ui = TIER_UI[tier];
                    return (
                      <div
                        key={c.key}
                        className="rounded-xl border border-zinc-200 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div className="mb-1 flex items-center justify-between gap-1">
                          <span className="truncate font-semibold text-zinc-800 dark:text-zinc-200">
                            {c.shortLabel}
                          </span>
                          <span className="font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                            +{agent.categoryScores[c.key].toLocaleString("fa-IR")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="text-zinc-500">
                            بازه: {agent.monthlyCounts[c.key].toLocaleString("fa-IR")}
                          </span>
                          {c.hasTier && (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 font-bold ${ui.bgClass} ${ui.textClass} ${ui.borderClass}`}
                            >
                              {ui.label}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* سه نمودار اصلی پشتیبان */}
            <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-3">
              <ActivityBarChart
                title="نمودار عملکرد امروز"
                subtitle={todayJalali}
                counts={agent.dailyCounts}
              />
              <ActivityBarChart
                title="نمودار عملکرد بازه (ماهیانه)"
                subtitle={`${activeRange.startJalali} تا ${activeRange.endJalali}`}
                counts={agent.monthlyCounts}
              />
              <EfficiencyDonutChart
                slices={agent.efficiencyDonut}
                totalActivitiesCount={agent.totalActivitiesCount}
              />
            </div>

            {/* نام پشتیبان دقیقاً در زیر نمودارهای مربوط به او */}
            <div className="flex items-center justify-center gap-2 border-t border-zinc-200 bg-zinc-50 py-2.5 text-sm font-extrabold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-100">
              <User className="h-4 w-4 text-red-500" />
              <span>{agent.displayName}</span>
              <span className="text-xs font-normal text-zinc-500">
                (رتبه {agent.rank.toLocaleString("fa-IR")} — امتیاز کل:{" "}
                {agent.totalScore.toLocaleString("fa-IR")})
              </span>
            </div>
          </section>
        );
      })}
    </div>
  );
}
