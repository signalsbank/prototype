import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { recordAuditEvent } from "./audit";
import { readCatalog, writeCatalog, type SignalRecord } from "./catalog";

export const EDF_DIR = path.join(process.cwd(), "public", "edf");
const EDF_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.edf$/;

export type DownloadFailureCode =
  | "CATALOG_ERROR"
  | "NOT_FOUND"
  | "DELETED"
  | "UNSANITIZED"
  | "INVALID_FILENAME"
  | "MISSING_FILE"
  | "READ_ERROR"
  | "HASH_MISMATCH";

export type DownloadPreparation =
  | {
      ok: true;
      record: SignalRecord;
      bytes: Buffer;
      verifiedAt: string;
    }
  | {
      ok: false;
      code: DownloadFailureCode;
      message: string;
    };

async function auditDownload(
  actor: string,
  target: string,
  result: "success" | "failure",
  detail: string,
): Promise<void> {
  await recordAuditEvent({
    actor,
    action: "download.edf",
    target,
    result,
    detail,
  });
}

function failure(
  actor: string,
  target: string,
  code: DownloadFailureCode,
  message: string,
  detail: string,
): Promise<DownloadPreparation> {
  return auditDownload(actor, target, "failure", detail).then(() => ({
    ok: false as const,
    code,
    message,
  }));
}

/**
 * Verifica la integridad de un EDF antes de entregarlo. Solo se preparan
 * archivos sanitizados y activos, con nombre simple y hash coincidente.
 * La verificación actualiza `lastVerifiedAt` y deja un evento de auditoría.
 */
export async function prepareSignalDownload({
  id,
  actor,
  now = new Date(),
}: {
  id: string;
  actor: string;
  now?: Date;
}): Promise<DownloadPreparation> {
  let records: SignalRecord[];
  try {
    records = await readCatalog();
  } catch (error) {
    console.error("No se pudo leer el catálogo para la descarga:", error);
    return failure(
      actor,
      id,
      "CATALOG_ERROR",
      "No se pudo leer el catálogo. Intente nuevamente.",
      "catálogo ilegible",
    );
  }

  const index = records.findIndex((item) => item.id === id);
  if (index === -1) {
    return failure(
      actor,
      id,
      "NOT_FOUND",
      "La señal indicada no existe en el catálogo.",
      "señal inexistente",
    );
  }

  const record = records[index];

  if (record.status === "deleted") {
    return failure(
      actor,
      id,
      "DELETED",
      "La señal está dada de baja. Restáurela antes de descargar el archivo.",
      `señal en papelera: ${record.filename}`,
    );
  }

  if (!record.sanitized) {
    return failure(
      actor,
      id,
      "UNSANITIZED",
      "La descarga está bloqueada porque la señal no está marcada como sanitizada.",
      `señal sin sanitizar: ${record.filename}`,
    );
  }

  if (!EDF_FILENAME.test(record.filename)) {
    return failure(
      actor,
      id,
      "INVALID_FILENAME",
      "El nombre del archivo no es válido para una descarga segura.",
      `nombre inválido: ${record.filename}`,
    );
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(
      /* turbopackIgnore: true */ path.join(EDF_DIR, record.filename),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return failure(
        actor,
        id,
        "MISSING_FILE",
        "No se encontró el archivo EDF asociado a la señal.",
        `archivo ausente: ${record.filename}`,
      );
    }

    console.error("No se pudo leer el EDF para la descarga:", error);
    return failure(
      actor,
      id,
      "READ_ERROR",
      "No se pudo leer el archivo EDF. Intente nuevamente.",
      `error de lectura: ${record.filename}`,
    );
  }

  const actualHash = createHash("sha256").update(bytes).digest("hex");
  if (actualHash !== record.sha256) {
    return failure(
      actor,
      id,
      "HASH_MISMATCH",
      "La verificación SHA-256 no coincide con el catálogo. La descarga se bloqueó.",
      `hash esperado ${record.sha256.slice(0, 12)}…; obtenido ${actualHash.slice(0, 12)}…`,
    );
  }

  const verifiedAt = now.toISOString();
  const updated: SignalRecord = { ...record, lastVerifiedAt: verifiedAt };
  const next = [...records];
  next[index] = updated;

  try {
    await writeCatalog(next);
  } catch (error) {
    // La verificación fue correcta; no se bloquea la descarga por no poder
    // persistir la fecha de la última verificación.
    console.error("No se pudo guardar la fecha de verificación:", error);
  }

  await auditDownload(
    actor,
    id,
    "success",
    `archivo ${record.filename}; SHA-256 ${actualHash.slice(0, 12)}…; ${bytes.byteLength} bytes`,
  );

  return { ok: true, record: updated, bytes, verifiedAt };
}
