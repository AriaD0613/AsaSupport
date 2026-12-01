import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, hashPassword } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json(
        { error: "نشست ادمین معتبر نیست — لطفاً مجدد وارد پنل /admin شوید." },
        { status: 403 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("agents")
      .select("id, display_name, username, is_night_shift, is_active, created_at")
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return NextResponse.json({ agents: data || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در دریافت لیست پشتیبان‌ها";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json(
        { error: "نشست ادمین معتبر نیست — لطفاً مجدد وارد پنل /admin شوید." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const displayName = String(body.display_name || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const isNightShift = Boolean(body.is_night_shift);

    if (!displayName || !username || password.length < 3) {
      return NextResponse.json(
        { error: "نام نمایشی، نام کاربری و رمز عبور (حداقل ۳ کاراکتر) الزامی است." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const sb = getSupabaseAdmin();

    const { data, error } = await sb
      .from("agents")
      .insert({
        display_name: displayName,
        username,
        password_hash: passwordHash,
        is_night_shift: isNightShift,
        is_active: true,
      })
      .select("id, display_name, username, is_night_shift, is_active, created_at")
      .single();

    if (error) {
      if (error.message.toLowerCase().includes("unique")) {
        return NextResponse.json({ error: "این نام کاربری قبلاً ثبت شده است." }, { status: 409 });
      }
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true, agent: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ساخت اکانت پشتیبان";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
