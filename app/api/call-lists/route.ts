import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getSession } from "@/lib/auth";
import {
  fetchAllCallListEntriesInRange,
  getSupabaseAdmin,
  upsertAttachment,
} from "@/lib/supabase-server";
import { getTehranNow, normalizeDigits, parseJalaliToIso } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const settings = await ensureAppSettings();
    const now = getTehranNow();

    const agentFilter = searchParams.get("agentId") || "all";
    const startJalaliParam = searchParams.get("startJalali");
    const endJalaliParam = searchParams.get("endJalali");

    let rangeStart = settings.active_start_date;
    let rangeEnd = settings.active_end_date;
    let startJalali = settings.active_start_jalali;
    let endJalali = settings.active_end_jalali;

    if (startJalaliParam) {
      const parsed = parseJalaliToIso(startJalaliParam);
      if (parsed) {
        rangeStart = parsed.iso;
        startJalali = parsed.jalali;
      }
    }
    if (endJalaliParam) {
      const parsed = parseJalaliToIso(endJalaliParam);
      if (parsed) {
        rangeEnd = parsed.iso;
        endJalali = parsed.jalali;
      }
    }

    const queryStart = now.tehranDate < rangeStart ? now.tehranDate : rangeStart;
    const queryEnd = now.tehranDate > rangeEnd ? now.tehranDate : rangeEnd;

    const sb = getSupabaseAdmin();
    const [{ data: agents, error: agErr }, allEntries] = await Promise.all([
      sb
        .from("agents")
        .select("id, display_name, username, is_active")
        .order("created_at", { ascending: true }),
      fetchAllCallListEntriesInRange({
        startDate: queryStart,
        endDate: queryEnd,
        agentId: agentFilter,
      }),
    ]);

    if (agErr) throw new Error(agErr.message);

    const agentMap = new Map((agents || []).map((a) => [a.id, a]));

    const enriched = allEntries.map((item) => {
      const ag = agentMap.get(item.agent_id);
      return {
        ...item,
        agent_display_name: ag?.display_name || "پشتیبان حذف‌شده",
        agent_username: ag?.username || "-",
      };
    });

    const dailyEntries = enriched.filter((e) => e.tehran_date === now.tehranDate);
    const monthlyEntries = enriched.filter(
      (e) => e.tehran_date >= rangeStart && e.tehran_date <= rangeEnd
    );

    return NextResponse.json({
      now,
      range: { startJalali, endJalali, startDate: rangeStart, endDate: rangeEnd },
      agents: (agents || []).filter((a) => a.is_active),
      dailyEntries,
      monthlyEntries,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در بارگذاری لیست تماس";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const body = await req.json();
    const customerName = String(body.customer_name || "").trim();
    const phoneNumber = normalizeDigits(String(body.phone_number || "")).trim();
    const planNote = String(body.plan_note || "").trim();
    const detailsNote = String(body.details_note || "").trim();

    if (!customerName || !phoneNumber || !planNote) {
      return NextResponse.json(
        { error: "اسم کاربر، شماره تماس کاربر و برنامه‌ای که برای کاربر دارید الزامی است." },
        { status: 400 }
      );
    }

    let targetAgentId = session.agentId;
    if (session.role === "admin") {
      targetAgentId = String(body.agent_id || "").trim();
      if (!targetAgentId) {
        return NextResponse.json({ error: "پشتیبان مربوطه را انتخاب کنید." }, { status: 400 });
      }
    }

    if (!targetAgentId) {
      return NextResponse.json({ error: "حساب پشتیبان نامعتبر است." }, { status: 401 });
    }

    const imageData = typeof body.image_data === "string" ? body.image_data.trim() : "";
    const hasImage = imageData.startsWith("data:image/");

    const now = getTehranNow();
    const sb = getSupabaseAdmin();

    const { data, error } = await sb
      .from("call_list_entries")
      .insert({
        agent_id: targetAgentId,
        customer_name: customerName,
        phone_number: phoneNumber,
        plan_note: planNote,
        details_note: detailsNote,
        is_called: false,
        has_image: hasImage,
        tehran_date: now.tehranDate,
        jalali_date: now.jalaliDate,
        tehran_time: now.tehranTime,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    if (hasImage && data?.id) {
      await upsertAttachment("call_list", data.id, imageData);
    }

    return NextResponse.json({ ok: true, entry: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ثبت لیست تماس";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
