/**
 * Escritor EDF mínimo, sin dependencias externas.
 *
 * Genera archivos EDF (versión 0) con registros de duración fija y muestras
 * de 16 bits. Es compartido por el seed del dataset y, en el futuro, por la
 * sanitización de archivos.
 */

export type EdfSignal = {
  label: string;
  dimension: string;
  physicalMin: number;
  physicalMax: number;
  samplesPerRecord: number;
  /** Muestras en unidades físicas. Longitud: registros * samplesPerRecord. */
  samples: number[];
};

export type EdfOptions = {
  signals: EdfSignal[];
  recordDurationSeconds?: number;
  patientId?: string;
  recordingId?: string;
  startDate?: string;
  startTime?: string;
};

const FIXED_HEADER_BYTES = 256;
const SIGNAL_HEADER_BYTES = 256;
const DIGITAL_MIN = -32768;
const DIGITAL_MAX = 32767;

function asciiField(
  buffer: Buffer,
  offset: number,
  length: number,
  value: string,
): void {
  if (value.length > length) {
    throw new Error(
      `El campo EDF "${value}" supera los ${length} caracteres permitidos.`,
    );
  }
  buffer.fill(0x20, offset, offset + length);
  buffer.write(value, offset, length, "ascii");
}

function numericField(
  buffer: Buffer,
  offset: number,
  length: number,
  value: number,
): void {
  asciiField(buffer, offset, length, String(value).padStart(length, " "));
}

function writeRepeatedAscii(
  buffer: Buffer,
  offset: number,
  length: number,
  count: number,
  value: string,
): void {
  for (let index = 0; index < count; index += 1) {
    asciiField(buffer, offset + index * length, length, value);
  }
}

function writeRepeatedNumber(
  buffer: Buffer,
  offset: number,
  length: number,
  count: number,
  value: number,
): void {
  for (let index = 0; index < count; index += 1) {
    numericField(buffer, offset + index * length, length, value);
  }
}

function toDigital(
  value: number,
  physicalMin: number,
  physicalMax: number,
): number {
  if (!Number.isFinite(value)) {
    throw new Error("El generador produjo una muestra no finita.");
  }
  const clamped = Math.min(physicalMax, Math.max(physicalMin, value));
  const scaled =
    ((clamped - physicalMin) / (physicalMax - physicalMin)) *
      (DIGITAL_MAX - DIGITAL_MIN) +
    DIGITAL_MIN;
  return Math.round(Math.min(DIGITAL_MAX, Math.max(DIGITAL_MIN, scaled)));
}

export function buildEdf(options: EdfOptions): Buffer {
  const signals = options.signals;
  if (signals.length === 0) {
    throw new Error("Un archivo EDF debe tener al menos una señal.");
  }

  const recordDuration = options.recordDurationSeconds ?? 1;
  if (!Number.isFinite(recordDuration) || recordDuration <= 0) {
    throw new Error("La duración del registro debe ser un número positivo.");
  }

  if (signals.length > 9999) {
    throw new Error("Un archivo EDF admite como máximo 9999 señales.");
  }

  const recordsBySignal = signals.map((signal) => {
    if (
      !Number.isInteger(signal.samplesPerRecord) ||
      signal.samplesPerRecord <= 0
    ) {
      throw new Error("samplesPerRecord debe ser un entero positivo.");
    }
    if (signal.physicalMax <= signal.physicalMin) {
      throw new Error("physicalMax debe ser mayor que physicalMin.");
    }
    const records = signal.samples.length / signal.samplesPerRecord;
    if (!Number.isInteger(records) || records <= 0) {
      throw new Error("La cantidad de muestras no coincide con los registros.");
    }
    return records;
  });

  const numberOfRecords = recordsBySignal[0];
  if (recordsBySignal.some((records) => records !== numberOfRecords)) {
    throw new Error("Todas las señales deben tener la misma cantidad de registros.");
  }

  const headerSize = FIXED_HEADER_BYTES + signals.length * SIGNAL_HEADER_BYTES;
  const samplesPerRecordTotal = signals.reduce(
    (total, signal) => total + signal.samplesPerRecord,
    0,
  );
  const dataSize = numberOfRecords * samplesPerRecordTotal * 2;

  const buffer = Buffer.alloc(headerSize + dataSize, 0x20);

  asciiField(buffer, 0, 8, "0");
  asciiField(buffer, 8, 80, options.patientId ?? "X");
  asciiField(
    buffer,
    88,
    80,
    options.recordingId ?? "BioSignal synthetic dataset",
  );
  asciiField(buffer, 168, 8, options.startDate ?? "01.01.26");
  asciiField(buffer, 176, 8, options.startTime ?? "00.00.00");
  numericField(buffer, 184, 8, headerSize);
  // 192..235: reservado, se deja en espacios.
  numericField(buffer, 236, 8, numberOfRecords);
  numericField(buffer, 244, 8, recordDuration);
  numericField(buffer, 252, 4, signals.length);

  // Los campos de cabecera de señal se agrupan por columna (todas las
  // etiquetas, luego todos los transductores, etc.), según la especificación
  // EDF. Cada columna ocupa `length * ns` bytes.
  let offset = FIXED_HEADER_BYTES;
  for (const signal of signals) {
    asciiField(buffer, offset, 16, signal.label);
    offset += 16;
  }
  writeRepeatedAscii(buffer, offset, 80, signals.length, "Synthetic");
  offset += 80 * signals.length;
  for (const signal of signals) {
    asciiField(buffer, offset, 8, signal.dimension);
    offset += 8;
  }
  for (const signal of signals) {
    numericField(buffer, offset, 8, signal.physicalMin);
    offset += 8;
  }
  for (const signal of signals) {
    numericField(buffer, offset, 8, signal.physicalMax);
    offset += 8;
  }
  writeRepeatedNumber(buffer, offset, 8, signals.length, DIGITAL_MIN);
  offset += 8 * signals.length;
  writeRepeatedNumber(buffer, offset, 8, signals.length, DIGITAL_MAX);
  offset += 8 * signals.length;
  writeRepeatedAscii(buffer, offset, 80, signals.length, "None");
  offset += 80 * signals.length;
  for (const signal of signals) {
    numericField(buffer, offset, 8, signal.samplesPerRecord);
    offset += 8;
  }
  // ns * 32 bytes reservados, ya inicializados con espacios.

  let dataOffset = headerSize;
  for (let record = 0; record < numberOfRecords; record += 1) {
    for (const signal of signals) {
      const start = record * signal.samplesPerRecord;
      for (let sample = 0; sample < signal.samplesPerRecord; sample += 1) {
        const digital = toDigital(
          signal.samples[start + sample],
          signal.physicalMin,
          signal.physicalMax,
        );
        buffer.writeInt16LE(digital, dataOffset);
        dataOffset += 2;
      }
    }
  }

  if (dataOffset !== buffer.length) {
    throw new Error("Longitud de datos EDF inconsistente.");
  }

  return buffer;
}
