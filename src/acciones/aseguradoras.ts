"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { aseguradoras, trabajos } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { conValores, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { campos, emailOpcional, erroresDe, MAX, nifOpcional, obligatorio, opcional, telefonoOpcional } from "@/lib/validaciones";
import { aseguradoraDeEmpresa } from "@/lib/pertenencia";

const esquemaAseguradora = z.object({
  nombre: obligatorio("Escribe el nombre de la aseguradora."),
  email: emailOpcional,
  nif: nifOpcional,
  personaContacto: opcional(MAX.nombre),
  telefono: telefonoOpcional,
  notas: opcional(MAX.nota),
});
const CAMPOS = ["nombre", "email", "nif", "personaContacto", "telefono", "notas"] as const;

/** Crea (aseguradoraId = null) o modifica una aseguradora de la empresa. */
export async function guardarAseguradora(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // El id viaja en un campo oculto; guardar() comprueba que la aseguradora es de la empresa.
  return conValores(formData, await guardar(textoOpcional(formData.get("id")), formData));
}

async function guardar(aseguradoraId: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();

  const datos = esquemaAseguradora.safeParse(campos(formData, CAMPOS));
  if (!datos.success) return { errores: erroresDe(datos.error) };
  const valores = datos.data;

  if (aseguradoraId) {
    if (!(await aseguradoraDeEmpresa(aseguradoraId, usuario.empresaId))) {
      return { mensaje: "Aseguradora no encontrada." };
    }
    await db
      .update(aseguradoras)
      .set(valores)
      .where(and(eq(aseguradoras.id, aseguradoraId), eq(aseguradoras.empresaId, usuario.empresaId)));
  } else {
    await db.insert(aseguradoras).values({ ...valores, empresaId: usuario.empresaId });
  }

  revalidatePath("/panel", "layout");
  redirect("/panel/aseguradoras");
}

/** Borra una aseguradora solo si no tiene trabajos asociados. */
export async function borrarAseguradora(aseguradoraId: string): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  if (!(await aseguradoraDeEmpresa(aseguradoraId, usuario.empresaId))) {
    return { mensaje: "Aseguradora no encontrada." };
  }

  const [{ n }] = await db
    .select({ n: count() })
    .from(trabajos)
    .where(eq(trabajos.aseguradoraId, aseguradoraId));
  if (n > 0) {
    return { mensaje: `No se puede borrar: tiene ${n} ${n === 1 ? "siniestro" : "siniestros"}.` };
  }

  await db
    .delete(aseguradoras)
    .where(and(eq(aseguradoras.id, aseguradoraId), eq(aseguradoras.empresaId, usuario.empresaId)));
  revalidatePath("/panel", "layout");
  redirect("/panel/aseguradoras");
}
