import { NextResponse, type NextRequest } from "next/server";
import { classifyRoute, isProtectedRoute } from "@/lib/auth-routes";
import { readCatalog } from "@/lib/catalog";
import { FORBIDDEN_HTML } from "@/lib/forbidden-html";
import { NOT_FOUND_HTML } from "@/lib/not-found-html";
import {
  createSessionToken,
  getExpiredSession,
  getSessionCookieOptions,
  getSessionSecret,
  isAdminExpired,
  refreshAdminSession,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth-token";

function isPrefetch(request: NextRequest): boolean {
  return (
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch" ||
    request.headers.get("x-middleware-prefetch") === "1"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const now = Date.now();
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = rawToken
    ? verifySessionToken(rawToken, getSessionSecret(), now)
    : null;

  const redirectTo = (destination: string) =>
    NextResponse.redirect(new URL(destination, request.url));

  if (session && isAdminExpired(session, now)) {
    // Al llegar al login se limpia la cookie y se deja ver el mensaje de expiración.
    const response = pathname === "/login" ? NextResponse.next() : redirectTo("/login?expired=1");
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  // El token del Administrador vence por inactividad al mismo tiempo que su
  // `exp`. Se verifica la firma para distinguir una sesión vencida de una
  // cookie inválida y mostrar el mensaje de expiración.
  const expiredSession =
    !session && rawToken
      ? getExpiredSession(rawToken, getSessionSecret(), now)
      : null;
  if (expiredSession?.role === "admin") {
    const response = redirectTo("/login?expired=1");
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  // La ficha es pública, pero una señal inexistente o dada de baja debe
  // responder 404 antes de que empiece el streaming de la página.
  if (pathname.startsWith("/signals/")) {
    const rawId = pathname.slice("/signals/".length).split("/")[0] ?? "";
    let id = "";
    try {
      id = decodeURIComponent(rawId);
    } catch {
      id = "";
    }

    if (!id) {
      return new NextResponse(NOT_FOUND_HTML, {
        status: 404,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }

    try {
      const records = await readCatalog();
      const record = records.find((item) => item.id === id);
      if (!record || (record.status === "deleted" && session?.role !== "admin")) {
        return new NextResponse(NOT_FOUND_HTML, {
          status: 404,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      }
    } catch {
      // Si el catálogo no se puede leer, la página muestra su estado de error.
    }
  }

  if (session && pathname === "/login") {
    return redirectTo("/catalog");
  }

  if (!session && isProtectedRoute(pathname)) {
    const next = `${pathname}${search}`;
    const response = redirectTo(`/login?next=${encodeURIComponent(next)}`);
    if (rawToken) response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  // El Consultor recibe un 403 real al intentar acceder a /admin.
  // Respondemos desde el proxy porque el streaming del layout ya habría fijado el status en 200.
  // La página también verifica el rol con requireAdmin() como defensa en profundidad.
  if (session && classifyRoute(pathname) === "admin" && session.role !== "admin") {
    return new NextResponse(FORBIDDEN_HTML, {
      status: 403,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  // La renovación deslizante sólo aplica a navegaciones del administrador.
  // Se omiten acciones del servidor y prefetch para no extender la sesión sin interacción.
  if (session?.role === "admin" && request.method === "GET" && !isPrefetch(request)) {
    const refreshed = refreshAdminSession(session, now);
    const token = createSessionToken(refreshed);

    request.cookies.set(SESSION_COOKIE_NAME, token);
    const response = NextResponse.next();
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico$|edf/|files/).*)"],
};
