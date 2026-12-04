"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { aseguradoras, trabajos } from "@/db/schema";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { conValores, limpiarEmail, texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { aseguradoraDeEmpresa } from "@/lib/pertenencia";

const esquemaAseguradora = z.object({
  nombre: z.string().min(2, { error: "Escribe el nombre de la aseguradora." }),
  email: z.email({ error: "El email no es válido." }).nullable(),
});

/** Crea (aseguradoraId = null) o modifica una aseguradora de la empresa. */
export async function guardarAseguradora(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // El id viaja en un campo oculto; guardar() comprueba que la aseguradora es de la empresa.
  return conValores(formData, await guardar(textoOpcional(formData.get("id")), formData));
}

async function guardar(aseguradoraId: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();

  const email = limpiarEmail(formData.get("email"));
  const datos = esquemaAseguradora.safeParse({
    nombre: texto(formData.get("nombre")),
    email: email === "" ? null : email,
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };

  const valores = {
    ...datos.data,
    nif: textoOpcional(formData.get("nif"))?.toUpperCase() ?? null,
    personaContacto: textoOpcional(formData.get("personaContacto")),
    telefono: textoOpcional(formData.get("telefono")),
    notas: textoOpcional(formData.get("notas")),
  };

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
  const usuario = await exigirUsuarioEmpresa();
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
