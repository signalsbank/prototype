import type { SignalType } from "./catalog";

export const SIGNAL_TYPES: readonly SignalType[] = ["ECG", "EEG", "EMG"];

export const DEFAULT_SIGNAL_NOTES =
  "Señal del repositorio local del prototipo BioSignal.";

export type SignalMetadata = {
  displayName: string;
  signalType: string;
  pathology: string;
  ageGroup: string;
  equipment: string;
  notes: string;
};

export type SignalField = keyof SignalMetadata;

export function isSignalType(value: string): value is SignalType {
  return (SIGNAL_TYPES as readonly string[]).includes(value);
}

export function validateSignalMetadata(
  metadata: SignalMetadata,
  { defaultNotes = DEFAULT_SIGNAL_NOTES }: { defaultNotes?: string } = {},
): {
  fieldErrors: Partial<Record<SignalField, string>>;
  values: SignalMetadata;
} {
  const fieldErrors: Partial<Record<SignalField, string>> = {};

  const displayName = metadata.displayName.trim();
  const pathology = metadata.pathology.trim();
  const ageGroup = metadata.ageGroup.trim();
  const equipment = metadata.equipment.trim();
  const notes = metadata.notes.trim();

  if (!displayName) {
    fieldErrors.displayName = "Ingrese un nombre para la señal.";
  } else if (displayName.length > 120) {
    fieldErrors.displayName = "El nombre no puede superar los 120 caracteres.";
  }

  if (!isSignalType(metadata.signalType)) {
    fieldErrors.signalType = "Seleccione un tipo de señal válido.";
  }

  if (!pathology) {
    fieldErrors.pathology = "Ingrese la patología o el hallazgo principal.";
  } else if (pathology.length > 120) {
    fieldErrors.pathology = "La patología no puede superar los 120 caracteres.";
  }

  if (!ageGroup) {
    fieldErrors.ageGroup = "Ingrese el grupo etario.";
  } else if (ageGroup.length > 80) {
    fieldErrors.ageGroup = "El grupo etario no puede superar los 80 caracteres.";
  }

  if (!equipment) {
    fieldErrors.equipment = "Ingrese el equipamiento utilizado.";
  } else if (equipment.length > 120) {
    fieldErrors.equipment = "El equipamiento no puede superar los 120 caracteres.";
  }

  if (notes.length > 1000) {
    fieldErrors.notes = "Las notas no pueden superar los 1000 caracteres.";
  }

  return {
    fieldErrors,
    values: {
      displayName,
      signalType: metadata.signalType,
      pathology,
      ageGroup,
      equipment,
      notes: notes || defaultNotes,
    },
  };
}
