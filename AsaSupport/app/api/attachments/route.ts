import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const entityType = searchParams.get("entityType");
    const entityId = searchParams.get("entityId");

    if (
      (entityType !== "activity" && entityType !== "call_list") ||
      !entityId
    ) {
      return NextResponse.json({ error: "پارامترهای درخواست نامعتبر است." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("attachments")
      .select("data_url")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) {
      return NextResponse.json({ error: "تصویری برای این مورد یافت نشد." }, { status: 404 });
    }

    return NextResponse.json({ dataUrl: data.data_url });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در بارگذاری تصویر";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
