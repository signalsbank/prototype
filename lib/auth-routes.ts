import type { Role } from "./auth-token";

export type RouteAccess = "public" | "admin";

// La consulta de señales es pública: catálogo, fichas y visor no requieren
// sesión. El acceso queda reservado únicamente para las tareas de gestión.
const PUBLIC_PATHS = ["/", "/demo", "/login", "/forbidden", "/catalog", "/signals"] as const;
const ADMIN_PREFIXES = ["/admin"] as const;

function matchesPath(pathname: string, path: string): boolean {
  return pathname === path || pathname === `${path}/`;
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function classifyRoute(pathname: string): RouteAccess {
  if (PUBLIC_PATHS.some((path) => matchesPath(pathname, path))) return "public";
  if (ADMIN_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) return "admin";
  return "public";
}

export function canAccessRoute(access: RouteAccess, role: Role | null): boolean {
  if (access === "public") return true;
  return role === "admin";
}

export function isProtectedRoute(pathname: string): boolean {
  return classifyRoute(pathname) === "admin";
}
