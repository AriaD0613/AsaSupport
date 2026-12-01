import { NextResponse } from "next/server";
import { ensureAppSettings, getSession } from "@/lib/auth";
import {
  fetchAllActivitiesInRange,
  fetchAllAdjustmentsInRange,
  getSupabaseAdmin,
} from "@/lib/supabase-server";
import { getTehranNow } from "@/lib/jalali";
import { calculateAgentPerformance, rankAgentSummaries } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد شوید." }, { status: 401 });
    }

    const settings = await ensureAppSettings();
    const now = getTehranNow();
    const sb = getSupabaseAdmin();

    const { data: agents, error: agentsErr } = await sb
      .from("agents")
      .select("id, display_name, username, is_night_shift, is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: true });

    if (agentsErr) throw new Error(agentsErr.message);

    // برای اطمینان از محاسبه دقیق «امروز» حتی اگر تاریخ امروز خارج از بازه انتخابی ادمین باشد
    const queryStart =
      now.tehranDate < settings.active_start_date ? now.tehranDate : settings.active_start_date;
    const queryEnd =
      now.tehranDate > settings.active_end_date ? now.tehranDate : settings.active_end_date;

    const [allActivities, adjustments] = await Promise.all([
      fetchAllActivitiesInRange({ startDate: queryStart, endDate: queryEnd }),
      fetchAllAdjustmentsInRange({
        startDate: settings.active_start_date,
        endDate: settings.active_end_date,
      }),
    ]);

    const activitiesByAgent = new Map<string, typeof allActivities>();
    const todayOnlyByAgent = new Map<string, typeof allActivities>();

    for (const act of allActivities) {
      const inRange =
        act.tehran_date >= settings.active_start_date &&
        act.tehran_date <= settings.active_end_date;
      if (inRange) {
        const list = activitiesByAgent.get(act.agent_id) || [];
        list.push(act);
        activitiesByAgent.set(act.agent_id, list);
      } else if (act.tehran_date === now.tehranDate) {
        const list = todayOnlyByAgent.get(act.agent_id) || [];
        list.push(act);
        todayOnlyByAgent.set(act.agent_id, list);
      }
    }

    const adjSumByAgent = new Map<string, number>();
    for (const adj of adjustments) {
      adjSumByAgent.set(
        adj.agent_id,
        (adjSumByAgent.get(adj.agent_id) || 0) + Number(adj.points || 0)
      );
    }

    const rawSummaries = (agents || []).map((agent) => {
      const inRangeActs = activitiesByAgent.get(agent.id) || [];
      const summary = calculateAgentPerformance({
        agent,
        activities: inRangeActs,
        todayTehranDate: now.tehranDate,
        manualAdjustmentsSum: adjSumByAgent.get(agent.id) || 0,
      });

      // اگر امروز خارج از بازه تنظیم‌شده ادمین بود، آمار روزانه را همچنان دقیق نمایش بده
      const extraToday = todayOnlyByAgent.get(agent.id) || [];
      if (extraToday.length > 0) {
        for (const act of extraToday) {
          const val = act.category === "capital" ? Number(act.numeric_value || 0) : 1;
          summary.dailyCounts[act.category] += val;
          summary.todayActivitiesCount += 1;
        }
      }

      return summary;
    });

    const leaderboard = rankAgentSummaries(rawSummaries);

    return NextResponse.json({
      now,
      activeRange: {
        startDate: settings.active_start_date,
        endDate: settings.active_end_date,
        startJalali: settings.active_start_jalali,
        endJalali: settings.active_end_jalali,
      },
      leaderboard,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطای بارگذاری داشبورد";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
