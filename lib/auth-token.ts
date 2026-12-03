import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "biosignal_session";
export const ROLES = ["admin", "consultor"] as const;

export type Role = (typeof ROLES)[number];

export type SessionPayload = {
  v: 1;
  sub: string;
  role: Role;
  /**Epoch milliseconds. */
  iat: number;
  /**Epoch milliseconds of the last request that counted as activity. */
  lastActivity: number;
  /**Epoch milliseconds. */
  exp: number;
};

const DEMO_SECRET = "biosignal-local-demo-secret-cambiar-en-entorno";
const DEFAULT_ADMIN_TIMEOUT_MINUTES = 30;
const DEFAULT_LOCK_MINUTES = 15;
const CONSULTOR_SESSION_MS = 12 * 60 * 60 * 1000;

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function getSessionSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET;
  return secret && secret.length > 0 ? secret : DEMO_SECRET;
}

function positiveMinutes(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getAdminTimeoutMs(): number {
  return positiveMinutes(process.env.AUTH_ADMIN_TIMEOUT_MINUTES, DEFAULT_ADMIN_TIMEOUT_MINUTES) * 60_000;
}

export function getLockMs(): number {
  return positiveMinutes(process.env.AUTH_LOCK_MINUTES, DEFAULT_LOCK_MINUTES) * 60_000;
}

export function getConsultorSessionMs(): number {
  return CONSULTOR_SESSION_MS;
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.AUTH_COOKIE_SECURE === "1",
  };
}

export function createSessionPayload(sub: string, role: Role, now = Date.now()): SessionPayload {
  const durationMs = role === "admin" ? getAdminTimeoutMs() : getConsultorSessionMs();
  return {
    v: 1,
    sub,
    role,
    iat: now,
    lastActivity: now,
    exp: now + durationMs,
  };
}

function signaturePart(payloadPart: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadPart).digest("base64url");
}

export function createSessionToken(
  payload: SessionPayload,
  secret: string = getSessionSecret(),
): string {
  const payloadPart = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${payloadPart}.${signaturePart(payloadPart, secret)}`;
}

function isSessionPayload(value: unknown): value is SessionPayload {
  if (typeof value !== "object" || value === null) return false;
  const payload = value as Record<string, unknown>;

  return (
    payload.v === 1 &&
    typeof payload.sub === "string" &&
    payload.sub.length > 0 &&
    isRole(payload.role) &&
    typeof payload.iat === "number" &&
    Number.isFinite(payload.iat) &&
    typeof payload.lastActivity === "number" &&
    Number.isFinite(payload.lastActivity) &&
    typeof payload.exp === "number" &&
    Number.isFinite(payload.exp)
  );
}

function verifySignedSessionPayload(
  token: string | undefined,
  secret: string,
): SessionPayload | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadPart, signaturePartValue] = parts;
  if (!payloadPart || !signaturePartValue) return null;

  const expected = Buffer.from(signaturePart(payloadPart, secret), "base64url");
  const received = Buffer.from(signaturePartValue, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  return isSessionPayload(parsed) ? parsed : null;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string = getSessionSecret(),
  now = Date.now(),
): SessionPayload | null {
  const payload = verifySignedSessionPayload(token, secret);
  if (!payload) return null;

  if (
    payload.exp <= now ||
    payload.iat > now + 60_000 ||
    payload.lastActivity > now + 60_000
  ) {
    return null;
  }

  return payload;
}

/**
 * Devuelve el payload de un token con firma válida aunque ya haya expirado.
 * Se usa para distinguir una sesión vencida de un token inválido y poder
 * mostrar el mensaje de expiración correspondiente.
 */
export function getExpiredSession(
  token: string | undefined,
  secret: string = getSessionSecret(),
  now = Date.now(),
): SessionPayload | null {
  const payload = verifySignedSessionPayload(token, secret);
  if (!payload) return null;
  return payload.exp <= now ? payload : null;
}

export function isAdminExpired(
  payload: SessionPayload,
  now = Date.now(),
  timeoutMs = getAdminTimeoutMs(),
): boolean {
  return payload.role === "admin" && now >= payload.lastActivity + timeoutMs;
}

export function refreshAdminSession(
  payload: SessionPayload,
  now = Date.now(),
  timeoutMs = getAdminTimeoutMs(),
): SessionPayload {
  return {
    ...payload,
    lastActivity: now,
    exp: now + timeoutMs,
  };
}
