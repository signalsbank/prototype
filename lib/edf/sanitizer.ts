/**
 * Sanitizador EDF/EDF+ para la ingesta administrativa del prototipo.
 *
 * Conserva las muestras y los campos técnicos de las señales, pero reemplaza
 * los datos identificatorios de la cabecera y elimina el texto de las
 * anotaciones TAL. El TAL de *timekeeping* de cada registro se reconstruye con
 * el mismo onset para mantener válidos los archivos EDF+.
 *
 * Es una sanitización de prototipo: no reemplaza un proceso certificado de
 * anonimización ni debe usarse con datos personales reales.
 */

import { EdfParseError } from "./errors";
import { parseEdf, type EdfFile, type EdfInput } from "./parser";

const FIXED_HEADER_BYTES = 256;
const BYTES_PER_SAMPLE = 2;

const PATIENT_PLACEHOLDER = "X";
const RECORDING_PLACEHOLDER = "BioSignal sanitized recording";
const TRANSDUCER_PLACEHOLDER = "Sanitized";
const PREFILTER_PLACEHOLDER = "None";

const SANITIZED_HEADER_FIELDS = [
  "Identificación del paciente (nombre, documento, fecha de nacimiento, sexo e identificaciones locales)",
  "Identificador del registro",
  "Transductores y prefiltros de los canales",
  "Campos reservados de la cabecera y de las señales",
] as const;

export type EdfSanitizationReport = {
  /** Campos de la cabecera reemplazados por valores genéricos. */
  sanitizedFields: string[];
  /** Anotaciones TAL de texto eliminadas (sin contar el timekeeping). */
  annotationsRemoved: number;
  /** Cantidad de registros cuyo TAL de timekeeping se reconstruyó. */
  recordsProcessed: number;
};

export type SanitizedEdf = {
  bytes: Uint8Array;
  originalHeader: EdfFile["header"];
  report: EdfSanitizationReport;
};

function toBytes(input: EdfInput): Uint8Array {
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new EdfParseError(
    "INVALID_INPUT",
    "La entrada debe ser un ArrayBuffer o una vista de bytes.",
  );
}

function writeAscii(
  bytes: Uint8Array,
  offset: number,
  length: number,
  value: string,
): void {
  bytes.fill(0x20, offset, offset + length);
  for (let index = 0; index < value.length && index < length; index += 1) {
    const code = value.charCodeAt(index);
    bytes[offset + index] = code >= 0x20 && code <= 0x7e ? code : 0x3f;
  }
}

const COLUMN_WIDTHS = {
  label: 16,
  transducer: 80,
  dimension: 8,
  physicalMin: 8,
  physicalMax: 8,
  digitalMin: 8,
  digitalMax: 8,
  prefilter: 80,
  samplesPerRecord: 8,
  reserved: 32,
} as const;

type Column = keyof typeof COLUMN_WIDTHS;

function columnOffset(
  column: Column,
  signalCount: number,
  signalIndex: number,
): number {
  let offset = FIXED_HEADER_BYTES;
  for (const [key, width] of Object.entries(COLUMN_WIDTHS)) {
    if (key === column) break;
    offset += width * signalCount;
  }
  return offset + signalIndex * COLUMN_WIDTHS[column];
}

function formatOnset(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0";
  return seconds.toFixed(6).replace(/\.?0+$/, "") || "0";
}

function writeTimekeepingTal(
  bytes: Uint8Array,
  offset: number,
  length: number,
  onsetSeconds: number,
): void {
  bytes.fill(0, offset, offset + length);
  const tal = `+${formatOnset(onsetSeconds)}\x14\x00`;
  if (tal.length > length) return;

  for (let index = 0; index < tal.length; index += 1) {
    bytes[offset + index] = tal.charCodeAt(index);
  }
}

/**
 * Devuelve una copia sanitizada del EDF sin modificar la entrada original.
 */
export function sanitizeEdf(input: EdfInput): SanitizedEdf {
  const source = Uint8Array.from(toBytes(input));
  const edf = parseEdf(source);
  const header = edf.header;

  const annotationsRemoved = edf.getAnnotations().length;
  const recordOnsets = edf.getRecordOnsetsSeconds();

  const bytes = source.slice();
  writeAscii(bytes, 8, 80, PATIENT_PLACEHOLDER);
  writeAscii(bytes, 88, 80, RECORDING_PLACEHOLDER);
  writeAscii(
    bytes,
    192,
    44,
    header.isEdfPlus && header.edfPlusType
      ? `EDF+${header.edfPlusType}`
      : "",
  );

  for (let index = 0; index < header.numberOfSignals; index += 1) {
    writeAscii(
      bytes,
      columnOffset("transducer", header.numberOfSignals, index),
      80,
      TRANSDUCER_PLACEHOLDER,
    );
    writeAscii(
      bytes,
      columnOffset("prefilter", header.numberOfSignals, index),
      80,
      PREFILTER_PLACEHOLDER,
    );
    writeAscii(
      bytes,
      columnOffset("reserved", header.numberOfSignals, index),
      32,
      "",
    );
  }

  const recordBytes =
    header.signals.reduce(
      (total, signal) => total + signal.samplesPerRecord,
      0,
    ) * BYTES_PER_SAMPLE;
  const firstAnnotationSignal = header.annotationSignalIndex;

  for (let record = 0; record < header.numberOfRecords; record += 1) {
    const onset =
      recordOnsets[record] ?? record * header.recordDurationSeconds;

    for (const signalIndex of header.annotationSignalIndices) {
      const signal = header.signals[signalIndex];
      const regionOffset =
        header.headerBytes +
        record * recordBytes +
        signal.byteOffsetInRecord;
      const regionLength = signal.samplesPerRecord * BYTES_PER_SAMPLE;

      if (signalIndex === firstAnnotationSignal) {
        writeTimekeepingTal(bytes, regionOffset, regionLength, onset);
      } else {
        bytes.fill(0, regionOffset, regionOffset + regionLength);
      }
    }
  }

  return {
    bytes,
    originalHeader: header,
    report: {
      sanitizedFields: [...SANITIZED_HEADER_FIELDS],
      annotationsRemoved,
      recordsProcessed: header.numberOfRecords,
    },
  };
}
