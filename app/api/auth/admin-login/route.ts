import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, ensureAppSettings, verifyPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const password = String(body.password || "");

    if (!password) {
      return NextResponse.json({ error: "رمز عبور ادمین را وارد کنید." }, { status: 400 });
    }

    const settings = await ensureAppSettings();
    const ok = await verifyPassword(password, settings.admin_password_hash);
    if (!ok) {
      return NextResponse.json({ error: "رمز عبور ادمین اشتباه است." }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true });
    return attachSessionCookie(res, {
      role: "admin",
      username: "admin",
      displayName: "مدیر سیستم",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطای ورود ادمین";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
