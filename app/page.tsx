import Link from "next/link";
import { Suspense } from "react";
import {
  AdmissionsBanner,
  AdmissionsBannerFallback,
} from "@/components/admissions-banner";

const accesos = [
  {
    href: "/demo",
    etiqueta: "Demostración",
    titulo: "Visualizador interactivo",
    descripcion:
      "Recorra una señal sintética con paneo, zoom y selector de canales. No requiere iniciar sesión ni instalar software.",
    cta: "Abrir la demo",
  },
  {
    href: "/catalog",
    etiqueta: "Consulta pública",
    titulo: "Catálogo de señales",
    descripcion:
      "Explore los registros EDF/EDF+ disponibles, sus metadatos académicos y canales. La consulta es abierta.",
    cta: "Ver catálogo",
  },
  {
    href: "/login",
    etiqueta: "Gestión",
    titulo: "Acceso administrativo",
    descripcion:
      "Ingrese como Administrador o Consultor para acceder a las tareas de gestión del prototipo.",
    cta: "Ir al acceso",
  },
] as const;

const propuesta = [
  {
    titulo: "Repositorio institucional",
    descripcion:
      "Un espacio académico de la UNViMe para reunir, describir y consultar señales biomédicas de uso educativo.",
  },
  {
    titulo: "Uso académico",
    descripcion:
      "Metadatos y visualización pensados para la enseñanza, la práctica guiada y la exploración de registros EDF/EDF+.",
  },
  {
    titulo: "Acceso sin instalación",
    descripcion:
      "Todo el recorrido funciona desde el navegador. La demo y el catálogo están disponibles sin credenciales.",
  },
] as const;

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      <section className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
          Prototipo académico · UNViMe
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          BioSignal
        </h1>
        <p className="mt-3 text-xl text-muted">
          Banco de Señales Biomédicas para trabajar con EDF/EDF+ desde el
          navegador.
        </p>
        <p className="mt-6 leading-7 text-muted">
          Este prototipo demuestra el flujo de carga, catalogación,
          anonimización, visualización y exportación de señales. Todos los datos
          son sintéticos y viven en este repositorio: no hay base de datos,
          backend ni servicios externos.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/demo"
            className="rounded-md bg-brand px-5 py-2.5 font-semibold text-surface transition hover:bg-brand-dark"
          >
            Ver demo interactiva
          </Link>
          <Link
            href="/catalog"
            className="rounded-md border border-line px-5 py-2.5 font-semibold transition hover:bg-surface-alt"
          >
            Explorar catálogo
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-line px-5 py-2.5 font-semibold transition hover:bg-surface-alt"
          >
            Ingresar
          </Link>
        </div>
      </section>

      <section aria-labelledby="propuesta" className="mt-16">
        <h2 id="propuesta" className="text-2xl font-semibold tracking-tight">
          Un repositorio pensado para la enseñanza
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {propuesta.map((item) => (
            <li
              key={item.titulo}
              className="rounded-lg border border-line bg-surface p-5"
            >
              <h3 className="text-lg font-semibold">{item.titulo}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                {item.descripcion}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="accesos" className="mt-16">
        <h2 id="accesos" className="text-2xl font-semibold tracking-tight">
          Accesos principales
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {accesos.map((acceso) => (
            <Link
              key={acceso.href}
              href={acceso.href}
              className="group flex flex-col rounded-lg border border-line bg-surface p-6 transition-colors hover:border-brand"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-dark">
                {acceso.etiqueta}
              </span>
              <span className="mt-2 text-xl font-semibold">
                {acceso.titulo}
              </span>
              <span className="mt-2 flex-1 leading-7 text-muted">
                {acceso.descripcion}
              </span>
              <span className="mt-5 font-semibold text-brand-dark group-hover:underline">
                {acceso.cta} →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-16">
        <Suspense fallback={<AdmissionsBannerFallback />}>
          <AdmissionsBanner />
        </Suspense>
      </div>

      <section
        aria-labelledby="limites"
        className="mt-16 rounded-lg border border-line p-6"
      >
        <h2 id="limites" className="text-lg font-semibold">
          Límites del prototipo
        </h2>
        <p className="mt-2 leading-7 text-muted">
          Es una demostración académica: sin autenticación productiva, sin TLS,
          sin datos de pacientes reales y sin validez legal de anonimización. No
          debe usarse para decisiones clínicas.
        </p>
      </section>
    </div>
  );
}
