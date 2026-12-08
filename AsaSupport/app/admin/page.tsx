"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarRange,
  Download,
  Edit3,
  FileSpreadsheet,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Moon,
  PhoneCall,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { LeaderboardView } from "@/components/LeaderboardView";
import { ActivityEditModal } from "@/components/ActivityEditModal";
import { CallListPanel } from "@/components/CallListPanel";
import { ImageLightbox } from "@/components/ImageLightbox";
import {
  ActivityCategory,
  ActivityRecord,
  AgentPerformanceSummary,
  CATEGORIES,
  CATEGORY_MAP,
} from "@/lib/scoring";
import { formatPayloadSummary } from "@/lib/form-options";
import { formatCapitalMillions } from "@/lib/jalali";
import { broadcastLiveUpdate, subscribeLiveUpdates } from "@/lib/supabase-browser";

interface AgentRow {
  id: string;
  display_name: string;
  username: string;
  is_night_shift: boolean;
  is_active: boolean;
}

interface AdjustmentRow {
  id: string;
  agent_id: string;
  points: number;
  reason: string;
  jalali_date: string;
}

interface NowInfo {
  tehranDate: string;
  jalaliDate: string;
  jalaliVerbose: string;
  tehranTime: string;
  weekdayFa: string;
}

type AdminTab = "overview" | "inspect" | "call_list" | "agents" | "reports" | "settings";

export default function AdminPanelPage() {
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [nowInfo, setNowInfo] = useState<NowInfo | null>(null);

  const [adminPass, setAdminPass] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [leaderboard, setLeaderboard] = useState<AgentPerformanceSummary[]>([]);
  const [activeRange, setActiveRange] = useState({ startJalali: "", endJalali: "" });
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [liveConnected, setLiveConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [liveTick, setLiveTick] = useState(0);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [inspectStartJalali, setInspectStartJalali] = useState<string>("");
  const [inspectEndJalali, setInspectEndJalali] = useState<string>("");
  const [inspectCategory, setInspectCategory] = useState<string>("all");
  const [inspectActivities, setInspectActivities] = useState<ActivityRecord[]>([]);
  const [inspectAdjustments, setInspectAdjustments] = useState<AdjustmentRow[]>([]);
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(null);
  const [lightboxActivity, setLightboxActivity] = useState<ActivityRecord | null>(null);
  const [adjPoints, setAdjPoints] = useState<string>("");
  const [adjReason, setAdjReason] = useState<string>("");

  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newNightShift, setNewNightShift] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentRow | null>(null);
  const [editAgentForm, setEditAgentForm] = useState({
    display_name: "",
    username: "",
    password: "",
    is_night_shift: false,
  });

  const [reportStartJalali, setReportStartJalali] = useState("");
  const [reportEndJalali, setReportEndJalali] = useState("");
  const [reportRanked, setReportRanked] = useState<AgentPerformanceSummary[]>([]);
  const [loadingReport, setLoadingReport] = useState(false);
  const [csvAgentId, setCsvAgentId] = useState("all");

  const [rangeStartInput, setRangeStartInput] = useState("");
  const [rangeEndInput, setRangeEndInput] = useState("");
  const [curAdminPass, setCurAdminPass] = useState("");
  const [nextAdminPass, setNextAdminPass] = useState("");

  const liveConnectedRef = useRef(false);
  const inFlightRef = useRef(false);
  const tabRef = useRef<AdminTab>(tab);
  tabRef.current = tab;

  const adminHeaders = {
    "Content-Type": "application/json",
    "x-panel-scope": "admin",
  };

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const fetchCoreData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    try {
      const [dashRes, agentsRes] = await Promise.all([
        fetch("/api/dashboard?scope=admin", {
          cache: "no-store",
          credentials: "include",
          headers: { "x-panel-scope": "admin" },
        }),
        fetch("/api/admin/agents", {
          cache: "no-store",
          credentials: "include",
          headers: { "x-panel-scope": "admin" },
        }),
      ]);
      if (dashRes.ok) {
        const d = await dashRes.json();
        setLeaderboard(d.leaderboard || []);
        setActiveRange(d.activeRange || { startJalali: "", endJalali: "" });
        if (d.now) setNowInfo(d.now);
        setRangeStartInput((prev) => prev || d.activeRange?.startJalali || "");
        setRangeEndInput((prev) => prev || d.activeRange?.endJalali || "");
        setInspectStartJalali((prev) => prev || d.activeRange?.startJalali || "");
        setInspectEndJalali((prev) => prev || d.activeRange?.endJalali || "");
        setReportStartJalali((prev) => prev || d.activeRange?.startJalali || "");
        setReportEndJalali((prev) => prev || d.activeRange?.endJalali || "");
      }
      if (agentsRes.ok) {
        const a = await agentsRes.json();
        const list = (a.agents || []) as AgentRow[];
        setAgents(list);
        setSelectedAgentId((prev) => prev || list[0]?.id || "");
      }
      if (tabRef.current === "call_list") {
        setLiveTick((t) => t + 1);
      }
    } finally {
      inFlightRef.current = false;
      setRefreshing(false);
    }
  }, []);

  const fetchInspectData = useCallback(async () => {
    if (!selectedAgentId) return;
    const p = new URLSearchParams({ agentId: selectedAgentId, scope: "admin" });
    if (inspectStartJalali) p.set("startJalali", inspectStartJalali);
    if (inspectEndJalali) p.set("endJalali", inspectEndJalali);
    if (inspectCategory !== "all") p.set("category", inspectCategory);

    const [actRes, adjRes] = await Promise.all([
      fetch(`/api/activities?${p.toString()}`, {
        cache: "no-store",
        credentials: "include",
        headers: { "x-panel-scope": "admin" },
      }),
      fetch(
        `/api/admin/adjustments?agentId=${selectedAgentId}&startJalali=${encodeURIComponent(
          inspectStartJalali
        )}&endJalali=${encodeURIComponent(inspectEndJalali)}`,
        {
          cache: "no-store",
          credentials: "include",
          headers: { "x-panel-scope": "admin" },
        }
      ),
    ]);
    if (actRes.ok) {
      const d = await actRes.json();
      setInspectActivities(d.activities || []);
    }
    if (adjRes.ok) {
      const d = await adjRes.json();
      setInspectAdjustments(d.adjustments || []);
    }
  }, [selectedAgentId, inspectStartJalali, inspectEndJalali, inspectCategory]);

  const fetchCustomReport = useCallback(async () => {
    if (!reportStartJalali || !reportEndJalali) return;
    setLoadingReport(true);
    try {
      const res = await fetch(
        `/api/admin/reports?startJalali=${encodeURIComponent(
          reportStartJalali
        )}&endJalali=${encodeURIComponent(reportEndJalali)}`,
        {
          cache: "no-store",
          credentials: "include",
          headers: { "x-panel-scope": "admin" },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "خطا در تولید گزارش");
        return;
      }
      setReportRanked(data.ranked || []);
    } finally {
      setLoadingReport(false);
    }
  }, [reportStartJalali, reportEndJalali]);

  const refreshRef = useRef(fetchCoreData);
  refreshRef.current = fetchCoreData;

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me?scope=admin", {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (data.now) setNowInfo(data.now);
        if (data.authenticated && data.user?.role === "admin") {
          setIsAdmin(true);
        }
      } finally {
        setLoadingAuth(false);
      }
    })();
  }, []);

  // اصلاح کامل باگ کندی: اشتراک Realtime فقط یک‌بار برقرار می‌شود و هیچ لوپ قطع/وصلی ایجاد نمی‌کند
  useEffect(() => {
    if (!isAdmin) return;
    refreshRef.current();

    const unsub = subscribeLiveUpdates(
      () => refreshRef.current(),
      (connected) => {
        liveConnectedRef.current = connected;
        setLiveConnected(connected);
      }
    );

    const fallback = setInterval(() => {
      if (document.visibilityState === "visible" && !liveConnectedRef.current) {
        refreshRef.current();
      }
    }, 15000);

    return () => {
      unsub();
      clearInterval(fallback);
    };
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && tab === "inspect" && selectedAgentId) {
      fetchInspectData();
    }
  }, [isAdmin, tab, selectedAgentId, fetchInspectData]);

  useEffect(() => {
    if (isAdmin && tab === "reports" && reportStartJalali && reportEndJalali) {
      fetchCustomReport();
    }
  }, [isAdmin, tab, reportStartJalali, reportEndJalali, fetchCustomReport]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginErr("");
    try {
      const res = await fetch("/api/auth/admin-login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginErr(data.error || "رمز اشتباه است.");
        return;
      }
      setIsAdmin(true);
      setAdminPass("");
    } catch {
      setLoginErr("خطای ارتباط با سرور.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "admin" }),
    });
    setIsAdmin(false);
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/agents", {
      method: "POST",
      credentials: "include",
      headers: adminHeaders,
      body: JSON.stringify({
        display_name: newName,
        username: newUsername,
        password: newPassword,
        is_night_shift: newNightShift,
      }),
    });
    const data = await res.json();
    if (!res.ok) return notify("err", data.error || "خطا در ایجاد اکانت");
    setNewName("");
    setNewUsername("");
    setNewPassword("");
    setNewNightShift(false);
    notify("ok", "اکانت پشتیبان با موفقیت ساخته شد.");
    await fetchCoreData();
    broadcastLiveUpdate();
  };

  const handleToggleNightShift = async (agent: AgentRow) => {
    const res = await fetch(`/api/admin/agents/${agent.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: adminHeaders,
      body: JSON.stringify({ is_night_shift: !agent.is_night_shift }),
    });
    if (res.ok) {
      notify(
        "ok",
        `شیفت شب برای ${agent.display_name} ${!agent.is_night_shift ? "فعال" : "غیرفعال"} شد.`
      );
      await fetchCoreData();
      broadcastLiveUpdate();
    }
  };

  const handleSaveAgentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgent) return;
    const res = await fetch(`/api/admin/agents/${editingAgent.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: adminHeaders,
      body: JSON.stringify(editAgentForm),
    });
    const data = await res.json();
    if (!res.ok) return notify("err", data.error || "خطا در ویرایش اکانت");
    setEditingAgent(null);
    notify("ok", "اطلاعات اکانت پشتیبان ویرایش شد.");
    await fetchCoreData();
    broadcastLiveUpdate();
  };

  const handleDeleteAgent = async (agent: AgentRow) => {
    if (
      !window.confirm(
        `آیا از حذف کامل پشتیبان «${agent.display_name}» و تمامی فعالیت‌های او مطمئن هستید؟`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/agents/${agent.id}`, {
      method: "DELETE",
      credentials: "include",
      headers: { "x-panel-scope": "admin" },
    });
    if (res.ok) {
      notify("ok", "اکانت پشتیبان حذف شد.");
      if (selectedAgentId === agent.id) setSelectedAgentId("");
      await fetchCoreData();
      broadcastLiveUpdate();
    }
  };

  const handleDeleteActivity = async (id: string) => {
    if (!window.confirm("این فعالیت به صورت دائمی از دیتابیس و نمودارها حذف شود؟")) return;
    const res = await fetch(`/api/activities/${id}?scope=admin`, {
      method: "DELETE",
      credentials: "include",
      headers: { "x-panel-scope": "admin" },
    });
    if (res.ok) {
      notify("ok", "فعالیت از دیتابیس و نمودارها حذف شد.");
      await Promise.all([fetchCoreData(), fetchInspectData()]);
      broadcastLiveUpdate();
    }
  };

  const handleAddAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgentId) return;
    const res = await fetch("/api/admin/adjustments", {
      method: "POST",
      credentials: "include",
      headers: adminHeaders,
      body: JSON.stringify({
        agent_id: selectedAgentId,
        points: adjPoints,
        reason: adjReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) return notify("err", data.error || "خطا در ثبت امتیاز دستی");
    setAdjPoints("");
    setAdjReason("");
    notify("ok", "تغییر امتیاز دستی با موفقیت اعمال شد.");
    await Promise.all([fetchCoreData(), fetchInspectData()]);
    broadcastLiveUpdate();
  };

  const handleDeleteAdjustment = async (id: string) => {
    const res = await fetch(`/api/admin/adjustments/${id}`, {
      method: "DELETE",
      credentials: "include",
      headers: { "x-panel-scope": "admin" },
    });
    if (res.ok) {
      notify("ok", "امتیاز دستی حذف شد.");
      await Promise.all([fetchCoreData(), fetchInspectData()]);
      broadcastLiveUpdate();
    }
  };

  const handleSaveGlobalRange = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      credentials: "include",
      headers: adminHeaders,
      body: JSON.stringify({
        active_start_jalali: rangeStartInput,
        active_end_jalali: rangeEndInput,
      }),
    });
    const data = await res.json();
    if (!res.ok) return notify("err", data.error || "خطا در ذخیره بازه تاریخی");
    notify("ok", "بازه تاریخی سراسری برای تمام پشتیبان‌ها بروزرسانی شد.");
    setInspectStartJalali(data.settings.active_start_jalali);
    setInspectEndJalali(data.settings.active_end_jalali);
    await fetchCoreData();
    broadcastLiveUpdate();
  };

  const handleSaveAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      credentials: "include",
      headers: adminHeaders,
      body: JSON.stringify({
        current_admin_password: curAdminPass,
        new_admin_password: nextAdminPass,
      }),
    });
    const data = await res.json();
    if (!res.ok) return notify("err", data.error || "خطا در تغییر رمز ادمین");
    setCurAdminPass("");
    setNextAdminPass("");
    notify("ok", "رمز عبور پنل ادمین با موفقیت تغییر کرد.");
  };

  const triggerCsvDownload = (params: {
    mode: "activities" | "ranking" | "call_lists";
    agentId?: string;
    startJalali: string;
    endJalali: string;
  }) => {
    const q = new URLSearchParams({
      mode: params.mode,
      startJalali: params.startJalali,
      endJalali: params.endJalali,
    });
    if (params.agentId) q.set("agentId", params.agentId);
    window.location.href = `/api/admin/export-csv?${q.toString()}`;
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-bold text-zinc-500">
        در حال بارگذاری پنل مدیریت...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <Link
            href="/"
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            ورود پشتیبان‌ها
          </Link>
          <ThemeToggleButton />
        </div>

        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-7 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-600 text-white">
              <Shield className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-black text-zinc-900 dark:text-zinc-50">
              پنل ادمین AsaSupport
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              رمز پیش‌فرض اولیه:{" "}
              <code className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono dark:bg-zinc-800">
                admin
              </code>{" "}
              (از داخل پنل قابل تغییر است)
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold">رمز عبور مدیریت</label>
              <input
                type="password"
                dir="ltr"
                required
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-3 text-left text-sm outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            {loginErr && (
              <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-bold text-red-500">
                {loginErr}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-extrabold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {loggingIn ? "در حال بررسی..." : "ورود به پنل مدیریت"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                مدیریت AsaSupport
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                {nowInfo && (
                  <span>
                    {nowInfo.weekdayFa} {nowInfo.jalaliVerbose}
                  </span>
                )}
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-emerald-500">
                  <Radio className="h-3 w-3" />
                  {liveConnected ? "آپدیت لحظه‌ای فعال" : "آپدیت خودکار فعال"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchCoreData}
              className="rounded-xl border border-zinc-200 bg-white p-2 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <ThemeToggleButton />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-500/20"
            >
              <LogOut className="h-4 w-4" />
              خروج
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2">
          {[
            { id: "overview", label: "نمای کلی و نمودارها", icon: BarChart3 },
            { id: "inspect", label: "ریزفعالیت‌ها، ویرایش و امتیاز دستی", icon: Search },
            { id: "call_list", label: "لیست تماس روزانه و ماهانه", icon: PhoneCall },
            { id: "agents", label: "مدیریت پشتیبان‌ها و شیفت شب", icon: Users },
            { id: "reports", label: "گزارش برترین‌ها و دانلود CSV", icon: FileSpreadsheet },
            { id: "settings", label: "بازه تاریخی و رمز ادمین", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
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
        {toast && (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-sm font-bold ${
              toast.type === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
            }`}
          >
            {toast.text}
          </div>
        )}

        {tab === "overview" && (
          <LeaderboardView
            leaderboard={leaderboard}
            activeRange={activeRange}
            todayJalali={nowInfo?.jalaliDate || ""}
            onInspectAgent={(id) => {
              setSelectedAgentId(id);
              setTab("inspect");
            }}
          />
        )}

        {tab === "call_list" && (
          <CallListPanel
            scope="admin"
            refreshSignal={liveTick}
            onActivityChanged={fetchCoreData}
          />
        )}

        {tab === "inspect" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-4 md:grid-cols-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-500">انتخاب پشتیبان</label>
                <select
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className={inputCls}
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name} ({a.username})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-500">از تاریخ شمسی</label>
                <input
                  dir="ltr"
                  value={inspectStartJalali}
                  onChange={(e) => setInspectStartJalali(e.target.value)}
                  placeholder="1405/09/01"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-500">تا تاریخ شمسی</label>
                <input
                  dir="ltr"
                  value={inspectEndJalali}
                  onChange={(e) => setInspectEndJalali(e.target.value)}
                  placeholder="1405/09/30"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-500">فیلتر بخش</label>
                <select
                  value={inspectCategory}
                  onChange={(e) => setInspectCategory(e.target.value)}
                  className={inputCls}
                >
                  <option value="all">همه بخش‌ها</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={fetchInspectData}
                  className="flex-1 rounded-xl bg-zinc-900 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  اعمال فیلتر
                </button>
                <button
                  type="button"
                  disabled={!selectedAgentId}
                  onClick={() =>
                    triggerCsvDownload({
                      mode: "activities",
                      agentId: selectedAgentId,
                      startJalali: inspectStartJalali,
                      endJalali: inspectEndJalali,
                    })
                  }
                  title="دانلود CSV همین پشتیبان در این بازه"
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  CSV
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="mb-3 text-sm font-extrabold">
                اضافه یا کسر امتیاز دستی برای پشتیبان انتخاب‌شده
              </h3>
              <form
                onSubmit={handleAddAdjustment}
                className="grid grid-cols-1 gap-3 md:grid-cols-4"
              >
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={adjPoints}
                  onChange={(e) => setAdjPoints(e.target.value)}
                  placeholder="مثلاً +20 یا -15"
                  className={`${inputCls} font-mono`}
                />
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="توضیح یا علت (مثلاً تشویقی / کسر بابت تاخیر)"
                  className={`${inputCls} md:col-span-2`}
                />
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  ثبت امتیاز دستی
                </button>
              </form>

              {inspectAdjustments.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {inspectAdjustments.map((adj) => (
                    <div
                      key={adj.id}
                      className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <span
                        className={`font-black tabular-nums ${
                          adj.points > 0 ? "text-emerald-500" : "text-red-500"
                        }`}
                      >
                        {adj.points > 0 ? "+" : ""}
                        {adj.points}
                      </span>
                      <span className="text-zinc-600 dark:text-zinc-300">
                        {adj.reason || "بدون توضیح"}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        ({adj.jalali_date})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteAdjustment(adj.id)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="mb-3 text-sm font-extrabold">
                ریزفعالیت‌های ثبت‌شده ({inspectActivities.length.toLocaleString("fa-IR")} مورد)
              </h3>
              {inspectActivities.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500">
                  فعالیتی برای این پشتیبان در بازه انتخابی یافت نشد.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                        <th className="py-2.5 pl-3">تاریخ و ساعت</th>
                        <th className="py-2.5 pl-3">بخش</th>
                        <th className="py-2.5 pl-3">جزئیات</th>
                        <th className="py-2.5">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {inspectActivities.map((act) => (
                        <tr key={act.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="whitespace-nowrap py-3 pl-3 font-mono text-[11px] text-zinc-500">
                            {act.jalali_date} — {act.tehran_time}
                          </td>
                          <td className="whitespace-nowrap py-3 pl-3">
                            <span
                              className="rounded-lg px-2 py-1 font-bold"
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
                            <div className="flex items-center gap-1.5">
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
                                onClick={() => handleDeleteActivity(act.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-500 hover:bg-red-500/20"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                حذف
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "agents" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-red-500" />
                <h2 className="text-base font-extrabold">ساخت اکانت پشتیبانی جدید</h2>
              </div>
              <form
                onSubmit={handleCreateAgent}
                className="grid grid-cols-1 gap-4 md:grid-cols-5"
              >
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="نام نمایشی زیر نمودارها"
                  className={inputCls}
                />
                <input
                  required
                  dir="ltr"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="username"
                  className={`${inputCls} font-mono`}
                />
                <input
                  required
                  dir="ltr"
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="رمز ورود"
                  className={`${inputCls} font-mono`}
                />
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-xs font-bold dark:border-zinc-700">
                  <input
                    type="checkbox"
                    checked={newNightShift}
                    onChange={(e) => setNewNightShift(e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <Moon className="h-4 w-4 text-indigo-500" />
                  شیفت شب (×۲)
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                >
                  <Plus className="h-4 w-4" />
                  ایجاد اکانت
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-4 text-base font-extrabold">
                لیست اکانت‌های پشتیبانی ({agents.length.toLocaleString("fa-IR")} نفر)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                      <th className="py-2.5 pl-3">نام نمایشی</th>
                      <th className="py-2.5 pl-3">نام کاربری</th>
                      <th className="py-2.5 pl-3">شیفت شب (ضریب ۲ به جز احراز)</th>
                      <th className="py-2.5">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {agents.map((ag) => (
                      <tr key={ag.id}>
                        <td className="py-3 pl-3 font-bold text-zinc-900 dark:text-zinc-100">
                          {ag.display_name}
                        </td>
                        <td className="py-3 pl-3 font-mono text-zinc-500">{ag.username}</td>
                        <td className="py-3 pl-3">
                          <button
                            type="button"
                            onClick={() => handleToggleNightShift(ag)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                              ag.is_night_shift
                                ? "bg-indigo-600 text-white"
                                : "border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
                            }`}
                          >
                            <Moon className="h-3.5 w-3.5" />
                            {ag.is_night_shift ? "شیفت شب: روشن" : "شیفت شب: خاموش"}
                          </button>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAgent(ag);
                                setEditAgentForm({
                                  display_name: ag.display_name,
                                  username: ag.username,
                                  password: "",
                                  is_night_shift: ag.is_night_shift,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 font-bold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              ویرایش نام/رمز
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAgent(ag)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1.5 font-bold text-red-500 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {editingAgent && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <form
                  onSubmit={handleSaveAgentEdit}
                  className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <h3 className="text-base font-extrabold">
                    ویرایش اکانت — {editingAgent.display_name}
                  </h3>
                  <div>
                    <label className="mb-1 block text-xs font-bold">نام نمایشی</label>
                    <input
                      required
                      value={editAgentForm.display_name}
                      onChange={(e) =>
                        setEditAgentForm((p) => ({ ...p, display_name: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">نام کاربری</label>
                    <input
                      required
                      dir="ltr"
                      value={editAgentForm.username}
                      onChange={(e) =>
                        setEditAgentForm((p) => ({ ...p, username: e.target.value }))
                      }
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      رمز عبور جدید (اگر نمی‌خواهید عوض شود خالی بگذارید)
                    </label>
                    <input
                      dir="ltr"
                      value={editAgentForm.password}
                      onChange={(e) =>
                        setEditAgentForm((p) => ({ ...p, password: e.target.value }))
                      }
                      placeholder="رمز جدید اختیاری"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={editAgentForm.is_night_shift}
                      onChange={(e) =>
                        setEditAgentForm((p) => ({ ...p, is_night_shift: e.target.checked }))
                      }
                    />
                    شیفت شب فعال باشد
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingAgent(null)}
                      className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold dark:border-zinc-700"
                    >
                      انصراف
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      ذخیره تغییرات
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {tab === "reports" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                <h2 className="text-base font-extrabold">
                  گزارش کامل برترین پشتیبان‌ها و خروجی CSV در بازه دلخواه
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-500">از تاریخ شمسی</label>
                  <input
                    dir="ltr"
                    value={reportStartJalali}
                    onChange={(e) => setReportStartJalali(e.target.value)}
                    placeholder="1405/09/01"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-500">تا تاریخ شمسی</label>
                  <input
                    dir="ltr"
                    value={reportEndJalali}
                    onChange={(e) => setReportEndJalali(e.target.value)}
                    placeholder="1405/09/30"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-500">
                    انتخاب پشتیبان برای CSV
                  </label>
                  <select
                    value={csvAgentId}
                    onChange={(e) => setCsvAgentId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="all">همه پشتیبان‌ها یکجا</option>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.display_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={fetchCustomReport}
                    className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700"
                  >
                    {loadingReport ? "در حال محاسبه..." : "مشاهده گزارش رتبه‌بندی"}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload({
                      mode: "ranking",
                      startJalali: reportStartJalali,
                      endJalali: reportEndJalali,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-zinc-950 hover:bg-amber-400"
                >
                  <Download className="h-4 w-4" />
                  دانلود CSV گزارش برترین‌ها (رتبه‌بندی کامل)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload({
                      mode: "activities",
                      agentId: csvAgentId,
                      startJalali: reportStartJalali,
                      endJalali: reportEndJalali,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" />
                  دانلود CSV ریزفعالیت‌ها (
                  {csvAgentId === "all" ? "همه پشتیبان‌ها" : "پشتیبان انتخاب‌شده"})
                </button>

                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload({
                      mode: "call_lists",
                      agentId: csvAgentId,
                      startJalali: reportStartJalali,
                      endJalali: reportEndJalali,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
                >
                  <Download className="h-4 w-4" />
                  دانلود CSV لیست تماس‌ها
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="mb-3 text-sm font-extrabold">
                رتبه‌بندی برترین پشتیبان‌ها از {reportStartJalali} تا {reportEndJalali}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                      <th className="py-2.5 pl-3">رتبه</th>
                      <th className="py-2.5 pl-3">نام پشتیبان</th>
                      <th className="py-2.5 pl-3">شیفت</th>
                      <th className="py-2.5 pl-3">امتیاز کل</th>
                      <th className="py-2.5 pl-3">امتیاز خودکار</th>
                      <th className="py-2.5 pl-3">امتیاز دستی</th>
                      <th className="py-2.5 pl-3">گفتینو</th>
                      <th className="py-2.5 pl-3">تماس موفق</th>
                      <th className="py-2.5 pl-3">پیگیری مجدد</th>
                      <th className="py-2.5 pl-3">جذب سرمایه</th>
                      <th className="py-2.5">کل ثبت‌ها</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {reportRanked.map((r) => (
                      <tr key={r.agentId}>
                        <td className="py-3 pl-3 font-black">#{r.rank}</td>
                        <td className="py-3 pl-3 font-bold">{r.displayName}</td>
                        <td className="py-3 pl-3">{r.isNightShift ? "شب (×۲)" : "روز"}</td>
                        <td className="py-3 pl-3 text-sm font-black text-emerald-500">
                          {r.totalScore.toLocaleString("fa-IR")}
                        </td>
                        <td className="py-3 pl-3">{r.autoScore.toLocaleString("fa-IR")}</td>
                        <td className="py-3 pl-3">
                          {r.manualAdjustmentsSum.toLocaleString("fa-IR")}
                        </td>
                        <td className="py-3 pl-3">
                          {r.monthlyCounts.goftino.toLocaleString("fa-IR")}
                        </td>
                        <td className="py-3 pl-3">
                          {r.monthlyCounts.call_success.toLocaleString("fa-IR")}
                        </td>
                        <td className="py-3 pl-3">
                          {r.monthlyCounts.call_followup.toLocaleString("fa-IR")}
                        </td>
                        <td className="py-3 pl-3">
                          {formatCapitalMillions(r.monthlyCounts.capital)}
                        </td>
                        <td className="py-3">{r.totalActivitiesCount.toLocaleString("fa-IR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleSaveGlobalRange}
              className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-2">
                <CalendarRange className="h-5 w-5 text-red-500" />
                <h2 className="text-base font-extrabold">
                  تنظیم بازه تاریخی نمایش نمودارها برای همه پشتیبان‌ها
                </h2>
              </div>
              <p className="text-xs text-zinc-500">
                به محض ذخیره این بازه (مثلاً از 1405/09/06 تا 1405/10/06)، نمودارها، رتبه‌بندی و امتیاز کل تمام پشتیبان‌ها بر اساس همین بازه محاسبه و نمایش داده می‌شود.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">تاریخ شروع (شمسی)</label>
                  <input
                    dir="ltr"
                    required
                    value={rangeStartInput}
                    onChange={(e) => setRangeStartInput(e.target.value)}
                    placeholder="1405/09/06"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">تاریخ پایان (شمسی)</label>
                  <input
                    dir="ltr"
                    required
                    value={rangeEndInput}
                    onChange={(e) => setRangeEndInput(e.target.value)}
                    placeholder="1405/10/06"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              >
                اعمال سراسری برای همه پشتیبان‌ها
              </button>
            </form>

            <form
              onSubmit={handleSaveAdminPassword}
              className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-amber-500" />
                <h2 className="text-base font-extrabold">تغییر رمز عبور پنل ادمین (/admin)</h2>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">رمز فعلی ادمین</label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={curAdminPass}
                  onChange={(e) => setCurAdminPass(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">رمز جدید ادمین</label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={4}
                  value={nextAdminPass}
                  onChange={(e) => setNextAdminPass(e.target.value)}
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-zinc-900 py-2.5 text-sm font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                تغییر رمز عبور ادمین
              </button>
            </form>
          </div>
        )}
      </main>

      {editingActivity && (
        <ActivityEditModal
          activity={editingActivity}
          scope="admin"
          onClose={() => setEditingActivity(null)}
          onSaved={async () => {
            notify("ok", "تغییرات فعالیت ذخیره شد.");
            await Promise.all([fetchCoreData(), fetchInspectData()]);
            broadcastLiveUpdate();
          }}
        />
      )}

      {lightboxActivity && (
        <ImageLightbox
          entityType="activity"
          entityId={lightboxActivity.id}
          scope="admin"
          title={`تصویر پیوست — ${CATEGORY_MAP[lightboxActivity.category]?.label}`}
          onClose={() => setLightboxActivity(null)}
        />
      )}
    </div>
  );
}
