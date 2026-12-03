/** Constructor mínimo de archivos EDF/EDF+ para las pruebas unitarias. */

export type FixtureSignal = {
  label: string;
  samplesPerRecord: number;
  dimension?: string;
  transducer?: string;
  physicalMin?: number;
  physicalMax?: number;
  digitalMin?: number;
  digitalMax?: number;
  prefilter?: string;
};

export type FixtureOptions = {
  signals: FixtureSignal[];
  records: number;
  /** Valores digitales por señal (number[]) o bytes crudos (Uint8Array) para TAL. */
  channels: Array<number[] | Uint8Array>;
  recordDurationSeconds?: number;
  version?: string;
  reserved?: string;
  declaredRecords?: number;
  patientId?: string;
  recordingId?: string;
  startDate?: string;
  startTime?: string;
  headerBytesOverride?: number;
};

const HEADER_BYTES = 256;
const ANNOTATION_LABEL = "EDF Annotations";

const textEncoder = new TextEncoder();

function setField(
  buffer: Buffer,
  offset: number,
  length: number,
  value: string,
): void {
  if (value.length > length) {
    throw new Error(`El valor "${value}" no cabe en ${length} bytes.`);
  }
  buffer.fill(0x20, offset, offset + length);
  buffer.write(value, offset, length, "ascii");
}

function setNumber(
  buffer: Buffer,
  offset: number,
  length: number,
  value: number,
): void {
  setField(buffer, offset, length, String(value));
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

  let offset = HEADER_BYTES;
  for (const [key, width] of Object.entries(widths)) {
    if (key === column) break;
    offset += width * signalCount;
  }
  return offset + signalIndex * widths[column];
}

/** Construye un TAL: Onset [0x15 Duration] 0x14 *(Texto 0x14) 0x00. */
export function tal(
  onset: string,
  texts: string[] = [],
  duration?: string,
): Uint8Array {
  const stamp = duration === undefined ? onset : `${onset}\x15${duration}`;
  const content = `${stamp}\x14${texts.join("\x14")}\x14`;
  return textEncoder.encode(`${content}\0`);
}

/** Concatena TALs y rellena con 0x00 hasta completar la región del registro. */
export function talRegion(tals: Uint8Array[], samplesPerRecord: number): Uint8Array {
  const size = samplesPerRecord * 2;
  const region = new Uint8Array(size);
  let offset = 0;
  for (const entry of tals) {
    if (offset + entry.length > size) {
      throw new Error("Los TALs no caben en la región de anotaciones.");
    }
    region.set(entry, offset);
    offset += entry.length;
  }
  return region;
}

export function setAsciiField(
  buffer: Buffer,
  offset: number,
  length: number,
  value: string,
): void {
  setField(buffer, offset, length, value);
}

export function buildEdfFixture(options: FixtureOptions): Buffer {
  const signalCount = options.signals.length;
  if (signalCount === 0) throw new Error("El fixture necesita al menos una señal.");
  if (options.channels.length !== signalCount) {
    throw new Error("Debe haber un canal de datos por señal.");
  }

  const records = options.records;
  const recordDuration = options.recordDurationSeconds ?? 1;
  const headerSize = HEADER_BYTES + HEADER_BYTES * signalCount;
  const recordBytes =
    options.signals.reduce(
      (total, signal) => total + signal.samplesPerRecord,
      0,
    ) * 2;
  const buffer = Buffer.alloc(headerSize + records * recordBytes, 0x20);

  setField(buffer, 0, 8, options.version ?? "0");
  setField(buffer, 8, 80, options.patientId ?? "X");
  setField(buffer, 88, 80, options.recordingId ?? "Synthetic fixture");
  setField(buffer, 168, 8, options.startDate ?? "01.01.26");
  setField(buffer, 176, 8, options.startTime ?? "00.00.00");
  setNumber(
    buffer,
    184,
    8,
    options.headerBytesOverride ?? headerSize,
  );
  setField(buffer, 192, 44, options.reserved ?? "");
  setNumber(buffer, 236, 8, options.declaredRecords ?? records);
  setNumber(buffer, 244, 8, recordDuration);
  setNumber(buffer, 252, 4, signalCount);

  options.signals.forEach((signal, index) => {
    const annotation = signal.label === ANNOTATION_LABEL;
    setField(
      buffer,
      columnOffset("label", signalCount, index),
      16,
      signal.label,
    );
    setField(
      buffer,
      columnOffset("transducer", signalCount, index),
      80,
      signal.transducer ?? (annotation ? "" : "Synthetic"),
    );
    setField(
      buffer,
      columnOffset("dimension", signalCount, index),
      8,
      signal.dimension ?? (annotation ? "" : "uV"),
    );
    setNumber(
      buffer,
      columnOffset("physicalMin", signalCount, index),
      8,
      signal.physicalMin ?? -1000,
    );
    setNumber(
      buffer,
      columnOffset("physicalMax", signalCount, index),
      8,
      signal.physicalMax ?? 1000,
    );
    setNumber(
      buffer,
      columnOffset("digitalMin", signalCount, index),
      8,
      signal.digitalMin ?? -32768,
    );
    setNumber(
      buffer,
      columnOffset("digitalMax", signalCount, index),
      8,
      signal.digitalMax ?? 32767,
    );
    setField(
      buffer,
      columnOffset("prefilter", signalCount, index),
      80,
      signal.prefilter ?? (annotation ? "" : "None"),
    );
    setNumber(
      buffer,
      columnOffset("samplesPerRecord", signalCount, index),
      8,
      signal.samplesPerRecord,
    );
  });

  let dataOffset = headerSize;
  for (let record = 0; record < records; record += 1) {
    options.channels.forEach((channel, signalIndex) => {
      const signal = options.signals[signalIndex];
      const bytesPerRecord = signal.samplesPerRecord * 2;

      if (channel instanceof Uint8Array) {
        const start = record * bytesPerRecord;
        const end = start + bytesPerRecord;
        if (channel.length < end) {
          throw new Error(
            `Faltan bytes en el canal ${signalIndex} para el registro ${record}.`,
          );
        }
        Buffer.from(channel.subarray(start, end)).copy(buffer, dataOffset);
        dataOffset += bytesPerRecord;
        return;
      }

      for (let sample = 0; sample < signal.samplesPerRecord; sample += 1) {
        const value = channel[record * signal.samplesPerRecord + sample];
        if (value === undefined) {
          throw new Error(
            `Faltan muestras en el canal ${signalIndex} para el registro ${record}.`,
          );
        }
        buffer.writeInt16LE(value, dataOffset);
        dataOffset += 2;
      }
    });
  }

  return buffer;
}
