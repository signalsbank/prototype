import { recordAuditEvent } from "./audit";
import {
  readCatalog,
  writeCatalog,
  type SignalRecord,
  type SignalStatus,
  type SignalType,
} from "./catalog";
import {
  validateSignalMetadata,
  type SignalField,
  type SignalMetadata,
} from "./signal-metadata";

export type SignalMutationResult =
  | { ok: true; record: SignalRecord; changedFields: string[] }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<SignalField, string>>;
    };

const FIELD_LABELS: Record<SignalField, string> = {
  displayName: "nombre",
  signalType: "tipo",
  pathology: "patología",
  ageGroup: "grupo etario",
  equipment: "equipamiento",
  notes: "notas",
};

const METADATA_FIELDS = Object.keys(FIELD_LABELS) as SignalField[];

function failed(
  actor: string,
  action: string,
  target: string,
  message: string,
  detail: string,
  fieldErrors?: Partial<Record<SignalField, string>>,
): Promise<SignalMutationResult> {
  return recordAuditEvent({
    actor,
    action,
    target,
    result: "failure",
    detail,
  }).then(() => ({
    ok: false as const,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  }));
}

async function findRecord(id: string): Promise<{
  records: SignalRecord[];
  index: number;
  record: SignalRecord;
} | null> {
  const records = await readCatalog();
  const index = records.findIndex((item) => item.id === id);
  if (index === -1) return null;
  return { records, index, record: records[index] };
}

export async function updateSignalMetadata({
  id,
  metadata,
  actor,
  now = new Date(),
}: {
  id: string;
  metadata: SignalMetadata;
  actor: string;
  now?: Date;
}): Promise<SignalMutationResult> {
  const found = await findRecord(id);
  if (!found) {
    return failed(
      actor,
      "signal.update",
      id,
      "La señal indicada no existe en el catálogo.",
      "señal inexistente",
    );
  }

  const { fieldErrors, values } = validateSignalMetadata(metadata);
  if (Object.keys(fieldErrors).length > 0) {
    return failed(
      actor,
      "signal.update",
      id,
      "Revise los campos marcados para guardar los cambios.",
      "metadatos inválidos",
      fieldErrors,
    );
  }

  const changedFields = METADATA_FIELDS.filter(
    (field) => found.record[field] !== values[field],
  );

  if (changedFields.length === 0) {
    return { ok: true, record: found.record, changedFields };
  }

  const updated: SignalRecord = {
    ...found.record,
    ...values,
    signalType: values.signalType as SignalType,
    updatedAt: now.toISOString(),
  };

  const records = [...found.records];
  records[found.index] = updated;

  try {
    await writeCatalog(records);
  } catch (error) {
    console.error("No se pudo actualizar el catálogo:", error);
    return failed(
      actor,
      "signal.update",
      id,
      "No se pudieron guardar los cambios en el catálogo. Intente nuevamente.",
      "error de escritura",
    );
  }

  await recordAuditEvent({
    actor,
    action: "signal.update",
    target: id,
    result: "success",
    detail: `campos: ${changedFields.map((field) => FIELD_LABELS[field]).join(", ")}`,
  });

  return { ok: true, record: updated, changedFields };
}

export async function deleteSignal({
  id,
  actor,
  confirmed,
  now = new Date(),
}: {
  id: string;
  actor: string;
  confirmed: boolean;
  now?: Date;
}): Promise<SignalMutationResult> {
  if (!confirmed) {
    return failed(
      actor,
      "signal.delete",
      id,
      "Debe confirmar la baja lógica de la señal.",
      "confirmación incompleta",
    );
  }

  const found = await findRecord(id);
  if (!found) {
    return failed(
      actor,
      "signal.delete",
      id,
      "La señal indicada no existe en el catálogo.",
      "señal inexistente",
    );
  }

  if (found.record.status === "deleted") {
    return failed(
      actor,
      "signal.delete",
      id,
      "La señal ya está dada de baja.",
      "estado ya eliminado",
    );
  }

  return changeStatus({
    actor,
    action: "signal.delete",
    found,
    id,
    status: "deleted",
    now,
    detail: `baja lógica de «${found.record.displayName}»`,
  });
}

export async function restoreSignal({
  id,
  actor,
  now = new Date(),
}: {
  id: string;
  actor: string;
  now?: Date;
}): Promise<SignalMutationResult> {
  const found = await findRecord(id);
  if (!found) {
    return failed(
      actor,
      "signal.restore",
      id,
      "La señal indicada no existe en el catálogo.",
      "señal inexistente",
    );
  }

  if (found.record.status === "active") {
    return failed(
      actor,
      "signal.restore",
      id,
      "La señal ya está activa.",
      "estado ya activo",
    );
  }

  return changeStatus({
    actor,
    action: "signal.restore",
    found,
    id,
    status: "active",
    now,
    detail: `restauración de «${found.record.displayName}»`,
  });
}

async function changeStatus({
  actor,
  action,
  found,
  id,
  status,
  now,
  detail,
}: {
  actor: string;
  action: string;
  found: { records: SignalRecord[]; index: number; record: SignalRecord };
  id: string;
  status: SignalStatus;
  now: Date;
  detail: string;
}): Promise<SignalMutationResult> {
  const updated: SignalRecord = {
    ...found.record,
    status,
    updatedAt: now.toISOString(),
  };

  const records = [...found.records];
  records[found.index] = updated;

  try {
    await writeCatalog(records);
  } catch (error) {
    console.error("No se pudo actualizar el estado de la señal:", error);
    return failed(
      actor,
      action,
      id,
      "No se pudo actualizar el catálogo. Intente nuevamente.",
      "error de escritura",
    );
  }

  await recordAuditEvent({
    actor,
    action,
    target: id,
    result: "success",
    detail,
  });

  return { ok: true, record: updated, changedFields: ["status"] };
}
