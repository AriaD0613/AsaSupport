"use client";

import React, { useEffect, useState } from "react";
import { Download, Loader2, X } from "lucide-react";

interface ImageLightboxProps {
  entityType: "activity" | "call_list";
  entityId: string;
  scope: "agent" | "admin";
  title?: string;
  onClose: () => void;
}

export function ImageLightbox({
  entityType,
  entityId,
  scope,
  title,
  onClose,
}: ImageLightboxProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          `/api/attachments?entityType=${entityType}&entityId=${encodeURIComponent(
            entityId
          )}&scope=${scope}`,
          {
            cache: "no-store",
            credentials: "include",
            headers: { "x-panel-scope": scope },
          }
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "تصویر یافت نشد.");
        } else {
          setDataUrl(data.dataUrl || null);
        }
      } catch {
        if (active) setError("خطا در بارگذاری تصویر.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [entityType, entityId, scope]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-950 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <h3 className="text-sm font-bold">{title || "تصویر پیوست"}</h3>
          <div className="flex items-center gap-2">
            {dataUrl && (
              <a
                href={dataUrl}
                download={`asasupport-${entityType}-${entityId.slice(0, 8)}.jpg`}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                دانلود
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[260px] max-h-[80vh] items-center justify-center overflow-auto p-4">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-red-500" />
              در حال بارگذاری تصویر...
            </div>
          ) : error ? (
            <p className="text-xs font-bold text-red-400">{error}</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt="تصویر پیوست"
              className="max-h-[72vh] max-w-full rounded-xl object-contain"
            />
          ) : (
            <p className="text-xs text-zinc-400">تصویری موجود نیست.</p>
          )}
        </div>
      </div>
    </div>
  );
}
