"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { compressImageToDataUrl } from "@/lib/image-utils";

interface ImagePickerFieldProps {
  value: string;
  onChange: (dataUrl: string) => void;
  existingHasImage?: boolean;
  onRemoveExisting?: () => void;
  label?: string;
}

export function ImagePickerField({
  value,
  onChange,
  existingHasImage = false,
  onRemoveExisting,
  label = "آپلود عکس پیوست (اختیاری)",
}: ImagePickerFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [err, setErr] = useState("");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr("");
    setCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      onChange(compressed);
    } catch (error: unknown) {
      setErr(error instanceof Error ? error.message : "خطا در پردازش تصویر.");
    } finally {
      setCompressing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
        {label}
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />
        <button
          type="button"
          disabled={compressing}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-zinc-400 bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-700 hover:border-red-500 hover:text-red-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-red-500"
        >
          {compressing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlus className="h-4 w-4 text-red-500" />
          )}
          {compressing
            ? "در حال بهینه‌سازی..."
            : value || existingHasImage
            ? "تغییر عکس"
            : "انتخاب عکس"}
        </button>

        {value && (
          <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-1.5 dark:border-zinc-800 dark:bg-zinc-950">
            <img
              src={value}
              alt="پیش‌نمایش"
              className="h-10 w-10 rounded-lg object-cover"
            />
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              آماده آپلود ({Math.round((value.length * 3) / 4 / 1024)} KB)
            </span>
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded-lg p-1 text-red-500 hover:bg-red-500/10"
              title="حذف عکس"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {!value && existingHasImage && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <span>این مورد دارای عکس پیوست است</span>
            {onRemoveExisting && (
              <button
                type="button"
                onClick={onRemoveExisting}
                className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 text-red-500 hover:bg-red-500/25"
              >
                <Trash2 className="h-3 w-3" />
                حذف عکس فعلی
              </button>
            )}
          </div>
        )}
      </div>

      {err && <p className="mt-1.5 text-xs font-bold text-red-500">{err}</p>}
    </div>
  );
}
