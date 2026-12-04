import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { appendAuditEvent, type AuditResult } from "./audit";
import { readCatalog, writeCatalog, type SignalRecord, type SignalType } from "./catalog";
import { EdfParseError } from "./edf/errors";
import { sanitizeEdf, type EdfSanitizationReport } from "./edf/sanitizer";

export const EDF_DIR = path.join(process.cwd(), "public", "edf");
export const DEFAULT_UPLOAD_MAX_MB = 50;
export const DEFAULT_UPLOAD_NOTES =
  "Señal cargada desde la ingesta administrativa del prototipo y sanitizada de forma automática.";

const SIGNAL_TYPES: readonly SignalType[] = ["ECG", "EEG", "EMG"];

export type UploadSource = {
  name: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
};

export type IngestMetadata = {
  displayName: string;
  signalType: string;
  pathology: string;
  ageGroup: string;
  equipment: string;
  notes: string;
};

export type IngestField =
  | "displayName"
  | "signalType"
  | "pathology"
  | "ageGroup"
  | "equipment"
  | "notes"
  | "confirm";

export type IngestFailureCode =
  | "INVALID_EXTENSION"
  | "EMPTY_FILE"
  | "TOO_LARGE"
  | "READ_ERROR"
  | "INVALID_EDF"
  | "INVALID_METADATA"
  | "CONFIRMATION_REQUIRED"
  | "STORE_ERROR";

export type IngestSuccess = {
  record: SignalRecord;
  report: EdfSanitizationReport;
  channelLabels: string[];
};

export type IngestFailure = {
  ok: false;
  code: IngestFailureCode;
  message: string;
  fieldErrors?: Partial<Record<IngestField, string>>;
};

export type IngestResult = ({ ok: true } & IngestSuccess) | IngestFailure;

export function getUploadLimitMb(): number {
  const raw = process.env.UPLOAD_MAX_MB;
  if (!raw) return DEFAULT_UPLOAD_MAX_MB;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_UPLOAD_MAX_MB;
}

export function getUploadLimitBytes(): number {
  return Math.floor(getUploadLimitMb() * 1024 * 1024);
}

export function formatMegabytes(bytes: number): string {
  const value = bytes / (1024 * 1024);
  if (Number.isInteger(value)) return String(value);
  if (value >= 1) return value.toFixed(1);
  return value.toFixed(3).replace(/\.?0+$/, "") || "0";
}

export function isEdfFilename(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return lower.endsWith(".edf") || lower.endsWith(".edf+");
}

export function isSignalType(value: string): value is SignalType {
  return (SIGNAL_TYPES as readonly string[]).includes(value);
}

function validateMetadata(
  metadata: IngestMetadata,
): { fieldErrors: Partial<Record<IngestField, string>>; values: IngestMetadata } {
  const fieldErrors: Partial<Record<IngestField, string>> = {};

  const displayName = metadata.displayName.trim();
  const pathology = metadata.pathology.trim();
  const ageGroup = metadata.ageGroup.trim();
  const equipment = metadata.equipment.trim();
  const notes = metadata.notes.trim();

  if (!displayName) {
    fieldErrors.displayName = "Ingrese un nombre para la señal.";
  } else if (displayName.length > 120) {
    fieldErrors.displayName = "El nombre no puede superar los 120 caracteres.";
  }

  if (!isSignalType(metadata.signalType)) {
    fieldErrors.signalType = "Seleccione un tipo de señal válido.";
  }

  if (!pathology) {
    fieldErrors.pathology = "Ingrese la patología o el hallazgo principal.";
  } else if (pathology.length > 120) {
    fieldErrors.pathology = "La patología no puede superar los 120 caracteres.";
  }

  if (!ageGroup) {
    fieldErrors.ageGroup = "Ingrese el grupo etario.";
  } else if (ageGroup.length > 80) {
    fieldErrors.ageGroup = "El grupo etario no puede superar los 80 caracteres.";
  }

  if (!equipment) {
    fieldErrors.equipment = "Ingrese el equipamiento utilizado.";
  } else if (equipment.length > 120) {
    fieldErrors.equipment = "El equipamiento no puede superar los 120 caracteres.";
  }

  if (notes.length > 1000) {
    fieldErrors.notes = "Las notas no pueden superar los 1000 caracteres.";
  }

  return {
    fieldErrors,
    values: {
      displayName,
      signalType: metadata.signalType,
      pathology,
      ageGroup,
      equipment,
      notes: notes || DEFAULT_UPLOAD_NOTES,
    },
  };
}

async function logIngestEvent(
  actor: string,
  target: string,
  result: AuditResult,
  detail?: string,
): Promise<void> {
  try {
    await appendAuditEvent({
      actor,
      action: "ingest.upload",
      target,
      result,
      ...(detail ? { detail } : {}),
    });
  } catch (error) {
    console.error("No se pudo escribir el evento de auditoría de ingesta:", error);
  }
}

function failure(
  actor: string,
  target: string,
  code: IngestFailureCode,
  message: string,
  fieldErrors?: Partial<Record<IngestField, string>>,
): Promise<IngestFailure> {
  return logIngestEvent(actor, target, "failure", message).then(() => ({
    ok: false,
    code,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  }));
}

function buildRecord(
  values: IngestMetadata,
  id: string,
  filename: string,
  sizeBytes: number,
  sha256: string,
  channels: number,
  sampleRate: number,
  durationSeconds: number,
  nowIso: string,
): SignalRecord {
  return {
    id,
    filename,
    displayName: values.displayName,
    signalType: values.signalType as SignalType,
    pathology: values.pathology,
    ageGroup: values.ageGroup,
    equipment: values.equipment,
    notes: values.notes,
    channels,
    sampleRate,
    durationSeconds,
    sizeBytes,
    sha256,
    sanitized: true,
    status: "active",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Valida, sanitiza y registra una carga EDF/EDF+ en el repositorio local.
 *
 * No escribe el archivo ni el catálogo hasta que la extensión, el tamaño y la
 * cabecera hayan sido validados. Si falla la escritura del catálogo, elimina el
 * archivo recién creado para no dejar el repositorio a medias.
 */
export async function ingestUploadedFile({
  file,
  metadata,
  actor,
  confirmed,
  now = new Date(),
}: {
  file: UploadSource;
  metadata: IngestMetadata;
  actor: string;
  confirmed: boolean;
  now?: Date;
}): Promise<IngestResult> {
  const target = metadata.displayName.trim() || file.name || "archivo-sin-nombre";

  if (!confirmed) {
    return failure(
      actor,
      target,
      "CONFIRMATION_REQUIRED",
      "Debe confirmar que revisó los metadatos y que el archivo no se usará con fines clínicos.",
      { confirm: "Confirme la operación para continuar." },
    );
  }

  if (!isEdfFilename(file.name)) {
    return failure(
      actor,
      target,
      "INVALID_EXTENSION",
      "El archivo debe tener extensión .edf o .edf+.",
    );
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return failure(actor, target, "EMPTY_FILE", "El archivo está vacío.");
  }

  const limitBytes = getUploadLimitBytes();
  if (file.size > limitBytes) {
    return failure(
      actor,
      target,
      "TOO_LARGE",
      `El archivo supera el límite de ${formatMegabytes(limitBytes)} MB.`,
    );
  }

  const { fieldErrors, values } = validateMetadata(metadata);
  if (Object.keys(fieldErrors).length > 0) {
    return failure(
      actor,
      target,
      "INVALID_METADATA",
      "Complete los metadatos académicos obligatorios.",
      fieldErrors,
    );
  }

  let sourceBytes: Uint8Array;
  try {
    sourceBytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return failure(
      actor,
      target,
      "READ_ERROR",
      "No se pudo leer el archivo seleccionado. Intente nuevamente.",
    );
  }

  if (sourceBytes.byteLength > limitBytes) {
    return failure(
      actor,
      target,
      "TOO_LARGE",
      `El archivo supera el límite de ${formatMegabytes(limitBytes)} MB.`,
    );
  }

  let sanitized;
  try {
    sanitized = sanitizeEdf(sourceBytes);
  } catch (error) {
    if (error instanceof EdfParseError) {
      return failure(actor, target, "INVALID_EDF", error.message);
    }
    return failure(
      actor,
      target,
      "INVALID_EDF",
      "No se pudo validar la cabecera EDF/EDF+ del archivo.",
    );
  }

  const header = sanitized.originalHeader;
  const channels = header.signals.filter((signal) => !signal.isAnnotation);
  const sampleRate = channels[0]?.sampleRate ?? header.signals[0]?.sampleRate ?? 0;
  const id = `upload-${randomUUID()}`;
  const filename = `${id}.edf`;
  const finalPath = path.join(EDF_DIR, filename);
  const temporaryPath = `${finalPath}.tmp`;
  const sha256 = createHash("sha256").update(sanitized.bytes).digest("hex");
  const nowIso = now.toISOString();
  const record = buildRecord(
    values,
    id,
    filename,
    sanitized.bytes.byteLength,
    sha256,
    channels.length,
    sampleRate,
    header.durationSeconds,
    nowIso,
  );

  let fileWritten = false;
  try {
    await mkdir(EDF_DIR, { recursive: true });
    await writeFile(temporaryPath, sanitized.bytes);
    await rename(temporaryPath, finalPath);
    fileWritten = true;

    const catalog = await readCatalog();
    await writeCatalog([...catalog, record]);
  } catch (error) {
    await unlink(fileWritten ? finalPath : temporaryPath).catch(() => undefined);
    console.error("No se pudo guardar la señal ingerida:", error);
    return failure(
      actor,
      target,
      "STORE_ERROR",
      "No se pudo guardar el archivo o actualizar el catálogo. Intente nuevamente.",
    );
  }

  await logIngestEvent(
    actor,
    record.id,
    "success",
    `archivo ${filename}; ${record.channels} canales; TAL eliminadas: ${sanitized.report.annotationsRemoved}`,
  );

  return {
    ok: true,
    record,
    report: sanitized.report,
    channelLabels: channels.map((signal) => signal.label),
  };
}
