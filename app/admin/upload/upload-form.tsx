"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { useActionState } from "react";
import {
  uploadEdfAction,
  type UploadActionState,
  type UploadResultSummary,
} from "@/app/actions/upload";

const initialState: UploadActionState = { status: "idle" };

const numberFormatter = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 2,
});
const bytesFormatter = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});
const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${bytesFormatter.format(bytes / 1024)} KB`;
  }
  return `${bytesFormatter.format(bytes / (1024 * 1024))} MB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateFormatter.format(date) : value;
}

function formatMb(maxBytes: number): string {
  const value = maxBytes / (1024 * 1024);
  if (Number.isInteger(value)) return String(value);
  if (value >= 1) return value.toFixed(1);
  return value.toFixed(3).replace(/\.?0+$/, "") || "0";
}

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1 text-sm text-red-700">
      {children}
    </p>
  );
}

function UploadResultView({ result }: { result: UploadResultSummary }) {
  return (
    <section aria-labelledby="resultado" className="mt-8">
      <div className="rounded-lg border border-brand/30 bg-brand-soft p-6">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Carga completada
        </p>
        <h2 id="resultado" className="mt-3 text-2xl font-semibold tracking-tight">
          {result.displayName}
        </h2>
        <p className="mt-2 leading-7 text-muted">
          El archivo fue validado, sanitizado y agregado al catálogo con estado
          activo. La operación quedó registrada en{" "}
          <code className="font-mono text-xs">data/audit.log.json</code>.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-labelledby="resumen"
          className="rounded-lg border border-line bg-surface p-6"
        >
          <h3 id="resumen" className="text-xl font-semibold tracking-tight">
            Resumen del archivo
          </h3>
          <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Tipo
              </dt>
              <dd className="mt-1 text-sm">{result.signalType}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Canales
              </dt>
              <dd className="mt-1 text-sm">
                {result.channels}{" "}
                {result.channels === 1 ? "canal" : "canales"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Duración
              </dt>
              <dd className="mt-1 text-sm">
                {numberFormatter.format(result.durationSeconds)} s
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Frecuencia
              </dt>
              <dd className="mt-1 text-sm">
                {numberFormatter.format(result.sampleRate)} Hz
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Tamaño sanitizado
              </dt>
              <dd className="mt-1 text-sm">{formatBytes(result.sizeBytes)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Fecha de alta
              </dt>
              <dd className="mt-1 text-sm">
                <time dateTime={result.createdAt}>
                  {formatDate(result.createdAt)}
                </time>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Canales detectados
              </dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {result.channelLabels.length > 0 ? (
                  result.channelLabels.map((label, index) => (
                    <span
                      key={`${label}-${index}`}
                      className="rounded bg-surface-alt px-2 py-1 text-xs font-semibold text-ink"
                    >
                      {label}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-muted">
                    La cabecera no declara canales de señal.
                  </span>
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Archivo guardado
              </dt>
              <dd className="mt-1 break-all font-mono text-xs">
                {result.filename}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Hash SHA-256
              </dt>
              <dd className="mt-1 break-all rounded border border-line bg-surface-alt px-3 py-2 font-mono text-xs">
                {result.sha256}
              </dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-4">
          <section
            aria-labelledby="campos-sanitizados"
            className="rounded-lg border border-line bg-surface p-6"
          >
            <h3
              id="campos-sanitizados"
              className="text-xl font-semibold tracking-tight"
            >
              Campos sanitizados
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-muted">
              {result.sanitizedFields.map((field) => (
                <li key={field} className="flex gap-2">
                  <span aria-hidden="true" className="text-brand-dark">
                    ✓
                  </span>
                  <span>{field}</span>
                </li>
              ))}
              <li className="flex gap-2">
                <span aria-hidden="true" className="text-brand-dark">
                  ✓
                </span>
                <span>
                  Anotaciones TAL de texto:{" "}
                  <span className="font-semibold text-ink">
                    {result.annotationsRemoved}
                  </span>{" "}
                  eliminadas
                </span>
              </li>
            </ul>

            <p className="mt-5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
              Sanitización de prototipo: no es un proceso certificado de
              anonimización. No utilice datos personales reales.
            </p>
          </section>

          <div className="flex flex-col gap-3">
            <Link
              href={`/signals/${result.id}`}
              className="rounded-md bg-brand px-4 py-2 text-center text-sm font-semibold text-surface transition hover:bg-brand-dark"
            >
              Ver ficha de la señal
            </Link>
            <Link
              href="/catalog"
              className="rounded-md border border-line px-4 py-2 text-center text-sm font-semibold transition hover:bg-surface-alt"
            >
              Ir al catálogo
            </Link>
            <a
              href="/admin/upload"
              className="rounded-md border border-line px-4 py-2 text-center text-sm font-semibold transition hover:bg-surface-alt"
            >
              Cargar otra señal
            </a>
          </div>
        </aside>
      </div>
    </section>
  );
}

export function UploadForm({ maxBytes }: { maxBytes: number }) {
  const [state, formAction, pending] = useActionState(
    uploadEdfAction,
    initialState,
  );
  const [clientError, setClientError] = useState<string | null>(null);

  if (state.status === "success") {
    return <UploadResultView result={state.result} />;
  }

  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;
  const actionMessage = state.status === "error" ? state.message : null;
  const visibleError = clientError ?? actionMessage;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setClientError(null);
      return;
    }

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".edf") && !lower.endsWith(".edf+")) {
      setClientError("El archivo debe tener extensión .edf o .edf+.");
      event.target.value = "";
      return;
    }

    if (file.size > maxBytes) {
      setClientError(
        `El archivo supera el límite de ${formatMb(maxBytes)} MB.`,
      );
      event.target.value = "";
      return;
    }

    setClientError(null);
  }

  return (
    <form action={formAction} className="mt-8 space-y-6">
      {visibleError ? (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {visibleError}
        </p>
      ) : null}

      <section
        aria-labelledby="archivo"
        className="rounded-lg border border-line bg-surface p-6"
      >
        <h2 id="archivo" className="text-xl font-semibold tracking-tight">
          Archivo EDF/EDF+
        </h2>
        <div className="mt-4">
          <label htmlFor="file" className="block text-sm font-semibold">
            Seleccione el archivo
          </label>
          <input
            id="file"
            name="file"
            type="file"
            required
            accept=".edf,.edf+"
            onChange={handleFileChange}
            aria-describedby="file-help"
            className="mt-2 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-dark"
          />
          <p id="file-help" className="mt-2 text-sm leading-6 text-muted">
            Se aceptan archivos .edf y .edf+. Tamaño máximo: {formatMb(maxBytes)}{" "}
            MB. El archivo se valida antes de escribir cualquier dato en el
            repositorio.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="metadatos"
        className="rounded-lg border border-line bg-surface p-6"
      >
        <h2 id="metadatos" className="text-xl font-semibold tracking-tight">
          Metadatos académicos iniciales
        </h2>
        <p className="mt-1 text-sm text-muted">
          Estos datos son independientes de la cabecera del archivo y se
          guardan en el catálogo local.
        </p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="displayName" className="block text-sm font-semibold">
              Nombre de la señal
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              required
              maxLength={120}
              placeholder="ECG 12 derivaciones — Ritmo sinusal normal"
              aria-invalid={Boolean(fieldErrors?.displayName)}
              aria-describedby={
                fieldErrors?.displayName ? "displayName-error" : undefined
              }
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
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
              defaultValue=""
              aria-invalid={Boolean(fieldErrors?.signalType)}
              aria-describedby={
                fieldErrors?.signalType ? "signalType-error" : undefined
              }
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            >
              <option value="" disabled>
                Seleccione un tipo
              </option>
              <option value="ECG">ECG</option>
              <option value="EEG">EEG</option>
              <option value="EMG">EMG</option>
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
              aria-invalid={Boolean(fieldErrors?.pathology)}
              aria-describedby={
                fieldErrors?.pathology ? "pathology-error" : undefined
              }
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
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
              aria-invalid={Boolean(fieldErrors?.ageGroup)}
              aria-describedby={
                fieldErrors?.ageGroup ? "ageGroup-error" : undefined
              }
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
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
              aria-invalid={Boolean(fieldErrors?.equipment)}
              aria-describedby={
                fieldErrors?.equipment ? "equipment-error" : undefined
              }
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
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
              aria-invalid={Boolean(fieldErrors?.notes)}
              aria-describedby={fieldErrors?.notes ? "notes-error" : "notes-help"}
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <p id="notes-help" className="mt-1 text-sm text-muted">
              Opcional. Se completa con una descripción de la ingesta si se deja
              vacío.
            </p>
            <FieldError id="notes-error">{fieldErrors?.notes}</FieldError>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="confirmacion"
        className="rounded-lg border border-line bg-surface-alt p-6"
      >
        <h2 id="confirmacion" className="text-xl font-semibold tracking-tight">
          Confirmación
        </h2>
        <label className="mt-4 flex items-start gap-3 text-sm leading-6">
          <input
            type="checkbox"
            name="confirm"
            required
            aria-invalid={Boolean(fieldErrors?.confirm)}
            aria-describedby={fieldErrors?.confirm ? "confirm-error" : undefined}
            className="mt-1 h-4 w-4 rounded border-line"
          />
          <span>
            Confirmo que revisé los metadatos y que este archivo no contiene
            datos de pacientes reales. Entiendo que la sanitización es una
            demostración de prototipo y no un proceso certificado.
          </span>
        </label>
        <FieldError id="confirm-error">{fieldErrors?.confirm}</FieldError>
      </section>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-brand px-5 py-2.5 font-semibold text-surface transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Validando y sanitizando…" : "Cargar y sanitizar señal"}
      </button>
    </form>
  );
}
