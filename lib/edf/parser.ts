/**
 * Parser EDF/EDF+ compartido por servidor y navegador.
 *
 * No usa `fs`, `Buffer` ni módulos nativos: acepta `ArrayBuffer` o cualquier
 * `ArrayBufferView`, por lo que funciona igual con `readFile()` de Node que con
 * `response.arrayBuffer()` en el navegador.
 */

import { EdfParseError, type EdfErrorCode } from "./errors";
import { parseTalRegion, type TalEntry } from "./tal";

export { EdfParseError } from "./errors";
export type { EdfErrorCode } from "./errors";
export type {
  EdfAnnotation,
  EdfFile,
  EdfHeader,
  EdfInput,
  EdfSignalHeader,
  EdfSignalRef,
} from "./types";

import type {
  EdfAnnotation,
  EdfFile,
  EdfHeader,
  EdfInput,
  EdfSignalHeader,
  EdfSignalRef,
} from "./types";

const FIXED_HEADER_BYTES = 256;
const SIGNAL_HEADER_BYTES = 256;
const ANNOTATION_LABEL = "EDF Annotations";
const BYTES_PER_SAMPLE = 2;

const asciiDecoder = new TextDecoder("latin1");

function fail(
  code: EdfErrorCode,
  message: string,
  offset?: number,
): never {
  throw new EdfParseError(code, message, offset);
}

function toBytes(input: EdfInput): Uint8Array {
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  return fail(
    "INVALID_INPUT",
    "La entrada debe ser un ArrayBuffer o una vista de bytes (Uint8Array, Buffer, DataView, etc.).",
  );
}

function readAscii(
  view: DataView,
  offset: number,
  length: number,
): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + offset, length);
  return asciiDecoder.decode(bytes).replace(/\0/g, "").trim();
}

function readNumber(
  view: DataView,
  offset: number,
  length: number,
  field: string,
): number {
  const raw = readAscii(view, offset, length);
  const value = raw === "" ? Number.NaN : Number(raw);
  if (!Number.isFinite(value)) {
    fail(
      "INVALID_NUMBER",
      `Campo numérico EDF inválido en "${field}" (offset ${offset}): "${raw}".`,
      offset,
    );
  }
  return value;
}

function columnOffset(
  column:
    | "label"
    | "transducer"
    | "dimension"
    | "physicalMin"
    | "physicalMax"
    | "digitalMin"
    | "digitalMax"
    | "prefilter"
    | "samplesPerRecord"
    | "reserved",
  signalCount: number,
  signalIndex: number,
): number {
  const widths = {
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

  let offset = FIXED_HEADER_BYTES;
  for (const [key, width] of Object.entries(widths)) {
    if (key === column) break;
    offset += width * signalCount;
  }
  return offset + signalIndex * widths[column];
}

function parseSignalHeaders(
  view: DataView,
  signalCount: number,
  recordDurationSeconds: number,
): EdfSignalHeader[] {
  const signals: EdfSignalHeader[] = [];
  let samplesBefore = 0;

  for (let index = 0; index < signalCount; index += 1) {
    const label = readAscii(
      view,
      columnOffset("label", signalCount, index),
      16,
    );
    const transducer = readAscii(
      view,
      columnOffset("transducer", signalCount, index),
      80,
    );
    const physicalDimension = readAscii(
      view,
      columnOffset("dimension", signalCount, index),
      8,
    );

    const physicalMinOffset = columnOffset(
      "physicalMin",
      signalCount,
      index,
    );
    const physicalMaxOffset = columnOffset(
      "physicalMax",
      signalCount,
      index,
    );
    const digitalMinOffset = columnOffset("digitalMin", signalCount, index);
    const digitalMaxOffset = columnOffset("digitalMax", signalCount, index);
    const samplesOffset = columnOffset(
      "samplesPerRecord",
      signalCount,
      index,
    );

    const physicalMin = readNumber(view, physicalMinOffset, 8, "physicalMin");
    const physicalMax = readNumber(view, physicalMaxOffset, 8, "physicalMax");
    const digitalMin = readNumber(view, digitalMinOffset, 8, "digitalMin");
    const digitalMax = readNumber(view, digitalMaxOffset, 8, "digitalMax");
    const samplesPerRecord = readNumber(
      view,
      samplesOffset,
      8,
      "samplesPerRecord",
    );

    if (
      !Number.isFinite(physicalMin) ||
      !Number.isFinite(physicalMax) ||
      physicalMax <= physicalMin
    ) {
      fail(
        "INVALID_CALIBRATION",
        `Rango físico inválido en la señal "${label}": physicalMin=${physicalMin}, physicalMax=${physicalMax}.`,
        physicalMinOffset,
      );
    }

    if (
      !Number.isSafeInteger(digitalMin) ||
      !Number.isSafeInteger(digitalMax) ||
      digitalMax <= digitalMin ||
      digitalMin < -32768 ||
      digitalMax > 32767
    ) {
      fail(
        "INVALID_CALIBRATION",
        `Rango digital inválido en la señal "${label}": digitalMin=${digitalMin}, digitalMax=${digitalMax}.`,
        digitalMinOffset,
      );
    }

    if (
      !Number.isSafeInteger(samplesPerRecord) ||
      samplesPerRecord <= 0
    ) {
      fail(
        "INVALID_SAMPLES_PER_RECORD",
        `La señal "${label}" declara ${samplesPerRecord} muestras por registro; debe ser un entero positivo.`,
        samplesOffset,
      );
    }

    signals.push({
      index,
      label,
      transducer,
      physicalDimension,
      physicalMin,
      physicalMax,
      digitalMin,
      digitalMax,
      prefilter: readAscii(
        view,
        columnOffset("prefilter", signalCount, index),
        80,
      ),
      samplesPerRecord,
      sampleRate: samplesPerRecord / recordDurationSeconds,
      reserved: readAscii(
        view,
        columnOffset("reserved", signalCount, index),
        32,
      ),
      byteOffsetInRecord: samplesBefore * BYTES_PER_SAMPLE,
      isAnnotation: label === ANNOTATION_LABEL,
    });

    samplesBefore += samplesPerRecord;
  }

  return signals;
}

function parseHeader(bytes: Uint8Array): EdfHeader {
  if (bytes.byteLength < FIXED_HEADER_BYTES) {
    fail(
      "TRUNCATED_HEADER",
      `Cabecera EDF truncada: se esperaban al menos ${FIXED_HEADER_BYTES} bytes y el archivo tiene ${bytes.byteLength}.`,
    );
  }

  const view = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  );

  const version = readAscii(view, 0, 8);
  if (version !== "0") {
    fail(
      "INVALID_MAGIC_BYTES",
      `No es un archivo EDF: se esperaba la versión "0" en los primeros 8 bytes y se encontró "${version}".`,
      0,
    );
  }

  const patientId = readAscii(view, 8, 80);
  const recordingId = readAscii(view, 88, 80);
  const startDate = readAscii(view, 168, 8);
  const startTime = readAscii(view, 176, 8);
  const declaredHeaderBytes = readNumber(view, 184, 8, "headerBytes");
  const reserved = readAscii(view, 192, 44);
  const declaredNumberOfRecords = readNumber(
    view,
    236,
    8,
    "numberOfRecords",
  );
  const recordDurationSeconds = readNumber(
    view,
    244,
    8,
    "recordDurationSeconds",
  );
  const numberOfSignals = readNumber(view, 252, 4, "numberOfSignals");

  const edfPlusType = reserved.startsWith("EDF+C")
    ? "C"
    : reserved.startsWith("EDF+D")
      ? "D"
      : null;
  if (reserved.startsWith("EDF+") && edfPlusType === null) {
    fail(
      "INVALID_EDF_PLUS",
      `Marca EDF+ desconocida en el campo reservado: "${reserved}". Se esperaba EDF+C o EDF+D.`,
      192,
    );
  }
  const isEdfPlus = edfPlusType !== null;

  if (
    !Number.isSafeInteger(numberOfSignals) ||
    numberOfSignals < 1 ||
    numberOfSignals > 9999
  ) {
    fail(
      "INVALID_SIGNAL_COUNT",
      `Cantidad de señales inválida (${numberOfSignals}): debe ser un entero entre 1 y 9999.`,
      252,
    );
  }

  const expectedHeaderBytes =
    FIXED_HEADER_BYTES + SIGNAL_HEADER_BYTES * numberOfSignals;
  if (
    !Number.isSafeInteger(declaredHeaderBytes) ||
    declaredHeaderBytes !== expectedHeaderBytes
  ) {
    fail(
      "INVALID_HEADER_SIZE",
      `Tamaño de cabecera inválido: se declaran ${declaredHeaderBytes} bytes pero con ${numberOfSignals} señales debería ser ${expectedHeaderBytes}.`,
      184,
    );
  }
  if (bytes.byteLength < expectedHeaderBytes) {
    fail(
      "TRUNCATED_HEADER",
      `Cabecera EDF truncada: se esperaban ${expectedHeaderBytes} bytes y el archivo tiene ${bytes.byteLength}.`,
    );
  }

  if (
    !Number.isSafeInteger(declaredNumberOfRecords) ||
    declaredNumberOfRecords === 0 ||
    declaredNumberOfRecords < -1 ||
    (declaredNumberOfRecords === -1 && !isEdfPlus)
  ) {
    fail(
      "INVALID_RECORD_COUNT",
      `Cantidad de registros inválida (${declaredNumberOfRecords}): debe ser un entero positivo o -1 en EDF+.`,
      236,
    );
  }

  if (!Number.isFinite(recordDurationSeconds) || recordDurationSeconds <= 0) {
    fail(
      "INVALID_RECORD_DURATION",
      `Duración de registro inválida (${recordDurationSeconds}): debe ser un número positivo.`,
      244,
    );
  }

  const signals = parseSignalHeaders(
    view,
    numberOfSignals,
    recordDurationSeconds,
  );
  const recordBytes =
    signals.reduce((total, signal) => total + signal.samplesPerRecord, 0) *
    BYTES_PER_SAMPLE;
  const dataBytes = bytes.byteLength - expectedHeaderBytes;

  let numberOfRecords = declaredNumberOfRecords;
  if (declaredNumberOfRecords === -1) {
    if (dataBytes % recordBytes !== 0) {
      fail(
        "DATA_SIZE_MISMATCH",
        `Los datos no coinciden con la cabecera: quedan ${dataBytes} bytes que no forman registros completos de ${recordBytes} bytes.`,
      );
    }
    numberOfRecords = dataBytes / recordBytes;
    if (!Number.isSafeInteger(numberOfRecords) || numberOfRecords <= 0) {
      fail(
        "DATA_SIZE_MISMATCH",
        `No se pudo derivar la cantidad de registros desde ${dataBytes} bytes de datos.`,
      );
    }
  } else {
    const expectedDataBytes = declaredNumberOfRecords * recordBytes;
    if (dataBytes !== expectedDataBytes) {
      fail(
        "DATA_SIZE_MISMATCH",
        `Los datos no coinciden con la cabecera: se esperaban ${expectedDataBytes} bytes y hay ${dataBytes}.`,
      );
    }
  }

  const annotationSignalIndices = signals
    .filter((signal) => signal.isAnnotation)
    .map((signal) => signal.index);

  return {
    version,
    patientId,
    recordingId,
    startDate,
    startTime,
    headerBytes: expectedHeaderBytes,
    reserved,
    declaredNumberOfRecords,
    numberOfRecords,
    recordDurationSeconds,
    numberOfSignals,
    durationSeconds: numberOfRecords * recordDurationSeconds,
    isEdfPlus,
    edfPlusType,
    signals,
    annotationSignalIndex: annotationSignalIndices[0] ?? null,
    annotationSignalIndices,
  };
}

/** Parsea y valida la cabecera sin decodificar señales ni anotaciones. */
export function parseEdfHeader(input: EdfInput): EdfHeader {
  return parseHeader(toBytes(input));
}

/** Parsea el archivo completo y expone acceso a muestras y anotaciones. */
export function parseEdf(input: EdfInput): EdfFile {
  const bytes = toBytes(input);
  const header = parseHeader(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dataStart = header.headerBytes;
  const recordBytes =
    header.signals.reduce(
      (total, signal) => total + signal.samplesPerRecord,
      0,
    ) * BYTES_PER_SAMPLE;

  function resolveSignal(indexOrLabel: EdfSignalRef): EdfSignalHeader {
    if (typeof indexOrLabel === "object") return indexOrLabel;
    if (typeof indexOrLabel === "number") {
      const signal = header.signals[indexOrLabel];
      if (!Number.isInteger(indexOrLabel) || signal === undefined) {
        throw new RangeError(
          `No existe la señal con índice ${indexOrLabel}. El archivo tiene ${header.signals.length} señales.`,
        );
      }
      return signal;
    }
    const signal = header.signals.find((item) => item.label === indexOrLabel);
    if (signal === undefined) {
      throw new RangeError(`No existe la señal con etiqueta "${indexOrLabel}".`);
    }
    return signal;
  }

  function getSampleCount(indexOrLabel: EdfSignalRef): number {
    return resolveSignal(indexOrLabel).samplesPerRecord * header.numberOfRecords;
  }

  function digitalSampleOffset(
    signal: EdfSignalHeader,
    sampleIndex: number,
  ): number {
    const record = Math.floor(sampleIndex / signal.samplesPerRecord);
    const inRecord = sampleIndex - record * signal.samplesPerRecord;
    return (
      dataStart +
      record * recordBytes +
      signal.byteOffsetInRecord +
      inRecord * BYTES_PER_SAMPLE
    );
  }

  function getDigitalSample(
    indexOrLabel: EdfSignalRef,
    sampleIndex: number,
  ): number {
    const signal = resolveSignal(indexOrLabel);
    if (
      !Number.isSafeInteger(sampleIndex) ||
      sampleIndex < 0 ||
      sampleIndex >= getSampleCount(signal)
    ) {
      throw new RangeError(
        `Índice de muestra ${sampleIndex} fuera de rango para la señal "${signal.label}".`,
      );
    }
    return view.getInt16(digitalSampleOffset(signal, sampleIndex), true);
  }

  function getDigitalSamples(
    indexOrLabel: EdfSignalRef,
    startSample = 0,
    count?: number,
  ): Int16Array {
    const signal = resolveSignal(indexOrLabel);
    const total = getSampleCount(signal);
    const end = count === undefined ? total : startSample + count;

    if (
      !Number.isSafeInteger(startSample) ||
      !Number.isSafeInteger(end) ||
      startSample < 0 ||
      end < startSample ||
      end > total
    ) {
      throw new RangeError(
        `Rango de muestras inválido para la señal "${signal.label}": inicio=${startSample}, fin=${end}, total=${total}.`,
      );
    }

    const result = new Int16Array(end - startSample);
    if (result.length === 0) return result;

    const firstRecord = Math.floor(startSample / signal.samplesPerRecord);
    const lastRecord = Math.floor((end - 1) / signal.samplesPerRecord);
    let output = 0;

    for (let record = firstRecord; record <= lastRecord; record += 1) {
      const recordStart = record * signal.samplesPerRecord;
      const from = Math.max(startSample, recordStart) - recordStart;
      const to = Math.min(end, recordStart + signal.samplesPerRecord) - recordStart;
      let offset =
        dataStart +
        record * recordBytes +
        signal.byteOffsetInRecord +
        from * BYTES_PER_SAMPLE;

      for (let sample = from; sample < to; sample += 1) {
        result[output] = view.getInt16(offset, true);
        output += 1;
        offset += BYTES_PER_SAMPLE;
      }
    }

    return result;
  }

  function toPhysical(indexOrLabel: EdfSignalRef, digitalValue: number): number {
    const signal = resolveSignal(indexOrLabel);
    const slope =
      (signal.physicalMax - signal.physicalMin) /
      (signal.digitalMax - signal.digitalMin);
    return signal.physicalMin + (digitalValue - signal.digitalMin) * slope;
  }

  function getPhysicalSamples(
    indexOrLabel: EdfSignalRef,
    startSample = 0,
    count?: number,
  ): Float64Array {
    const signal = resolveSignal(indexOrLabel);
    const digital = getDigitalSamples(signal, startSample, count);
    const slope =
      (signal.physicalMax - signal.physicalMin) /
      (signal.digitalMax - signal.digitalMin);
    const physical = new Float64Array(digital.length);
    for (let index = 0; index < digital.length; index += 1) {
      physical[index] =
        signal.physicalMin + (digital[index] - signal.digitalMin) * slope;
    }
    return physical;
  }

  function getPhysicalSample(
    indexOrLabel: EdfSignalRef,
    sampleIndex: number,
  ): number {
    return toPhysical(indexOrLabel, getDigitalSample(indexOrLabel, sampleIndex));
  }

  type AnnotationData = {
    annotations: EdfAnnotation[];
    recordOnsets: number[];
  };
  let annotationCache: AnnotationData | null = null;

  function getAnnotationData(): AnnotationData {
    if (annotationCache !== null) return annotationCache;

    const annotations: EdfAnnotation[] = [];
    const recordOnsets: number[] = [];
    const firstAnnotationSignal = header.annotationSignalIndex;

    for (let record = 0; record < header.numberOfRecords; record += 1) {
      let timekeeping: TalEntry | null = null;

      for (const signalIndex of header.annotationSignalIndices) {
        const signal = header.signals[signalIndex];
        const regionOffset =
          dataStart +
          record * recordBytes +
          signal.byteOffsetInRecord;
        const region = new Uint8Array(
          bytes.buffer,
          bytes.byteOffset + regionOffset,
          signal.samplesPerRecord * BYTES_PER_SAMPLE,
        );
        const entries = parseTalRegion(region);

        if (signalIndex === firstAnnotationSignal && entries.length > 0) {
          timekeeping = entries[0];
        }

        for (const entry of entries) {
          for (const text of entry.texts) {
            annotations.push({
              onsetSeconds: entry.onsetSeconds,
              durationSeconds: entry.durationSeconds,
              text,
              recordIndex: record,
              signalIndex,
            });
          }
        }
      }

      recordOnsets.push(
        timekeeping?.onsetSeconds ?? record * header.recordDurationSeconds,
      );
    }

    annotationCache = { annotations, recordOnsets };
    return annotationCache;
  }

  return {
    header,
    getSignal: resolveSignal,
    getSampleCount,
    getDigitalSamples,
    getDigitalSample,
    getPhysicalSamples,
    getPhysicalSample,
    toPhysical,
    getAnnotations: () => [...getAnnotationData().annotations],
    getRecordOnsetsSeconds: () => [...getAnnotationData().recordOnsets],
  };
}
