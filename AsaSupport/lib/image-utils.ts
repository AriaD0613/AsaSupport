"use client";

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1200,
  quality = 0.72
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("فقط فایل تصویری (JPG، PNG، WebP) مجاز است.");
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error("حجم فایل انتخاب‌شده بسیار زیاد است (حداکثر ۱۲ مگابایت).");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("خطا در خواندن تصویر."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("فایل تصویری معتبر نیست."));
    el.src = rawDataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("مرورگر از پردازش تصویر پشتیبانی نمی‌کند.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let compressed = canvas.toDataURL("image/jpeg", quality);
  if (compressed.length > 750_000) {
    compressed = canvas.toDataURL("image/jpeg", 0.55);
  }
  if (compressed.length > 900_000) {
    throw new Error("حجم تصویر پس از فشرده‌سازی همچنان زیاد است. لطفاً تصویر سبک‌تری انتخاب کنید.");
  }

  return compressed;
}
