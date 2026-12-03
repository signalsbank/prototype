import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { getLockMs, isRole, type Role } from "./auth-token";

export const USERS_PATH = path.join(process.cwd(), "data", "auth-users.json");
export const AUTH_STATE_PATH = path.join(process.cwd(), "data", "auth-state.json");
export const MAX_FAILED_ATTEMPTS = 5;

const HASH_PARAMS = { N: 16_384, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export type StoredUser = {
  username: string;
  displayName: string;
  role: Role;
  passwordHash: string;
};

export type AuthAttemptState = {
  failedAttempts: number;
  lockedUntil: number | null;
  lastFailedAt: number | null;
};

export type AuthState = Record<string, AuthAttemptState>;

type HashParts = {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
};

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey as Buffer);
    });
  });
}

export function emptyAttemptState(): AuthAttemptState {
  return { failedAttempts: 0, lockedUntil: null, lastFailedAt: null };
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, HASH_PARAMS);
  return `scrypt$${HASH_PARAMS.N}$${HASH_PARAMS.r}$${HASH_PARAMS.p}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

function parsePasswordHash(stored: string): HashParts | null {
  const match =
    /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!match) return null;

  const N = Number.parseInt(match[1], 10);
  const r = Number.parseInt(match[2], 10);
  const p = Number.parseInt(match[3], 10);
  if (!Number.isFinite(N) || N <= 0 || !Number.isFinite(r) || r <= 0 || !Number.isFinite(p) || p <= 0) {
    return null;
  }

  return {
    N,
    r,
    p,
    salt: Buffer.from(match[4], "base64"),
    hash: Buffer.from(match[5], "base64"),
  };
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = parsePasswordHash(stored);
  if (!parts || parts.hash.length === 0) return false;

  const derived = await scryptAsync(password, parts.salt, parts.hash.length, {
    N: parts.N,
    r: parts.r,
    p: parts.p,
  });

  return derived.length === parts.hash.length && timingSafeEqual(derived, parts.hash);
}

function isStoredUser(value: unknown): value is StoredUser {
  if (typeof value !== "object" || value === null) return false;
  const user = value as Record<string, unknown>;

  return (
    typeof user.username === "string" &&
    user.username.trim().length > 0 &&
    typeof user.displayName === "string" &&
    user.displayName.trim().length > 0 &&
    isRole(user.role) &&
    typeof user.passwordHash === "string" &&
    user.passwordHash.startsWith("scrypt$")
  );
}

export async function loadUsers(filePath: string = USERS_PATH): Promise<StoredUser[]> {
  const content = await readFile(/* turbopackIgnore: true */ filePath, "utf8");
  const parsed: unknown = JSON.parse(content);

  if (!Array.isArray(parsed) || !parsed.every(isStoredUser)) {
    throw new Error(`${filePath} debe contener usuarios válidos con hash scrypt.`);
  }

  return parsed.map((user) => ({
    ...user,
    username: normalizeUsername(user.username),
  }));
}

function isAttemptState(value: unknown): value is AuthAttemptState {
  if (typeof value !== "object" || value === null) return false;
  const state = value as Record<string, unknown>;

  return (
    typeof state.failedAttempts === "number" &&
    Number.isFinite(state.failedAttempts) &&
    state.failedAttempts >= 0 &&
    (state.lockedUntil === null ||
      (typeof state.lockedUntil === "number" && Number.isFinite(state.lockedUntil))) &&
    (state.lastFailedAt === null ||
      (typeof state.lastFailedAt === "number" && Number.isFinite(state.lastFailedAt)))
  );
}

export async function loadAuthState(filePath: string = AUTH_STATE_PATH): Promise<AuthState> {
  let content: string;
  try {
    content = await readFile(/* turbopackIgnore: true */ filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }

  const parsed: unknown = JSON.parse(content);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${filePath} debe contener un objeto de estado.`);
  }

  const entries = Object.entries(parsed as Record<string, unknown>);
  for (const [username, value] of entries) {
    if (!isAttemptState(value)) {
      throw new Error(`${filePath} contiene un estado inválido para ${username}.`);
    }
  }

  return parsed as AuthState;
}

export async function writeAuthState(
  state: AuthState,
  filePath: string = AUTH_STATE_PATH,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(tempPath, filePath);
}

export function normalizeAuthState(state: AuthState, now: number): AuthState {
  const normalized: AuthState = {};

  for (const [username, entry] of Object.entries(state)) {
    const lockExpired = entry.lockedUntil !== null && entry.lockedUntil <= now;
    normalized[username] = lockExpired
      ? emptyAttemptState()
      : {
          failedAttempts: entry.failedAttempts,
          lockedUntil: entry.lockedUntil,
          lastFailedAt: entry.lastFailedAt,
        };
  }

  return normalized;
}

export function getRemainingLockMs(state: AuthState, username: string, now: number): number {
  const lockedUntil = state[username]?.lockedUntil;
  return lockedUntil !== null && lockedUntil !== undefined && lockedUntil > now
    ? lockedUntil - now
    : 0;
}

export function getFailedAttempts(state: AuthState, username: string): number {
  return state[username]?.failedAttempts ?? 0;
}

export function registerFailure(
  state: AuthState,
  username: string,
  now: number,
  maxAttempts = MAX_FAILED_ATTEMPTS,
  lockMs = getLockMs(),
): AuthState {
  const previous = state[username] ?? emptyAttemptState();
  const failedAttempts = previous.failedAttempts + 1;
  const lockedUntil = failedAttempts >= maxAttempts ? now + lockMs : null;

  return {
    ...state,
    [username]: {
      failedAttempts,
      lockedUntil,
      lastFailedAt: now,
    },
  };
}

export function registerSuccess(state: AuthState, username: string): AuthState {
  return {
    ...state,
    [username]: emptyAttemptState(),
  };
}

type AuthStateUpdate<T> = {
  result: T;
  state: AuthState;
};

let stateQueue: Promise<unknown> = Promise.resolve();

/**
 * Serializes read-modify-write cycles for the local auth state file.
 * This is intentionally process-local: the prototype runs in a single instance.
 */
export async function updateAuthState<T>(
  updater: (state: AuthState, now: number) => Promise<AuthStateUpdate<T>> | AuthStateUpdate<T>,
  filePath: string = AUTH_STATE_PATH,
  now: number = Date.now(),
): Promise<T> {
  const run = stateQueue.then(async () => {
    const current = normalizeAuthState(await loadAuthState(filePath), now);
    const { result, state } = await updater(current, now);
    await writeAuthState(state, filePath);
    return result;
  });

  stateQueue = run.then(
    () => undefined,
    () => undefined,
  );

  return run;
}
