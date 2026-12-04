import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getUploadLimitBytes, getUploadLimitMb } from "@/lib/ingest";
import { UploadForm } from "./upload-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Cargar señal",
  description:
    "Ingesta local de archivos EDF/EDF+ con validación y sanitización de prototipo.",
};

export default async function UploadPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <nav aria-label="Ruta de navegación" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/admin" className="rounded hover:text-brand-dark hover:underline">
              Administración
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            Cargar señal
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Ingesta administrativa
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Cargar señal EDF/EDF+
        </h1>
        <p className="mt-3 leading-7 text-muted">
          El archivo se valida, se sanitiza y se guarda en el repositorio local.
          No se usa base de datos ni API externa: solo la Server Action y el
          filesystem del proyecto.
        </p>
      </header>

      <p className="mt-6 max-w-3xl rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
        <span className="font-semibold">Aviso de prototipo.</span> La
        sanitización reemplaza los identificadores de la cabecera y elimina el
        texto de las anotaciones TAL, pero no es un proceso certificado de
        anonimización. No cargue datos personales reales.
      </p>

      <p className="mt-4 text-sm text-muted">
        Límite configurable actual:{" "}
        <span className="font-semibold text-ink">
          {getUploadLimitMb()} MB
        </span>{" "}
        ({getUploadLimitBytes().toLocaleString("es-AR")} bytes).
      </p>

      <UploadForm maxBytes={getUploadLimitBytes()} />
    </div>
  );
}
