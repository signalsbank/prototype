import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Acceso",
  description: "Acceso de demostración al prototipo BioSignal.",
};

type LoginPageProps = {
  searchParams: Promise<{
    next?: string | string[];
    expired?: string | string[];
  }>;
};

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = firstValue(params.next);
  const expired = firstValue(params.expired) === "1";
  const message = expired
    ? "La sesión expiró por inactividad. Vuelva a iniciar sesión."
    : undefined;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-dark">
        Acceso administrativo
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Ingresar a BioSignal</h1>
      <p className="mt-3 leading-7 text-muted">
        El catálogo y las fichas de señales son de consulta pública. Inicie sesión
        únicamente para las tareas de gestión. Las cuentas son de demostración y no hay
        registro público ni recuperación de contraseña.
      </p>

      <div className="mt-8 rounded-lg border border-line bg-surface p-6">
        <LoginForm initialNext={next} initialMessage={message} />
      </div>

      <section
        aria-labelledby="credenciales-demo"
        className="mt-6 rounded-lg border border-brand-soft bg-brand-soft/40 p-4 text-sm"
      >
        <h2 id="credenciales-demo" className="font-semibold">
          Credenciales de demostración
        </h2>
        <ul className="mt-2 space-y-1 text-muted">
          <li>
            <span className="font-semibold text-ink">Administrador:</span>{" "}
            <code>admin</code> / <code>Admin123!</code>
          </li>
          <li>
            <span className="font-semibold text-ink">Consultor:</span>{" "}
            <code>consultor</code> / <code>Consultor123!</code>
          </li>
        </ul>
        <p className="mt-3">
          Cinco intentos fallidos consecutivos bloquean la cuenta durante 15 minutos.
        </p>
      </section>

      <Link
        href="/"
        className="mt-6 inline-block rounded-md text-sm font-semibold text-brand-dark hover:underline"
      >
        Volver al inicio
      </Link>
    </div>
  );
}
