import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getAgentSession, getSession } from "@/lib/auth";
import {
  fetchAllActivitiesInRange,
  getSupabaseAdmin,
  upsertAttachment,
} from "@/lib/supabase-server";
import { getTehranNow, normalizeDigits, parseJalaliToIso } from "@/lib/jalali";
import { ActivityCategory, CATEGORY_MAP } from "@/lib/scoring";

export const dynamic = "force-dynamic";

const CALL_CATEGORIES: ActivityCategory[] = [
  "call_success",
  "call_followup",
  "call_failed",
];

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const settings = await ensureAppSettings();

    const startJalaliParam = searchParams.get("startJalali");
    const endJalaliParam = searchParams.get("endJalali");
    const categoryParam = searchParams.get("category") || "all";
    const requestedAgentId = searchParams.get("agentId") || "all";

    let startDate = settings.active_start_date;
    let endDate = settings.active_end_date;

    if (startJalaliParam) {
      const parsed = parseJalaliToIso(startJalaliParam);
      if (parsed) startDate = parsed.iso;
    }
    if (endJalaliParam) {
      const parsed = parseJalaliToIso(endJalaliParam);
      if (parsed) endDate = parsed.iso;
    }

    const effectiveAgentId =
      session.role === "admin" ? requestedAgentId : session.agentId!;

    const activities = await fetchAllActivitiesInRange({
      startDate,
      endDate,
      agentId: effectiveAgentId,
      category: categoryParam,
    });

    return NextResponse.json({ activities });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در دریافت فعالیت‌ها";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAgentSession();
    if (!session || !session.agentId) {
      return NextResponse.json(
        { error: "فقط پشتیبان‌های واردشده مجاز به ثبت فعالیت هستند." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const category = String(body.category || "") as ActivityCategory;
    if (!CATEGORY_MAP[category]) {
      return NextResponse.json({ error: "دسته‌بندی فعالیت نامعتبر است." }, { status: 400 });
    }

    // تماس‌ها منحصراً باید از طریق تب «لیست تماس روزانه و ماهانه» ثبت شوند
    if (CALL_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          error:
            "ثبت، ویرایش و حذف تماس‌ها فقط از طریق تب «لیست تماس روزانه و ماهانه» انجام می‌شود.",
        },
        { status: 400 }
      );
    }

    const payload: Record<string, string> = {};
    if (body.payload && typeof body.payload === "object") {
      for (const [k, v] of Object.entries(body.payload)) {
        payload[k] = String(v ?? "").trim();
      }
    }

    let numericValue = 1;
    if (category === "capital") {
      const raw = normalizeDigits(String(body.numeric_value ?? payload.amount_millions ?? ""));
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0) {
        return NextResponse.json(
          { error: "مقدار جذب سرمایه باید عددی مثبت باشد (مثلاً 100 برای ۱۰۰ میلیون تومان)." },
          { status: 400 }
        );
      }
      numericValue = num;
      payload.amount_millions = String(num);
    }

    if (category === "goftino" && !payload.customer_name) {
      return NextResponse.json({ error: "نام و نام خانوادگی کاربر الزامی است." }, { status: 400 });
    }
    if (category === "goftino" && !payload.status) {
      payload.status = "کامل شده";
    }
    if (category === "capital" && !payload.user_id) {
      return NextResponse.json({ error: "شناسه آیدی کاربر الزامی است." }, { status: 400 });
    }
    if (category === "kyc") {
      if (!payload.user_id) {
        return NextResponse.json({ error: "شناسه آیدی کاربر الزامی است." }, { status: 400 });
      }
      const kycStatus = payload.kyc_status === "رد شد" ? "رد شد" : "تایید شد";
      payload.kyc_status = kycStatus;
      if (kycStatus === "رد شد" && !payload.reject_reason) {
        return NextResponse.json(
          { error: "در صورت رد شدن احراز هویت، نوشتن دلیل رد الزامی است." },
          { status: 400 }
        );
      }
      if (kycStatus === "تایید شد") {
        payload.reject_reason = "";
      }
    }
    if (category === "ticket" && (!payload.ticket_title || !payload.user_id)) {
      return NextResponse.json({ error: "عنوان تیکت و شناسه کاربر الزامی است." }, { status: 400 });
    }
    if (category === "account_check" && (!payload.user_id || !payload.pages_range)) {
      return NextResponse.json(
        { error: "شناسه کاربر و تعداد صفحات گردش دارایی الزامی است." },
        { status: 400 }
      );
    }
    if (
      (category === "hash_check" || category === "withdraw_hash" || category === "account_charge") &&
      (!payload.user_id || !payload.coin_name || !payload.amount)
    ) {
      return NextResponse.json(
        { error: "شناسه کاربر، نام رمزارز و مقدار الزامی است." },
        { status: 400 }
      );
    }
    if (category === "portfolio" && (!payload.coin_name || !payload.trade_type)) {
      return NextResponse.json({ error: "نام رمزارز و نوع معامله الزامی است." }, { status: 400 });
    }
    if (category === "asashield" && (!payload.site_name || !payload.description)) {
      return NextResponse.json({ error: "نام سایت و توضیح عمل الزامی است." }, { status: 400 });
    }
    if (category === "misc" && (!payload.task_name || !payload.description)) {
      return NextResponse.json({ error: "نام تسک و توضیح تسک الزامی است." }, { status: 400 });
    }

    const imageData = typeof body.image_data === "string" ? body.image_data.trim() : "";
    const hasImage = imageData.startsWith("data:image/");

    const now = getTehranNow();
    const sb = getSupabaseAdmin();

    const { data, error } = await sb
      .from("activities")
      .insert({
        agent_id: session.agentId,
        category,
        payload,
        numeric_value: numericValue,
        tehran_date: now.tehranDate,
        jalali_date: now.jalaliDate,
        tehran_time: now.tehranTime,
        has_image: hasImage,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    if (hasImage && data?.id) {
      await upsertAttachment("activity", data.id, imageData);
    }

    return NextResponse.json({ ok: true, activity: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ثبت فعالیت";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
