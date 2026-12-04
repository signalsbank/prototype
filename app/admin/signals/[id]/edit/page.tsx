import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { readCatalog } from "@/lib/catalog";
import { EditSignalForm } from "./edit-signal-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Editar señal",
  description: "Edición de metadatos y baja lógica de una señal del prototipo.",
};

type EditSignalPageProps = {
  params: Promise<{ id: string }>;
};

const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateFormatter.format(date) : value;
}

export default async function EditSignalPage({ params }: EditSignalPageProps) {
  await requireAdmin();
  const { id } = await params;
  const records = await readCatalog();
  const record = records.find((item) => item.id === id);

  if (!record) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <nav aria-label="Ruta de navegación" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/admin" className="rounded hover:text-brand-dark hover:underline">
              Administración
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              href="/admin/signals"
              className="rounded hover:text-brand-dark hover:underline"
            >
              Señales
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            Editar
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Curaduría de metadatos
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          {record.displayName}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded bg-brand-soft px-2 py-1 uppercase tracking-wider text-brand-dark">
            {record.signalType}
          </span>
          <span
            className={
              record.status === "active"
                ? "rounded bg-brand-soft px-2 py-1 text-brand-dark"
                : "rounded border border-line px-2 py-1 text-muted"
            }
          >
            {record.status === "active" ? "Activo" : "Dado de baja"}
          </span>
        </div>
        <p className="mt-3 text-sm leading-6 text-muted">
          Última actualización:{" "}
          <time dateTime={record.updatedAt} className="font-semibold text-ink">
            {formatDate(record.updatedAt)}
          </time>
          . El identificador interno es{" "}
          <code className="font-mono text-xs">{record.id}</code>.
        </p>
      </header>

      <EditSignalForm
        record={{
          id: record.id,
          displayName: record.displayName,
          signalType: record.signalType,
          pathology: record.pathology,
          ageGroup: record.ageGroup,
          equipment: record.equipment,
          notes: record.notes,
          status: record.status,
        }}
      />

      <Link
        href="/admin/signals"
        className="mt-8 inline-block rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface-alt"
      >
        Volver a la gestión de señales
      </Link>
    </div>
  );
}
