/**
 * Errores tipados del parser EDF/EDF+.
 *
 * Todos los mensajes están en español para que puedan mostrarse tal cual en
 * la interfaz de ingesta del prototipo.
 */

export type EdfErrorCode =
  | "INVALID_INPUT"
  | "INVALID_MAGIC_BYTES"
  | "TRUNCATED_HEADER"
  | "INVALID_NUMBER"
  | "INVALID_SIGNAL_COUNT"
  | "INVALID_HEADER_SIZE"
  | "INVALID_RECORD_COUNT"
  | "INVALID_RECORD_DURATION"
  | "INVALID_SAMPLES_PER_RECORD"
  | "INVALID_CALIBRATION"
  | "INVALID_EDF_PLUS"
  | "DATA_SIZE_MISMATCH"
  | "SIGNAL_NOT_FOUND"
  | "INVALID_SAMPLE_RANGE";

export class EdfParseError extends Error {
  readonly code: EdfErrorCode;
  readonly offset?: number;

  constructor(code: EdfErrorCode, message: string, offset?: number) {
    super(message);
    this.name = "EdfParseError";
    this.code = code;
    this.offset = offset;
  }
}
