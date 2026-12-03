export default function CatalogLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Catálogo público
      </p>
      <div className="mt-4 h-9 w-64 rounded bg-surface-alt" aria-hidden="true" />
      <div className="mt-3 h-5 w-full max-w-2xl rounded bg-surface-alt" aria-hidden="true" />
      <div className="mt-8 h-36 rounded-lg border border-line bg-surface-alt" aria-hidden="true" />
      <p className="sr-only" role="status">
        Cargando catálogo de señales…
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-64 rounded-lg border border-line bg-surface-alt"
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}
