import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, getAgentSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { getTehranNow } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const scope = new URL(req.url).searchParams.get("scope");
    const now = getTehranNow();

    if (scope === "admin") {
      const admin = await getAdminSession();
      if (!admin) {
        return NextResponse.json({ authenticated: false, now });
      }
      return NextResponse.json({
        authenticated: true,
        user: {
          role: "admin",
          username: "admin",
          displayName: "مدیر سیستم",
        },
        now,
      });
    }

    if (scope === "agent") {
      const agentSession = await getAgentSession();
      if (!agentSession || !agentSession.agentId) {
        return NextResponse.json({ authenticated: false, now });
      }
      const sb = getSupabaseAdmin();
      const { data: agent } = await sb
        .from("agents")
        .select("id, display_name, username, is_night_shift, is_active")
        .eq("id", agentSession.agentId)
        .maybeSingle();

      if (!agent || !agent.is_active) {
        return NextResponse.json({ authenticated: false, now });
      }

      return NextResponse.json({
        authenticated: true,
        user: {
          role: "agent",
          agentId: agent.id,
          username: agent.username,
          displayName: agent.display_name,
          isNightShift: agent.is_night_shift,
        },
        now,
      });
    }

    const agentSession = await getAgentSession();
    if (agentSession && agentSession.agentId) {
      const sb = getSupabaseAdmin();
      const { data: agent } = await sb
        .from("agents")
        .select("id, display_name, username, is_night_shift, is_active")
        .eq("id", agentSession.agentId)
        .maybeSingle();
      if (agent && agent.is_active) {
        return NextResponse.json({
          authenticated: true,
          user: {
            role: "agent",
            agentId: agent.id,
            username: agent.username,
            displayName: agent.display_name,
            isNightShift: agent.is_night_shift,
          },
          now,
        });
      }
    }

    const admin = await getAdminSession();
    if (admin) {
      return NextResponse.json({
        authenticated: true,
        user: {
          role: "admin",
          username: "admin",
          displayName: "مدیر سیستم",
        },
        now,
      });
    }

    return NextResponse.json({ authenticated: false, now });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطای سرور";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
