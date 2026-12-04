"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function DemoError({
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
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Error de la demostración
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        No se pudo cargar la demo
      </h1>
      <p className="mt-4 leading-7 text-muted">
        Ocurrió un problema al leer la señal de demostración del repositorio
        local. Puede reintentar la carga o consultar el catálogo público.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-brand px-4 py-2 font-semibold text-surface transition hover:bg-brand-dark"
        >
          Reintentar
        </button>
        <Link
          href="/catalog"
          className="rounded-md border border-line px-4 py-2 font-semibold transition hover:bg-surface-alt"
        >
          Ir al catálogo
        </Link>
      </div>
    </div>
  );
}
