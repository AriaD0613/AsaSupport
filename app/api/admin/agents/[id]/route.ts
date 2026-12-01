import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, hashPassword } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json(
        { error: "نشست ادمین معتبر نیست — لطفاً مجدد وارد پنل /admin شوید." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await req.json();
    const updates: Record<string, unknown> = {};

    if (body.display_name !== undefined) {
      const name = String(body.display_name).trim();
      if (!name) return NextResponse.json({ error: "نام نمایشی نمی‌تواند خالی باشد." }, { status: 400 });
      updates.display_name = name;
    }

    if (body.username !== undefined) {
      const uname = String(body.username).trim().toLowerCase();
      if (!uname) return NextResponse.json({ error: "نام کاربری نمی‌تواند خالی باشد." }, { status: 400 });
      updates.username = uname;
    }

    if (body.password !== undefined && String(body.password).length > 0) {
      if (String(body.password).length < 3) {
        return NextResponse.json({ error: "رمز عبور باید حداقل ۳ کاراکتر باشد." }, { status: 400 });
      }
      updates.password_hash = await hashPassword(String(body.password));
    }

    if (body.is_night_shift !== undefined) {
      updates.is_night_shift = Boolean(body.is_night_shift);
    }

    if (body.is_active !== undefined) {
      updates.is_active = Boolean(body.is_active);
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("agents")
      .update(updates)
      .eq("id", id)
      .select("id, display_name, username, is_night_shift, is_active, created_at")
      .single();

    if (error) {
      if (error.message.toLowerCase().includes("unique")) {
        return NextResponse.json({ error: "این نام کاربری قبلاً استفاده شده است." }, { status: 409 });
      }
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true, agent: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ویرایش پشتیبان";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json(
        { error: "نشست ادمین معتبر نیست — لطفاً مجدد وارد پنل /admin شوید." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const sb = getSupabaseAdmin();
    const { error } = await sb.from("agents").delete().eq("id", id);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در حذف پشتیبان";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
