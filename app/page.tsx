import Link from "next/link";

const accesos = [
  {
    href: "/catalog",
    etiqueta: "Catálogo",
    titulo: "Catálogo de señales",
    descripcion:
      "Explorá los registros EDF/EDF+ disponibles, sus metadatos académicos y canales.",
    cta: "Ver catálogo",
  },
  {
    href: "/login",
    etiqueta: "Acceso",
    titulo: "Acceso al prototipo",
    descripcion:
      "Ingresá como Administrador o Consultor para acceder a las áreas restringidas.",
    cta: "Ir al acceso",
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
      </section>

      <section aria-labelledby="accesos" className="mt-12">
        <h2 id="accesos" className="sr-only">
          Accesos principales
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {accesos.map((acceso) => (
            <Link
              key={acceso.href}
              href={acceso.href}
              className="group flex flex-col rounded-2xl border border-line bg-surface-alt p-6 transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md"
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

      <section
        aria-labelledby="limites"
        className="mt-16 rounded-2xl border border-line p-6"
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
