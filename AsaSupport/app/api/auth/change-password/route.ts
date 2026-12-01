import { NextRequest, NextResponse } from "next/server";
import { getSession, hashPassword, verifyPassword } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "agent" || !session.agentId) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (newPassword.length < 4) {
      return NextResponse.json(
        { error: "رمز عبور جدید باید حداقل ۴ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data: agent, error } = await sb
      .from("agents")
      .select("id, password_hash")
      .eq("id", session.agentId)
      .single();

    if (error || !agent) {
      return NextResponse.json({ error: "اکانت یافت نشد." }, { status: 404 });
    }

    const valid = await verifyPassword(currentPassword, agent.password_hash);
    if (!valid) {
      return NextResponse.json({ error: "رمز عبور فعلی نادرست است." }, { status: 400 });
    }

    const newHash = await hashPassword(newPassword);
    const { error: updErr } = await sb
      .from("agents")
      .update({ password_hash: newHash })
      .eq("id", session.agentId);

    if (updErr) throw new Error(updErr.message);

    return NextResponse.json({ ok: true, message: "رمز عبور با موفقیت تغییر یافت." });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در تغییر رمز";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
