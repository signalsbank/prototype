import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { readCatalog, type SignalRecord } from "@/lib/catalog";
import { RestoreSignalButton } from "./restore-signal-button";

export const instant = false;

export const metadata: Metadata = {
  title: "Gestión de señales",
  description:
    "Curaduría de metadatos, baja lógica y restauración de señales del prototipo.",
};

const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateFormatter.format(date) : value;
}

function byRecentUpdate(left: SignalRecord, right: SignalRecord): number {
  return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
}

function SignalRow({
  record,
  deleted,
}: {
  record: SignalRecord;
  deleted: boolean;
}) {
  return (
    <tr className="border-t border-line align-top">
      <td className="px-4 py-4">
        <p className="font-semibold leading-5">{record.displayName}</p>
        <p className="mt-1 font-mono text-xs text-muted">{record.id}</p>
        <p className="mt-1 text-xs text-muted md:hidden">
          {record.signalType} · actualizada{" "}
          <time dateTime={record.updatedAt}>{formatDate(record.updatedAt)}</time>
        </p>
      </td>
      <td className="hidden px-4 py-4 text-sm md:table-cell">
        {record.signalType}
      </td>
      <td className="hidden px-4 py-4 text-sm text-muted md:table-cell">
        <time dateTime={record.updatedAt}>{formatDate(record.updatedAt)}</time>
      </td>
      <td className="px-4 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/signals/${record.id}/edit`}
            className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold transition hover:bg-surface-alt"
          >
            Editar
          </Link>
          {deleted ? (
            <RestoreSignalButton id={record.id} />
          ) : (
            <Link
              href={`/signals/${record.id}`}
              className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold transition hover:bg-surface-alt"
            >
              Ver ficha
            </Link>
          )}
        </div>
      </td>
    </tr>
  );
}

function SignalTable({
  records,
  deleted,
  label,
}: {
  records: SignalRecord[];
  deleted: boolean;
  label: string;
}) {
  return (
    <div className="mt-4 rounded-lg border border-line bg-surface md:overflow-x-auto">
      <table className="w-full border-collapse text-left md:min-w-[44rem]">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-surface-alt text-xs font-semibold uppercase tracking-wider text-muted">
          <tr>
            <th scope="col" className="px-4 py-3">
              Señal
            </th>
            <th scope="col" className="hidden px-4 py-3 md:table-cell">
              Tipo
            </th>
            <th scope="col" className="hidden px-4 py-3 md:table-cell">
              Última actualización
            </th>
            <th scope="col" className="px-4 py-3">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <SignalRow key={record.id} record={record} deleted={deleted} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function AdminSignalsPage() {
  await requireAdmin();
  const records = await readCatalog();
  const active = records
    .filter((record) => record.status === "active")
    .sort(byRecentUpdate);
  const deleted = records
    .filter((record) => record.status === "deleted")
    .sort(byRecentUpdate);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <nav aria-label="Ruta de navegación" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/admin" className="rounded hover:text-brand-dark hover:underline">
              Administración
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            Señales
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Curaduría administrativa
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Gestión de señales
        </h1>
        <p className="mt-3 leading-7 text-muted">
          Edite los metadatos académicos, dé de baja señales de forma lógica o
          restáurelas desde la papelera. Cada operación queda registrada en{" "}
          <code className="font-mono text-xs">data/audit.log.json</code>.
        </p>
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/admin/upload"
          className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-surface transition hover:bg-brand-dark"
        >
          Cargar nueva señal
        </Link>
        <Link
          href="/catalog"
          className="rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface-alt"
        >
          Ver catálogo público
        </Link>
      </div>

      <section aria-labelledby="activas" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="activas" className="text-2xl font-semibold tracking-tight">
              Señales activas
            </h2>
            <p className="mt-1 text-sm text-muted">
              Visibles en el catálogo público y en la demo.
            </p>
          </div>
          <span className="rounded border border-line px-3 py-1 text-sm text-muted">
            {active.length} {active.length === 1 ? "señal" : "señales"}
          </span>
        </div>

        {active.length > 0 ? (
          <SignalTable
            records={active}
            deleted={false}
            label="Señales activas del catálogo"
          />
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-line p-6 text-sm text-muted">
            No hay señales activas en el catálogo.
          </p>
        )}
      </section>

      <section aria-labelledby="papelera" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="papelera" className="text-2xl font-semibold tracking-tight">
              Papelera
            </h2>
            <p className="mt-1 text-sm text-muted">
              Señales dadas de baja. Solo el Administrador puede verlas o
              restaurarlas.
            </p>
          </div>
          <span className="rounded border border-line px-3 py-1 text-sm text-muted">
            {deleted.length} {deleted.length === 1 ? "señal" : "señales"}
          </span>
        </div>

        {deleted.length > 0 ? (
          <SignalTable
            records={deleted}
            deleted
            label="Señales dadas de baja"
          />
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-line p-6 text-sm text-muted">
            La papelera está vacía.
          </p>
        )}
      </section>
    </div>
  );
}
