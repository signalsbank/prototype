/**
 * Verificación independiente del dataset sintético.
 *
 * Comprueba catálogo, archivos, hashes, cabeceras EDF y ausencia de datos
 * personales. Puede ejecutarse solo con `npm run seed:verify`.
 */

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readCatalog, type SignalRecord } from "../lib/catalog";

const EDF_DIR = path.join(process.cwd(), "public", "edf");
const SEED_ID_PATTERN = /^(ecg|eeg)-\d{2}$/;

export type DatasetSummary = {
  total: number;
  seedRecords: number;
  ecg: number;
  eeg: number;
  pathologies: number;
  ageGroups: number;
  channelCounts: number;
};

function readAscii(bytes: Buffer, offset: number, length: number): string {
  return bytes.subarray(offset, offset + length).toString("ascii").trim();
}

function readNumber(bytes: Buffer, offset: number, length: number): number {
  const value = Number(readAscii(bytes, offset, length));
  if (!Number.isFinite(value)) {
    throw new Error(`Campo numérico EDF inválido en el offset ${offset}.`);
  }
  return value;
}

function readEdfHeader(bytes: Buffer) {
  if (bytes.length < 256) {
    throw new Error("Encabezado principal truncado.");
  }

  const version = readAscii(bytes, 0, 8);
  const patient = readAscii(bytes, 8, 80);
  const recording = readAscii(bytes, 88, 80);
  const headerSize = readNumber(bytes, 184, 8);
  const numberOfRecords = readNumber(bytes, 236, 8);
  const recordDuration = readNumber(bytes, 244, 8);
  const numberOfSignals = readNumber(bytes, 252, 4);

  if (!Number.isInteger(numberOfSignals) || numberOfSignals <= 0) {
    throw new Error("Cantidad de señales inválida.");
  }
  if (!Number.isInteger(headerSize) || headerSize < 256) {
    throw new Error("Tamaño de cabecera inválido.");
  }
  if (bytes.length < headerSize) {
    throw new Error("Encabezado de señales truncado.");
  }

  const samplesPerRecordOffset = 256 + 216 * numberOfSignals;
  if (samplesPerRecordOffset + numberOfSignals * 8 > bytes.length) {
    throw new Error("Encabezado de señal truncado.");
  }
  const samplesPerRecord: number[] = [];
  for (let signal = 0; signal < numberOfSignals; signal += 1) {
    samplesPerRecord.push(
      readNumber(bytes, samplesPerRecordOffset + signal * 8, 8),
    );
  }

  const expectedDataSize =
    numberOfRecords *
    samplesPerRecord.reduce((total, samples) => total + samples, 0) *
    2;

  return {
    version,
    patient,
    recording,
    headerSize,
    numberOfRecords,
    recordDuration,
    numberOfSignals,
    samplesPerRecord,
    expectedDataSize,
  };
}

export async function verifyDataset(): Promise<DatasetSummary> {
  const records = await readCatalog();
  const seedRecords = records.filter((record) =>
    SEED_ID_PATTERN.test(record.id),
  );
  const errors: string[] = [];

  if (seedRecords.length !== 30) {
    errors.push(`El catálogo tiene ${seedRecords.length} registros del seed; se esperan 30.`);
  }

  const ecg = seedRecords.filter((record) => record.signalType === "ECG");
  const eeg = seedRecords.filter((record) => record.signalType === "EEG");
  if (ecg.length !== 15) errors.push(`Hay ${ecg.length} registros ECG; se esperan 15.`);
  if (eeg.length !== 15) errors.push(`Hay ${eeg.length} registros EEG; se esperan 15.`);

  const ids = new Set(seedRecords.map((record) => record.id));
  const filenames = new Set(seedRecords.map((record) => record.filename));
  if (ids.size !== seedRecords.length) errors.push("Hay IDs de seed duplicados.");
  if (filenames.size !== seedRecords.length) {
    errors.push("Hay nombres de archivo de seed duplicados.");
  }

  const pathologies = new Set(seedRecords.map((record) => record.pathology));
  const ageGroups = new Set(seedRecords.map((record) => record.ageGroup));
  const channelCounts = new Set(seedRecords.map((record) => record.channels));
  if (pathologies.size < 3) errors.push("Hay menos de 3 patologías distintas.");
  if (ageGroups.size < 3) errors.push("Hay menos de 3 grupos etarios distintos.");
  if (channelCounts.size < 3) errors.push("Hay menos de 3 cantidades de canales.");

  for (const record of seedRecords) {
    validateMetadata(record, errors);

    const filePath = path.join(EDF_DIR, record.filename);
    let bytes: Buffer;
    try {
      bytes = await readFile(filePath);
    } catch {
      errors.push(`No se puede leer ${record.filename}.`);
      continue;
    }

    const actualHash = createHash("sha256").update(bytes).digest("hex");
    if (bytes.length !== record.sizeBytes) {
      errors.push(`${record.filename}: sizeBytes no coincide.`);
    }
    if (actualHash !== record.sha256) {
      errors.push(`${record.filename}: sha256 no coincide.`);
    }

    try {
      const header = readEdfHeader(bytes);
      if (header.version !== "0") {
        errors.push(`${record.filename}: versión EDF inesperada.`);
      }
      if (header.patient !== "X") {
        errors.push(`${record.filename}: identificación del paciente no anónima.`);
      }
      if (/nombre|name|birth|nacim|documento|dni/i.test(header.recording)) {
        errors.push(`${record.filename}: posible dato personal en la cabecera.`);
      }
      if (header.headerSize !== 256 + 256 * header.numberOfSignals) {
        errors.push(`${record.filename}: tamaño de cabecera inconsistente.`);
      }
      if (header.numberOfSignals !== record.channels) {
        errors.push(`${record.filename}: channels no coincide con la cabecera.`);
      }
      if (header.numberOfRecords !== record.durationSeconds) {
        errors.push(`${record.filename}: duración no coincide con la cabecera.`);
      }
      if (header.recordDuration !== 1) {
        errors.push(`${record.filename}: duración de registro distinta de 1 s.`);
      }
      if (header.samplesPerRecord.some((value) => value !== record.sampleRate)) {
        errors.push(`${record.filename}: sampleRate no coincide con la cabecera.`);
      }
      if (header.expectedDataSize !== bytes.length - header.headerSize) {
        errors.push(`${record.filename}: longitud de datos inconsistente.`);
      }
    } catch (error) {
      errors.push(`${record.filename}: ${(error as Error).message}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Verificación del dataset fallida:\n- ${errors.join("\n- ")}`,
    );
  }

  return {
    total: records.length,
    seedRecords: seedRecords.length,
    ecg: ecg.length,
    eeg: eeg.length,
    pathologies: pathologies.size,
    ageGroups: ageGroups.size,
    channelCounts: channelCounts.size,
  };
}

function validateMetadata(record: SignalRecord, errors: string[]): void {
  if (!record.sanitized) {
    errors.push(`${record.filename}: sanitized debe ser true.`);
  }
  if (record.status !== "active") {
    errors.push(`${record.filename}: status debe ser active.`);
  }
  if (!/sint[eé]tico/i.test(record.notes)) {
    errors.push(`${record.filename}: notes no indica que es sintético.`);
  }
  if (!/sin datos personales/i.test(record.notes)) {
    errors.push(`${record.filename}: notes no aclara la ausencia de datos personales.`);
  }
}

if (process.argv[1]?.endsWith("verify-dataset.ts")) {
  verifyDataset()
    .then((summary) => {
      console.log(
        `Dataset verificado: ${summary.seedRecords} registros del seed ` +
          `(${summary.ecg} ECG, ${summary.eeg} EEG), ` +
          `${summary.pathologies} patologías, ${summary.ageGroups} grupos etarios ` +
          `y ${summary.channelCounts} variantes de canales.`,
      );
    })
    .catch((error: unknown) => {
      console.error((error as Error).message);
      process.exitCode = 1;
    });
}
