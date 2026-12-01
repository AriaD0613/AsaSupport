import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { normalizeDigits } from "@/lib/jalali";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { id } = await context.params;
    const sb = getSupabaseAdmin();

    const { data: existing, error: findErr } = await sb
      .from("call_list_entries")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: "موردی یافت نشد." }, { status: 404 });
    }

    if (session.role === "agent" && existing.agent_id !== session.agentId) {
      return NextResponse.json(
        { error: "شما فقط می‌توانید موارد ثبت‌شده توسط خودتان را ویرایش کنید." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const customerName = String(body.customer_name ?? existing.customer_name).trim();
    const phoneNumber = normalizeDigits(String(body.phone_number ?? existing.phone_number)).trim();
    const planNote = String(body.plan_note ?? existing.plan_note).trim();

    if (!customerName || !phoneNumber || !planNote) {
      return NextResponse.json(
        { error: "اسم کاربر، شماره تماس و برنامه نمی‌توانند خالی باشند." },
        { status: 400 }
      );
    }

    const { data, error } = await sb
      .from("call_list_entries")
      .update({
        customer_name: customerName,
        phone_number: phoneNumber,
        plan_note: planNote,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, entry: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در ویرایش مورد";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const { id } = await context.params;
    const sb = getSupabaseAdmin();

    const { data: existing, error: findErr } = await sb
      .from("call_list_entries")
      .select("id, agent_id")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: "موردی یافت نشد." }, { status: 404 });
    }

    if (session.role === "agent" && existing.agent_id !== session.agentId) {
      return NextResponse.json(
        { error: "شما فقط می‌توانید موارد ثبت‌شده توسط خودتان را حذف کنید." },
        { status: 403 }
      );
    }

    const { error } = await sb.from("call_list_entries").delete().eq("id", id);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "خطا در حذف مورد";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
