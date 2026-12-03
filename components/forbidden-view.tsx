import Link from "next/link";

export function ForbiddenView() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">Error 403</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Acceso denegado</h1>
      <p className="mt-4 leading-7 text-muted">
        El perfil actual no tiene permisos para ver esta sección. Si necesita realizar
        tareas de gestión, cierre sesión e ingrese con el usuario Administrador de
        demostración.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/catalog"
          className="rounded-md bg-brand px-4 py-2 font-semibold text-surface transition hover:bg-brand-dark"
        >
          Ir al catálogo
        </Link>
        <Link
          href="/"
          className="rounded-md border border-line px-4 py-2 font-semibold transition hover:bg-surface-alt"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
