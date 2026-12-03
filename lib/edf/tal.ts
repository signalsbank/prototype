/**
 * Parser interno de TAL (Time-stamped Annotations Lists) de EDF+.
 *
 * La región de un canal "EDF Annotations" contiene una sucesión de TALs
 * terminados en 0x00 y rellenada con 0x00 hasta completar las muestras del
 * registro. Un TAL malformado se descarta; no invalida el resto del archivo.
 */

export type TalEntry = {
  /** Segundos desde la fecha/hora de inicio declarada en la cabecera. */
  onsetSeconds: number;
  /** Duración en segundos, o null cuando el TAL no la especifica. */
  durationSeconds: number | null;
  /** Textos no vacíos del TAL (un TAL puede tener varios). */
  texts: string[];
};

const TAL_SEPARATOR = 0x14;
const DURATION_SEPARATOR = 0x15;
const TAL_TERMINATOR = 0x00;
const SPACE = 0x20;
const PLUS = 0x2b;
const MINUS = 0x2d;

const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
const latin1Decoder = new TextDecoder("latin1");

function indexOfByte(
  bytes: Uint8Array,
  value: number,
  from: number,
): number {
  for (let index = from; index < bytes.length; index += 1) {
    if (bytes[index] === value) return index;
  }
  return -1;
}

function decodeText(bytes: Uint8Array): string {
  try {
    return utf8Decoder.decode(bytes);
  } catch {
    // Algunos grabadores escriben latin1 en lugar de UTF-8.
    return latin1Decoder.decode(bytes);
  }
}

function asAscii(bytes: Uint8Array): string {
  let result = "";
  for (const byte of bytes) result += String.fromCharCode(byte);
  return result;
}

function parseDecimal(bytes: Uint8Array, signed: boolean): number | null {
  let value = asAscii(bytes);
  if (signed) {
    if (value[0] !== "+" && value[0] !== "-") return null;
    value = value.slice(1);
  }
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseTal(tal: Uint8Array): TalEntry | null {
  const timingEnd = indexOfByte(tal, TAL_SEPARATOR, 0);
  if (timingEnd < 0) return null;

  const timing = tal.subarray(0, timingEnd);
  const durationSeparator = indexOfByte(timing, DURATION_SEPARATOR, 0);
  let onsetBytes: Uint8Array;
  let durationBytes: Uint8Array | null = null;

  if (durationSeparator >= 0) {
    if (
      indexOfByte(timing, DURATION_SEPARATOR, durationSeparator + 1) >= 0
    ) {
      return null;
    }
    onsetBytes = timing.subarray(0, durationSeparator);
    durationBytes = timing.subarray(durationSeparator + 1);
  } else {
    onsetBytes = timing;
  }

  const onsetSeconds = parseDecimal(onsetBytes, true);
  if (onsetSeconds === null) return null;

  let durationSeconds: number | null = null;
  if (durationBytes !== null) {
    durationSeconds = parseDecimal(durationBytes, false);
    if (durationSeconds === null) return null;
  }

  const texts: string[] = [];
  let start = timingEnd + 1;
  while (start <= tal.length) {
    const next = indexOfByte(tal, TAL_SEPARATOR, start);
    const end = next < 0 ? tal.length : next;
    const text = decodeText(tal.subarray(start, end));
    if (text.length > 0) texts.push(text);
    if (next < 0) break;
    start = next + 1;
  }

  return { onsetSeconds, durationSeconds, texts };
}

export function parseTalRegion(bytes: Uint8Array): TalEntry[] {
  const entries: TalEntry[] = [];
  let index = 0;

  while (index < bytes.length) {
    while (
      index < bytes.length &&
      (bytes[index] === TAL_TERMINATOR || bytes[index] === SPACE)
    ) {
      index += 1;
    }
    if (index >= bytes.length) break;

    const terminator = indexOfByte(bytes, TAL_TERMINATOR, index);
    if (terminator < 0) break;

    if (bytes[index] === PLUS || bytes[index] === MINUS) {
      const entry = parseTal(bytes.subarray(index, terminator));
      if (entry !== null) entries.push(entry);
    }

    index = terminator + 1;
  }

  return entries;
}
