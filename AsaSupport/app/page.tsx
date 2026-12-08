"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Moon,
  PhoneCall,
  PlusCircle,
  Radio,
  RefreshCw,
  Shield,
  Trash2,
} from "lucide-react";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { LeaderboardView } from "@/components/LeaderboardView";
import { ActivityForms } from "@/components/ActivityForms";
import { CallListPanel } from "@/components/CallListPanel";
import { ActivityEditModal } from "@/components/ActivityEditModal";
import { ImageLightbox } from "@/components/ImageLightbox";
import {
  ActivityCategory,
  ActivityRecord,
  AgentPerformanceSummary,
  CATEGORIES,
  CATEGORY_MAP,
} from "@/lib/scoring";
import { formatPayloadSummary } from "@/lib/form-options";
import { broadcastLiveUpdate, subscribeLiveUpdates } from "@/lib/supabase-browser";

interface UserInfo {
  role: "agent" | "admin";
  agentId?: string;
  username: string;
  displayName: string;
  isNightShift?: boolean;
}

interface NowInfo {
  tehranDate: string;
  jalaliDate: string;
  jalaliVerbose: string;
  tehranTime: string;
  weekdayFa: string;
}

type AgentTab = "leaderboard" | "register" | "call_list" | "history" | "password";

const CALL_CATEGORIES = new Set<string>(["call_success", "call_followup", "call_failed"]);

export default function SupportPortalPage() {
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [nowInfo, setNowInfo] = useState<NowInfo | null>(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AgentTab>("leaderboard");
  const [leaderboard, setLeaderboard] = useState<AgentPerformanceSummary[]>([]);
  const [activeRange, setActiveRange] = useState({ startJalali: "", endJalali: "" });
  const [myActivities, setMyActivities] = useState<ActivityRecord[]>([]);
  const [historyCategory, setHistoryCategory] = useState<string>("all");
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(null);
  const [lightboxActivity, setLightboxActivity] = useState<ActivityRecord | null>(null);
  const [historyMsg, setHistoryMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [liveConnected, setLiveConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passMsg, setPassMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const liveConnectedRef = useRef(false);
  const inFlightRef = useRef(false);
  const tabRef = useRef<AgentTab>(tab);
  tabRef.current = tab;

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard?scope=agent", {
        cache: "no-store",
        credentials: "include",
        headers: { "x-panel-scope": "agent" },
      });
      if (!res.ok) return;
      const data = await res.json();
      setLeaderboard(data.leaderboard || []);
      setActiveRange(data.activeRange || { startJalali: "", endJalali: "" });
      if (data.now) setNowInfo(data.now);
    } catch {}
  }, []);

  const fetchMyActivities = useCallback(async () => {
    try {
      const params = new URLSearchParams({ scope: "agent" });
      if (historyCategory !== "all") params.set("category", historyCategory);
      const res = await fetch(`/api/activities?${params.toString()}`, {
        cache: "no-store",
        credentials: "include",
        headers: { "x-panel-scope": "agent" },
      });
      if (!res.ok) return;
      const data = await res.json();
      setMyActivities(data.activities || []);
    } catch {}
  }, [historyCategory]);

  // بهینه‌سازی سرعت: جلوگیری از درخواست‌های هم‌زمان تکراری و فقط خواندن دیتای تب فعال
  const refreshAll = useCallback(
    async (forceHistory = false) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setRefreshing(true);
      try {
        const tasks: Promise<void>[] = [fetchDashboard()];
        if (forceHistory || tabRef.current === "history") {
          tasks.push(fetchMyActivities());
        }
        await Promise.all(tasks);
        if (tabRef.current === "call_list") {
          setLiveTick((t) => t + 1);
        }
      } finally {
        inFlightRef.current = false;
        setRefreshing(false);
      }
    },
    [fetchDashboard, fetchMyActivities]
  );

  const refreshRef = useRef(refreshAll);
  refreshRef.current = refreshAll;

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me?scope=agent", {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (data.now) setNowInfo(data.now);
        if (data.authenticated && data.user?.role === "agent") {
          setUser(data.user);
        }
      } finally {
        setLoadingAuth(false);
      }
    })();
  }, []);

  // اصلاح کامل باگ کندی: اشتراک Realtime فقط یک‌بار برقرار می‌شود و هیچ لوپ قطع/وصلی ایجاد نمی‌کند
  useEffect(() => {
    if (!user?.agentId) return;
    refreshRef.current(false);

    const unsub = subscribeLiveUpdates(
      () => {
        refreshRef.current(false);
      },
      (connected) => {
        liveConnectedRef.current = connected;
        setLiveConnected(connected);
      }
    );

    // فقط اگر اتصال Realtime قطع بود، هر ۱۵ ثانیه یکبار و فقط در تب فعال بروزرسانی کن
    const fallbackInterval = setInterval(() => {
      if (document.visibilityState === "visible" && !liveConnectedRef.current) {
        refreshRef.current(false);
      }
    }, 15000);

    return () => {
      unsub();
      clearInterval(fallbackInterval);
    };
  }, [user?.agentId]);

  useEffect(() => {
    if (user?.agentId && tab === "history") {
      fetchMyActivities();
    }
  }, [user?.agentId, tab, historyCategory, fetchMyActivities]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginErr("");
    try {
      const res = await fetch("/api/auth/agent-login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginErr(data.error || "ورود ناموفق بود.");
        return;
      }
      setUser(data.user);
      setPassword("");
    } catch {
      setLoginErr("خطا در ارتباط با سرور.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "agent" }),
    });
    setUser(null);
    setLeaderboard([]);
    setMyActivities([]);
  };

  const handleToggleGoftinoStatus = async (act: ActivityRecord) => {
    const nextStatus =
      act.payload?.status === "در دست پیگیری" ? "کامل شده" : "در دست پیگیری";
    const res = await fetch(`/api/activities/${act.id}?scope=agent`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "x-panel-scope": "agent",
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await refreshAll(true);
      broadcastLiveUpdate();
    }
  };

  const handleDeleteActivity = async (act: ActivityRecord) => {
    if (
      !window.confirm(
        `آیا از حذف کامل این تسک (${CATEGORY_MAP[act.category]?.shortLabel}) مطمئن هستید؟ این مورد از دیتابیس، نمودارها و امتیاز شما نیز حذف می‌شود.`
      )
    ) {
      return;
    }
    setHistoryMsg(null);
    const res = await fetch(`/api/activities/${act.id}?scope=agent`, {
      method: "DELETE",
      credentials: "include",
      headers: { "x-panel-scope": "agent" },
    });
    const data = await res.json();
    if (!res.ok) {
      setHistoryMsg({ type: "err", text: data.error || "خطا در حذف تسک" });
      return;
    }
    setHistoryMsg({
      type: "ok",
      text: "تسک با موفقیت از دیتابیس، نمودارها و امتیاز کل شما حذف شد.",
    });
    await refreshAll(true);
    broadcastLiveUpdate();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPassMsg({ type: "err", text: data.error || "خطا در تغییر رمز" });
      return;
    }
    setPassMsg({ type: "ok", text: "رمز عبور شما با موفقیت تغییر یافت." });
    setCurPass("");
    setNewPass("");
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm font-bold text-zinc-500">در حال بارگذاری AsaSupport...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <Shield className="h-4 w-4 text-red-500" />
            پنل ادمین
          </Link>
          <ThemeToggleButton />
        </div>

        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-7 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-600 text-white shadow-lg shadow-red-600/20">
              <Activity className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-50">
              AsaSupport
            </h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              پنل ارزیابی و ثبت عملکرد تیم پشتیبانی صرافی آساکوین
            </p>
            {nowInfo && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                <Calendar className="h-3.5 w-3.5 text-red-500" />
                {nowInfo.weekdayFa}، {nowInfo.jalaliVerbose}
              </div>
            )}
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                نام کاربری
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-3 text-left text-sm outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                رمز عبور
              </label>
              <input
                type="password"
                dir="ltr"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-3 text-left text-sm outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            {loginErr && (
              <div className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-xs font-bold text-red-500">
                {loginErr}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-extrabold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {loggingIn ? "در حال ورود..." : "ورود به پنل پشتیبانی"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const mySummary = leaderboard.find((item) => item.agentId === user.agentId) || null;

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                  AsaSupport
                </h1>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {user.displayName}
                </span>
                {mySummary?.isNightShift && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-500">
                    <Moon className="h-3 w-3" /> شیفت شب
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                {nowInfo && (
                  <span>
                    {nowInfo.weekdayFa} {nowInfo.jalaliVerbose} ({nowInfo.jalaliDate})
                  </span>
                )}
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Radio className="h-3 w-3" />
                  {liveConnected ? "آپدیت لحظه‌ای متصل" : "آپدیت خودکار فعال"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshAll(true)}
              title="بروزرسانی دستی"
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <ThemeToggleButton />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-500/20 dark:text-red-400"
            >
              <LogOut className="h-4 w-4" />
              خروج
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2">
          {[
            { id: "leaderboard", label: "نمودار و رتبه‌بندی تیم", icon: BarChart3 },
            { id: "register", label: "ثبت فعالیت جدید", icon: PlusCircle },
            { id: "call_list", label: "لیست تماس روزانه و ماهانه", icon: PhoneCall },
            { id: "history", label: "سابقه فعالیت‌های من", icon: ClipboardList },
            { id: "password", label: "تغییر رمز عبور", icon: KeyRound },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AgentTab)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-red-600 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6">
        {tab === "leaderboard" && (
          <LeaderboardView
            leaderboard={leaderboard}
            activeRange={activeRange}
            todayJalali={nowInfo?.jalaliDate || ""}
            currentAgentId={user.agentId}
          />
        )}

        {tab === "register" && (
          <ActivityForms
            mySummary={mySummary}
            onGoToCallList={() => setTab("call_list")}
            onActivitySaved={async () => {
              await refreshAll(true);
              broadcastLiveUpdate();
            }}
          />
        )}

        {tab === "call_list" && (
          <CallListPanel
            scope="agent"
            currentAgentId={user.agentId}
            mySummary={mySummary}
            refreshSignal={liveTick}
            onActivityChanged={() => refreshAll(true)}
          />
        )}

        {tab === "history" && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                  جزئیات فعالیت‌های ثبت‌شده شما ({myActivities.length.toLocaleString("fa-IR")} مورد)
                </h2>
                <p className="text-xs text-zinc-500">
                  بازه فعال: {activeRange.startJalali} تا {activeRange.endJalali} — امکان ویرایش و حذف تسک‌ها (و حذف همزمان از نمودار)
                </p>
              </div>
              <select
                value={historyCategory}
                onChange={(e) => setHistoryCategory(e.target.value)}
                className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-bold dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="all">همه بخش‌ها</option>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {historyMsg && (
              <div
                className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                  historyMsg.type === "ok"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-red-500/40 bg-red-500/10 text-red-500"
                }`}
              >
                {historyMsg.text}
              </div>
            )}

            {myActivities.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">
                فعالیتی در این فیلتر ثبت نشده است.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                      <th className="py-2.5 pl-3">تاریخ و ساعت</th>
                      <th className="py-2.5 pl-3">بخش</th>
                      <th className="py-2.5 pl-3">جزئیات ثبت‌شده</th>
                      <th className="py-2.5">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {myActivities.map((act) => {
                      const isCall = CALL_CATEGORIES.has(act.category);
                      return (
                        <tr key={act.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="whitespace-nowrap py-3 pl-3 font-mono text-[11px] text-zinc-500">
                            {act.jalali_date} — {act.tehran_time}
                          </td>
                          <td className="whitespace-nowrap py-3 pl-3">
                            <span
                              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-bold"
                              style={{
                                backgroundColor: `${CATEGORY_MAP[act.category as ActivityCategory]?.color}20`,
                                color: CATEGORY_MAP[act.category as ActivityCategory]?.color,
                              }}
                            >
                              {CATEGORY_MAP[act.category as ActivityCategory]?.shortLabel}
                            </span>
                          </td>
                          <td className="py-3 pl-3 text-zinc-800 dark:text-zinc-200">
                            <div>
                              {formatPayloadSummary(
                                act.category as ActivityCategory,
                                act.payload || {},
                                Number(act.numeric_value || 1)
                              )}
                            </div>
                            {act.has_image && (
                              <button
                                type="button"
                                onClick={() => setLightboxActivity(act)}
                                className="mt-1 inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-600 hover:bg-sky-500/25 dark:text-sky-400"
                              >
                                <ImageIcon className="h-3 w-3" />
                                مشاهده عکس پیوست
                              </button>
                            )}
                          </td>
                          <td className="whitespace-nowrap py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {act.category === "goftino" && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleGoftinoStatus(act)}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                    act.payload?.status === "در دست پیگیری"
                                      ? "bg-amber-500 text-zinc-950 hover:bg-amber-400"
                                      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  }`}
                                >
                                  {act.payload?.status === "در دست پیگیری"
                                    ? "تبدیل به کامل شده"
                                    : "کامل شده ✓"}
                                </button>
                              )}

                              {isCall ? (
                                <button
                                  type="button"
                                  onClick={() => setTab("call_list")}
                                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-600 hover:bg-sky-500/25 dark:text-sky-400"
                                >
                                  <PhoneCall className="h-3 w-3" />
                                  مدیریت در لیست تماس
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setEditingActivity(act)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2.5 py-1 text-[11px] font-bold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    ویرایش
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteActivity(act)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-500 hover:bg-red-500/20"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    حذف
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "password" && (
          <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-1 text-base font-extrabold">تغییر رمز عبور حساب پشتیبانی</h2>
            <p className="mb-4 text-xs text-zinc-500">
              شما فقط می‌توانید رمز عبور خودتان را تغییر دهید. تغییر نام کاربری فقط توسط ادمین امکان‌پذیر است.
            </p>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold">رمز عبور فعلی</label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-left text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">رمز عبور جدید (حداقل ۴ کاراکتر)</label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={4}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-left text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              {passMsg && (
                <div
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
                    passMsg.type === "ok"
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "bg-red-500/15 text-red-500"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {passMsg.text}
                </div>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              >
                ذخیره رمز جدید
              </button>
            </form>
          </div>
        )}
      </main>

      {editingActivity && (
        <ActivityEditModal
          activity={editingActivity}
          scope="agent"
          onClose={() => setEditingActivity(null)}
          onSaved={async () => {
            setHistoryMsg({ type: "ok", text: "تغییرات تسک با موفقیت ذخیره شد." });
            await refreshAll(true);
            broadcastLiveUpdate();
          }}
        />
      )}

      {lightboxActivity && (
        <ImageLightbox
          entityType="activity"
          entityId={lightboxActivity.id}
          scope="agent"
          title={`تصویر پیوست — ${CATEGORY_MAP[lightboxActivity.category]?.label}`}
          onClose={() => setLightboxActivity(null)}
        />
      )}
    </div>
  );
}
