import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { normalizeDigits, parseJalaliToIso } from "@/lib/jalali";
import { ActivityCategory, CATEGORY_MAP } from "@/lib/scoring";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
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

    // پشتیبان فقط می‌تواند وضعیت گفتینوی ثبت‌شده توسط خودش را تغییر دهد (در دست پیگیری <-> کامل شده)
    if (session.role === "agent") {
      if (existing.agent_id !== session.agentId || existing.category !== "goftino") {
        return NextResponse.json({ error: "شما مجاز به ویرایش این رکورد نیستید." }, { status: 403 });
      }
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

    // ادمین مجاز به ویرایش کامل هر رکورد است
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.category && CATEGORY_MAP[body.category as ActivityCategory]) {
      updates.category = body.category;
    }

    if (body.payload && typeof body.payload === "object") {
      const cleanPayload: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.payload)) {
        cleanPayload[k] = String(v ?? "").trim();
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

    if (body.jalali_date) {
      const parsed = parseJalaliToIso(String(body.jalali_date));
      if (!parsed) {
        return NextResponse.json({ error: "فرمت تاریخ شمسی نامعتبر است (مثال: 1405/09/10)." }, { status: 400 });
      }
      updates.jalali_date = parsed.jalali;
      updates.tehran_date = parsed.iso;
    }

    if (body.tehran_time) {
      updates.tehran_time = normalizeDigits(String(body.tehran_time)).trim();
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
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "فقط ادمین مجاز به حذف فعالیت است." }, { status: 403 });
    }

    const { id } = await context.params;
    const sb = getSupabaseAdmin();
    const { error } = await sb.from("activities").delete().eq("id", id);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در حذف فعالیت";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
