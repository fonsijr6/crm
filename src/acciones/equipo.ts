"use server";

import { refresh, revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { usuarios } from "@/db/schema";
import type { Credenciales } from "@/acciones/admin";
import { exigirPropietario } from "@/lib/dal";
import { esDuplicado } from "@/lib/errores";
import { conValores, limpiarEmail, texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { cifrarPassword, generarPasswordTemporal } from "@/lib/password";
import { cerrarTodasLasSesiones } from "@/lib/sesion";

export type EstadoEquipo = (NonNullable<EstadoFormulario> & { credenciales?: Credenciales }) | undefined;

/** Empleado de la propia empresa (nunca el propio usuario ni otro responsable). */
async function empleadoDeEmpresa(usuarioId: string, empresaId: string) {
  if (!z.uuid().safeParse(usuarioId).success) return null;
  const [fila] = await db
    .select({ id: usuarios.id, nombre: usuarios.nombre, email: usuarios.email })
    .from(usuarios)
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.empresaId, empresaId), eq(usuarios.rol, "empleado")));
  return fila ?? null;
}

// ---------------------------------------------------------------------------
// Dar de alta un empleado
// ---------------------------------------------------------------------------

const esquemaEmpleado = z.object({
  nombre: z.string().min(2, { error: "Escribe el nombre del empleado." }),
  email: z.email({ error: "Escribe un email válido: lo usará para entrar." }),
});

export async function crearEmpleado(_: EstadoEquipo, formData: FormData): Promise<EstadoEquipo> {
  const resultado = await alta(formData);
  return resultado?.credenciales ? resultado : conValores(formData, resultado);
}

async function alta(formData: FormData): Promise<EstadoEquipo> {
  const responsable = await exigirPropietario();

  const datos = esquemaEmpleado.safeParse({
    nombre: texto(formData.get("nombre")),
    email: limpiarEmail(formData.get("email")),
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };

  const password = generarPasswordTemporal();
  try {
    await db.insert(usuarios).values({
      empresaId: responsable.empresaId,
      nombre: datos.data.nombre,
      email: datos.data.email,
      telefono: textoOpcional(formData.get("telefono")),
      oficio: textoOpcional(formData.get("oficio")),
      passwordHash: await cifrarPassword(password),
      rol: "empleado",
      debeCambiarPassword: true,
    });
  } catch (error) {
    if (esDuplicado(error)) return { errores: { email: ["Ya existe un usuario con este email."] } };
    throw error;
  }

  revalidatePath("/panel", "layout");
  return { ok: true, credenciales: { nombre: datos.data.nombre, email: datos.data.email, password } };
}

// ---------------------------------------------------------------------------
// Desactivar / reactivar
// ---------------------------------------------------------------------------

export async function cambiarActivoEmpleado(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const responsable = await exigirPropietario();
  const empleado = await empleadoDeEmpresa(texto(formData.get("usuarioId")), responsable.empresaId);
  if (!empleado) return { mensaje: "Empleado no encontrado." };

  const activo = formData.get("activo") === "true";
  await db.update(usuarios).set({ activo }).where(eq(usuarios.id, empleado.id));
  // Al desactivarlo se cierran sus sesiones: deja de tener acceso en ese momento.
  if (!activo) await cerrarTodasLasSesiones(empleado.id);

  revalidatePath("/panel", "layout");
  refresh();
  return { ok: true, mensaje: activo ? `${empleado.nombre} puede volver a entrar.` : `${empleado.nombre} ya no puede entrar.` };
}

// ---------------------------------------------------------------------------
// Restablecer contraseña de un empleado
// ---------------------------------------------------------------------------

export async function restablecerPasswordEmpleado(_: EstadoEquipo, formData: FormData): Promise<EstadoEquipo> {
  const responsable = await exigirPropietario();
  const empleado = await empleadoDeEmpresa(texto(formData.get("usuarioId")), responsable.empresaId);
  if (!empleado) return { mensaje: "Empleado no encontrado." };

  const password = generarPasswordTemporal();
  await db
    .update(usuarios)
    .set({
      passwordHash: await cifrarPassword(password),
      debeCambiarPassword: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
    })
    .where(eq(usuarios.id, empleado.id));
  await cerrarTodasLasSesiones(empleado.id);

  return { ok: true, credenciales: { nombre: empleado.nombre, email: empleado.email, password } };
}
