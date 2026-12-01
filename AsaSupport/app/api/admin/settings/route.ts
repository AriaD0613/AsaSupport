import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getSession, hashPassword, verifyPassword } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { parseJalaliToIso } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }
    const settings = await ensureAppSettings();
    return NextResponse.json({
      active_start_date: settings.active_start_date,
      active_end_date: settings.active_end_date,
      active_start_jalali: settings.active_start_jalali,
      active_end_jalali: settings.active_end_jalali,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در خواندن تنظیمات";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const settings = await ensureAppSettings();
    const body = await req.json();
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    // تغییر بازه تاریخی سراسری نمودارها و محاسبات برای همه پشتیبان‌ها
    if (body.active_start_jalali && body.active_end_jalali) {
      const startParsed = parseJalaliToIso(String(body.active_start_jalali));
      const endParsed = parseJalaliToIso(String(body.active_end_jalali));
      if (!startParsed || !endParsed) {
        return NextResponse.json(
          { error: "فرمت تاریخ شمسی معتبر نیست. مثال صحیح: 1405/09/06" },
          { status: 400 }
        );
      }
      if (startParsed.iso > endParsed.iso) {
        return NextResponse.json(
          { error: "تاریخ شروع نباید از تاریخ پایان بزرگ‌تر باشد." },
          { status: 400 }
        );
      }
      updates.active_start_date = startParsed.iso;
      updates.active_end_date = endParsed.iso;
      updates.active_start_jalali = startParsed.jalali;
      updates.active_end_jalali = endParsed.jalali;
    }

    // تغییر رمز عبور ادمین
    if (body.new_admin_password) {
      const current = String(body.current_admin_password || "");
      const nextPass = String(body.new_admin_password || "");
      if (nextPass.length < 4) {
        return NextResponse.json(
          { error: "رمز عبور جدید ادمین باید حداقل ۴ کاراکتر باشد." },
          { status: 400 }
        );
      }
      const valid = await verifyPassword(current, settings.admin_password_hash);
      if (!valid) {
        return NextResponse.json({ error: "رمز عبور فعلی ادمین اشتباه است." }, { status: 400 });
      }
      updates.admin_password_hash = await hashPassword(nextPass);
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("app_settings")
      .update(updates)
      .eq("id", 1)
      .select("active_start_date, active_end_date, active_start_jalali, active_end_jalali")
      .single();

    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true, settings: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ذخیره تنظیمات";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
