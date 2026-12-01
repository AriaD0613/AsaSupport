import { NextRequest, NextResponse } from "next/server";
import { ensureAppSettings, getSession } from "@/lib/auth";
import {
  fetchAllActivitiesInRange,
  fetchAllAdjustmentsInRange,
  getSupabaseAdmin,
} from "@/lib/supabase-server";
import { getTehranNow, parseJalaliToIso } from "@/lib/jalali";
import { calculateAgentPerformance, rankAgentSummaries } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const settings = await ensureAppSettings();

    const startJalaliInput = searchParams.get("startJalali") || settings.active_start_jalali;
    const endJalaliInput = searchParams.get("endJalali") || settings.active_end_jalali;

    const startParsed = parseJalaliToIso(startJalaliInput);
    const endParsed = parseJalaliToIso(endJalaliInput);

    if (!startParsed || !endParsed) {
      return NextResponse.json(
        { error: "فرمت تاریخ شمسی نامعتبر است (مثال: 1405/09/01)." },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data: agents, error } = await sb
      .from("agents")
      .select("id, display_name, username, is_night_shift, is_active")
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);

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
    const raw = (agents || []).map((agent) =>
      calculateAgentPerformance({
        agent,
        activities: actByAgent.get(agent.id) || [],
        todayTehranDate: now.tehranDate,
        manualAdjustmentsSum: adjByAgent.get(agent.id) || 0,
      })
    );

    const ranked = rankAgentSummaries(raw);

    return NextResponse.json({
      range: {
        startJalali: startParsed.jalali,
        endJalali: endParsed.jalali,
        startDate: startParsed.iso,
        endDate: endParsed.iso,
      },
      ranked,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در تولید گزارش";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
