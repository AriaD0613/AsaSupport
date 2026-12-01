import { NextRequest, NextResponse } from "next/server";
import { detachSessionCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let scope: "admin" | "agent" | "all" = "all";
  try {
    const body = await req.json();
    if (body?.scope === "admin" || body?.scope === "agent") {
      scope = body.scope;
    }
  } catch {
    // بدنه خالی -> خروج کامل
  }
  const res = NextResponse.json({ ok: true });
  return detachSessionCookie(res, scope);
}
