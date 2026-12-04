"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useActionState } from "react";
import {
  deleteSignalAction,
  updateSignalAction,
  type SignalActionState,
} from "@/app/actions/signals";

const initialState: SignalActionState = { status: "idle" };

const SIGNAL_TYPES = ["ECG", "EEG", "EMG"] as const;

export type EditableSignal = {
  id: string;
  displayName: string;
  signalType: string;
  pathology: string;
  ageGroup: string;
  equipment: string;
  notes: string;
  status: "active" | "deleted";
};

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1 text-sm text-red-700">
      {children}
    </p>
  );
}

export function EditSignalForm({ record }: { record: EditableSignal }) {
  const router = useRouter();
  const [updateState, updateAction, updatePending] = useActionState(
    updateSignalAction,
    initialState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteSignalAction,
    initialState,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmCheckboxRef = useRef<HTMLInputElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  const fieldErrors = updateState.status === "error" ? updateState.fieldErrors : undefined;
  const updateMessage = updateState.status === "error" ? updateState.message : null;
  const showDialog = confirmOpen && deleteState.status !== "success";

  useEffect(() => {
    if (updateState.status === "success") router.refresh();
  }, [updateState.status, router]);

  useEffect(() => {
    if (deleteState.status === "success") router.refresh();
  }, [deleteState.status, router]);

  useEffect(() => {
    if (!showDialog) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : deleteTriggerRef.current;
    confirmCheckboxRef.current?.focus();

    function getFocusableElements(): HTMLElement[] {
      const dialog = dialogRef.current;
      if (!dialog) return [];
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || !dialogRef.current?.contains(active))
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [showDialog]);

  return (
    <>
      <form action={updateAction} className="mt-8 space-y-6">
        <input type="hidden" name="id" value={record.id} />

        {updateMessage ? (
          <p
            role="alert"
            aria-live="assertive"
            className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {updateMessage}
          </p>
        ) : null}

        {updateState.status === "success" ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-md border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand-dark"
          >
            {updateState.message}
          </p>
        ) : null}

        <section
          aria-labelledby="metadatos-edicion"
          className="rounded-lg border border-line bg-surface p-6"
        >
          <h2 id="metadatos-edicion" className="text-xl font-semibold tracking-tight">
            Metadatos académicos
          </h2>
          <p className="mt-1 text-sm text-muted">
            Los cambios se guardan en <code className="font-mono text-xs">data/catalog.json</code>{" "}
            y quedan registrados en la auditoría.
          </p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="displayName" className="block text-sm font-semibold">
                Nombre visible
              </label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                required
                maxLength={120}
                defaultValue={record.displayName}
                aria-invalid={Boolean(fieldErrors?.displayName)}
                aria-describedby={
                  fieldErrors?.displayName ? "displayName-error" : undefined
                }
                className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
              />
              <FieldError id="displayName-error">
                {fieldErrors?.displayName}
              </FieldError>
            </div>

            <div>
              <label htmlFor="signalType" className="block text-sm font-semibold">
                Tipo de señal
              </label>
              <select
                id="signalType"
                name="signalType"
                required
                defaultValue={record.signalType}
                aria-invalid={Boolean(fieldErrors?.signalType)}
                aria-describedby={
                  fieldErrors?.signalType ? "signalType-error" : undefined
                }
                className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
              >
                {SIGNAL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <FieldError id="signalType-error">
                {fieldErrors?.signalType}
              </FieldError>
            </div>

            <div>
              <label htmlFor="pathology" className="block text-sm font-semibold">
                Patología o hallazgo
              </label>
              <input
                id="pathology"
                name="pathology"
                type="text"
                required
                maxLength={120}
                defaultValue={record.pathology}
                aria-invalid={Boolean(fieldErrors?.pathology)}
                aria-describedby={
                  fieldErrors?.pathology ? "pathology-error" : undefined
                }
                className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
              />
              <FieldError id="pathology-error">{fieldErrors?.pathology}</FieldError>
            </div>

            <div>
              <label htmlFor="ageGroup" className="block text-sm font-semibold">
                Grupo etario
              </label>
              <input
                id="ageGroup"
                name="ageGroup"
                type="text"
                required
                maxLength={80}
                defaultValue={record.ageGroup}
                aria-invalid={Boolean(fieldErrors?.ageGroup)}
                aria-describedby={
                  fieldErrors?.ageGroup ? "ageGroup-error" : undefined
                }
                className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
              />
              <FieldError id="ageGroup-error">{fieldErrors?.ageGroup}</FieldError>
            </div>

            <div>
              <label htmlFor="equipment" className="block text-sm font-semibold">
                Equipamiento
              </label>
              <input
                id="equipment"
                name="equipment"
                type="text"
                required
                maxLength={120}
                defaultValue={record.equipment}
                aria-invalid={Boolean(fieldErrors?.equipment)}
                aria-describedby={
                  fieldErrors?.equipment ? "equipment-error" : undefined
                }
                className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
              />
              <FieldError id="equipment-error">
                {fieldErrors?.equipment}
              </FieldError>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="notes" className="block text-sm font-semibold">
                Notas
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={4}
                maxLength={1000}
                defaultValue={record.notes}
                aria-invalid={Boolean(fieldErrors?.notes)}
                aria-describedby={fieldErrors?.notes ? "notes-error" : "notes-help"}
                className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
              />
              <p id="notes-help" className="mt-1 text-sm text-muted">
                Opcional. Si se deja vacío se guarda una descripción genérica.
              </p>
              <FieldError id="notes-error">{fieldErrors?.notes}</FieldError>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={updatePending}
            className="rounded-md bg-brand px-5 py-2.5 font-semibold text-surface transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {updatePending ? "Guardando…" : "Guardar cambios"}
          </button>
          <Link
            href={`/signals/${record.id}`}
            className="rounded-md border border-line px-5 py-2.5 font-semibold transition hover:bg-surface-alt"
          >
            Ver ficha pública
          </Link>
        </div>
      </form>

      {record.status === "active" ? (
        <section
          aria-labelledby="baja-logica"
          className="mt-8 rounded-lg border border-red-300 bg-red-50 p-6"
        >
          <h2 id="baja-logica" className="text-xl font-semibold tracking-tight text-red-900">
            Baja lógica
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-red-900">
            La señal deja de aparecer en el catálogo público y en la ficha. El
            archivo EDF y la entrada del catálogo se conservan para poder
            restaurarla desde la papelera del Administrador.
          </p>
          <button
            ref={deleteTriggerRef}
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="mt-4 rounded-md border border-red-400 bg-surface px-4 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-100"
          >
            Dar de baja esta señal…
          </button>
          {deleteState.status === "error" ? (
            <p role="alert" className="mt-3 text-sm text-red-800">
              {deleteState.message}
            </p>
          ) : null}
        </section>
      ) : (
        <section className="mt-8 rounded-lg border border-amber-300 bg-amber-50 p-6">
          <h2 className="text-xl font-semibold tracking-tight text-amber-900">
            Señal en la papelera
          </h2>
          <p className="mt-2 text-sm leading-6 text-amber-900">
            Esta señal está dada de baja. Se puede restaurar desde la gestión de
            señales del Administrador.
          </p>
          <Link
            href="/admin/signals"
            className="mt-4 inline-block rounded-md border border-amber-400 bg-surface px-4 py-2 text-sm font-semibold text-amber-900 transition hover:bg-amber-100"
          >
            Ir a la papelera
          </Link>
        </section>
      )}

      {showDialog ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            className="w-full max-w-lg rounded-lg border border-line bg-surface p-6 shadow-xl"
          >
            <h2 id={titleId} className="text-xl font-semibold tracking-tight">
              Confirmar baja lógica
            </h2>
            <p id={descriptionId} className="mt-3 text-sm leading-6 text-muted">
              «{record.displayName}» dejará de mostrarse en el catálogo público,
              la ficha y la demo. El archivo no se elimina y podrá restaurarse
              desde la papelera.
            </p>

            <form action={deleteAction} className="mt-5">
              <input type="hidden" name="id" value={record.id} />
              <label className="flex items-start gap-3 text-sm leading-6">
                <input
                  ref={confirmCheckboxRef}
                  type="checkbox"
                  name="confirm"
                  required
                  className="mt-1 h-4 w-4 rounded border-line"
                />
                <span>
                  Confirmo que quiero dar de baja esta señal y que entiendo que
                  se ocultará del catálogo público.
                </span>
              </label>

              {deleteState.status === "error" ? (
                <p role="alert" className="mt-3 text-sm text-red-800">
                  {deleteState.message}
                </p>
              ) : null}

              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={deletePending}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deletePending ? "Dando de baja…" : "Confirmar baja"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
