import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { readCatalog, type SignalRecord, type SignalType } from "@/lib/catalog";

export const instant = false;

export const metadata: Metadata = {
  title: "Catálogo",
  description: "Catálogo público de señales EDF/EDF+ del prototipo BioSignal.",
};

const SIGNAL_TYPES: readonly SignalType[] = ["ECG", "EEG", "EMG"];
const SORT_OPTIONS = [
  { value: "recent", label: "Más recientes" },
  { value: "oldest", label: "Más antiguos" },
  { value: "name", label: "Nombre A-Z" },
] as const;

type SortOption = (typeof SORT_OPTIONS)[number]["value"];

type CatalogSearchParams = {
  q?: string | string[];
  type?: string | string[];
  pathology?: string | string[];
  ageGroup?: string | string[];
  sort?: string | string[];
};

type CatalogPageProps = {
  searchParams: Promise<CatalogSearchParams>;
};

type Filters = {
  q: string;
  type: SignalType | "";
  pathology: string;
  ageGroup: string;
  sort: SortOption;
};

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function isSignalType(value: string): value is SignalType {
  return (SIGNAL_TYPES as readonly string[]).includes(value);
}

function isSortOption(value: string): value is SortOption {
  return SORT_OPTIONS.some((option) => option.value === value);
}

function matchesFilters(record: SignalRecord, filters: Filters): boolean {
  if (filters.type && record.signalType !== filters.type) return false;
  if (filters.pathology && record.pathology !== filters.pathology) return false;
  if (filters.ageGroup && record.ageGroup !== filters.ageGroup) return false;

  if (filters.q) {
    const haystack = normalize(
      `${record.displayName} ${record.pathology} ${record.notes}`,
    );
    if (!haystack.includes(normalize(filters.q))) return false;
  }

  return true;
}

function sortRecords(records: SignalRecord[], sort: SortOption): SignalRecord[] {
  return [...records].sort((left, right) => {
    if (sort === "name") {
      return left.displayName.localeCompare(right.displayName, "es", {
        sensitivity: "base",
      });
    }

    const leftTime = new Date(left.createdAt).getTime();
    const rightTime = new Date(right.createdAt).getTime();
    const difference = Number.isFinite(leftTime) && Number.isFinite(rightTime)
      ? leftTime - rightTime
      : 0;

    return sort === "oldest" ? difference : -difference;
  });
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDuration(seconds: number): string {
  return `${seconds} s`;
}

function formatChannels(channels: number): string {
  return `${channels} ${channels === 1 ? "canal" : "canales"}`;
}

function SignalCard({ record }: { record: SignalRecord }) {
  const isDeleted = record.status === "deleted";

  return (
    <article
      data-signal-id={record.id}
      className="flex h-full flex-col rounded-lg border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded bg-brand-soft px-2 py-1 text-xs font-semibold uppercase tracking-wider text-brand-dark">
          {record.signalType}
        </span>
        <span
          className={
            isDeleted
              ? "rounded border border-line px-2 py-1 text-xs font-semibold text-muted"
              : "rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-dark"
          }
        >
          {isDeleted ? "Dado de baja" : "Activo"}
        </span>
      </div>

      <h3 className="mt-3 text-lg font-semibold leading-6">
        <Link
          href={`/signals/${record.id}`}
          className="rounded hover:text-brand-dark hover:underline"
        >
          {record.displayName}
        </Link>
      </h3>

      <dl className="mt-4 grid flex-1 grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
            Patología
          </dt>
          <dd className="mt-1 leading-5">{record.pathology}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
            Grupo etario
          </dt>
          <dd className="mt-1 leading-5">{record.ageGroup}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
            Canales
          </dt>
          <dd className="mt-1">{formatChannels(record.channels)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
            Duración
          </dt>
          <dd className="mt-1">{formatDuration(record.durationSeconds)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
            Frecuencia
          </dt>
          <dd className="mt-1">{record.sampleRate} Hz</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
            Alta
          </dt>
          <dd className="mt-1">
            <time dateTime={record.createdAt}>{formatDate(record.createdAt)}</time>
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-sm font-semibold">
        <Link href={`/signals/${record.id}`} className="text-brand-dark hover:underline">
          Ver ficha
        </Link>
        {!isDeleted ? (
          <Link
            href={`/signals/${record.id}#visor`}
            className="text-brand-dark hover:underline"
          >
            Visualizador
          </Link>
        ) : null}
      </div>
    </article>
  );
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const params = await searchParams;
  const session = await getSession();
  const records = await readCatalog();

  const typeValue = firstValue(params.type);
  const sortValue = firstValue(params.sort);
  const filters: Filters = {
    q: firstValue(params.q).trim(),
    type: isSignalType(typeValue) ? typeValue : "",
    pathology: firstValue(params.pathology),
    ageGroup: firstValue(params.ageGroup),
    sort: isSortOption(sortValue) ? sortValue : "recent",
  };

  const isAdmin = session?.role === "admin";
  const activeRecords = records.filter((record) => record.status === "active");
  const deletedRecords = isAdmin
    ? records.filter((record) => record.status === "deleted")
    : [];
  const optionRecords = isAdmin ? records : activeRecords;

  const pathologies = [...new Set(optionRecords.map((record) => record.pathology))].sort(
    (left, right) => left.localeCompare(right, "es", { sensitivity: "base" }),
  );
  const ageGroups = [...new Set(optionRecords.map((record) => record.ageGroup))].sort(
    (left, right) => left.localeCompare(right, "es", { sensitivity: "base" }),
  );

  const results = sortRecords(
    activeRecords.filter((record) => matchesFilters(record, filters)),
    filters.sort,
  );
  const filteredDeleted = sortRecords(
    deletedRecords.filter((record) => matchesFilters(record, filters)),
    filters.sort,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Catálogo público
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Señales disponibles
        </h1>
        <p className="mt-3 leading-7 text-muted">
          Explore el repositorio local de señales EDF/EDF+ y filtre por tipo,
          patología o grupo etario. La consulta es pública y no requiere iniciar
          sesión.
        </p>
      </header>

      <form
        action="/catalog"
        method="get"
        aria-label="Filtros del catálogo"
        className="mt-8 rounded-lg border border-line bg-surface-alt p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="q" className="block text-sm font-semibold">
              Buscar
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={filters.q}
              placeholder="Nombre, patología o notas"
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor="type" className="block text-sm font-semibold">
              Tipo
            </label>
            <select
              id="type"
              name="type"
              defaultValue={filters.type}
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            >
              <option value="">Todos</option>
              {SIGNAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pathology" className="block text-sm font-semibold">
              Patología
            </label>
            <select
              id="pathology"
              name="pathology"
              defaultValue={filters.pathology}
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            >
              <option value="">Todas</option>
              {pathologies.map((pathology) => (
                <option key={pathology} value={pathology}>
                  {pathology}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ageGroup" className="block text-sm font-semibold">
              Grupo etario
            </label>
            <select
              id="ageGroup"
              name="ageGroup"
              defaultValue={filters.ageGroup}
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            >
              <option value="">Todos</option>
              {ageGroups.map((ageGroup) => (
                <option key={ageGroup} value={ageGroup}>
                  {ageGroup}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sort" className="block text-sm font-semibold">
              Orden
            </label>
            <select
              id="sort"
              name="sort"
              defaultValue={filters.sort}
              className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-surface transition hover:bg-brand-dark"
          >
            Aplicar filtros
          </button>
          <Link
            href="/catalog"
            className="rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface"
          >
            Limpiar
          </Link>
        </div>
      </form>

      <p role="status" aria-live="polite" className="mt-8 text-sm text-muted">
        Mostrando <span className="font-semibold text-ink">{results.length}</span> de{" "}
        <span className="font-semibold text-ink">{activeRecords.length}</span> señales
        activas.
      </p>

      {results.length > 0 ? (
        <ul
          aria-label="Resultados del catálogo"
          className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {results.map((record) => (
            <li key={record.id}>
              <SignalCard record={record} />
            </li>
          ))}
        </ul>
      ) : (
        <section className="mt-4 rounded-lg border border-dashed border-line p-10 text-center">
          <h2 className="text-lg font-semibold">Sin resultados</h2>
          <p className="mt-2 text-muted">
            No hay señales que coincidan con la búsqueda y los filtros aplicados.
          </p>
          <Link
            href="/catalog"
            className="mt-5 inline-block rounded-md bg-brand px-4 py-2 text-sm font-semibold text-surface transition hover:bg-brand-dark"
          >
            Limpiar filtros
          </Link>
        </section>
      )}

      {isAdmin && deletedRecords.length > 0 ? (
        <section aria-labelledby="papelera" className="mt-16">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="papelera" className="text-2xl font-semibold tracking-tight">
                Papelera
              </h2>
              <p className="mt-1 text-sm text-muted">
                Señales dadas de baja. Solo visibles para el Administrador; la
                restauración se realiza desde{" "}
                <Link
                  href="/admin/signals"
                  className="font-semibold text-brand-dark hover:underline"
                >
                  Administración → Señales
                </Link>
                .
              </p>
            </div>
            <span className="rounded border border-line px-3 py-1 text-sm text-muted">
              {filteredDeleted.length} de {deletedRecords.length}
            </span>
          </div>

          {filteredDeleted.length > 0 ? (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDeleted.map((record) => (
                <li key={record.id}>
                  <SignalCard record={record} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-lg border border-dashed border-line p-6 text-sm text-muted">
              Ninguna señal de la papelera coincide con los filtros aplicados.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
