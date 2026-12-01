"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Save, Sparkles, XCircle } from "lucide-react";
import {
  ActivityCategory,
  AgentPerformanceSummary,
  TIER_UI,
  TierLevel,
} from "@/lib/scoring";
import {
  ACCOUNT_CHECK_PAGES,
  CALL_DURATIONS,
  CALL_TOPICS,
  GOFTINO_STATUS_OPTIONS,
  GOFTINO_TOPICS,
  KYC_STATUS_OPTIONS,
  PORTFOLIO_TRADE_TYPES,
} from "@/lib/form-options";
import { formatCapitalMillions, normalizeDigits } from "@/lib/jalali";

const DRAFT_STORAGE_KEY = "asasupport_activity_drafts_v2";

interface DraftState {
  goftino: { customer_name: string; status: string; topic: string; topic_other: string };
  call: {
    user_id: string;
    outcome: "success" | "followup" | "failed";
    topic: string;
    topic_other: string;
    duration: string;
    duration_other: string;
  };
  capital: { user_id: string; amount_millions: string };
  kyc: { user_id: string; kyc_status: string; reject_reason: string };
  ticket: { ticket_title: string; user_id: string };
  account_check: { user_id: string; pages_range: string; pages_other: string };
  hash_check: { user_id: string; exact_date: string; coin_name: string; amount: string };
  withdraw_hash: { user_id: string; exact_date: string; coin_name: string; amount: string };
  account_charge: { user_id: string; exact_date: string; coin_name: string; amount: string };
  portfolio: { coin_name: string; trade_type: string; trade_type_other: string };
  asashield: { site_name: string; description: string };
  misc: { task_name: string; description: string };
}

const DEFAULT_DRAFTS: DraftState = {
  goftino: { customer_name: "", status: "کامل شده", topic: GOFTINO_TOPICS[0], topic_other: "" },
  call: {
    user_id: "",
    outcome: "success",
    topic: CALL_TOPICS[0],
    topic_other: "",
    duration: CALL_DURATIONS[0],
    duration_other: "",
  },
  capital: { user_id: "", amount_millions: "" },
  kyc: { user_id: "", kyc_status: "تایید شد", reject_reason: "" },
  ticket: { ticket_title: "", user_id: "" },
  account_check: { user_id: "", pages_range: ACCOUNT_CHECK_PAGES[0], pages_other: "" },
  hash_check: { user_id: "", exact_date: "", coin_name: "", amount: "" },
  withdraw_hash: { user_id: "", exact_date: "", coin_name: "", amount: "" },
  account_charge: { user_id: "", exact_date: "", coin_name: "", amount: "" },
  portfolio: { coin_name: "", trade_type: PORTFOLIO_TRADE_TYPES[0], trade_type_other: "" },
  asashield: { site_name: "", description: "" },
  misc: { task_name: "", description: "" },
};

interface ActivityFormsProps {
  mySummary: AgentPerformanceSummary | null;
  onActivitySaved: () => Promise<void>;
}

function TierBadge({ label, tier, valueText }: { label: string; tier: TierLevel; valueText: string }) {
  if (tier === "none") return null;
  const ui = TIER_UI[tier];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${ui.bgClass} ${ui.textClass} ${ui.borderClass}`}
    >
      <span>{label}:</span>
      <span>{valueText}</span>
      <span>({ui.label})</span>
    </span>
  );
}

export function ActivityForms({ mySummary, onActivitySaved }: ActivityFormsProps) {
  const [drafts, setDrafts] = useState<DraftState>(DEFAULT_DRAFTS);
  const [openKey, setOpenKey] = useState<string>("goftino");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [autoSaveTick, setAutoSaveTick] = useState<string>("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DraftState>;
        setDrafts((prev) => ({
          ...prev,
          ...parsed,
          goftino: { ...prev.goftino, ...(parsed.goftino || {}) },
          call: { ...prev.call, ...(parsed.call || {}) },
          capital: { ...prev.capital, ...(parsed.capital || {}) },
          kyc: { ...prev.kyc, ...(parsed.kyc || {}) },
          ticket: { ...prev.ticket, ...(parsed.ticket || {}) },
          account_check: { ...prev.account_check, ...(parsed.account_check || {}) },
          hash_check: { ...prev.hash_check, ...(parsed.hash_check || {}) },
          withdraw_hash: { ...prev.withdraw_hash, ...(parsed.withdraw_hash || {}) },
          account_charge: { ...prev.account_charge, ...(parsed.account_charge || {}) },
          portfolio: { ...prev.portfolio, ...(parsed.portfolio || {}) },
          asashield: { ...prev.asashield, ...(parsed.asashield || {}) },
          misc: { ...prev.misc, ...(parsed.misc || {}) },
        }));
      }
    } catch {}
  }, []);

  const updateDraft = <K extends keyof DraftState>(
    section: K,
    patch: Partial<DraftState[K]>
  ) => {
    setDrafts((prev) => {
      const next = {
        ...prev,
        [section]: { ...prev[section], ...patch },
      };
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
        setAutoSaveTick("ذخیره خودکار انجام شد ✓");
      } catch {}
      return next;
    });
  };

  const resetSection = <K extends keyof DraftState>(section: K) => {
    setDrafts((prev) => {
      const next = { ...prev, [section]: DEFAULT_DRAFTS[section] };
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const submitActivity = async (
    sectionKey: keyof DraftState,
    category: ActivityCategory,
    payload: Record<string, string>,
    numericValue = 1
  ) => {
    setSavingKey(sectionKey);
    setFeedback(null);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "x-panel-scope": "agent",
        },
        body: JSON.stringify({ category, payload, numeric_value: numericValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "خطا در ثبت فعالیت" });
        return;
      }
      resetSection(sectionKey);
      setFeedback({ type: "ok", text: "فعالیت با موفقیت ثبت و در نمودارها لحاظ شد." });
      await onActivitySaved();
    } catch {
      setFeedback({ type: "err", text: "ارتباط با سرور برقرار نشد." });
    } finally {
      setSavingKey(null);
    }
  };

  const capitalPreviewNum = Number(normalizeDigits(drafts.capital.amount_millions || "0"));

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-red-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";
  const labelClass = "mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300";

  const sections: {
    key: keyof DraftState;
    title: string;
    tierCategory?: ActivityCategory;
    monthlyOnly?: boolean;
    hint?: string;
    render: () => React.ReactNode;
  }[] = [
    {
      key: "goftino",
      title: "۱. پاسخ‌دهی در گفتینو",
      tierCategory: "goftino",
      hint: "خوب: روزانه >۳۰ | ماهیانه >۹۰۰",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>نام و نام خانوادگی کاربر</label>
              <input
                type="text"
                value={drafts.goftino.customer_name}
                onChange={(e) => updateDraft("goftino", { customer_name: e.target.value })}
                placeholder="مثال: علی رضایی"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>موضوع چت (منوی کشویی)</label>
              <select
                value={drafts.goftino.topic}
                onChange={(e) => updateDraft("goftino", { topic: e.target.value })}
                className={inputClass}
              >
                {GOFTINO_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {drafts.goftino.topic === "سایر" && (
                <input
                  type="text"
                  value={drafts.goftino.topic_other}
                  onChange={(e) => updateDraft("goftino", { topic_other: e.target.value })}
                  placeholder="توضیح موضوع سایر (اختیاری)"
                  className={`${inputClass} mt-2`}
                />
              )}
            </div>
          </div>

          <div>
            <label className={labelClass}>وضعیت کار کاربر (پیش‌فرض: کامل شده)</label>
            <div className="flex flex-wrap gap-2">
              {GOFTINO_STATUS_OPTIONS.map((st) => {
                const active = drafts.goftino.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateDraft("goftino", { status: st })}
                    className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                      active
                        ? st === "کامل شده"
                          ? "border-emerald-500 bg-emerald-600 text-white"
                          : "border-amber-500 bg-amber-500 text-zinc-950"
                        : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={savingKey === "goftino"}
            onClick={() => submitActivity("goftino", "goftino", drafts.goftino)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "goftino" ? "در حال ذخیره..." : "ذخیره پاسخ گفتینو"}
          </button>
        </div>
      ),
    },
    {
      key: "call",
      title: "۲. تماس با کاربر (موفق / نیاز به پیگیری مجدد / ناموفق)",
      tierCategory: "call_success",
      hint: "ماهانه: ۰ تا ۵۰۰ بد | ۵۰۰ تا ۶۵۰ متوسط | ۶۵۰ تا ۹۰۰ خوب | بالای ۹۰۰ خیلی خوب",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>شماره تماس یا شناسه آیدی کاربر (یکی کافی است)</label>
              <input
                type="text"
                value={drafts.call.user_id}
                onChange={(e) => updateDraft("call", { user_id: e.target.value })}
                placeholder="شماره تماس (مثلاً 0912...) یا شناسه آیدی کاربر"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>نتیجه تماس</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => updateDraft("call", { outcome: "success" })}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    drafts.call.outcome === "success"
                      ? "border-emerald-500 bg-emerald-600 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  تماس موفق
                </button>
                <button
                  type="button"
                  onClick={() => updateDraft("call", { outcome: "followup" })}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    drafts.call.outcome === "followup"
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  نیاز به پیگیری مجدد
                </button>
                <button
                  type="button"
                  onClick={() => updateDraft("call", { outcome: "failed" })}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    drafts.call.outcome === "failed"
                      ? "border-zinc-500 bg-zinc-700 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  تماس ناموفق
                </button>
              </div>
            </div>
          </div>

          {(drafts.call.outcome === "success" || drafts.call.outcome === "followup") && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  موضوع تماس ({drafts.call.outcome === "followup" ? "نیاز به پیگیری مجدد" : "موفق"})
                </label>
                <select
                  value={drafts.call.topic}
                  onChange={(e) => updateDraft("call", { topic: e.target.value })}
                  className={inputClass}
                >
                  {CALL_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {drafts.call.topic === "سایر" && (
                  <input
                    type="text"
                    value={drafts.call.topic_other}
                    onChange={(e) => updateDraft("call", { topic_other: e.target.value })}
                    placeholder="توضیح موضوع سایر (اختیاری)"
                    className={`${inputClass} mt-2`}
                  />
                )}
              </div>
              <div>
                <label className={labelClass}>طول تماس</label>
                <select
                  value={drafts.call.duration}
                  onChange={(e) => updateDraft("call", { duration: e.target.value })}
                  className={inputClass}
                >
                  {CALL_DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                {drafts.call.duration === "سایر" && (
                  <input
                    type="text"
                    value={drafts.call.duration_other}
                    onChange={(e) => updateDraft("call", { duration_other: e.target.value })}
                    placeholder="توضیح مدت زمان تماس (اختیاری)"
                    className={`${inputClass} mt-2`}
                  />
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={savingKey === "call"}
            onClick={() => {
              const cat: ActivityCategory =
                drafts.call.outcome === "success"
                  ? "call_success"
                  : drafts.call.outcome === "followup"
                  ? "call_followup"
                  : "call_failed";
              const payload: Record<string, string> =
                cat === "call_failed"
                  ? { user_id: drafts.call.user_id, outcome: "ناموفق" }
                  : {
                      user_id: drafts.call.user_id,
                      outcome: cat === "call_followup" ? "نیاز به پیگیری مجدد" : "موفق",
                      topic: drafts.call.topic,
                      topic_other: drafts.call.topic === "سایر" ? drafts.call.topic_other : "",
                      duration: drafts.call.duration,
                      duration_other:
                        drafts.call.duration === "سایر" ? drafts.call.duration_other : "",
                    };
              submitActivity("call", cat, payload);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "call" ? "در حال ذخیره..." : "ذخیره تماس"}
          </button>
        </div>
      ),
    },
    {
      key: "capital",
      title: "۳. میزان جذب سرمایه",
      tierCategory: "capital",
      monthlyOnly: true,
      hint: "فقط ماهیانه | خیلی خوب >۱.۵ میلیارد | خوب ۱.۲ تا ۱.۵ میلیارد | متوسط ۸۰۰م تا ۱.۲م",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>شناسه آیدی کاربر</label>
              <input
                type="text"
                value={drafts.capital.user_id}
                onChange={(e) => updateDraft("capital", { user_id: e.target.value })}
                placeholder="شناسه کاربر"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                مقدار جذب سرمایه (عدد 1 = ۱ میلیون تومان | عدد 1000 = ۱ میلیارد تومان)
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={drafts.capital.amount_millions}
                onChange={(e) => updateDraft("capital", { amount_millions: e.target.value })}
                placeholder="مثلاً 250 یا 1200"
                className={`${inputClass} text-left font-mono`}
              />
              <div className="mt-1.5 rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                معادل مبلغ واردشده:{" "}
                {Number.isFinite(capitalPreviewNum) && capitalPreviewNum > 0
                  ? formatCapitalMillions(capitalPreviewNum)
                  : "عددی وارد نشده است"}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={savingKey === "capital"}
            onClick={() =>
              submitActivity(
                "capital",
                "capital",
                {
                  user_id: drafts.capital.user_id,
                  amount_millions: drafts.capital.amount_millions,
                },
                capitalPreviewNum
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "capital" ? "در حال ذخیره..." : "ذخیره جذب سرمایه"}
          </button>
        </div>
      ),
    },
    {
      key: "kyc",
      title: "۴. بررسی احراز هویت (تایید / رد)",
      tierCategory: "kyc",
      hint: "خوب: روزانه >۳ | ماهیانه >۹۰ (شیفت شب ۳ امتیاز، روزانه ۱ امتیاز)",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>شناسه آیدی کاربر</label>
              <input
                type="text"
                value={drafts.kyc.user_id}
                onChange={(e) => updateDraft("kyc", { user_id: e.target.value })}
                placeholder="شناسه کاربر بررسی‌شده"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>وضعیت احراز هویت</label>
              <div className="grid grid-cols-2 gap-2">
                {KYC_STATUS_OPTIONS.map((st) => {
                  const active = drafts.kyc.kyc_status === st;
                  const isApproved = st === "تایید شد";
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        updateDraft("kyc", {
                          kyc_status: st,
                          reject_reason: isApproved ? "" : drafts.kyc.reject_reason,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition-colors ${
                        active
                          ? isApproved
                            ? "border-emerald-500 bg-emerald-600 text-white"
                            : "border-red-500 bg-red-600 text-white"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                      }`}
                    >
                      {isApproved ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {drafts.kyc.kyc_status === "رد شد" && (
            <div>
              <label className={labelClass}>دلیل رد احراز هویت (الزامی)</label>
              <textarea
                rows={2}
                value={drafts.kyc.reject_reason}
                onChange={(e) => updateDraft("kyc", { reject_reason: e.target.value })}
                placeholder="دلیل دقیق رد شدن مدارک یا احراز هویت کاربر را بنویسید..."
                className={inputClass}
              />
            </div>
          )}

          <button
            type="button"
            disabled={savingKey === "kyc"}
            onClick={() => submitActivity("kyc", "kyc", drafts.kyc)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "kyc" ? "در حال ذخیره..." : "ذخیره بررسی احراز هویت"}
          </button>
        </div>
      ),
    },
    {
      key: "ticket",
      title: "۵. پاسخ‌دهی به تیکت",
      tierCategory: "ticket",
      hint: "خوب: روزانه >۳ | ماهیانه >۹۰",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>عنوان تیکت</label>
              <input
                type="text"
                value={drafts.ticket.ticket_title}
                onChange={(e) => updateDraft("ticket", { ticket_title: e.target.value })}
                placeholder="عنوان تیکت را دستی وارد کنید"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>شناسه آیدی کاربر</label>
              <input
                type="text"
                value={drafts.ticket.user_id}
                onChange={(e) => updateDraft("ticket", { user_id: e.target.value })}
                placeholder="شناسه کاربر"
                className={inputClass}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={savingKey === "ticket"}
            onClick={() => submitActivity("ticket", "ticket", drafts.ticket)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "ticket" ? "در حال ذخیره..." : "ذخیره پاسخ تیکت"}
          </button>
        </div>
      ),
    },
    {
      key: "account_check",
      title: "۶. بررسی حساب کاربر (جهت مغایرت)",
      hint: "بدون رده‌بندی | امتیاز از ۲ تا ۱۰ بر اساس تعداد صفحات گردش",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>شناسه کاربر</label>
              <input
                type="text"
                value={drafts.account_check.user_id}
                onChange={(e) => updateDraft("account_check", { user_id: e.target.value })}
                placeholder="شناسه کاربر"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>تعداد صفحات گردش دارایی کاربر در صرافی</label>
              <select
                value={drafts.account_check.pages_range}
                onChange={(e) => updateDraft("account_check", { pages_range: e.target.value })}
                className={inputClass}
              >
                {ACCOUNT_CHECK_PAGES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              {drafts.account_check.pages_range === "سایر" && (
                <input
                  type="text"
                  value={drafts.account_check.pages_other}
                  onChange={(e) => updateDraft("account_check", { pages_other: e.target.value })}
                  placeholder="توضیح سایر (اختیاری)"
                  className={`${inputClass} mt-2`}
                />
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={savingKey === "account_check"}
            onClick={() => submitActivity("account_check", "account_check", drafts.account_check)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "account_check" ? "در حال ذخیره..." : "ذخیره بررسی حساب"}
          </button>
        </div>
      ),
    },
    {
      key: "hash_check",
      title: "۷. بررسی هش کاربر",
      hint: "بدون رده‌بندی | هر مورد ۱ امتیاز",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass}>شناسه کاربر</label>
              <input
                type="text"
                value={drafts.hash_check.user_id}
                onChange={(e) => updateDraft("hash_check", { user_id: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>تاریخ دقیق ثبت (کپی و پیست)</label>
              <input
                type="text"
                value={drafts.hash_check.exact_date}
                onChange={(e) => updateDraft("hash_check", { exact_date: e.target.value })}
                placeholder="تاریخ را پیست کنید"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>اسم رمزارز</label>
              <input
                type="text"
                value={drafts.hash_check.coin_name}
                onChange={(e) => updateDraft("hash_check", { coin_name: e.target.value })}
                placeholder="مثلاً USDT یا TRX"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>مقدار</label>
              <input
                type="text"
                value={drafts.hash_check.amount}
                onChange={(e) => updateDraft("hash_check", { amount: e.target.value })}
                placeholder="مقدار رمزارز"
                className={inputClass}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={savingKey === "hash_check"}
            onClick={() => submitActivity("hash_check", "hash_check", drafts.hash_check)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "hash_check" ? "در حال ذخیره..." : "ذخیره بررسی هش"}
          </button>
        </div>
      ),
    },
    {
      key: "withdraw_hash",
      title: "۸. ثبت هش برداشت کاربر",
      hint: "بدون رده‌بندی | هر مورد ۱ امتیاز",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass}>شناسه کاربر</label>
              <input
                type="text"
                value={drafts.withdraw_hash.user_id}
                onChange={(e) => updateDraft("withdraw_hash", { user_id: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>تاریخ دقیق ثبت برداشت (کپی و پیست)</label>
              <input
                type="text"
                value={drafts.withdraw_hash.exact_date}
                onChange={(e) => updateDraft("withdraw_hash", { exact_date: e.target.value })}
                placeholder="تاریخ را پیست کنید"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>اسم رمزارز</label>
              <input
                type="text"
                value={drafts.withdraw_hash.coin_name}
                onChange={(e) => updateDraft("withdraw_hash", { coin_name: e.target.value })}
                placeholder="مثلاً USDT"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>مقدار</label>
              <input
                type="text"
                value={drafts.withdraw_hash.amount}
                onChange={(e) => updateDraft("withdraw_hash", { amount: e.target.value })}
                placeholder="مقدار برداشت"
                className={inputClass}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={savingKey === "withdraw_hash"}
            onClick={() => submitActivity("withdraw_hash", "withdraw_hash", drafts.withdraw_hash)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "withdraw_hash" ? "در حال ذخیره..." : "ذخیره هش برداشت"}
          </button>
        </div>
      ),
    },
    {
      key: "account_charge",
      title: "۹. شارژ حساب کاربر",
      hint: "بدون رده‌بندی | هر مورد ۱ امتیاز",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass}>شناسه کاربر</label>
              <input
                type="text"
                value={drafts.account_charge.user_id}
                onChange={(e) => updateDraft("account_charge", { user_id: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>تاریخ دقیق ثبت (کپی و پیست)</label>
              <input
                type="text"
                value={drafts.account_charge.exact_date}
                onChange={(e) => updateDraft("account_charge", { exact_date: e.target.value })}
                placeholder="تاریخ را پیست کنید"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>اسم رمزارز</label>
              <input
                type="text"
                value={drafts.account_charge.coin_name}
                onChange={(e) => updateDraft("account_charge", { coin_name: e.target.value })}
                placeholder="مثلاً USDT یا تومان"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>مقدار</label>
              <input
                type="text"
                value={drafts.account_charge.amount}
                onChange={(e) => updateDraft("account_charge", { amount: e.target.value })}
                placeholder="مقدار شارژ"
                className={inputClass}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={savingKey === "account_charge"}
            onClick={() => submitActivity("account_charge", "account_charge", drafts.account_charge)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "account_charge" ? "در حال ذخیره..." : "ذخیره شارژ حساب"}
          </button>
        </div>
      ),
    },
    {
      key: "portfolio",
      title: "۱۰. انجام سبدگردانی",
      hint: "بدون رده‌بندی | هر سیگنال ۲ امتیاز",
      render: () => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>نام رمزارز</label>
              <input
                type="text"
                value={drafts.portfolio.coin_name}
                onChange={(e) => updateDraft("portfolio", { coin_name: e.target.value })}
                placeholder="مثلاً BTC / ETH / SOL"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>نوع معامله</label>
              <select
                value={drafts.portfolio.trade_type}
                onChange={(e) => updateDraft("portfolio", { trade_type: e.target.value })}
                className={inputClass}
              >
                {PORTFOLIO_TRADE_TYPES.map((tt) => (
                  <option key={tt} value={tt}>
                    {tt}
                  </option>
                ))}
              </select>
              {drafts.portfolio.trade_type === "سایر" && (
                <input
                  type="text"
                  value={drafts.portfolio.trade_type_other}
                  onChange={(e) => updateDraft("portfolio", { trade_type_other: e.target.value })}
                  placeholder="توضیح نوع معامله سایر (اختیاری)"
                  className={`${inputClass} mt-2`}
                />
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={savingKey === "portfolio"}
            onClick={() => submitActivity("portfolio", "portfolio", drafts.portfolio)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "portfolio" ? "در حال ذخیره..." : "ذخیره سبدگردانی"}
          </button>
        </div>
      ),
    },
    {
      key: "asashield",
      title: "۱۱. تسک آساشیلد",
      tierCategory: "asashield",
      hint: "خیلی خوب: روزانه >۱ | ماهیانه >۲۶ — خوب: روزانه ۱ | ماهیانه ۲۶",
      render: () => (
        <div className="space-y-4">
          <div>
            <label className={labelClass}>نام سایتی که در آن کاری انجام شده</label>
            <input
              type="text"
              value={drafts.asashield.site_name}
              onChange={(e) => updateDraft("asashield", { site_name: e.target.value })}
              placeholder="مثال: کافه‌بازار / مایکت / انجمن..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>توضیح عمل انجام شده</label>
            <textarea
              rows={3}
              value={drafts.asashield.description}
              onChange={(e) => updateDraft("asashield", { description: e.target.value })}
              placeholder="جزئیات اقدام انجام‌شده در آساشیلد را بنویسید..."
              className={inputClass}
            />
          </div>
          <button
            type="button"
            disabled={savingKey === "asashield"}
            onClick={() => submitActivity("asashield", "asashield", drafts.asashield)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "asashield" ? "در حال ذخیره..." : "ذخیره تسک آساشیلد"}
          </button>
        </div>
      ),
    },
    {
      key: "misc",
      title: "۱۲. تسک متفرقه",
      hint: "بدون رده‌بندی | هر تسک متفرقه ۳ امتیاز",
      render: () => (
        <div className="space-y-4">
          <div>
            <label className={labelClass}>نام تسکی که محول شده</label>
            <input
              type="text"
              value={drafts.misc.task_name}
              onChange={(e) => updateDraft("misc", { task_name: e.target.value })}
              placeholder="عنوان تسک محول‌شده"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>توضیح تسکی که انجام شده</label>
            <textarea
              rows={3}
              value={drafts.misc.description}
              onChange={(e) => updateDraft("misc", { description: e.target.value })}
              placeholder="شرح دقیق کار انجام‌شده..."
              className={inputClass}
            />
          </div>
          <button
            type="button"
            disabled={savingKey === "misc"}
            onClick={() => submitActivity("misc", "misc", drafts.misc)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingKey === "misc" ? "در حال ذخیره..." : "ذخیره تسک متفرقه"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
          <Sparkles className="h-4 w-4 text-emerald-500" />
          <span>
            تمام ورودی‌ها به صورت <strong>خودکار</strong> به عنوان پیش‌نویس ذخیره می‌شوند تا در صورت قطع اینترنت از بین نروند. پس از تکمیل، دکمه ذخیره را بزنید.
          </span>
        </div>
        {autoSaveTick && (
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            {autoSaveTick}
          </span>
        )}
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold ${
            feedback.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="space-y-3">
        {sections.map((sec) => {
          const isOpen = openKey === sec.key;
          const cat = sec.tierCategory;
          const dailyVal =
            cat && mySummary
              ? cat === "call_success"
                ? mySummary.dailyCounts.call_success + mySummary.dailyCounts.call_followup
                : mySummary.dailyCounts[cat]
              : 0;
          const monthlyVal =
            cat && mySummary
              ? cat === "call_success"
                ? mySummary.monthlyCounts.call_success + mySummary.monthlyCounts.call_followup
                : mySummary.monthlyCounts[cat]
              : 0;
          const dailyTier: TierLevel =
            cat && mySummary && !sec.monthlyOnly ? mySummary.dailyTiers[cat] : "none";
          const monthlyTier: TierLevel = cat && mySummary ? mySummary.monthlyTiers[cat] : "none";

          return (
            <div
              key={sec.key}
              className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            >
              <button
                type="button"
                onClick={() => setOpenKey(isOpen ? "" : sec.key)}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-right transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                    {sec.title}
                  </span>
                  {sec.hint && (
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{sec.hint}</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {cat && !sec.monthlyOnly && (
                    <TierBadge
                      label="امروز"
                      tier={dailyTier}
                      valueText={dailyVal.toLocaleString("fa-IR")}
                    />
                  )}
                  {cat && (
                    <TierBadge
                      label="بازه/ماه"
                      tier={monthlyTier}
                      valueText={
                        cat === "capital"
                          ? formatCapitalMillions(monthlyVal)
                          : monthlyVal.toLocaleString("fa-IR")
                      }
                    />
                  )}
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5 text-zinc-500" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-zinc-500" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
                  {sec.render()}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
