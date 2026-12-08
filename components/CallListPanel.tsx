"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit3,
  Image as ImageIcon,
  Phone,
  PhoneCall,
  PhoneOff,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { CALL_DURATIONS, CALL_TOPICS } from "@/lib/form-options";
import { AgentPerformanceSummary, TIER_UI } from "@/lib/scoring";
import { broadcastLiveUpdate } from "@/lib/supabase-browser";
import { ImagePickerField } from "./ImagePickerField";
import { ImageLightbox } from "./ImageLightbox";

export interface CallListItem {
  id: string;
  agent_id: string;
  agent_display_name: string;
  agent_username: string;
  customer_name: string;
  phone_number: string;
  plan_note: string;
  details_note?: string;
  tehran_date: string;
  jalali_date: string;
  tehran_time: string;
  is_called?: boolean;
  call_category?: string | null;
  call_topic?: string | null;
  call_duration?: string | null;
  has_image?: boolean;
  activity_id?: string | null;
}

interface AgentOption {
  id: string;
  display_name: string;
  username: string;
}

interface CallListPanelProps {
  scope: "agent" | "admin";
  currentAgentId?: string;
  mySummary?: AgentPerformanceSummary | null;
  refreshSignal?: number;
  onActivityChanged?: () => Promise<void>;
}

const CALL_LIST_DRAFT_KEY = "asasupport_call_list_draft_v4";

export function CallListPanel({
  scope,
  currentAgentId,
  mySummary,
  refreshSignal = 0,
  onActivityChanged,
}: CallListPanelProps) {
  const [subTab, setSubTab] = useState<"daily" | "monthly">("daily");
  const [dailyEntries, setDailyEntries] = useState<CallListItem[]>([]);
  const [monthlyEntries, setMonthlyEntries] = useState<CallListItem[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [range, setRange] = useState({ startJalali: "", endJalali: "" });
  const [todayJalali, setTodayJalali] = useState("");
  const [loading, setLoading] = useState(true);

  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [planNote, setPlanNote] = useState("");
  const [detailsNote, setDetailsNote] = useState("");
  const [addImageData, setAddImageData] = useState("");
  const [adminTargetAgentId, setAdminTargetAgentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [filterAgentId, setFilterAgentId] = useState("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "called" | "not_called">("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [lightboxItem, setLightboxItem] = useState<CallListItem | null>(null);

  const [editingItem, setEditingItem] = useState<CallListItem | null>(null);
  const [editForm, setEditForm] = useState({
    customer_name: "",
    phone_number: "",
    plan_note: "",
    details_note: "",
  });
  const [editImageData, setEditImageData] = useState("");
  const [editRemoveImage, setEditRemoveImage] = useState(false);

  const [callingItem, setCallingItem] = useState<CallListItem | null>(null);
  const [callSaving, setCallSaving] = useState(false);
  const [callForm, setCallForm] = useState<{
    user_id: string;
    outcome: "success" | "followup" | "failed";
    topic: string;
    topic_other: string;
    duration: string;
    duration_other: string;
    notes: string;
  }>({
    user_id: "",
    outcome: "success",
    topic: CALL_TOPICS[0],
    topic_other: "",
    duration: CALL_DURATIONS[0],
    duration_other: "",
    notes: "",
  });
  const [callImageData, setCallImageData] = useState("");
  const [callRemoveImage, setCallRemoveImage] = useState(false);

  const panelHeaders = {
    "Content-Type": "application/json",
    "x-panel-scope": scope,
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CALL_LIST_DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.customerName) setCustomerName(d.customerName);
        if (d.phoneNumber) setPhoneNumber(d.phoneNumber);
        if (d.planNote) setPlanNote(d.planNote);
        if (d.detailsNote) setDetailsNote(d.detailsNote);
      }
    } catch {}
  }, []);

  const saveDraft = (next: {
    customerName: string;
    phoneNumber: string;
    planNote: string;
    detailsNote: string;
  }) => {
    try {
      localStorage.setItem(CALL_LIST_DRAFT_KEY, JSON.stringify(next));
    } catch {}
  };

  const fetchCallLists = useCallback(async () => {
    try {
      const res = await fetch(`/api/call-lists?scope=${scope}`, {
        cache: "no-store",
        credentials: "include",
        headers: { "x-panel-scope": scope },
      });
      if (!res.ok) return;
      const data = await res.json();
      setDailyEntries(data.dailyEntries || []);
      setMonthlyEntries(data.monthlyEntries || []);
      setAgents(data.agents || []);
      if (data.range) setRange(data.range);
      if (data.now?.jalaliDate) setTodayJalali(data.now.jalaliDate);
      if (scope === "admin" && data.agents?.length) {
        setAdminTargetAgentId((prev) => prev || data.agents[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    fetchCallLists();
  }, [fetchCallLists, refreshSignal]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/call-lists?scope=${scope}`, {
        method: "POST",
        credentials: "include",
        headers: panelHeaders,
        body: JSON.stringify({
          customer_name: customerName,
          phone_number: phoneNumber,
          plan_note: planNote,
          details_note: detailsNote,
          image_data: addImageData,
          agent_id: scope === "admin" ? adminTargetAgentId : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "خطا در ثبت لیست تماس" });
        return;
      }
      setCustomerName("");
      setPhoneNumber("");
      setPlanNote("");
      setDetailsNote("");
      setAddImageData("");
      saveDraft({ customerName: "", phoneNumber: "", planNote: "", detailsNote: "" });
      setMsg({
        type: "ok",
        text: "با حالت «تماس گرفته نشده» در لیست تماس روزانه ثبت شد. پس از برقراری تماس، دکمه «تماس گرفته شد» را روی همان ردیف بزنید.",
      });
      await fetchCallLists();
      broadcastLiveUpdate();
    } catch {
      setMsg({ type: "err", text: "خطا در ارتباط با سرور" });
    } finally {
      setSaving(false);
    }
  };

  const openLogCallModal = (item: CallListItem) => {
    const initialOutcome: "success" | "followup" | "failed" =
      item.call_category === "call_followup"
        ? "followup"
        : item.call_category === "call_failed"
        ? "failed"
        : "success";

    const existingTopic = item.call_topic || CALL_TOPICS[0];
    const isKnownTopic = (CALL_TOPICS as readonly string[]).includes(existingTopic);
    const existingDur = item.call_duration || CALL_DURATIONS[0];
    const isKnownDur = (CALL_DURATIONS as readonly string[]).includes(existingDur);

    setCallForm({
      user_id: item.phone_number,
      outcome: initialOutcome,
      topic: isKnownTopic ? existingTopic : "سایر",
      topic_other: isKnownTopic
        ? ""
        : existingTopic.replace(/^سایر\s*\((.*)\)$/, "$1"),
      duration: isKnownDur ? existingDur : "سایر",
      duration_other: isKnownDur
        ? ""
        : existingDur.replace(/^سایر\s*\((.*)\)$/, "$1"),
      notes: item.details_note || "",
    });
    setCallImageData("");
    setCallRemoveImage(false);
    setCallingItem(item);
  };

  const handleLogCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callingItem) return;
    setCallSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/call-lists/${callingItem.id}?scope=${scope}`, {
        method: "PATCH",
        credentials: "include",
        headers: panelHeaders,
        body: JSON.stringify({
          action: "log_call",
          user_id: callForm.user_id,
          outcome: callForm.outcome,
          topic: callForm.topic,
          topic_other: callForm.topic_other,
          duration: callForm.duration,
          duration_other: callForm.duration_other,
          notes: callForm.notes,
          image_data: callImageData,
          remove_image: callRemoveImage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "خطا در ثبت نتیجه تماس" });
        return;
      }
      setCallingItem(null);
      setMsg({
        type: "ok",
        text: "تماس ثبت شد و به‌صورت خودکار در فعالیت‌های روزانه، نمودارها و امتیاز شما لحاظ گردید.",
      });
      await fetchCallLists();
      await onActivityChanged?.();
      broadcastLiveUpdate();
    } catch {
      setMsg({ type: "err", text: "خطا در ارتباط با سرور" });
    } finally {
      setCallSaving(false);
    }
  };

  const handleMarkNotCalled = async (item: CallListItem) => {
    if (
      !window.confirm(
        `وضعیت تماس با «${item.customer_name}» به «گرفته نشده» برگردد و از نمودار و فعالیت‌های روزانه حذف شود؟`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/call-lists/${item.id}?scope=${scope}`, {
      method: "PATCH",
      credentials: "include",
      headers: panelHeaders,
      body: JSON.stringify({ action: "mark_not_called" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error || "خطا در تغییر وضعیت" });
      return;
    }
    setMsg({
      type: "ok",
      text: "وضعیت به «گرفته نشده» تغییر کرد و تماس از نمودار و آمار روزانه کسر شد.",
    });
    await fetchCallLists();
    await onActivityChanged?.();
    broadcastLiveUpdate();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const res = await fetch(`/api/call-lists/${editingItem.id}?scope=${scope}`, {
      method: "PATCH",
      credentials: "include",
      headers: panelHeaders,
      body: JSON.stringify({
        ...editForm,
        image_data: editImageData,
        remove_image: editRemoveImage,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error || "خطا در ویرایش" });
      return;
    }
    setEditingItem(null);
    setMsg({ type: "ok", text: "مورد انتخاب‌شده با موفقیت ویرایش شد." });
    await fetchCallLists();
    broadcastLiveUpdate();
  };

  const handleDelete = async (item: CallListItem) => {
    const extraWarn = item.is_called
      ? " (چون این تماس قبلاً ثبت شده، از نمودارها و امتیاز روزانه هم حذف خواهد شد)"
      : "";
    if (!window.confirm(`آیا از حذف «${item.customer_name}» از لیست تماس مطمئن هستید؟${extraWarn}`))
      return;
    const res = await fetch(`/api/call-lists/${item.id}?scope=${scope}`, {
      method: "DELETE",
      credentials: "include",
      headers: { "x-panel-scope": scope },
    });
    if (res.ok) {
      setMsg({ type: "ok", text: "از لیست تماس و نمودارها حذف شد." });
      await fetchCallLists();
      await onActivityChanged?.();
      broadcastLiveUpdate();
    }
  };

  const activeList = subTab === "daily" ? dailyEntries : monthlyEntries;
  const calledCount = activeList.filter((i) => i.is_called).length;
  const notCalledCount = activeList.length - calledCount;
  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredList = activeList.filter((item) => {
    if (filterAgentId !== "all" && item.agent_id !== filterAgentId) return false;
    if (filterStatus === "called" && !item.is_called) return false;
    if (filterStatus === "not_called" && item.is_called) return false;
    if (!normalizedQuery) return true;
    return (
      item.customer_name.toLowerCase().includes(normalizedQuery) ||
      item.phone_number.toLowerCase().includes(normalizedQuery) ||
      item.plan_note.toLowerCase().includes(normalizedQuery) ||
      (item.details_note || "").toLowerCase().includes(normalizedQuery) ||
      item.agent_display_name.toLowerCase().includes(normalizedQuery)
    );
  });

  const renderCallStatusBadge = (item: CallListItem) => {
    if (!item.is_called) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-500/15 px-2 py-1 text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
          <PhoneOff className="h-3 w-3" />
          تماس گرفته نشده
        </span>
      );
    }

    const badgeStyle =
      item.call_category === "call_followup"
        ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
        : item.call_category === "call_failed"
        ? "bg-red-500/15 text-red-600 dark:text-red-400"
        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";

    const label =
      item.call_category === "call_followup"
        ? "نیاز به پیگیری مجدد"
        : item.call_category === "call_failed"
        ? "تماس ناموفق"
        : "تماس موفق";

    return (
      <div className="space-y-1">
        <span
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${badgeStyle}`}
        >
          <PhoneCall className="h-3 w-3" />
          {label}
        </span>
        {(item.call_topic || item.call_duration) && (
          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
            {[item.call_topic, item.call_duration].filter(Boolean).join(" • ")}
          </div>
        )}
      </div>
    );
  };

  const myDailyCalls = mySummary
    ? mySummary.dailyCounts.call_success + mySummary.dailyCounts.call_followup
    : 0;
  const myMonthlyCalls = mySummary
    ? mySummary.monthlyCounts.call_success + mySummary.monthlyCounts.call_followup
    : 0;
  const dailyCallTierUi = mySummary ? TIER_UI[mySummary.dailyTiers.call_success] : null;
  const monthlyCallTierUi = mySummary ? TIER_UI[mySummary.monthlyTiers.call_success] : null;

  const inputCls =
    "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

  return (
    <div className="space-y-6">
      {/* نوار وضعیت و رده‌بندی تماس پشتیبان */}
      {mySummary && dailyCallTierUi && monthlyCallTierUi && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            وضعیت تماس‌های ثبت‌شده شما (موفق + پیگیری مجدد — بیش از ۲۲ تماس در روز امتیاز روزانه آنی فعال می‌شود):
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${dailyCallTierUi.bgClass} ${dailyCallTierUi.textClass} ${dailyCallTierUi.borderClass}`}
            >
              امروز: {myDailyCalls.toLocaleString("fa-IR")} ({dailyCallTierUi.label})
            </span>
            <span
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${monthlyCallTierUi.bgClass} ${monthlyCallTierUi.textClass} ${monthlyCallTierUi.borderClass}`}
            >
              بازه/ماه: {myMonthlyCalls.toLocaleString("fa-IR")} ({monthlyCallTierUi.label})
            </span>
          </div>
        </div>
      )}

      {/* فرم افزودن به لیست تماس روزانه (همیشه با وضعیت اولیه «تماس گرفته نشده») */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-red-500" />
            <div>
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                افزودن به لیست تماس روزانه (مرکز اختصاصی ثبت تماس)
              </h2>
              <p className="text-xs text-zinc-500">
                ابتدا کاربر با حالت «تماس گرفته نشده» اضافه می‌شود؛ سپس روی ردیف او دکمه «تماس گرفته شد» را بزنید تا نتیجه و جزئیاتش مستقیماً وارد آمار و نمودارها شود.
              </p>
            </div>
          </div>
          {todayJalali && (
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              امروز: {todayJalali}
            </span>
          )}
        </div>

        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {scope === "admin" && (
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
                  ثبت به نام پشتیبان
                </label>
                <select
                  value={adminTargetAgentId}
                  onChange={(e) => setAdminTargetAgentId(e.target.value)}
                  className={inputCls}
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name} ({a.username})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
                اسم کاربر
              </label>
              <input
                required
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  saveDraft({ customerName: e.target.value, phoneNumber, planNote, detailsNote });
                }}
                placeholder="نام و نام خانوادگی کاربر"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
                شماره تماس کاربر
              </label>
              <input
                required
                dir="ltr"
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  saveDraft({ customerName, phoneNumber: e.target.value, planNote, detailsNote });
                }}
                placeholder="09123456789"
                className={`${inputCls} text-left font-mono`}
              />
            </div>

            <div className={scope === "admin" ? "md:col-span-3" : ""}>
              <label className="mb-1 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
                برنامه‌ای که برای کاربر دارید
              </label>
              <input
                required
                value={planNote}
                onChange={(e) => {
                  setPlanNote(e.target.value);
                  saveDraft({ customerName, phoneNumber, planNote: e.target.value, detailsNote });
                }}
                placeholder="مثال: معرفی طرح سرمایه‌گذاری جدید / پیگیری احراز هویت..."
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 md:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                جزئیات و یادداشت تکمیلی (اختیاری)
              </label>
              <input
                value={detailsNote}
                onChange={(e) => {
                  setDetailsNote(e.target.value);
                  saveDraft({ customerName, phoneNumber, planNote, detailsNote: e.target.value });
                }}
                placeholder="توضیحات اضافه در مورد این کاربر یا تماس..."
                className={inputCls}
              />
            </div>
            <ImagePickerField value={addImageData} onChange={setAddImageData} />
          </div>

          {msg && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                msg.type === "ok"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-red-500/40 bg-red-500/10 text-red-500"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{msg.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {saving ? "در حال ثبت..." : "افزودن به لیست تماس روزانه"}
          </button>
        </form>
      </div>

      {/* جدول مشترک لیست تماس روزانه و ماهانه */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab("daily")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                subTab === "daily"
                  ? "bg-red-600 text-white"
                  : "border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              <Calendar className="h-4 w-4" />
              لیست تماس روزانه ({dailyEntries.length.toLocaleString("fa-IR")})
            </button>

            <button
              type="button"
              onClick={() => setSubTab("monthly")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                subTab === "monthly"
                  ? "bg-red-600 text-white"
                  : "border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              <CalendarDays className="h-4 w-4" />
              لیست تماس ماهانه ({monthlyEntries.length.toLocaleString("fa-IR")})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              گرفته شده: {calledCount.toLocaleString("fa-IR")}
            </span>
            <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              گرفته نشده: {notCalledCount.toLocaleString("fa-IR")}
            </span>
            <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {subTab === "daily"
                ? `امروز (${todayJalali})`
                : `بازه: ${range.startJalali} تا ${range.endJalali}`}
            </span>

            {scope === "admin" && range.startJalali && range.endJalali && (
              <button
                type="button"
                onClick={() => {
                  const q = new URLSearchParams({
                    mode: "call_lists",
                    agentId: filterAgentId,
                    startJalali: subTab === "daily" ? todayJalali : range.startJalali,
                    endJalali: subTab === "daily" ? todayJalali : range.endJalali,
                  });
                  window.location.href = `/api/admin/export-csv?${q.toString()}`;
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                دانلود CSV
              </button>
            )}
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-zinc-400" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="جستجو بر اساس اسم کاربر، شماره تماس، برنامه، جزئیات یا نام پشتیبان..."
              className={`${inputCls} pr-9`}
            />
          </div>
          <select
            value={filterAgentId}
            onChange={(e) => setFilterAgentId(e.target.value)}
            className={inputCls}
          >
            <option value="all">همه پشتیبان‌ها</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.display_name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as "all" | "called" | "not_called")
            }
            className={inputCls}
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="not_called">فقط تماس گرفته نشده</option>
            <option value="called">فقط تماس گرفته شده</option>
          </select>
        </div>

        {loading ? (
          <p className="py-10 text-center text-xs text-zinc-500">در حال بارگذاری لیست تماس...</p>
        ) : filteredList.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-500">
            موردی در {subTab === "daily" ? "لیست تماس امروز" : "لیست تماس ماهانه"} یافت نشد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                  <th className="py-2.5 pl-3">پشتیبان</th>
                  <th className="py-2.5 pl-3">اسم کاربر</th>
                  <th className="py-2.5 pl-3">شماره تماس</th>
                  <th className="py-2.5 pl-3">برنامه و جزئیات</th>
                  <th className="py-2.5 pl-3">وضعیت تماس</th>
                  <th className="py-2.5 pl-3">تاریخ و ساعت</th>
                  <th className="py-2.5">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredList.map((item) => {
                  const canModify =
                    scope === "admin" || (currentAgentId && item.agent_id === currentAgentId);
                  return (
                    <tr key={item.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="whitespace-nowrap py-3 pl-3">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2 py-1 font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                          <User className="h-3 w-3 text-red-500" />
                          {item.agent_display_name}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 font-bold text-zinc-900 dark:text-zinc-100">
                        {item.customer_name}
                      </td>
                      <td
                        dir="ltr"
                        className="whitespace-nowrap py-3 pl-3 text-right font-mono font-semibold text-blue-600 dark:text-blue-400"
                      >
                        {item.phone_number}
                      </td>
                      <td className="min-w-[200px] py-3 pl-3">
                        <div className="text-zinc-800 dark:text-zinc-200">{item.plan_note}</div>
                        {item.details_note && (
                          <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                            جزئیات: {item.details_note}
                          </div>
                        )}
                        {item.has_image && (
                          <button
                            type="button"
                            onClick={() => setLightboxItem(item)}
                            className="mt-1 inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-600 hover:bg-sky-500/25 dark:text-sky-400"
                          >
                            <ImageIcon className="h-3 w-3" />
                            مشاهده عکس
                          </button>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3">
                        {renderCallStatusBadge(item)}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 font-mono text-[11px] text-zinc-500">
                        {item.jalali_date} — {item.tehran_time}
                      </td>
                      <td className="whitespace-nowrap py-3">
                        {canModify ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {!item.is_called ? (
                              <button
                                type="button"
                                onClick={() => openLogCallModal(item)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                <PhoneCall className="h-3.5 w-3.5" />
                                تماس گرفته شد
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openLogCallModal(item)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-700"
                                >
                                  <PhoneCall className="h-3 w-3" />
                                  ویرایش نتیجه
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMarkNotCalled(item)}
                                  title="برگرداندن به گرفته نشده و کسر از نمودارها"
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-bold text-amber-600 hover:bg-amber-500/20 dark:text-amber-400"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  گرفته نشد
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setEditForm({
                                  customer_name: item.customer_name,
                                  phone_number: item.phone_number,
                                  plan_note: item.plan_note,
                                  details_note: item.details_note || "",
                                });
                                setEditImageData("");
                                setEditRemoveImage(false);
                              }}
                              title="ویرایش مشخصات"
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-[11px] font-bold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              title="حذف کامل از لیست و نمودار"
                              className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-1 text-[11px] font-bold text-red-500 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-zinc-400">فقط مشاهده</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* مودال ثبت نتیجه تماس + جزئیات و عکس اختیاری */}
      {callingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleLogCallSubmit}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                  ثبت تماس — {callingItem.customer_name}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  به‌صورت خودکار در لیست فعالیت‌های روزانه، نمودارها و امتیاز شما ثبت می‌شود.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCallingItem(null)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                شماره تماس یا شناسه آیدی کاربر
              </label>
              <input
                required
                dir="ltr"
                value={callForm.user_id}
                onChange={(e) => setCallForm((p) => ({ ...p, user_id: e.target.value }))}
                className={`${inputCls} text-left font-mono`}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold">نتیجه تماس</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCallForm((p) => ({ ...p, outcome: "success" }))}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    callForm.outcome === "success"
                      ? "border-emerald-500 bg-emerald-600 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  تماس موفق
                </button>
                <button
                  type="button"
                  onClick={() => setCallForm((p) => ({ ...p, outcome: "followup" }))}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    callForm.outcome === "followup"
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  نیاز به پیگیری مجدد
                </button>
                <button
                  type="button"
                  onClick={() => setCallForm((p) => ({ ...p, outcome: "failed" }))}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    callForm.outcome === "failed"
                      ? "border-zinc-500 bg-zinc-700 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  تماس ناموفق
                </button>
              </div>
            </div>

            {(callForm.outcome === "success" || callForm.outcome === "followup") && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">موضوع تماس</label>
                  <select
                    value={callForm.topic}
                    onChange={(e) => setCallForm((p) => ({ ...p, topic: e.target.value }))}
                    className={inputCls}
                  >
                    {CALL_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {callForm.topic === "سایر" && (
                    <input
                      type="text"
                      value={callForm.topic_other}
                      onChange={(e) =>
                        setCallForm((p) => ({ ...p, topic_other: e.target.value }))
                      }
                      placeholder="توضیح موضوع سایر (اختیاری)"
                      className={`${inputCls} mt-2`}
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">طول تماس</label>
                  <select
                    value={callForm.duration}
                    onChange={(e) => setCallForm((p) => ({ ...p, duration: e.target.value }))}
                    className={inputCls}
                  >
                    {CALL_DURATIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  {callForm.duration === "سایر" && (
                    <input
                      type="text"
                      value={callForm.duration_other}
                      onChange={(e) =>
                        setCallForm((p) => ({ ...p, duration_other: e.target.value }))
                      }
                      placeholder="توضیح مدت زمان (اختیاری)"
                      className={`${inputCls} mt-2`}
                    />
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div>
                <label className="mb-1 block text-xs font-bold">جزئیات و نتیجه مکالمه (اختیاری)</label>
                <textarea
                  rows={2}
                  value={callForm.notes}
                  onChange={(e) => setCallForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="خلاصه صحبت‌ها یا نکات پیگیری بعدی..."
                  className={inputCls}
                />
              </div>
              <ImagePickerField
                value={callImageData}
                onChange={(url) => {
                  setCallImageData(url);
                  if (url) setCallRemoveImage(false);
                }}
                existingHasImage={Boolean(callingItem.has_image) && !callRemoveImage}
                onRemoveExisting={() => setCallRemoveImage(true)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCallingItem(null)}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold dark:border-zinc-700"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={callSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {callSaving ? "در حال ثبت..." : "ثبت در فعالیت‌های روزانه"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* مودال ویرایش مشخصات ردیف */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-extrabold">ویرایش مورد لیست تماس</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">اسم کاربر</label>
              <input
                required
                value={editForm.customer_name}
                onChange={(e) => setEditForm((p) => ({ ...p, customer_name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">شماره تماس کاربر</label>
              <input
                required
                dir="ltr"
                value={editForm.phone_number}
                onChange={(e) => setEditForm((p) => ({ ...p, phone_number: e.target.value }))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">برنامه‌ای که برای کاربر دارید</label>
              <textarea
                required
                rows={2}
                value={editForm.plan_note}
                onChange={(e) => setEditForm((p) => ({ ...p, plan_note: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">جزئیات تکمیلی (اختیاری)</label>
              <textarea
                rows={2}
                value={editForm.details_note}
                onChange={(e) => setEditForm((p) => ({ ...p, details_note: e.target.value }))}
                className={inputCls}
              />
            </div>
            <ImagePickerField
              value={editImageData}
              onChange={(url) => {
                setEditImageData(url);
                if (url) setEditRemoveImage(false);
              }}
              existingHasImage={Boolean(editingItem.has_image) && !editRemoveImage}
              onRemoveExisting={() => setEditRemoveImage(true)}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold dark:border-zinc-700"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
              >
                <Save className="h-3.5 w-3.5" />
                ذخیره
              </button>
            </div>
          </form>
        </div>
      )}

      {lightboxItem && (
        <ImageLightbox
          entityType="call_list"
          entityId={lightboxItem.id}
          scope={scope}
          title={`تصویر پیوست — ${lightboxItem.customer_name}`}
          onClose={() => setLightboxItem(null)}
        />
      )}
    </div>
  );
}
