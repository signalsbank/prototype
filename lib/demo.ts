import type { SignalRecord } from "./catalog";

/**
 * Señal sintética que se muestra en la demo pública. Se puede cambiar con
 * `DEMO_SIGNAL_ID`; si el registro no existe, no está activo o no está
 * sanitizado, la página muestra un estado de error explícito.
 */
export const DEFAULT_DEMO_SIGNAL_ID = "ecg-02";

/**
 * Portal institucional usado cuando no se configura `NEXT_PUBLIC_ADMISSIONS_URL`.
 * El enlace real de admisiones se define por entorno para no fijarlo en el
 * código del prototipo.
 */
export const DEFAULT_ADMISSIONS_URL = "https://www.unvime.edu.ar/ingresantes/";

export function getDemoSignalId(): string {
  return process.env.DEMO_SIGNAL_ID?.trim() || DEFAULT_DEMO_SIGNAL_ID;
}

export function getAdmissionsUrl(): string {
  const configured = process.env.NEXT_PUBLIC_ADMISSIONS_URL?.trim();
  if (!configured) return DEFAULT_ADMISSIONS_URL;

  try {
    const url = new URL(configured);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
  } catch {
    // Una URL inválida no debe romper la página; se usa el portal institucional.
  }

  return DEFAULT_ADMISSIONS_URL;
}

/**
 * Solo se permite mostrar señales activas y sanitizadas en la demo pública.
 */
export function isDemoSignalAvailable(record: SignalRecord): boolean {
  return record.status === "active" && record.sanitized;
}

export function findDemoSignal(
  records: SignalRecord[],
  signalId: string = getDemoSignalId(),
): SignalRecord | null {
  const record = records.find((item) => item.id === signalId);
  if (!record || !isDemoSignalAvailable(record)) return null;
  return record;
}
