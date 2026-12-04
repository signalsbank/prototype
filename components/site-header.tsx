import Link from "next/link";
import { Suspense } from "react";
import { SessionNav } from "./session-nav";

const navItems = [
  { href: "/", label: "Inicio" },
  { href: "/demo", label: "Demo" },
  { href: "/catalog", label: "Catálogo" },
] as const;

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-md"
          aria-label="BioSignal, ir al inicio"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-surface"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path
                d="M2 12h4l2-6 4 12 3-8 2 2h5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="text-lg font-semibold tracking-tight">BioSignal</span>
        </Link>

        <nav aria-label="Navegación principal">
          <ul className="flex flex-wrap items-center gap-1 text-sm font-medium sm:gap-2">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block rounded-md px-3 py-2 text-muted transition-colors hover:bg-surface-alt hover:text-brand-dark"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Suspense fallback={<span className="block h-9 w-24" aria-hidden="true" />}>
                <SessionNav />
              </Suspense>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
