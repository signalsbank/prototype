"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  deleteSignal,
  restoreSignal,
  updateSignalMetadata,
} from "@/lib/admin-signals";
import type { SignalField, SignalMetadata } from "@/lib/signal-metadata";

export type SignalActionState =
  | { status: "idle" }
  | {
      status: "success";
      id: string;
      message: string;
      changedFields: string[];
    }
  | {
      status: "error";
      message: string;
      fieldErrors?: Partial<Record<SignalField, string>>;
    };

function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function revalidateSignal(id: string): void {
  revalidatePath("/catalog");
  revalidatePath(`/signals/${id}`);
  revalidatePath(`/admin/signals/${id}/edit`);
  revalidatePath("/admin/signals");
  revalidatePath("/admin");
}

export async function updateSignalAction(
  _previousState: SignalActionState,
  formData: FormData,
): Promise<SignalActionState> {
  const session = await requireAdmin();
  const id = textField(formData, "id").trim();

  if (!id) {
    return { status: "error", message: "No se indicó la señal a editar." };
  }

  const metadata: SignalMetadata = {
    displayName: textField(formData, "displayName"),
    signalType: textField(formData, "signalType"),
    pathology: textField(formData, "pathology"),
    ageGroup: textField(formData, "ageGroup"),
    equipment: textField(formData, "equipment"),
    notes: textField(formData, "notes"),
  };

  const result = await updateSignalMetadata({
    id,
    metadata,
    actor: session.username,
  });

  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
    };
  }

  revalidateSignal(result.record.id);

  return {
    status: "success",
    id: result.record.id,
    message:
      result.changedFields.length > 0
        ? "Los metadatos se guardaron correctamente."
        : "No había cambios para guardar.",
    changedFields: result.changedFields,
  };
}

export async function deleteSignalAction(
  _previousState: SignalActionState,
  formData: FormData,
): Promise<SignalActionState> {
  const session = await requireAdmin();
  const id = textField(formData, "id").trim();

  if (!id) {
    return { status: "error", message: "No se indicó la señal a dar de baja." };
  }

  const result = await deleteSignal({
    id,
    actor: session.username,
    confirmed: formData.get("confirm") === "on",
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidateSignal(result.record.id);

  return {
    status: "success",
    id: result.record.id,
    message: "La señal quedó en la papelera y ya no se muestra públicamente.",
    changedFields: result.changedFields,
  };
}

export async function restoreSignalAction(
  _previousState: SignalActionState,
  formData: FormData,
): Promise<SignalActionState> {
  const session = await requireAdmin();
  const id = textField(formData, "id").trim();

  if (!id) {
    return { status: "error", message: "No se indicó la señal a restaurar." };
  }

  const result = await restoreSignal({ id, actor: session.username });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidateSignal(result.record.id);

  return {
    status: "success",
    id: result.record.id,
    message: "La señal volvió al catálogo activo.",
    changedFields: result.changedFields,
  };
}
