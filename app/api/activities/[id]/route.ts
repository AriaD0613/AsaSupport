import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  deleteAttachment,
  getSupabaseAdmin,
  upsertAttachment,
} from "@/lib/supabase-server";
import { normalizeDigits, parseJalaliToIso } from "@/lib/jalali";
import { ActivityCategory, CATEGORY_MAP } from "@/lib/scoring";

const CALL_CATEGORIES = new Set(["call_success", "call_followup", "call_failed"]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const sb = getSupabaseAdmin();

    const { data: existing, error: findErr } = await sb
      .from("activities")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: "فعالیت مورد نظر یافت نشد." }, { status: 404 });
    }

    const isAgent = session.role === "agent";
    if (isAgent) {
      if (existing.agent_id !== session.agentId) {
        return NextResponse.json(
          { error: "شما فقط می‌توانید تسک‌های ثبت‌شده توسط خودتان را ویرایش کنید." },
          { status: 403 }
        );
      }
      if (CALL_CATEGORIES.has(existing.category)) {
        return NextResponse.json(
          { error: "ویرایش تماس‌ها فقط از داخل تب «لیست تماس روزانه و ماهانه» انجام می‌شود." },
          { status: 400 }
        );
      }
    }

    // حالت تغییر سریع وضعیت گفتینو از جدول سابقه
    if (body.status && !body.payload && existing.category === "goftino") {
      const nextStatus = body.status === "در دست پیگیری" ? "در دست پیگیری" : "کامل شده";
      const nextPayload = { ...(existing.payload || {}), status: nextStatus };
      const { data: updated, error: updErr } = await sb
        .from("activities")
        .update({ payload: nextPayload, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();
      if (updErr) throw new Error(updErr.message);
      return NextResponse.json({ ok: true, activity: updated });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    let targetCategory = existing.category as ActivityCategory;
    if (!isAgent && body.category && CATEGORY_MAP[body.category as ActivityCategory]) {
      updates.category = body.category;
      targetCategory = body.category as ActivityCategory;
    }

    if (body.payload && typeof body.payload === "object") {
      const cleanPayload: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.payload)) {
        cleanPayload[k] = String(v ?? "").trim();
      }

      if (targetCategory === "kyc") {
        const kycStatus = cleanPayload.kyc_status === "رد شد" ? "رد شد" : "تایید شد";
        cleanPayload.kyc_status = kycStatus;
        if (kycStatus === "رد شد" && !cleanPayload.reject_reason) {
          return NextResponse.json(
            { error: "در صورت رد شدن احراز هویت، نوشتن دلیل رد الزامی است." },
            { status: 400 }
          );
        }
        if (kycStatus === "تایید شد") {
          cleanPayload.reject_reason = "";
        }
      }

      updates.payload = cleanPayload;
    }

    if (body.numeric_value !== undefined) {
      const num = Number(normalizeDigits(String(body.numeric_value)));
      if (!Number.isFinite(num) || num <= 0) {
        return NextResponse.json({ error: "مقدار عددی نامعتبر است." }, { status: 400 });
      }
      updates.numeric_value = num;
    }

    // فقط ادمین مجاز به تغییر تاریخ و ساعت ثبت است
    if (!isAgent && body.jalali_date) {
      const parsed = parseJalaliToIso(String(body.jalali_date));
      if (!parsed) {
        return NextResponse.json(
          { error: "فرمت تاریخ شمسی نامعتبر است (مثال: 1405/09/10)." },
          { status: 400 }
        );
      }
      updates.jalali_date = parsed.jalali;
      updates.tehran_date = parsed.iso;
    }

    if (!isAgent && body.tehran_time) {
      updates.tehran_time = normalizeDigits(String(body.tehran_time)).trim();
    }

    // مدیریت آپلود یا حذف عکس پیوست
    const imageData = typeof body.image_data === "string" ? body.image_data.trim() : "";
    if (body.remove_image === true) {
      await deleteAttachment("activity", id);
      updates.has_image = false;
    } else if (imageData.startsWith("data:image/")) {
      await upsertAttachment("activity", id, imageData);
      updates.has_image = true;
    }

    const { data: updated, error: updErr } = await sb
      .from("activities")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) throw new Error(updErr.message);
    return NextResponse.json({ ok: true, activity: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ویرایش فعالیت";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { id } = await context.params;
    const sb = getSupabaseAdmin();

    const { data: existing, error: findErr } = await sb
      .from("activities")
      .select("id, agent_id, category")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: "فعالیت مورد نظر یافت نشد." }, { status: 404 });
    }

    if (session.role === "agent") {
      if (existing.agent_id !== session.agentId) {
        return NextResponse.json(
          { error: "شما فقط می‌توانید تسک‌های ثبت‌شده توسط خودتان را حذف کنید." },
          { status: 403 }
        );
      }
      if (CALL_CATEGORIES.has(existing.category)) {
        return NextResponse.json(
          { error: "حذف یا تغییر وضعیت تماس‌ها فقط از تب «لیست تماس روزانه و ماهانه» انجام می‌شود." },
          { status: 400 }
        );
      }
    }

    // اگر این فعالیت یک تماس متصل به لیست تماس بود، ردیف لیست تماس را هم به حالت گرفته نشده برگردان
    if (CALL_CATEGORIES.has(existing.category)) {
      await sb
        .from("call_list_entries")
        .update({
          is_called: false,
          call_category: null,
          call_topic: null,
          call_duration: null,
          activity_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("activity_id", id);
    }

    await deleteAttachment("activity", id);
    const { error } = await sb.from("activities").delete().eq("id", id);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در حذف فعالیت";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
