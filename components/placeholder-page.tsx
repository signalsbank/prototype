import Link from "next/link";

type PlaceholderPageProps = {
  titulo: string;
  descripcion: string;
  issue: number;
};

export function PlaceholderPage({
  titulo,
  descripcion,
  issue,
}: PlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        En construcción
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{titulo}</h1>
      <p className="mt-4 leading-7 text-muted">{descripcion}</p>
      <p className="mt-3 text-sm text-muted">
        Esta sección se completará en la issue #{issue}.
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
