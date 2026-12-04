import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { AdmissionsBanner } from "@/components/admissions-banner";
import { SignalViewer } from "@/components/signal-viewer";
import { readCatalog } from "@/lib/catalog";
import { findDemoSignal, getDemoSignalId } from "@/lib/demo";

export const instant = false;

export const metadata: Metadata = {
  title: "Demo interactiva",
  description:
    "Demostración pública del visualizador de señales EDF/EDF+ de BioSignal, sin credenciales ni instalación.",
};

const numberFormatter = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});

function formatDuration(seconds: number): string {
  return `${numberFormatter.format(seconds)} s`;
}

function formatChannels(channels: number): string {
  return `${channels} ${channels === 1 ? "canal" : "canales"}`;
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-6 text-ink">{children}</dd>
    </div>
  );
}

export default async function DemoPage() {
  // La demo se resuelve por request para respetar la configuración y el estado
  // actual del catálogo, incluso si la señal se dio de baja después del build.
  await io();

  const demoSignalId = getDemoSignalId();
  const records = await readCatalog();
  const record = findDemoSignal(records, demoSignalId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Demostración pública
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Visualizador interactivo
        </h1>
        <p className="mt-3 leading-7 text-muted">
          Recorra una señal sintética del repositorio con paneo, zoom y selector
          de canales. La demo se abre sin iniciar sesión y no requiere instalar
          software.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/catalog"
            className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-surface transition hover:bg-brand-dark"
          >
            Explorar el catálogo público
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface-alt"
          >
            Ingresar como usuario autorizado
          </Link>
        </div>
      </header>

      {record ? (
        <>
          <section
            aria-labelledby="demo-titulo"
            className="mt-10 rounded-lg border border-line bg-surface p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-brand-soft px-2 py-1 text-xs font-semibold uppercase tracking-wider text-brand-dark">
                    Demostración
                  </span>
                  <span className="rounded border border-line px-2 py-1 text-xs font-semibold text-muted">
                    {record.signalType}
                  </span>
                  <span className="rounded border border-line px-2 py-1 text-xs font-semibold text-muted">
                    Sanitizada
                  </span>
                </div>
                <h2
                  id="demo-titulo"
                  className="mt-3 text-2xl font-semibold tracking-tight"
                >
                  {record.displayName}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
                  {record.notes}
                </p>
              </div>
              <p className="rounded border border-line px-3 py-1 text-xs text-muted">
                Señal demo: <code className="font-mono">{record.id}</code>
              </p>
            </div>

            <dl className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Tipo de señal">{record.signalType}</Detail>
              <Detail label="Patología">{record.pathology}</Detail>
              <Detail label="Grupo etario">{record.ageGroup}</Detail>
              <Detail label="Canales">{formatChannels(record.channels)}</Detail>
              <Detail label="Frecuencia de muestreo">
                {numberFormatter.format(record.sampleRate)} Hz
              </Detail>
              <Detail label="Duración">
                {formatDuration(record.durationSeconds)}
              </Detail>
            </dl>
          </section>

          <section
            id="visor"
            aria-labelledby="visor-titulo"
            className="mt-10 scroll-mt-24 rounded-lg border border-line bg-surface-alt p-4 sm:p-6"
          >
            <h2
              id="visor-titulo"
              className="text-xl font-semibold tracking-tight"
            >
              Visualizador de demostración
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
              Arrastre el gráfico para desplazarse, use la rueda para el zoom
              temporal y los controles para elegir canales. La vista es de solo
              lectura: no permite editar, dar de baja ni descargar señales.
            </p>
            <SignalViewer
              src={`/files/${encodeURIComponent(record.filename)}`}
              title={`Demostración: ${record.displayName}`}
            />
          </section>
        </>
      ) : (
        <section
          role="alert"
          aria-labelledby="demo-error"
          className="mt-10 rounded-lg border border-red-300 bg-red-50 p-6 text-red-800"
        >
          <h2 id="demo-error" className="text-xl font-semibold">
            La señal de demostración no está disponible
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6">
            No se encontró una señal activa y sanitizada con el identificador{" "}
            <code className="font-mono">{demoSignalId}</code>. Revise la
            configuración de la demo o consulte el catálogo público para
            explorar otras señales.
          </p>
          <Link
            href="/catalog"
            className="mt-5 inline-block rounded-md bg-brand px-4 py-2 text-sm font-semibold text-surface transition hover:bg-brand-dark"
          >
            Ir al catálogo público
          </Link>
        </section>
      )}

      <div className="mt-12">
        <AdmissionsBanner />
      </div>
    </div>
  );
}
