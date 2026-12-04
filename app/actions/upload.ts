"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  ingestUploadedFile,
  type IngestField,
  type IngestMetadata,
  type UploadSource,
} from "@/lib/ingest";

export type UploadResultSummary = {
  id: string;
  filename: string;
  displayName: string;
  signalType: string;
  channels: number;
  channelLabels: string[];
  sampleRate: number;
  durationSeconds: number;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  sanitizedFields: string[];
  annotationsRemoved: number;
};

export type UploadActionState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Partial<Record<IngestField, string>>;
    }
  | { status: "success"; result: UploadResultSummary };

function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function isUploadSource(value: FormDataEntryValue | null): value is File {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<File>;
  return (
    typeof candidate.name === "string" &&
    typeof candidate.size === "number" &&
    typeof candidate.arrayBuffer === "function"
  );
}

export async function uploadEdfAction(
  _previousState: UploadActionState,
  formData: FormData,
): Promise<UploadActionState> {
  const session = await requireAdmin();
  const file = formData.get("file");

  if (!isUploadSource(file)) {
    return {
      status: "error",
      message: "Seleccione un archivo EDF/EDF+ para cargar.",
    };
  }

  const metadata: IngestMetadata = {
    displayName: textField(formData, "displayName"),
    signalType: textField(formData, "signalType"),
    pathology: textField(formData, "pathology"),
    ageGroup: textField(formData, "ageGroup"),
    equipment: textField(formData, "equipment"),
    notes: textField(formData, "notes"),
  };

  const result = await ingestUploadedFile({
    file: file as UploadSource,
    metadata,
    actor: session.username,
    confirmed: formData.get("confirm") === "on",
  });

  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
    };
  }

  revalidatePath("/catalog");
  revalidatePath(`/signals/${result.record.id}`);
  revalidatePath("/admin");

  return {
    status: "success",
    result: {
      id: result.record.id,
      filename: result.record.filename,
      displayName: result.record.displayName,
      signalType: result.record.signalType,
      channels: result.record.channels,
      channelLabels: result.channelLabels,
      sampleRate: result.record.sampleRate,
      durationSeconds: result.record.durationSeconds,
      sizeBytes: result.record.sizeBytes,
      sha256: result.record.sha256,
      createdAt: result.record.createdAt,
      sanitizedFields: result.report.sanitizedFields,
      annotationsRemoved: result.report.annotationsRemoved,
    },
  };
}
