import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { appendAuditEvent, type AuditResult } from "./audit";
import {
  createSessionPayload,
  createSessionToken,
  getSessionCookieOptions,
  isAdminExpired,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type Role,
  type SessionPayload,
} from "./auth-token";
import {
  AUTH_STATE_PATH,
  getFailedAttempts,
  getRemainingLockMs,
  loadUsers,
  MAX_FAILED_ATTEMPTS,
  normalizeUsername,
  registerFailure,
  registerSuccess,
  updateAuthState,
  verifyPassword,
  type StoredUser,
} from "./auth-store";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrador",
  consultor: "Consultor",
};

export type PublicSession = {
  username: string;
  displayName: string;
  role: Role;
  lastActivity: number;
};

export type LoginResult =
  | { ok: true; user: StoredUser }
  | {
      ok: false;
      reason: "invalid" | "locked";
      message: string;
      remainingAttempts?: number;
      lockedForMs?: number;
    };

type Outcome =
  | { kind: "locked"; remainingMs: number }
  | { kind: "failure"; remainingAttempts: number; lockedForMs: number }
  | { kind: "success" };

async function logAuthEvent(
  actor: string,
  action: string,
  result: AuditResult,
  detail?: string,
): Promise<void> {
  try {
    await appendAuditEvent({
      actor,
      action,
      target: "session",
      result,
      ...(detail ? { detail } : {}),
    });
  } catch (error) {
    console.error("No se pudo escribir el registro de auditoría de acceso:", error);
  }
}

function formatDuration(ms: number): string {
  if (ms >= 60_000) {
    const minutes = Math.max(1, Math.ceil(ms / 60_000));
    return `${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
  }
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  return `${seconds} ${seconds === 1 ? "segundo" : "segundos"}`;
}

function lockedMessage(ms: number): string {
  return `Cuenta bloqueada temporalmente por intentos fallidos. Reintente en ${formatDuration(ms)}.`;
}

export async function authenticate(
  usernameInput: string,
  passwordInput: string,
  now = Date.now(),
): Promise<LoginResult> {
  const username = normalizeUsername(usernameInput ?? "");
  const password = typeof passwordInput === "string" ? passwordInput : "";

  if (!username || !password || username.length > 64 || password.length > 128) {
    await logAuthEvent(username || "anónimo", "auth.login", "failure", "datos de acceso inválidos");
    return {
      ok: false,
      reason: "invalid",
      message: "Ingrese un usuario y una contraseña válidos.",
    };
  }

  const users = await loadUsers();
  const user = users.find((candidate) => candidate.username === username);

  if (!user) {
    await logAuthEvent(username, "auth.login", "failure", "usuario desconocido");
    return { ok: false, reason: "invalid", message: "Usuario o contraseña incorrectos." };
  }

  const outcome = await updateAuthState<Outcome>(
    async (state, currentNow) => {
      const remainingLock = getRemainingLockMs(state, username, currentNow);
      if (remainingLock > 0) {
        return { result: { kind: "locked", remainingMs: remainingLock }, state };
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        const nextState = registerFailure(state, username, currentNow);
        const attempts = getFailedAttempts(nextState, username);
        return {
          result: {
            kind: "failure",
            remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - attempts),
            lockedForMs: getRemainingLockMs(nextState, username, currentNow),
          },
          state: nextState,
        };
      }

      return { result: { kind: "success" }, state: registerSuccess(state, username) };
    },
    AUTH_STATE_PATH,
    now,
  );

  switch (outcome.kind) {
    case "locked": {
      await logAuthEvent(username, "auth.lock", "failure", "intento con cuenta bloqueada");
      return { ok: false, reason: "locked", message: lockedMessage(outcome.remainingMs) };
    }
    case "failure": {
      if (outcome.lockedForMs > 0) {
        await logAuthEvent(
          username,
          "auth.lock",
          "failure",
          `${MAX_FAILED_ATTEMPTS} intentos fallidos consecutivos`,
        );
        return { ok: false, reason: "locked", message: lockedMessage(outcome.lockedForMs) };
      }

      await logAuthEvent(
        username,
        "auth.login",
        "failure",
        `intentos restantes: ${outcome.remainingAttempts}`,
      );
      return {
        ok: false,
        reason: "invalid",
        message: `Usuario o contraseña incorrectos. Intentos restantes: ${outcome.remainingAttempts}.`,
        remainingAttempts: outcome.remainingAttempts,
      };
    }
    case "success": {
      await logAuthEvent(username, "auth.login", "success", `rol ${user.role}`);
      return { ok: true, user };
    }
  }
}

export async function createSession(user: StoredUser): Promise<void> {
  const payload = createSessionPayload(user.username, user.role);
  const token = createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload: SessionPayload | null = raw ? verifySessionToken(raw) : null;

  if (payload) {
    await logAuthEvent(payload.sub, "auth.logout", "success", `rol ${payload.role}`);
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export const getSession = cache(async (): Promise<PublicSession | null> => {
  // La verificación de la sesión necesita la hora actual; eso la vuelve
  // dependiente de la petición y no debe prerenderizarse con Cache Components.
  await connection();
  const raw = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;

  const payload = verifySessionToken(raw);
  if (!payload || isAdminExpired(payload)) return null;

  const users = await loadUsers();
  const user = users.find((candidate) => candidate.username === payload.sub);
  if (!user || user.role !== payload.role) return null;

  return {
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    lastActivity: payload.lastActivity,
  };
});

export async function requireAdmin(): Promise<PublicSession> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") forbidden();
  return session;
}
