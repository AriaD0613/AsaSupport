"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit3,
  Phone,
  Plus,
  Save,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { broadcastLiveUpdate } from "@/lib/supabase-browser";

export interface CallListItem {
  id: string;
  agent_id: string;
  agent_display_name: string;
  agent_username: string;
  customer_name: string;
  phone_number: string;
  plan_note: string;
  tehran_date: string;
  jalali_date: string;
  tehran_time: string;
}

interface AgentOption {
  id: string;
  display_name: string;
  username: string;
}

interface CallListPanelProps {
  scope: "agent" | "admin";
  currentAgentId?: string;
  refreshSignal?: number;
}

const CALL_LIST_DRAFT_KEY = "asasupport_call_list_draft_v1";

export function CallListPanel({
  scope,
  currentAgentId,
  refreshSignal = 0,
}: CallListPanelProps) {
  const [subTab, setSubTab] = useState<"daily" | "monthly">("daily");
  const [dailyEntries, setDailyEntries] = useState<CallListItem[]>([]);
  const [monthlyEntries, setMonthlyEntries] = useState<CallListItem[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [range, setRange] = useState({ startJalali: "", endJalali: "" });
  const [todayJalali, setTodayJalali] = useState("");
  const [loading, setLoading] = useState(true);

  // فرم ثبت تماس روزانه
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [planNote, setPlanNote] = useState("");
  const [adminTargetAgentId, setAdminTargetAgentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // فیلتر و جستجو
  const [filterAgentId, setFilterAgentId] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  // ویرایش رکورد
  const [editingItem, setEditingItem] = useState<CallListItem | null>(null);
  const [editForm, setEditForm] = useState({
    customer_name: "",
    phone_number: "",
    plan_note: "",
  });

  const panelHeaders = {
    "Content-Type": "application/json",
    "x-panel-scope": scope,
  };

  // بارگذاری پیش‌نویس ذخیره خودکار
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CALL_LIST_DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.customerName) setCustomerName(d.customerName);
        if (d.phoneNumber) setPhoneNumber(d.phoneNumber);
        if (d.planNote) setPlanNote(d.planNote);
      }
    } catch {}
  }, []);

  const saveDraft = (next: { customerName: string; phoneNumber: string; planNote: string }) => {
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
      saveDraft({ customerName: "", phoneNumber: "", planNote: "" });
      setMsg({
        type: "ok",
        text: "با موفقیت در لیست تماس روزانه ثبت شد و خودکار به لیست ماهانه اضافه گردید.",
      });
      await fetchCallLists();
      broadcastLiveUpdate();
    } catch {
      setMsg({ type: "err", text: "خطا در ارتباط با سرور" });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const res = await fetch(`/api/call-lists/${editingItem.id}?scope=${scope}`, {
      method: "PATCH",
      credentials: "include",
      headers: panelHeaders,
      body: JSON.stringify(editForm),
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
    if (!window.confirm(`آیا از حذف «${item.customer_name}» از لیست تماس مطمئن هستید؟`)) return;
    const res = await fetch(`/api/call-lists/${item.id}?scope=${scope}`, {
      method: "DELETE",
      credentials: "include",
      headers: { "x-panel-scope": scope },
    });
    if (res.ok) {
      setMsg({ type: "ok", text: "از لیست تماس حذف شد." });
      await fetchCallLists();
      broadcastLiveUpdate();
    }
  };

  const activeList = subTab === "daily" ? dailyEntries : monthlyEntries;
  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredList = activeList.filter((item) => {
    if (filterAgentId !== "all" && item.agent_id !== filterAgentId) return false;
    if (!normalizedQuery) return true;
    return (
      item.customer_name.toLowerCase().includes(normalizedQuery) ||
      item.phone_number.toLowerCase().includes(normalizedQuery) ||
      item.plan_note.toLowerCase().includes(normalizedQuery) ||
      item.agent_display_name.toLowerCase().includes(normalizedQuery)
    );
  });

  const inputCls =
    "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

  return (
    <div className="space-y-6">
      {/* فرم ثبت در لیست تماس روزانه */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-red-500" />
            <div>
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                ثبت در لیست تماس روزانه
              </h2>
              <p className="text-xs text-zinc-500">
                هر موردی که امروز ثبت شود، برای همه پشتیبان‌ها قابل مشاهده است و به‌صورت خودکار در لیست تماس ماهانه نیز جمع‌آوری می‌شود.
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
                  saveDraft({ customerName: e.target.value, phoneNumber, planNote });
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
                  saveDraft({ customerName, phoneNumber: e.target.value, planNote });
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
                  saveDraft({ customerName, phoneNumber, planNote: e.target.value });
                }}
                placeholder="مثال: معرفی طرح سرمایه‌گذاری جدید / پیگیری احراز هویت و شروع معامله..."
                className={inputCls}
              />
            </div>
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

      {/* نمایش مشترک لیست تماس روزانه و ماهانه برای همه پشتیبان‌ها */}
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
            <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {subTab === "daily"
                ? `فقط تماس‌های امروز (${todayJalali})`
                : `تجمیع خودکار بازه: ${range.startJalali} تا ${range.endJalali}`}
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

        {/* نوار فیلتر و جستجو */}
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-zinc-400" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="جستجو بر اساس اسم کاربر، شماره تماس، برنامه یا نام پشتیبان..."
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
        </div>

        {loading ? (
          <p className="py-10 text-center text-xs text-zinc-500">در حال بارگذاری لیست تماس...</p>
        ) : filteredList.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-500">
            موردی در {subTab === "daily" ? "لیست تماس امروز" : "لیست تماس ماهانه"} ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                  <th className="py-2.5 pl-3">پشتیبان ثبت‌کننده</th>
                  <th className="py-2.5 pl-3">اسم کاربر</th>
                  <th className="py-2.5 pl-3">شماره تماس</th>
                  <th className="py-2.5 pl-3">برنامه‌ای که برای کاربر دارند</th>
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
                      <td className="min-w-[220px] py-3 pl-3 text-zinc-700 dark:text-zinc-300">
                        {item.plan_note}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 font-mono text-[11px] text-zinc-500">
                        {item.jalali_date} — {item.tehran_time}
                      </td>
                      <td className="whitespace-nowrap py-3">
                        {canModify ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setEditForm({
                                  customer_name: item.customer_name,
                                  phone_number: item.phone_number,
                                  plan_note: item.plan_note,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-[11px] font-bold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                              <Edit3 className="h-3 w-3" />
                              ویرایش
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-1 text-[11px] font-bold text-red-500 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3 w-3" />
                              حذف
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

      {/* مودال ویرایش */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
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
                rows={3}
                value={editForm.plan_note}
                onChange={(e) => setEditForm((p) => ({ ...p, plan_note: e.target.value }))}
                className={inputCls}
              />
            </div>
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
    </div>
  );
}
