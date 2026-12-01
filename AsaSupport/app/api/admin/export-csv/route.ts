import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getSession } from "@/lib/auth";
import {
  fetchAllActivitiesInRange,
  fetchAllAdjustmentsInRange,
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
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const settings = await ensureAppSettings();

    const mode = searchParams.get("mode") || "activities"; // activities | ranking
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

    if (mode === "ranking") {
      const [activities, adjustments] = await Promise.all([
        fetchAllActivitiesInRange({ startDate: startParsed.iso, endDate: endParsed.iso }),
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

    // حالت ریزفعالیت‌ها (تکی یا همه پشتیبان‌ها)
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
      "شناسه کاربر / نام مشتری",
      "موضوع / عنوان / رمزارز",
      "وضعیت / مدت / نوع / صفحات",
      "توضیحات / تاریخ ثبتی",
    ];

    const rows = activities.map((act, idx) => {
      const ag = agentMap.get(act.agent_id);
      const p = act.payload || {};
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
        p.topic || p.ticket_title || p.coin_name || "-",
        p.status || p.duration || p.pages_range || p.trade_type || p.amount || "-",
        p.description || p.exact_date || "-",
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
