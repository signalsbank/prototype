import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { getSession, ROLE_LABELS } from "@/lib/auth";

export async function SessionNav() {
  const session = await getSession();

  if (!session) {
    return (
      <Link
        href="/login"
        className="block rounded-md px-3 py-2 text-muted transition-colors hover:bg-surface-alt hover:text-brand-dark"
      >
        Ingresar
      </Link>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-md bg-brand-soft px-3 py-2 text-xs font-semibold text-brand-dark">
        {session.username} · {ROLE_LABELS[session.role]}
      </span>
      {session.role === "admin" ? (
        <Link
          href="/admin"
          className="block rounded-md px-3 py-2 text-brand-dark transition-colors hover:bg-surface-alt"
        >
          Administración
        </Link>
      ) : null}
      <form action={logoutAction}>
        <button
          type="submit"
          className="rounded-md px-3 py-2 text-muted transition-colors hover:bg-surface-alt hover:text-brand-dark"
        >
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}
