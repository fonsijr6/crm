"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { empresas, usuarios } from "@/db/schema";
import { exigirSuperadmin } from "@/lib/dal";
import { esDuplicado } from "@/lib/errores";
import { conValores, type EstadoFormulario } from "@/lib/formularios";
import {
  campos,
  codigoPostalOpcional,
  emailObligatorio,
  emailOpcional,
  erroresDe,
  MAX,
  MAX_CENTIMOS,
  nifOpcional,
  obligatorio,
  opcional,
  telefonoOpcional,
} from "@/lib/validaciones";
import { cifrarPassword, generarPasswordTemporal } from "@/lib/password";
import { cerrarTodasLasSesiones } from "@/lib/sesion";
import { hoyMadrid, leerEuros } from "@/lib/importes";
import { DIAS_PRUEBA, sumarDias } from "@/lib/suscripcion";

/** Credenciales que se muestran UNA sola vez al administrador para que se las pase al cliente. */
export type Credenciales = { nombre: string; email: string; password: string };

// ---------------------------------------------------------------------------
// Dar de alta una empresa junto con su usuario propietario
// ---------------------------------------------------------------------------

const esquemaEmpresa = z.object({
  nombre: obligatorio("Escribe el nombre de la empresa."),
  propietarioNombre: obligatorio("Escribe el nombre del responsable."),
  propietarioEmail: emailObligatorio(),
  email: emailOpcional,
  nif: nifOpcional,
  gremio: opcional(MAX.corto),
  telefono: telefonoOpcional,
  direccion: opcional(MAX.direccion),
  codigoPostal: codigoPostalOpcional,
  localidad: opcional(MAX.localidad),
  provincia: opcional(MAX.localidad),
  cuota: z
    .string()
    .transform((v) => (v === "" ? null : leerEuros(v)))
    .refine((v) => v === null || v >= 0, { error: "Escribe una cuota válida, por ejemplo 25 o 29,90." })
    .refine((v) => v === null || v <= MAX_CENTIMOS, { error: "La cuota es demasiado alta." }),
  prueba: z.string().transform((v) => v === "on"),
});
const CAMPOS_EMPRESA = [
  "nombre",
  "propietarioNombre",
  "propietarioEmail",
  "email",
  "nif",
  "gremio",
  "telefono",
  "direccion",
  "codigoPostal",
  "localidad",
  "provincia",
  "cuota",
  "prueba",
] as const;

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

  const datos = esquemaEmpresa.safeParse(campos(formData, CAMPOS_EMPRESA));
  if (!datos.success) return { errores: erroresDe(datos.error) };
  const d = datos.data;

  const empresaId = randomUUID();
  const password = generarPasswordTemporal();

  try {
    // Las dos inserciones van juntas: o se crean ambas o ninguna.
    await db.batch([
      db.insert(empresas).values({
        id: empresaId,
        nombre: d.nombre,
        nif: d.nif,
        gremio: d.gremio,
        email: d.email,
        telefono: d.telefono,
        direccion: d.direccion,
        codigoPostal: d.codigoPostal,
        localidad: d.localidad,
        provincia: d.provincia,
        cuotaCentimos: d.cuota,
        pruebaHasta: d.prueba ? sumarDias(hoyMadrid(), DIAS_PRUEBA) : null,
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
