export default function DemoLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Demostración pública
      </p>
      <div className="mt-4 h-9 w-72 rounded bg-surface-alt" aria-hidden="true" />
      <div
        className="mt-3 h-5 w-full max-w-2xl rounded bg-surface-alt"
        aria-hidden="true"
      />
      <p className="sr-only" role="status">
        Cargando la señal de demostración…
      </p>
      <div
        className="mt-10 h-44 rounded-lg border border-line bg-surface-alt"
        aria-hidden="true"
      />
      <div
        className="mt-10 h-80 rounded-lg border border-line bg-surface-alt"
        aria-hidden="true"
      />
    </div>
  );
}
