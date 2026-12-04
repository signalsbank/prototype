import { io } from "next/cache";
import { DEFAULT_ADMISSIONS_URL, getAdmissionsUrl } from "@/lib/demo";

type AdmissionsBannerContentProps = {
  url: string;
};

/**
 * Banner institucional reutilizable. El enlace se abre en una pestaña nueva y
 * usa `noopener noreferrer` para no exponer la ventana de origen.
 */
export function AdmissionsBannerContent({ url }: AdmissionsBannerContentProps) {
  return (
    <aside
      aria-labelledby="admisiones-titulo"
      className="rounded-lg border border-brand bg-brand-soft p-5 sm:p-6"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-dark">
        Oferta académica
      </p>
      <h2 id="admisiones-titulo" className="mt-2 text-lg font-semibold">
        ¿Quiere estudiar en la UNViMe?
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink">
        Consulte las carreras, las fechas de inscripción y el proceso de
        admisión en el portal oficial de la universidad.
      </p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visitar el portal de admisiones de la UNViMe (se abre en una nueva pestaña)"
        className="mt-4 inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-surface transition hover:bg-brand-dark"
      >
        Visitar el portal de admisiones
        <span aria-hidden="true">↗</span>
      </a>
    </aside>
  );
}

/**
 * Lee la URL configurada en cada request para que el banner pueda cambiarse
 * sin recompilar el prototipo.
 */
export async function AdmissionsBanner() {
  await io();
  return <AdmissionsBannerContent url={getAdmissionsUrl()} />;
}

export function AdmissionsBannerFallback() {
  return <AdmissionsBannerContent url={DEFAULT_ADMISSIONS_URL} />;
}
