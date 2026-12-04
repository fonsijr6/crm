/**
 * Comprobación rápida: si no hay cookie de sesión, manda a /login antes de
 * cargar la página. La comprobación de verdad (contra la base de datos) la
 * hace cada página y acción con las funciones de src/lib/dal.ts.
 */
import { NextResponse, type NextRequest } from "next/server";

const COOKIE_SESION = "sesion"; // igual que en src/lib/sesion.ts

export function proxy(request: NextRequest) {
  if (!request.cookies.has(COOKIE_SESION)) {
    const url = new URL("/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/panel/:path*", "/cambiar-password", "/archivos/:path*"],
};
