/**
 * Capa de acceso: cada página y cada acción del servidor debe empezar
 * llamando a una de estas funciones. Son la verdadera protección; el
 * proxy solo hace una redirección rápida.
 */
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { leerSesion, type UsuarioSesion } from "./sesion";

/** Usuario actual (o null). Se consulta una sola vez por petición. */
export const usuarioActual = cache(leerSesion);

/** Exige sesión iniciada. Si debe cambiar la contraseña, le manda a hacerlo. */
export async function exigirUsuario(): Promise<UsuarioSesion> {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/login");
  if (usuario.debeCambiarPassword) redirect("/cambiar-password");
  return usuario;
}

/** Solo para ti (superadmin). */
export async function exigirSuperadmin(): Promise<UsuarioSesion> {
  const usuario = await exigirUsuario();
  if (usuario.rol !== "superadmin") redirect("/panel");
  return usuario;
}

/** Para dueños y empleados de una empresa. Devuelve el usuario con su empresaId garantizado. */
export async function exigirUsuarioEmpresa(): Promise<UsuarioSesion & { empresaId: string }> {
  const usuario = await exigirUsuario();
  if (usuario.rol === "superadmin" || !usuario.empresaId) redirect("/admin");
  return { ...usuario, empresaId: usuario.empresaId };
}

/** Solo para el responsable de la empresa (gestiona clientes, aseguradoras, equipo y asignaciones). */
export async function exigirPropietario(): Promise<UsuarioSesion & { empresaId: string }> {
  const usuario = await exigirUsuarioEmpresa();
  if (usuario.rol !== "propietario") redirect("/panel");
  return usuario;
}

export const esPropietario = (usuario: Pick<UsuarioSesion, "rol">) => usuario.rol === "propietario";

/** A dónde mandar a cada usuario después de entrar. */
export function inicioSegunRol(usuario: Pick<UsuarioSesion, "rol" | "debeCambiarPassword">) {
  if (usuario.debeCambiarPassword) return "/cambiar-password";
  return usuario.rol === "superadmin" ? "/admin" : "/panel";
}
