import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getAdminSession } from "@/lib/auth";
import {
  fetchAllActivitiesInRange,
  fetchAllAdjustmentsInRange,
  fetchAllCallListEntriesInRange,
  getSupabaseAdmin,
} from "@/lib/supabase-server";
import { formatCapitalMillions, getTehranNow, parseJalaliToIso } from "@/lib/jalali";
import {
  CATEGORIES,
  CATEGORY_MAP,
  calculateAgentPerformance,
  rankAgentSummaries,
} from "@/lib/scoring";
import { formatPayloadSummary } from "@/lib/form-options";
import { buildPersianCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const settings = await ensureAppSettings();

    const mode = searchParams.get("mode") || "activities";
    const agentId = searchParams.get("agentId") || "all";
    const startJalaliInput = searchParams.get("startJalali") || settings.active_start_jalali;
    const endJalaliInput = searchParams.get("endJalali") || settings.active_end_jalali;

    const startParsed = parseJalaliToIso(startJalaliInput);
    const endParsed = parseJalaliToIso(endJalaliInput);
    if (!startParsed || !endParsed) {
      return NextResponse.json({ error: "تاریخ شمسی نامعتبر است." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    const { data: agents, error } = await sb
      .from("agents")
      .select("id, display_name, username, is_night_shift")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    const agentMap = new Map((agents || []).map((a) => [a.id, a]));

    if (mode === "call_lists") {
      const entries = await fetchAllCallListEntriesInRange({
        startDate: startParsed.iso,
        endDate: endParsed.iso,
        agentId,
      });

      const headers = [
        "ردیف",
        "نام پشتیبان",
        "تاریخ شمسی",
        "ساعت ثبت",
        "اسم کاربر",
        "شماره تماس کاربر",
        "برنامه‌ای که برای کاربر دارند",
        "وضعیت تماس",
        "نتیجه تماس",
        "موضوع تماس",
        "طول تماس",
        "جزئیات تکمیلی",
        "پیوست عکس",
      ];

      const rows = entries.map((e, idx) => {
        const ag = agentMap.get(e.agent_id);
        const outcomeLabel = !e.is_called
          ? "-"
          : e.call_category === "call_followup"
          ? "نیاز به پیگیری مجدد"
          : e.call_category === "call_failed"
          ? "تماس ناموفق"
          : "تماس موفق";
        return [
          idx + 1,
          ag?.display_name || "حذف شده",
          e.jalali_date,
          e.tehran_time,
          e.customer_name,
          e.phone_number,
          e.plan_note,
          e.is_called ? "گرفته شد" : "گرفته نشده",
          outcomeLabel,
          e.call_topic || "-",
          e.call_duration || "-",
          e.details_note || "-",
          e.has_image ? "دارد" : "ندارد",
        ];
      });

      const csv = buildPersianCsv(headers, rows);
      const fileName = `AsaSupport-CallList-${startParsed.jalali.replaceAll("/", "-")}-to-${endParsed.jalali.replaceAll("/", "-")}.csv`;

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${fileName}"`,
        },
      });
    }

    if (mode === "ranking") {
      const [activities, adjustments] = await Promise.all([
        fetchAllActivitiesInRange({
          startDate: startParsed.iso,
          endDate: endParsed.iso,
          lightweight: true,
        }),
        fetchAllAdjustmentsInRange({ startDate: startParsed.iso, endDate: endParsed.iso }),
      ]);

      const actByAgent = new Map<string, typeof activities>();
      for (const a of activities) {
        const list = actByAgent.get(a.agent_id) || [];
        list.push(a);
        actByAgent.set(a.agent_id, list);
      }

      const adjByAgent = new Map<string, number>();
      for (const adj of adjustments) {
        adjByAgent.set(adj.agent_id, (adjByAgent.get(adj.agent_id) || 0) + Number(adj.points || 0));
      }

      const now = getTehranNow();
      const ranked = rankAgentSummaries(
        (agents || []).map((agent) =>
          calculateAgentPerformance({
            agent,
            activities: actByAgent.get(agent.id) || [],
            todayTehranDate: now.tehranDate,
            manualAdjustmentsSum: adjByAgent.get(agent.id) || 0,
          })
        )
      );

      const headers = [
        "رتبه",
        "نام پشتیبان",
        "نام کاربری",
        "شیفت شب",
        "بازه گزارش",
        "امتیاز کل",
        "امتیاز خودکار",
        "امتیاز دستی ادمین",
        "تعداد کل فعالیت‌ها",
        ...CATEGORIES.map((c) => (c.key === "capital" ? `${c.shortLabel} (میلیون تومان)` : c.shortLabel)),
        "جذب سرمایه (متنی)",
      ];

      const rows = ranked.map((r) => [
        r.rank,
        r.displayName,
        r.username,
        r.isNightShift ? "بله (ضریب ۲)" : "خیر",
        `${startParsed.jalali} تا ${endParsed.jalali}`,
        r.totalScore,
        r.autoScore,
        r.manualAdjustmentsSum,
        r.totalActivitiesCount,
        ...CATEGORIES.map((c) => r.monthlyCounts[c.key]),
        formatCapitalMillions(r.monthlyCounts.capital),
      ]);

      const csv = buildPersianCsv(headers, rows);
      const fileName = `AsaSupport-Ranking-${startParsed.jalali.replaceAll("/", "-")}-to-${endParsed.jalali.replaceAll("/", "-")}.csv`;

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${fileName}"`,
        },
      });
    }

    const activities = await fetchAllActivitiesInRange({
      startDate: startParsed.iso,
      endDate: endParsed.iso,
      agentId,
    });

    const headers = [
      "ردیف",
      "نام پشتیبان",
      "نام کاربری",
      "شیفت شب",
      "تاریخ شمسی",
      "ساعت دقیق (تهران)",
      "بخش فعالیت",
      "مقدار عددی",
      "جزئیات کامل",
      "شماره تماس / شناسه کاربر / نام مشتری",
      "موضوع / عنوان / رمزارز",
      "وضعیت / مدت / نوع / صفحات",
      "دلیل رد / توضیحات / تاریخ ثبتی",
      "جزئیات تکمیلی",
      "پیوست عکس",
    ];

    const rows = activities.map((act, idx) => {
      const ag = agentMap.get(act.agent_id);
      const p = act.payload || {};
      const topicVal =
        p.topic === "سایر" && p.topic_other ? `سایر (${p.topic_other})` : p.topic;
      const durationVal =
        p.duration === "سایر" && p.duration_other ? `سایر (${p.duration_other})` : p.duration;
      const pagesVal =
        p.pages_range === "سایر" && p.pages_other ? `سایر (${p.pages_other})` : p.pages_range;
      const tradeVal =
        p.trade_type === "سایر" && p.trade_type_other ? `سایر (${p.trade_type_other})` : p.trade_type;

      return [
        idx + 1,
        ag?.display_name || "حذف شده",
        ag?.username || "-",
        ag?.is_night_shift ? "بله" : "خیر",
        act.jalali_date,
        act.tehran_time,
        CATEGORY_MAP[act.category]?.label || act.category,
        act.numeric_value,
        formatPayloadSummary(act.category, p, Number(act.numeric_value || 1)),
        p.user_id || p.customer_name || p.site_name || p.task_name || "-",
        topicVal || p.ticket_title || p.coin_name || "-",
        p.kyc_status || p.status || durationVal || pagesVal || tradeVal || p.amount || "-",
        p.reject_reason || p.description || p.exact_date || "-",
        p.notes || "-",
        act.has_image ? "دارد" : "ندارد",
      ];
    });

    const csv = buildPersianCsv(headers, rows);
    const agentSlug =
      agentId === "all"
        ? "All-Agents"
        : (agentMap.get(agentId)?.username || "Agent").replace(/[^a-zA-Z0-9_-]/g, "");
    const fileName = `AsaSupport-${agentSlug}-${startParsed.jalali.replaceAll("/", "-")}-to-${endParsed.jalali.replaceAll("/", "-")}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ساخت فایل CSV";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
