/**
 * Genera el dataset sintético del prototipo.
 *
 * Produce 30 archivos EDF (15 ECG y 15 EEG) en public/edf/ y actualiza
 * data/catalog.json de forma determinística. La ejecución es repetible:
 * reemplaza las entradas del seed, preserva las demás y no duplica archivos.
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CATALOG_PATH,
  readCatalog,
  writeCatalog,
  type SignalRecord,
} from "../lib/catalog";
import { buildEdf } from "../lib/edf/writer";
import { generateEcg, generateEeg } from "./synthetic-signals";
import { verifyDataset } from "./verify-dataset";

const EDF_DIR = path.join(process.cwd(), "public", "edf");
const BASE_TIME = Date.UTC(2026, 10, 2, 9, 0, 0);
const NOTES =
  "Registro sintético sin datos personales; no corresponde a un paciente real. Generado por scripts/seed.ts para el prototipo BioSignal.";

const ECG_PATHOLOGIES = [
  "Ritmo sinusal normal",
  "Ritmo sinusal normal",
  "Ritmo sinusal normal",
  "Ritmo sinusal normal",
  "Ritmo sinusal normal",
  "Bradicardia sinusal",
  "Bradicardia sinusal",
  "Bradicardia sinusal",
  "Taquicardia sinusal",
  "Taquicardia sinusal",
  "Taquicardia sinusal",
  "Fibrilación auricular",
  "Fibrilación auricular",
  "Ritmo sinusal con elevación del ST",
  "Ritmo sinusal con elevación del ST",
];

const EEG_PATHOLOGIES = [
  "Actividad de fondo normal",
  "Actividad de fondo normal",
  "Actividad de fondo normal",
  "Actividad de fondo normal",
  "Actividad de fondo normal",
  "Actividad de fondo normal",
  "Descarga epileptiforme",
  "Descarga epileptiforme",
  "Descarga epileptiforme",
  "Descarga epileptiforme",
  "Enlentecimiento difuso",
  "Enlentecimiento difuso",
  "Enlentecimiento difuso",
  "Sueño con husos",
  "Sueño con husos",
];

const AGE_GROUPS = ["Pediatría", "Adulto joven", "Adulto", "Adulto mayor"];
const ECG_CHANNELS = [3, 6, 12];
const EEG_CHANNELS = [8, 19, 21, 32];

type SeedDefinition = {
  id: string;
  filename: string;
  signalType: "ECG" | "EEG";
  channels: number;
  sampleRate: number;
  durationSeconds: number;
  pathology: string;
  ageGroup: string;
  equipment: string;
  heartRate?: number;
};

function pad(index: number): string {
  return String(index).padStart(2, "0");
}

function heartRateFor(pathology: string): number {
  const value = pathology.toLowerCase();
  if (value.includes("bradicardia")) return 48;
  if (value.includes("taquicardia")) return 108;
  if (value.includes("fibrilación")) return 96;
  if (value.includes("st")) return 78;
  return 72;
}

function buildDefinitions(): SeedDefinition[] {
  const definitions: SeedDefinition[] = [];

  for (let index = 0; index < 15; index += 1) {
    const id = `ecg-${pad(index + 1)}`;
    const pathology = ECG_PATHOLOGIES[index];
    definitions.push({
      id,
      filename: `${id}.edf`,
      signalType: "ECG",
      channels: ECG_CHANNELS[index % ECG_CHANNELS.length],
      sampleRate: 250,
      durationSeconds: 10,
      pathology,
      ageGroup: AGE_GROUPS[index % AGE_GROUPS.length],
      equipment: `Simulador ECG-0${(index % 3) + 1}`,
      heartRate: heartRateFor(pathology),
    });
  }

  for (let index = 0; index < 15; index += 1) {
    const id = `eeg-${pad(index + 1)}`;
    definitions.push({
      id,
      filename: `${id}.edf`,
      signalType: "EEG",
      channels: EEG_CHANNELS[index % EEG_CHANNELS.length],
      sampleRate: 256,
      durationSeconds: [20, 25, 30][index % 3],
      pathology: EEG_PATHOLOGIES[index],
      ageGroup: AGE_GROUPS[index % AGE_GROUPS.length],
      equipment: `Simulador EEG-0${(index % 3) + 1}`,
    });
  }

  return definitions;
}

function displayNameFor(definition: SeedDefinition): string {
  const kind =
    definition.signalType === "ECG"
      ? `ECG ${definition.channels} derivaciones`
      : `EEG ${definition.channels} canales`;
  return `${kind} — ${definition.pathology}`;
}

async function generateRecord(
  definition: SeedDefinition,
  timestamp: string,
): Promise<SignalRecord> {
  const generated =
    definition.signalType === "ECG"
      ? generateEcg({
          id: definition.id,
          channels: definition.channels,
          sampleRate: definition.sampleRate,
          durationSeconds: definition.durationSeconds,
          heartRate: definition.heartRate ?? 72,
          pathology: definition.pathology,
        })
      : generateEeg({
          id: definition.id,
          channels: definition.channels,
          sampleRate: definition.sampleRate,
          durationSeconds: definition.durationSeconds,
          pathology: definition.pathology,
        });

  const bytes = buildEdf({
    signals: generated.labels.map((label, channel) => ({
      label,
      dimension: generated.dimension,
      physicalMin: generated.physicalMin,
      physicalMax: generated.physicalMax,
      samplesPerRecord: definition.sampleRate,
      samples: generated.data[channel],
    })),
    recordDurationSeconds: 1,
    patientId: "X",
    recordingId: "BioSignal synthetic dataset",
    startDate: "01.01.26",
    startTime: "00.00.00",
  });

  const filePath = path.join(EDF_DIR, definition.filename);
  try {
    const existing = await readFile(filePath);
    if (!existing.equals(bytes)) {
      await writeFile(filePath, bytes);
    }
  } catch {
    await writeFile(filePath, bytes);
  }

  return {
    id: definition.id,
    filename: definition.filename,
    displayName: displayNameFor(definition),
    signalType: definition.signalType,
    pathology: definition.pathology,
    ageGroup: definition.ageGroup,
    equipment: definition.equipment,
    notes: NOTES,
    channels: definition.channels,
    sampleRate: definition.sampleRate,
    durationSeconds: definition.durationSeconds,
    sizeBytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    sanitized: true,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

async function removeStaleSeedFiles(validFilenames: Set<string>): Promise<void> {
  const files = await readdir(EDF_DIR);
  for (const file of files) {
    if (/^(ecg|eeg)-\d{2}\.edf$/.test(file) && !validFilenames.has(file)) {
      await unlink(path.join(EDF_DIR, file));
    }
  }
}

async function main(): Promise<void> {
  await mkdir(EDF_DIR, { recursive: true });

  const definitions = buildDefinitions();
  const seedRecords: SignalRecord[] = [];
  for (let index = 0; index < definitions.length; index += 1) {
    const timestamp = new Date(BASE_TIME + index * 60_000).toISOString();
    seedRecords.push(await generateRecord(definitions[index], timestamp));
  }

  const seedIds = new Set(seedRecords.map((record) => record.id));
  const seedFilenames = new Set(seedRecords.map((record) => record.filename));

  const existingCatalog = await readCatalog();
  const preserved = existingCatalog.filter(
    (record) =>
      !seedIds.has(record.id) && !seedFilenames.has(record.filename),
  );
  const catalog = [...preserved, ...seedRecords].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  await writeCatalog(catalog);

  await removeStaleSeedFiles(seedFilenames);

  const summary = await verifyDataset();
  console.log(
    `Generados ${summary.seedRecords} registros del seed ` +
      `(${summary.ecg} ECG, ${summary.eeg} EEG) en ${EDF_DIR}.`,
  );
  console.log(
    `Patologías: ${summary.pathologies}; grupos etarios: ${summary.ageGroups}; ` +
      `variantes de canales: ${summary.channelCounts}.`,
  );
  console.log(`Catálogo actualizado: ${CATALOG_PATH}`);
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exitCode = 1;
});
