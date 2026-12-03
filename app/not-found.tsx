import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Error 404
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        Página no encontrada
      </h1>
      <p className="mt-4 text-muted">
        La ruta solicitada no existe en este prototipo.
      </p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-md bg-brand px-4 py-2 font-semibold text-surface transition hover:bg-brand-dark"
      >
        Volver al inicio
      </Link>
    </div>
  );
}
