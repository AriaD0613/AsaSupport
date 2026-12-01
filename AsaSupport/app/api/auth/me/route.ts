import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { getTehranNow } from "@/lib/jalali";

export async function GET() {
  try {
    const session = await getSession();
    const now = getTehranNow();
    if (!session) {
      return NextResponse.json({ authenticated: false, now });
    }

    if (session.role === "agent" && session.agentId) {
      const sb = getSupabaseAdmin();
      const { data: agent } = await sb
        .from("agents")
        .select("id, display_name, username, is_night_shift, is_active")
        .eq("id", session.agentId)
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

    return NextResponse.json({
      authenticated: true,
      user: {
        role: "admin",
        username: "admin",
        displayName: "مدیر سیستم",
      },
      now,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطای سرور";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
