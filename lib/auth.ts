import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase-server";
import { getCurrentJalaliMonthRange } from "./jalali";

const ADMIN_COOKIE_NAME = "asasupport_admin_session";
const AGENT_COOKIE_NAME = "asasupport_agent_session";
const LEGACY_COOKIE_NAME = "asasupport_session";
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
    "asasupport-static-fallback-secret-2026";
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

function verifyToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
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

function getCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function attachSessionCookie(
  res: NextResponse,
  input: Omit<SessionPayload, "exp">
): NextResponse {
  const payload: SessionPayload = {
    ...input,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
  };
  const token = signToken(payload);
  const cookieName = input.role === "admin" ? ADMIN_COOKIE_NAME : AGENT_COOKIE_NAME;
  res.cookies.set(cookieName, token, getCookieOptions(SESSION_MAX_AGE_SEC));
  return res;
}

export function detachSessionCookie(
  res: NextResponse,
  scope: "admin" | "agent" | "all" = "all"
): NextResponse {
  if (scope === "admin" || scope === "all") {
    res.cookies.set(ADMIN_COOKIE_NAME, "", getCookieOptions(0));
  }
  if (scope === "agent" || scope === "all") {
    res.cookies.set(AGENT_COOKIE_NAME, "", getCookieOptions(0));
  }
  if (scope === "all") {
    res.cookies.set(LEGACY_COOKIE_NAME, "", getCookieOptions(0));
  }
  return res;
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminSession = verifyToken(adminToken);
  if (adminSession && adminSession.role === "admin") return adminSession;

  const legacySession = verifyToken(cookieStore.get(LEGACY_COOKIE_NAME)?.value);
  if (legacySession && legacySession.role === "admin") return legacySession;

  return null;
}

export async function getAgentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const agentToken = cookieStore.get(AGENT_COOKIE_NAME)?.value;
  const agentSession = verifyToken(agentToken);
  if (agentSession && agentSession.role === "agent" && agentSession.agentId) {
    return agentSession;
  }

  const legacySession = verifyToken(cookieStore.get(LEGACY_COOKIE_NAME)?.value);
  if (legacySession && legacySession.role === "agent" && legacySession.agentId) {
    return legacySession;
  }

  return null;
}

export async function getSession(
  reqOrScope?: NextRequest | "admin" | "agent"
): Promise<SessionPayload | null> {
  let scope: "admin" | "agent" | null = null;
  if (typeof reqOrScope === "string") {
    scope = reqOrScope;
  } else if (reqOrScope) {
    const hdr = reqOrScope.headers.get("x-panel-scope");
    const qp = new URL(reqOrScope.url).searchParams.get("scope");
    const candidate = hdr || qp;
    if (candidate === "admin" || candidate === "agent") {
      scope = candidate;
    }
  }

  if (scope === "admin") return getAdminSession();
  if (scope === "agent") return getAgentSession();

  const admin = await getAdminSession();
  const agent = await getAgentSession();
  return agent || admin;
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
