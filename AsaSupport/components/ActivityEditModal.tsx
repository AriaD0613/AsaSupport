"use client";

import React, { useState } from "react";
import { X, Save, Image as ImageIcon } from "lucide-react";
import { ActivityCategory, ActivityRecord, CATEGORY_MAP } from "@/lib/scoring";
import {
  ACCOUNT_CHECK_OPTIONS,
  CALL_DURATIONS,
  CALL_TOPICS,
  GOFTINO_STATUS_OPTIONS,
  GOFTINO_TOPICS,
  KYC_STATUS_OPTIONS,
  PORTFOLIO_TRADE_TYPES,
} from "@/lib/form-options";
import { formatCapitalMillions, normalizeDigits } from "@/lib/jalali";
import { ImagePickerField } from "./ImagePickerField";
import { ImageLightbox } from "./ImageLightbox";

interface ActivityEditModalProps {
  activity: ActivityRecord;
  scope: "agent" | "admin";
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function ActivityEditModal({
  activity,
  scope,
  onClose,
  onSaved,
}: ActivityEditModalProps) {
  const [category, setCategory] = useState<ActivityCategory>(activity.category);
  const [payload, setPayload] = useState<Record<string, string>>({ ...(activity.payload || {}) });
  const [numericValue, setNumericValue] = useState<string>(String(activity.numeric_value ?? 1));
  const [jalaliDate, setJalaliDate] = useState<string>(activity.jalali_date);
  const [tehranTime, setTehranTime] = useState<string>(activity.tehran_time);
  const [newImageData, setNewImageData] = useState<string>("");
  const [removeImage, setRemoveImage] = useState<boolean>(false);
  const [previewExisting, setPreviewExisting] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setField = (k: string, v: string) => setPayload((p) => ({ ...p, [k]: v }));

  const isCallCategory =
    category === "call_success" || category === "call_followup" || category === "call_failed";

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        payload,
      };
      if (scope === "admin") {
        body.category = category;
        body.jalali_date = jalaliDate;
        body.tehran_time = tehranTime;
      }
      if (category === "capital") {
        const num = Number(normalizeDigits(numericValue));
        body.numeric_value = num;
        body.payload = { ...payload, amount_millions: String(num) };
      }
      if (removeImage) {
        body.remove_image = true;
      } else if (newImageData) {
        body.image_data = newImageData;
      }

      const res = await fetch(`/api/activities/${activity.id}?scope=${scope}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "x-panel-scope": scope,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "خطا در ذخیره ویرایش");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("خطای ارتباط با سرور");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h3 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
            ویرایش فعالیت — {CATEGORY_MAP[category]?.label}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[68vh] space-y-3 overflow-y-auto pl-1">
          {scope === "admin" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">تاریخ شمسی</label>
                <input
                  type="text"
                  dir="ltr"
                  value={jalaliDate}
                  onChange={(e) => setJalaliDate(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">ساعت ثبت</label>
                <input
                  type="text"
                  dir="ltr"
                  value={tehranTime}
                  onChange={(e) => setTehranTime(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          )}

          {category === "goftino" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">نام و نام خانوادگی کاربر</label>
                <input
                  value={payload.customer_name || ""}
                  onChange={(e) => setField("customer_name", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">وضعیت</label>
                <select
                  value={payload.status || "کامل شده"}
                  onChange={(e) => setField("status", e.target.value)}
                  className={inputCls}
                >
                  {GOFTINO_STATUS_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">موضوع چت</label>
                <select
                  value={payload.topic || GOFTINO_TOPICS[0]}
                  onChange={(e) => setField("topic", e.target.value)}
                  className={inputCls}
                >
                  {GOFTINO_TOPICS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
                {payload.topic === "سایر" && (
                  <input
                    value={payload.topic_other || ""}
                    onChange={(e) => setField("topic_other", e.target.value)}
                    placeholder="توضیح موضوع سایر"
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>
            </>
          )}

          {isCallCategory && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">نتیجه تماس</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                  className={inputCls}
                >
                  <option value="call_success">تماس موفق</option>
                  <option value="call_followup">نیاز به پیگیری مجدد</option>
                  <option value="call_failed">تماس ناموفق</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">شماره تماس یا شناسه آیدی کاربر</label>
                <input
                  value={payload.user_id || ""}
                  onChange={(e) => setField("user_id", e.target.value)}
                  className={inputCls}
                />
              </div>
              {(category === "call_success" || category === "call_followup") && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-500">موضوع تماس</label>
                    <select
                      value={payload.topic || CALL_TOPICS[0]}
                      onChange={(e) => setField("topic", e.target.value)}
                      className={inputCls}
                    >
                      {CALL_TOPICS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                    {payload.topic === "سایر" && (
                      <input
                        value={payload.topic_other || ""}
                        onChange={(e) => setField("topic_other", e.target.value)}
                        placeholder="توضیح موضوع سایر"
                        className={`${inputCls} mt-2`}
                      />
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-500">طول تماس</label>
                    <select
                      value={payload.duration || CALL_DURATIONS[0]}
                      onChange={(e) => setField("duration", e.target.value)}
                      className={inputCls}
                    >
                      {CALL_DURATIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                    {payload.duration === "سایر" && (
                      <input
                        value={payload.duration_other || ""}
                        onChange={(e) => setField("duration_other", e.target.value)}
                        placeholder="توضیح مدت تماس سایر"
                        className={`${inputCls} mt-2`}
                      />
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {category === "capital" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">شناسه کاربر</label>
                <input
                  value={payload.user_id || ""}
                  onChange={(e) => setField("user_id", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">
                  مقدار جذب سرمایه (1 = یک میلیون، 1000 = یک میلیارد)
                </label>
                <input
                  dir="ltr"
                  value={numericValue}
                  onChange={(e) => setNumericValue(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
                <p className="mt-1 text-xs font-bold text-amber-500">
                  {formatCapitalMillions(Number(normalizeDigits(numericValue)))}
                </p>
              </div>
            </>
          )}

          {category === "kyc" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">شناسه کاربر</label>
                <input
                  value={payload.user_id || ""}
                  onChange={(e) => setField("user_id", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">وضعیت احراز هویت</label>
                <select
                  value={payload.kyc_status || "تایید شد"}
                  onChange={(e) => setField("kyc_status", e.target.value)}
                  className={inputCls}
                >
                  {KYC_STATUS_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              {payload.kyc_status === "رد شد" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-500">دلیل رد احراز هویت</label>
                  <textarea
                    rows={2}
                    value={payload.reject_reason || ""}
                    onChange={(e) => setField("reject_reason", e.target.value)}
                    className={inputCls}
                  />
                </div>
              )}
            </>
          )}

          {category === "ticket" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">عنوان تیکت</label>
                <input
                  value={payload.ticket_title || ""}
                  onChange={(e) => setField("ticket_title", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">شناسه کاربر</label>
                <input
                  value={payload.user_id || ""}
                  onChange={(e) => setField("user_id", e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {category === "account_check" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">شناسه کاربر</label>
                <input
                  value={payload.user_id || ""}
                  onChange={(e) => setField("user_id", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">تعداد صفحات گردش</label>
                <select
                  value={payload.pages_range || ACCOUNT_CHECK_OPTIONS[0].value}
                  onChange={(e) => setField("pages_range", e.target.value)}
                  className={inputCls}
                >
                  {ACCOUNT_CHECK_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {payload.pages_range === "سایر" && (
                  <input
                    value={payload.pages_other || ""}
                    onChange={(e) => setField("pages_other", e.target.value)}
                    placeholder="تعداد صفحات یا توضیح سایر"
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>
            </>
          )}

          {(category === "hash_check" ||
            category === "withdraw_hash" ||
            category === "account_charge") && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">شناسه کاربر</label>
                <input
                  value={payload.user_id || ""}
                  onChange={(e) => setField("user_id", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">تاریخ ثبتی</label>
                <input
                  value={payload.exact_date || ""}
                  onChange={(e) => setField("exact_date", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">اسم رمزارز</label>
                <input
                  value={payload.coin_name || ""}
                  onChange={(e) => setField("coin_name", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">مقدار</label>
                <input
                  value={payload.amount || ""}
                  onChange={(e) => setField("amount", e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {category === "portfolio" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">نام رمزارز</label>
                <input
                  value={payload.coin_name || ""}
                  onChange={(e) => setField("coin_name", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">نوع معامله</label>
                <select
                  value={payload.trade_type || PORTFOLIO_TRADE_TYPES[0]}
                  onChange={(e) => setField("trade_type", e.target.value)}
                  className={inputCls}
                >
                  {PORTFOLIO_TRADE_TYPES.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
                {payload.trade_type === "سایر" && (
                  <input
                    value={payload.trade_type_other || ""}
                    onChange={(e) => setField("trade_type_other", e.target.value)}
                    placeholder="توضیح نوع معامله سایر"
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>
            </>
          )}

          {category === "asashield" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">نام سایت</label>
                <input
                  value={payload.site_name || ""}
                  onChange={(e) => setField("site_name", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">توضیح عمل</label>
                <textarea
                  rows={3}
                  value={payload.description || ""}
                  onChange={(e) => setField("description", e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {category === "misc" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">نام تسک</label>
                <input
                  value={payload.task_name || ""}
                  onChange={(e) => setField("task_name", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-500">توضیح تسک</label>
                <textarea
                  rows={3}
                  value={payload.description || ""}
                  onChange={(e) => setField("description", e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {/* جزئیات و عکس اختیاری */}
          <div className="space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-500">
                جزئیات و توضیحات تکمیلی (اختیاری)
              </label>
              <textarea
                rows={2}
                value={payload.notes || ""}
                onChange={(e) => setField("notes", e.target.value)}
                placeholder="جزئیات اضافی..."
                className={inputCls}
              />
            </div>

            {activity.has_image && !removeImage && !newImageData && (
              <button
                type="button"
                onClick={() => setPreviewExisting(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-600 hover:bg-sky-500/25 dark:text-sky-400"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                مشاهده عکس فعلی
              </button>
            )}

            <ImagePickerField
              value={newImageData}
              onChange={(url) => {
                setNewImageData(url);
                if (url) setRemoveImage(false);
              }}
              existingHasImage={Boolean(activity.has_image) && !removeImage}
              onRemoveExisting={() => setRemoveImage(true)}
            />
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-bold text-red-500">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
          >
            انصراف
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
          </button>
        </div>
      </div>

      {previewExisting && (
        <ImageLightbox
          entityType="activity"
          entityId={activity.id}
          scope={scope}
          title="عکس پیوست فعلی"
          onClose={() => setPreviewExisting(false)}
        />
      )}
    </div>
  );
}
