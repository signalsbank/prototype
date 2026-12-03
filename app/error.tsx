"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Error inesperado
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        No se pudo mostrar esta página
      </h1>
      <p className="mt-4 text-muted">
        Ocurrió un problema al renderizar esta sección. Podés volver a intentar
        o regresar al inicio.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-brand px-4 py-2 font-semibold text-surface transition hover:bg-brand-dark"
        >
          Reintentar
        </button>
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
