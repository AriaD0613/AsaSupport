import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { attachSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "نام کاربری و رمز عبور الزامی است." },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data: agent, error } = await sb
      .from("agents")
      .select("id, display_name, username, password_hash, is_night_shift, is_active")
      .ilike("username", username)
      .maybeSingle();

    if (error || !agent || !agent.is_active) {
      return NextResponse.json(
        { error: "نام کاربری یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(password, agent.password_hash);
    if (!ok) {
      return NextResponse.json(
        { error: "نام کاربری یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      user: {
        role: "agent",
        agentId: agent.id,
        username: agent.username,
        displayName: agent.display_name,
        isNightShift: agent.is_night_shift,
      },
    });

    return attachSessionCookie(res, {
      role: "agent",
      agentId: agent.id,
      username: agent.username,
      displayName: agent.display_name,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطای ورود";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
