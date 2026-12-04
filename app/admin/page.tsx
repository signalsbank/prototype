import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin, ROLE_LABELS } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Administración",
  description: "Área de gestión del prototipo BioSignal, restringida al Administrador.",
};

const acciones = [
  {
    titulo: "Carga de señales",
    descripcion: "Ingesta local de EDF/EDF+ con validación y anonimización.",
    issue: 9,
    href: "/admin/upload",
    cta: "Cargar señal",
    disponible: true,
  },
  {
    titulo: "Curaduría de metadatos",
    descripcion: "Edición de fichas, baja lógica y restauración con auditoría.",
    issue: 10,
    href: "/admin/signals",
    cta: "Gestionar señales",
    disponible: true,
  },
  {
    titulo: "Descarga sanitizada",
    descripcion: "Exportación del EDF con hash verificado y registro de auditoría.",
    issue: 11,
    href: null,
    cta: null,
    disponible: false,
  },
] as const;

export default async function AdminPage() {
  const session = await requireAdmin();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Área restringida
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Administración</h1>
      <p className="mt-3 leading-7 text-muted">
        Acceso permitido para <span className="font-semibold text-ink">{session.displayName}</span>{" "}
        ({ROLE_LABELS[session.role]}). La carga y la curaduría de señales ya están
        disponibles; la descarga sanitizada se habilita en el próximo incremento.
      </p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-3">
        {acciones.map((accion) => (
          <li
            key={accion.titulo}
            className="rounded-lg border border-line bg-surface-alt p-5"
          >
            <h2 className="text-lg font-semibold">
              {accion.disponible && accion.href ? (
                <Link
                  href={accion.href}
                  className="rounded hover:text-brand-dark hover:underline"
                >
                  {accion.titulo}
                </Link>
              ) : (
                accion.titulo
              )}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">{accion.descripcion}</p>
            {accion.disponible && accion.href ? (
              <Link
                href={accion.href}
                className="mt-4 inline-block text-sm font-semibold text-brand-dark hover:underline"
              >
                {accion.cta}
              </Link>
            ) : (
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-brand-dark">
                Issue #{accion.issue}
              </p>
            )}
          </li>
        ))}
      </ul>

      <Link
        href="/catalog"
        className="mt-10 inline-block rounded-md bg-brand px-4 py-2 font-semibold text-surface transition hover:bg-brand-dark"
      >
        Ir al catálogo
      </Link>
    </div>
  );
}
