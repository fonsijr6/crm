"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { empresas, usuarios } from "@/db/schema";
import { exigirSuperadmin } from "@/lib/dal";
import { esDuplicado } from "@/lib/errores";
import { conValores, limpiarEmail, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { cifrarPassword, generarPasswordTemporal } from "@/lib/password";
import { cerrarTodasLasSesiones } from "@/lib/sesion";

/** Credenciales que se muestran UNA sola vez al administrador para que se las pase al cliente. */
export type Credenciales = { nombre: string; email: string; password: string };

// ---------------------------------------------------------------------------
// Dar de alta una empresa junto con su usuario propietario
// ---------------------------------------------------------------------------

const esquemaEmpresa = z.object({
  nombre: z.string().min(2, { error: "Escribe el nombre de la empresa." }),
  propietarioNombre: z.string().min(2, { error: "Escribe el nombre del responsable." }),
  propietarioEmail: z.email({ error: "Escribe un email válido." }),
  email: z.email({ error: "Escribe un email válido." }).nullable(),
});

export type EstadoAltaEmpresa =
  | (NonNullable<EstadoFormulario> & {
      creada?: { empresaId: string; credenciales: Credenciales };
    })
  | undefined;

export async function crearEmpresa(
  _: EstadoAltaEmpresa,
  formData: FormData,
): Promise<EstadoAltaEmpresa> {
  const resultado = await alta(formData);
  return resultado?.creada ? resultado : conValores(formData, resultado);
}

async function alta(formData: FormData): Promise<EstadoAltaEmpresa> {
  await exigirSuperadmin();

  const emailEmpresa = limpiarEmail(formData.get("email"));
  const datos = esquemaEmpresa.safeParse({
    nombre: String(formData.get("nombre") ?? "").trim(),
    propietarioNombre: String(formData.get("propietarioNombre") ?? "").trim(),
    propietarioEmail: limpiarEmail(formData.get("propietarioEmail")),
    email: emailEmpresa === "" ? null : emailEmpresa,
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };

  const empresaId = randomUUID();
  const password = generarPasswordTemporal();

  try {
    // Las dos inserciones van juntas: o se crean ambas o ninguna.
    await db.batch([
      db.insert(empresas).values({
        id: empresaId,
        nombre: datos.data.nombre,
        nif: textoOpcional(formData.get("nif"))?.toUpperCase() ?? null,
        gremio: textoOpcional(formData.get("gremio")),
        email: datos.data.email,
        telefono: textoOpcional(formData.get("telefono")),
        direccion: textoOpcional(formData.get("direccion")),
        codigoPostal: textoOpcional(formData.get("codigoPostal")),
        localidad: textoOpcional(formData.get("localidad")),
        provincia: textoOpcional(formData.get("provincia")),
      }),
      db.insert(usuarios).values({
        empresaId,
        nombre: datos.data.propietarioNombre,
        email: datos.data.propietarioEmail,
        passwordHash: await cifrarPassword(password),
        rol: "propietario",
        debeCambiarPassword: true,
      }),
    ]);
  } catch (error) {
    if (esDuplicado(error)) {
      return { errores: { propietarioEmail: ["Ya existe un usuario con este email."] } };
    }
    throw error;
  }

  revalidatePath("/admin");
  return {
    creada: {
      empresaId,
      credenciales: {
        nombre: datos.data.propietarioNombre,
        email: datos.data.propietarioEmail,
        password,
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Suspender / reactivar una empresa
// ---------------------------------------------------------------------------

export async function cambiarEstadoEmpresa(empresaId: string, activa: boolean) {
  await exigirSuperadmin();
  if (!z.uuid().safeParse(empresaId).success) return;

  await db.update(empresas).set({ activa }).where(eq(empresas.id, empresaId));
  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${empresaId}`);
}

// ---------------------------------------------------------------------------
// Restablecer la contraseña de un usuario de una empresa
// ---------------------------------------------------------------------------

export type EstadoRestablecer = { credenciales?: Credenciales; mensaje?: string } | undefined;

export async function restablecerPassword(_: EstadoRestablecer, formData: FormData): Promise<EstadoRestablecer> {
  await exigirSuperadmin();
  const usuarioId = String(formData.get("usuarioId") ?? "");
  if (!z.uuid().safeParse(usuarioId).success) return { mensaje: "Usuario no válido." };

  const password = generarPasswordTemporal();
  const [usuario] = await db
    .update(usuarios)
    .set({
      passwordHash: await cifrarPassword(password),
      debeCambiarPassword: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
    })
    // Nunca se puede restablecer así la contraseña de otro superadmin.
    .where(and(eq(usuarios.id, usuarioId), ne(usuarios.rol, "superadmin")))
    .returning({ nombre: usuarios.nombre, email: usuarios.email });

  if (!usuario) return { mensaje: "No se ha encontrado el usuario." };

  await cerrarTodasLasSesiones(usuarioId);
  return { credenciales: { ...usuario, password } };
}
