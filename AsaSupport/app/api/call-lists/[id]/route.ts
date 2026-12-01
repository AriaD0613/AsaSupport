import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { getTehranNow, normalizeDigits } from "@/lib/jalali";
import { ActivityCategory } from "@/lib/scoring";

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
        { error: "شما فقط می‌توانید موارد ثبت‌شده توسط خودتان را تغییر دهید." },
        { status: 403 }
      );
    }

    const body = await req.json();

    // ۱. ثبت «تماس گرفته شد» و ثبت خودکار در فعالیت‌های روزانه پشتیبان
    if (body.action === "log_call") {
      const outcome = String(body.outcome || "success");
      const category: ActivityCategory =
        outcome === "followup"
          ? "call_followup"
          : outcome === "failed"
          ? "call_failed"
          : "call_success";

      const userIdOrPhone = normalizeDigits(
        String(body.user_id || existing.phone_number || "")
      ).trim();

      if (!userIdOrPhone) {
        return NextResponse.json(
          { error: "شماره تماس یا شناسه آیدی کاربر الزامی است." },
          { status: 400 }
        );
      }

      const topic = String(body.topic || "").trim();
      const topicOther = String(body.topic_other || "").trim();
      const duration = String(body.duration || "").trim();
      const durationOther = String(body.duration_other || "").trim();

      const payload: Record<string, string> =
        category === "call_failed"
          ? {
              user_id: userIdOrPhone,
              outcome: "ناموفق",
            }
          : {
              user_id: userIdOrPhone,
              outcome: category === "call_followup" ? "نیاز به پیگیری مجدد" : "موفق",
              topic,
              topic_other: topic === "سایر" ? topicOther : "",
              duration,
              duration_other: duration === "سایر" ? durationOther : "",
            };

      let activityId: string | null = existing.activity_id || null;

      // اگر قبلاً برای این ردیف فعالیتی ثبت شده، همان را آپدیت کن تا تکراری نشود
      if (activityId) {
        const { data: updatedAct } = await sb
          .from("activities")
          .update({
            category,
            payload,
            updated_at: new Date().toISOString(),
          })
          .eq("id", activityId)
          .select("id")
          .maybeSingle();

        if (!updatedAct) {
          activityId = null;
        }
      }

      // در غیر این صورت، رکورد جدید در جدول فعالیت‌های روزانه ثبت کن
      if (!activityId) {
        const now = getTehranNow();
        const { data: createdAct, error: actErr } = await sb
          .from("activities")
          .insert({
            agent_id: existing.agent_id,
            category,
            payload,
            numeric_value: 1,
            tehran_date: now.tehranDate,
            jalali_date: now.jalaliDate,
            tehran_time: now.tehranTime,
          })
          .select("id")
          .single();

        if (actErr) throw new Error(actErr.message);
        activityId = createdAct.id;
      }

      const displayTopic =
        category === "call_failed"
          ? null
          : topic === "سایر" && topicOther
          ? "سایر (" + topicOther + ")"
          : topic || null;

      const displayDuration =
        category === "call_failed"
          ? null
          : duration === "سایر" && durationOther
          ? "سایر (" + durationOther + ")"
          : duration || null;

      const { data: updatedEntry, error: updErr } = await sb
        .from("call_list_entries")
        .update({
          is_called: true,
          call_category: category,
          call_topic: displayTopic,
          call_duration: displayDuration,
          activity_id: activityId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("*")
        .single();

      if (updErr) throw new Error(updErr.message);
      return NextResponse.json({ ok: true, entry: updatedEntry });
    }

    // ۲. برگرداندن به حالت «گرفته نشد» و حذف فعالیت مرتبط از آمار روزانه
    if (body.action === "mark_not_called") {
      if (existing.activity_id) {
        await sb.from("activities").delete().eq("id", existing.activity_id);
      }

      const { data: updatedEntry, error: updErr } = await sb
        .from("call_list_entries")
        .update({
          is_called: false,
          call_category: null,
          call_topic: null,
          call_duration: null,
          activity_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("*")
        .single();

      if (updErr) throw new Error(updErr.message);
      return NextResponse.json({ ok: true, entry: updatedEntry });
    }

    // ۳. ویرایش عادی مشخصات ردیف لیست تماس
    const customerName = String(body.customer_name ?? existing.customer_name).trim();
    const phoneNumber = normalizeDigits(
      String(body.phone_number ?? existing.phone_number)
    ).trim();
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
