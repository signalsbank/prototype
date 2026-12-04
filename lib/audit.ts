import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const AUDIT_PATH = path.join(process.cwd(), "data", "audit.log.json");

export type AuditResult = "success" | "failure" | "denied";

export type AuditEvent = {
  at: string;
  actor: string;
  action: string;
  target: string;
  result: AuditResult;
  detail?: string;
};

export async function readAuditEvents(filePath: string = AUDIT_PATH): Promise<AuditEvent[]> {
  let content: string;
  try {
    content = await readFile(/* turbopackIgnore: true */ filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }

  const parsed: unknown = JSON.parse(content);
  if (!Array.isArray(parsed)) {
    throw new Error(`${filePath} debe contener un arreglo de eventos.`);
  }

  return parsed as AuditEvent[];
}

async function writeAuditEvents(
  events: AuditEvent[],
  filePath: string = AUDIT_PATH,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(events, null, 2)}\n`, "utf8");
  await rename(tempPath, filePath);
}

let auditQueue: Promise<unknown> = Promise.resolve();

export async function appendAuditEvent(
  event: Omit<AuditEvent, "at"> & { at?: string },
  filePath: string = AUDIT_PATH,
): Promise<void> {
  const entry: AuditEvent = {
    ...event,
    at: event.at ?? new Date().toISOString(),
  };

  const run = auditQueue.then(async () => {
    const events = await readAuditEvents(filePath);
    await writeAuditEvents([...events, entry], filePath);
  });

  auditQueue = run.then(
    () => undefined,
    () => undefined,
  );

  return run;
}

/**
 * Registra un evento sin interrumpir el flujo principal si la escritura falla.
 * La ingesta, la curaduría y la descarga comparten este helper.
 */
export async function recordAuditEvent(
  event: Omit<AuditEvent, "at"> & { at?: string },
  filePath: string = AUDIT_PATH,
): Promise<boolean> {
  try {
    await appendAuditEvent(event, filePath);
    return true;
  } catch (error) {
    console.error("No se pudo escribir el evento de auditoría:", error);
    return false;
  }
}
