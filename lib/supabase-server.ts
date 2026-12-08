import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ActivityRecord } from "./scoring";

let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "متغیرهای محیطی NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY تنظیم نشده‌اند."
    );
  }

  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}

export async function fetchAllActivitiesInRange(params: {
  startDate: string;
  endDate: string;
  agentId?: string;
  category?: string;
  lightweight?: boolean;
}): Promise<ActivityRecord[]> {
  const sb = getSupabaseAdmin();
  const pageSize = 1000;
  let from = 0;
  const all: ActivityRecord[] = [];

  const selectCols = params.lightweight
    ? "id, agent_id, category, payload, numeric_value, tehran_date, tehran_time, created_at"
    : "id, agent_id, category, payload, numeric_value, tehran_date, jalali_date, tehran_time, has_image, created_at";

  while (true) {
    let query = sb
      .from("activities")
      .select(selectCols)
      .gte("tehran_date", params.startDate)
      .lte("tehran_date", params.endDate)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (params.agentId && params.agentId !== "all") {
      query = query.eq("agent_id", params.agentId);
    }
    if (params.category && params.category !== "all") {
      query = query.eq("category", params.category);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    all.push(...(data as unknown as ActivityRecord[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export interface AdjustmentRecord {
  id: string;
  agent_id: string;
  points: number;
  reason: string;
  tehran_date: string;
  jalali_date: string;
  created_at: string;
}

export async function fetchAllAdjustmentsInRange(params: {
  startDate: string;
  endDate: string;
  agentId?: string;
}): Promise<AdjustmentRecord[]> {
  const sb = getSupabaseAdmin();
  let query = sb
    .from("score_adjustments")
    .select("*")
    .gte("tehran_date", params.startDate)
    .lte("tehran_date", params.endDate)
    .order("created_at", { ascending: false });

  if (params.agentId && params.agentId !== "all") {
    query = query.eq("agent_id", params.agentId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []) as AdjustmentRecord[];
}

export interface CallListEntryRecord {
  id: string;
  agent_id: string;
  customer_name: string;
  phone_number: string;
  plan_note: string;
  details_note: string;
  tehran_date: string;
  jalali_date: string;
  tehran_time: string;
  created_at: string;
  is_called: boolean;
  call_category: string | null;
  call_topic: string | null;
  call_duration: string | null;
  has_image: boolean;
  activity_id: string | null;
}

export async function fetchAllCallListEntriesInRange(params: {
  startDate: string;
  endDate: string;
  agentId?: string;
}): Promise<CallListEntryRecord[]> {
  const sb = getSupabaseAdmin();
  const pageSize = 1000;
  let from = 0;
  const all: CallListEntryRecord[] = [];

  while (true) {
    let query = sb
      .from("call_list_entries")
      .select(
        "id, agent_id, customer_name, phone_number, plan_note, details_note, tehran_date, jalali_date, tehran_time, created_at, is_called, call_category, call_topic, call_duration, has_image, activity_id"
      )
      .gte("tehran_date", params.startDate)
      .lte("tehran_date", params.endDate)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (params.agentId && params.agentId !== "all") {
      query = query.eq("agent_id", params.agentId);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    all.push(...(data as CallListEntryRecord[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function upsertAttachment(
  entityType: "activity" | "call_list",
  entityId: string,
  dataUrl: string
) {
  if (!dataUrl.startsWith("data:image/")) {
    throw new Error("فرمت تصویر معتبر نیست.");
  }
  if (dataUrl.length > 950_000) {
    throw new Error("حجم تصویر بیش از حد مجاز است.");
  }
  const sb = getSupabaseAdmin();
  const { error } = await sb.from("attachments").upsert(
    {
      entity_type: entityType,
      entity_id: entityId,
      data_url: dataUrl,
    },
    { onConflict: "entity_type,entity_id" }
  );
  if (error) throw new Error(error.message);
}

export async function deleteAttachment(
  entityType: "activity" | "call_list",
  entityId: string
) {
  const sb = getSupabaseAdmin();
  await sb
    .from("attachments")
    .delete()
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);
}
