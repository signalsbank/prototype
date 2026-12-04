import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getSession } from "@/lib/auth";
import { readCatalog, type SignalRecord } from "@/lib/catalog";
import { parseEdfHeader } from "@/lib/edf/parser";
import type { EdfSignalHeader } from "@/lib/edf/parser";
import { SignalViewer } from "@/components/signal-viewer";

export const instant = false;

export const metadata: Metadata = {
  title: "Ficha de señal",
  description: "Ficha pública de una señal EDF/EDF+ del prototipo BioSignal.",
};

type SignalPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ download?: string | string[] }>;
};

const DOWNLOAD_ERRORS: Record<string, string> = {
  hash: "La verificación SHA-256 no coincide con el hash registrado. La descarga se bloqueó.",
  unsafe:
    "La descarga está bloqueada porque la señal no está marcada como sanitizada.",
  deleted:
    "La señal está dada de baja. Restáurela desde la administración antes de descargar el archivo.",
  missing: "No se encontró el archivo EDF asociado a la señal.",
  invalid: "El registro no permite una descarga segura.",
  error: "No se pudo verificar el archivo EDF. Intente nuevamente.",
};

type ChannelLoadResult = {
  channels: EdfSignalHeader[];
  error: string | null;
};

const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
});
const numberFormatter = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 3,
});
const bytesFormatter = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});

function formatDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return dateFormatter.format(date);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${bytesFormatter.format(bytes / 1024)} KB`;
  return `${bytesFormatter.format(bytes / (1024 * 1024))} MB`;
}

function formatDuration(seconds: number): string {
  return `${numberFormatter.format(seconds)} s`;
}

function formatQuantity(value: number): string {
  return numberFormatter.format(value);
}

function formatRange(min: number, max: number, unit: string): string {
  const range = `${formatQuantity(min)} – ${formatQuantity(max)}`;
  return unit ? `${range} ${unit}` : range;
}

function formatChannels(channels: number): string {
  return `${channels} ${channels === 1 ? "canal" : "canales"}`;
}

async function loadChannels(record: SignalRecord): Promise<ChannelLoadResult> {
  try {
    const filePath = path.join(
      process.cwd(),
      "public",
      "edf",
      record.filename,
    );
    const bytes = await readFile(/* turbopackIgnore: true */ filePath);
    const header = parseEdfHeader(bytes);

    return {
      channels: header.signals.filter((signal) => !signal.isAnnotation),
      error: null,
    };
  } catch (error) {
    return {
      channels: [],
      error:
        error instanceof Error
          ? error.message
          : "No se pudo leer la cabecera del archivo EDF.",
    };
  }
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

function Badge({
  children,
  tone = "brand",
}: {
  children: ReactNode;
  tone?: "brand" | "muted" | "warning";
}) {
  const className =
    tone === "warning"
      ? "rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900"
      : tone === "muted"
        ? "rounded border border-line px-2 py-1 text-xs font-semibold text-muted"
        : "rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-dark";

  return <span className={className}>{children}</span>;
}

export default async function SignalPage({
  params,
  searchParams,
}: SignalPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [session, records] = await Promise.all([getSession(), readCatalog()]);
  const record = records.find((item) => item.id === id);

  if (!record) notFound();

  const isAdmin = session?.role === "admin";
  if (record.status === "deleted" && !isAdmin) notFound();

  const downloadCode = Array.isArray(query.download)
    ? query.download[0]
    : query.download;
  const downloadError = downloadCode ? DOWNLOAD_ERRORS[downloadCode] : undefined;

  const { channels, error } = await loadChannels(record);
  const channelCount = channels.length > 0 ? channels.length : record.channels;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <nav aria-label="Ruta de navegación" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="rounded hover:text-brand-dark hover:underline">
              Inicio
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              href="/catalog"
              className="rounded hover:text-brand-dark hover:underline"
            >
              Catálogo
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            {record.displayName}
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Ficha de señal
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          {record.displayName}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge>{record.signalType}</Badge>
          <Badge tone={record.status === "deleted" ? "muted" : "brand"}>
            {record.status === "deleted" ? "Dado de baja" : "Activo"}
          </Badge>
          <Badge tone={record.sanitized ? "brand" : "warning"}>
            {record.sanitized ? "Sanitizada" : "Sin sanitizar"}
          </Badge>
          {isAdmin ? <Badge tone="muted">Vista de Administrador</Badge> : null}
        </div>
        <p className="mt-4 leading-7 text-muted">
          {record.notes}
        </p>
      </header>

      {downloadError ? (
        <p
          role="alert"
          className="mt-6 max-w-3xl rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {downloadError}
        </p>
      ) : null}

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-labelledby="metadatos"
          className="rounded-lg border border-line bg-surface p-6"
        >
          <h2 id="metadatos" className="text-xl font-semibold tracking-tight">
            Metadatos académicos
          </h2>
          <dl className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <Detail label="Tipo de señal">{record.signalType}</Detail>
            <Detail label="Patología">{record.pathology}</Detail>
            <Detail label="Grupo etario">{record.ageGroup}</Detail>
            <Detail label="Equipamiento">{record.equipment}</Detail>
            <Detail label="Canales">{formatChannels(channelCount)}</Detail>
            <Detail label="Frecuencia de muestreo">
              {formatQuantity(record.sampleRate)} Hz
            </Detail>
            <Detail label="Duración">
              {formatDuration(record.durationSeconds)}
            </Detail>
            <Detail label="Tamaño del archivo">
              {formatBytes(record.sizeBytes)}
            </Detail>
            <Detail label="Fecha de alta">
              <time dateTime={record.createdAt}>
                {formatDate(record.createdAt)}
              </time>
            </Detail>
            <Detail label="Última actualización">
              <time dateTime={record.updatedAt}>
                {formatDate(record.updatedAt)}
              </time>
            </Detail>
            <Detail label="Última verificación de integridad">
              {record.lastVerifiedAt ? (
                <time dateTime={record.lastVerifiedAt}>
                  {formatDate(record.lastVerifiedAt)}
                </time>
              ) : (
                "Sin verificaciones registradas"
              )}
            </Detail>
            <Detail label="Archivo">{record.filename}</Detail>
            <Detail label="Estado de sanitización">
              {record.sanitized
                ? "Sanitizada para el prototipo"
                : "Sin sanitizar: no descargar"}
            </Detail>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Hash SHA-256
              </dt>
              <dd className="mt-1">
                <code className="block break-all rounded border border-line bg-surface-alt px-3 py-2 font-mono text-xs">
                  {record.sha256}
                </code>
              </dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-4">
          <section
            aria-labelledby="acciones"
            className="rounded-lg border border-line bg-surface p-6"
          >
            <h2 id="acciones" className="text-xl font-semibold tracking-tight">
              Acciones
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              <Link
                href="#visor"
                className="rounded-md bg-brand px-4 py-2 text-center text-sm font-semibold text-surface transition hover:bg-brand-dark"
              >
                Ver en el visualizador
              </Link>

              {session && record.sanitized ? (
                <a
                  href={`/download/${encodeURIComponent(record.id)}`}
                  className="rounded-md border border-line px-4 py-2 text-center text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Descargar EDF verificado
                </a>
              ) : null}

              {!session ? (
                <Link
                  href={`/login?next=${encodeURIComponent(`/signals/${record.id}`)}`}
                  className="rounded-md border border-line px-4 py-2 text-center text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Iniciar sesión para descargar
                </Link>
              ) : null}

              {session && !record.sanitized ? (
                <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  La descarga está bloqueada porque la señal no está marcada
                  como sanitizada.
                </p>
              ) : null}

              {isAdmin ? (
                <div className="border-t border-line pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Administración
                  </p>
                  <Link
                    href={`/admin/signals/${record.id}/edit`}
                    className="mt-2 block rounded-md border border-line px-4 py-2 text-center text-sm font-semibold transition hover:bg-surface-alt"
                  >
                    Editar metadatos
                  </Link>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    La baja lógica y la restauración se gestionan desde{" "}
                    <Link
                      href="/admin/signals"
                      className="font-semibold text-brand-dark hover:underline"
                    >
                      Administración → Señales
                    </Link>
                    .
                  </p>
                </div>
              ) : null}
            </div>
            <p className="mt-4 text-xs leading-5 text-muted">
              La descarga verifica el SHA-256 del archivo contra el catálogo
              antes de entregarlo y queda registrada en{" "}
              <code className="font-mono text-xs">data/audit.log.json</code>.
            </p>
          </section>

          <Link
            href="/catalog"
            className="block rounded-md border border-line px-4 py-2 text-center text-sm font-semibold transition hover:bg-surface-alt"
          >
            Volver al catálogo
          </Link>
        </aside>
      </div>

      <section aria-labelledby="canales" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="canales" className="text-2xl font-semibold tracking-tight">
              Canales
            </h2>
            <p className="mt-1 text-sm text-muted">
              {formatChannels(channelCount)} leídos desde la cabecera EDF.
            </p>
          </div>
          <span className="rounded border border-line px-3 py-1 text-sm text-muted">
            {formatQuantity(record.sampleRate)} Hz
          </span>
        </div>

        {error ? (
          <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            No se pudo leer la cabecera del archivo: {error}
          </p>
        ) : null}

        {channels.length > 0 ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {channels.map((channel) => (
              <li
                key={channel.index}
                data-channel={channel.label}
                className="rounded-lg border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{channel.label}</h3>
                  <span className="rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-dark">
                    {channel.physicalDimension || "sin unidad"}
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Rango físico
                    </dt>
                    <dd className="mt-1">
                      {formatRange(
                        channel.physicalMin,
                        channel.physicalMax,
                        channel.physicalDimension,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Rango digital
                    </dt>
                    <dd className="mt-1">
                      {formatQuantity(channel.digitalMin)} –{" "}
                      {formatQuantity(channel.digitalMax)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Frecuencia
                    </dt>
                    <dd className="mt-1">{formatQuantity(channel.sampleRate)} Hz</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Transductor
                    </dt>
                    <dd className="mt-1">{channel.transducer || "—"}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : !error ? (
          <p className="mt-4 rounded-lg border border-dashed border-line p-6 text-sm text-muted">
            La cabecera EDF no declara canales de señal.
          </p>
        ) : null}
      </section>

      <section
        id="visor"
        aria-labelledby="visor-titulo"
        className="mt-10 scroll-mt-24 rounded-lg border border-line bg-surface-alt p-6"
      >
        <h2 id="visor-titulo" className="text-xl font-semibold tracking-tight">
          Visualizador
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Render multicanal con un eje temporal común. Arrastre el gráfico o use
          las flechas del teclado para desplazar la ventana, la rueda o las
          teclas + y − para hacer zoom, y el selector para elegir canales.
        </p>
        <SignalViewer
          src={`/files/${encodeURIComponent(record.filename)}`}
          title={record.displayName}
        />
      </section>
    </div>
  );
}
