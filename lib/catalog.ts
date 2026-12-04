import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type SignalType = "ECG" | "EEG" | "EMG";
export type SignalStatus = "active" | "deleted";

export type SignalRecord = {
  id: string;
  filename: string;
  displayName: string;
  signalType: SignalType;
  pathology: string;
  ageGroup: string;
  equipment: string;
  notes: string;
  channels: number;
  sampleRate: number;
  durationSeconds: number;
  sizeBytes: number;
  sha256: string;
  sanitized: boolean;
  status: SignalStatus;
  createdAt: string;
  updatedAt: string;
  lastVerifiedAt?: string;
};

export const CATALOG_PATH = path.join(process.cwd(), "data", "catalog.json");

const stringFields = [
  "id",
  "filename",
  "displayName",
  "pathology",
  "ageGroup",
  "equipment",
  "notes",
  "sha256",
  "createdAt",
  "updatedAt",
] as const;

const numberFields = [
  "channels",
  "sampleRate",
  "durationSeconds",
  "sizeBytes",
] as const;

const signalTypes: readonly string[] = ["ECG", "EEG", "EMG"];
const signalStatuses: readonly string[] = ["active", "deleted"];

function isSignalRecord(value: unknown): value is SignalRecord {
  if (typeof value !== "object" || value === null) return false;

  const record = value as Record<string, unknown>;

  for (const field of stringFields) {
    if (typeof record[field] !== "string" || record[field] === "") return false;
  }
  for (const field of numberFields) {
    const fieldValue = record[field];
    if (typeof fieldValue !== "number" || !Number.isFinite(fieldValue)) {
      return false;
    }
  }
  if (typeof record.sanitized !== "boolean") return false;
  if (!signalTypes.includes(record.signalType as string)) return false;
  if (!signalStatuses.includes(record.status as string)) return false;
  if (
    record.lastVerifiedAt !== undefined &&
    (typeof record.lastVerifiedAt !== "string" || record.lastVerifiedAt === "")
  ) {
    return false;
  }

  return true;
}

export async function readCatalog(
  filePath: string = CATALOG_PATH,
): Promise<SignalRecord[]> {
  let content: string;
  try {
    content = await readFile(/* turbopackIgnore: true */ filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`No se pudo parsear ${filePath}: JSON inválido.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(`${filePath} debe contener un arreglo de señales.`);
  }

  const invalid = parsed.find((item) => !isSignalRecord(item));
  if (invalid !== undefined) {
    throw new Error(`${filePath} contiene una entrada con campos inválidos.`);
  }

  return parsed;
}

export async function writeCatalog(
  records: SignalRecord[],
  filePath: string = CATALOG_PATH,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });

  const tempPath = `${filePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(records, null, 2)}\n`, "utf8");
  await rename(tempPath, filePath);
}
