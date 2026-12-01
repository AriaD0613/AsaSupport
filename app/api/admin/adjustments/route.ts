import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getSession } from "@/lib/auth";
import { fetchAllAdjustmentsInRange, getSupabaseAdmin } from "@/lib/supabase-server";
import { getTehranNow, normalizeDigits, parseJalaliToIso } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const settings = await ensureAppSettings();
    const agentId = searchParams.get("agentId") || "all";
    const startJalali = searchParams.get("startJalali");
    const endJalali = searchParams.get("endJalali");

    const startDate = (startJalali && parseJalaliToIso(startJalali)?.iso) || settings.active_start_date;
    const endDate = (endJalali && parseJalaliToIso(endJalali)?.iso) || settings.active_end_date;

    const adjustments = await fetchAllAdjustmentsInRange({ startDate, endDate, agentId });
    return NextResponse.json({ adjustments });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در خواندن تغییرات امتیاز";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const body = await req.json();
    const agentId = String(body.agent_id || "");
    const points = Number(normalizeDigits(String(body.points ?? "")));
    const reason = String(body.reason || "").trim();

    if (!agentId || !Number.isFinite(points) || points === 0) {
      return NextResponse.json(
        { error: "پشتیبان و مقدار امتیاز معتبر (مثبت یا منفی) الزامی است." },
        { status: 400 }
      );
    }

    const now = getTehranNow();
    let tehranDate = now.tehranDate;
    let jalaliDate = now.jalaliDate;

    if (body.jalali_date) {
      const parsed = parseJalaliToIso(String(body.jalali_date));
      if (parsed) {
        tehranDate = parsed.iso;
        jalaliDate = parsed.jalali;
      }
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("score_adjustments")
      .insert({
        agent_id: agentId,
        points,
        reason,
        tehran_date: tehranDate,
        jalali_date: jalaliDate,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, adjustment: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ثبت امتیاز دستی";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
