/**
 * Sesiones guardadas en base de datos.
 *
 * El navegador guarda un token aleatorio en una cookie httpOnly. En la base de
 * datos solo guardamos su hash SHA-256, así que aunque alguien leyera la tabla
 * no podría suplantar a nadie. Cerrar sesión o desactivar un usuario o una
 * empresa corta el acceso al instante.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { empresas, sesiones, usuarios } from "@/db/schema";

export const COOKIE_SESION = "sesion";
const DURACION_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function crearSesion(usuarioId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiraEn = new Date(Date.now() + DURACION_MS);

  await db.insert(sesiones).values({ usuarioId, tokenHash: hashToken(token), expiraEn });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiraEn,
  });
}

export async function cerrarSesion() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_SESION)?.value;
  if (token) {
    await db.delete(sesiones).where(eq(sesiones.tokenHash, hashToken(token)));
  }
  cookieStore.delete(COOKIE_SESION);
}

/** Cierra todas las sesiones de un usuario (p. ej. al cambiar o restablecer la contraseña). */
export async function cerrarTodasLasSesiones(usuarioId: string) {
  await db.delete(sesiones).where(eq(sesiones.usuarioId, usuarioId));
}

/**
 * Devuelve el usuario de la sesión actual, o null si no hay sesión válida.
 * Solo es válida si no ha caducado, el usuario está activo y, salvo el
 * superadmin, su empresa también está activa.
 */
export async function leerSesion() {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return null;

  const [fila] = await db
    .select({
      id: usuarios.id,
      nombre: usuarios.nombre,
      email: usuarios.email,
      rol: usuarios.rol,
      activo: usuarios.activo,
      debeCambiarPassword: usuarios.debeCambiarPassword,
      empresaId: usuarios.empresaId,
      empresaNombre: empresas.nombre,
      empresaActiva: empresas.activa,
    })
    .from(sesiones)
    .innerJoin(usuarios, eq(usuarios.id, sesiones.usuarioId))
    .leftJoin(empresas, eq(empresas.id, usuarios.empresaId))
    // Se compara con la hora de la base de datos (now()), no la del servidor web.
    .where(and(eq(sesiones.tokenHash, hashToken(token)), gt(sesiones.expiraEn, sql`now()`)))
    .limit(1);

  if (!fila || !fila.activo) return null;
  if (fila.rol !== "superadmin" && !fila.empresaActiva) return null;

  return {
    id: fila.id,
    nombre: fila.nombre,
    email: fila.email,
    rol: fila.rol,
    debeCambiarPassword: fila.debeCambiarPassword,
    empresaId: fila.empresaId,
    empresaNombre: fila.empresaNombre,
  };
}

export type UsuarioSesion = NonNullable<Awaited<ReturnType<typeof leerSesion>>>;
