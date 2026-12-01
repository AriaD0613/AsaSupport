import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "./supabase-server";
import { getCurrentJalaliMonthRange } from "./jalali";

const COOKIE_NAME = "asasupport_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 روز

export interface SessionPayload {
  role: "admin" | "agent";
  agentId?: string;
  username: string;
  displayName: string;
  exp: number;
}

function getAuthSecret(): string {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "asasupport-dev-fallback-secret";
  return crypto.createHash("sha256").update(secret).digest("hex");
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expected = crypto
      .createHmac("sha256", getAuthSecret())
      .update(data)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(input: Omit<SessionPayload, "exp">) {
  const payload: SessionPayload = {
    ...input,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
  };
  const token = signToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface AppSettingsRow {
  id: number;
  admin_password_hash: string;
  active_start_date: string;
  active_end_date: string;
  active_start_jalali: string;
  active_end_jalali: string;
}

// ایجاد خودکار تنظیمات اولیه با رمز پیش‌فرض admin و بازه ماه شمسی جاری
export async function ensureAppSettings(): Promise<AppSettingsRow> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("app_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (data) return data as AppSettingsRow;
  if (error) {
    throw new Error(`خطای دیتابیس در app_settings: ${error.message}`);
  }

  const defaultRange = getCurrentJalaliMonthRange();
  const adminHash = await hashPassword("admin");
  const insertRow = {
    id: 1,
    admin_password_hash: adminHash,
    active_start_date: defaultRange.startIso,
    active_end_date: defaultRange.endIso,
    active_start_jalali: defaultRange.startJalali,
    active_end_jalali: defaultRange.endJalali,
  };

  const { data: created, error: insertError } = await sb
    .from("app_settings")
    .upsert(insertRow)
    .select("*")
    .single();

  if (insertError) {
    throw new Error(`خطا در مقداردهی اولیه تنظیمات: ${insertError.message}`);
  }

  return created as AppSettingsRow;
}
