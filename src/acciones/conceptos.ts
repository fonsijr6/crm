"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { conceptos } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { conValores, texto, type EstadoFormulario } from "@/lib/formularios";
import { leerEuros, TIPOS_IVA, UNIDADES } from "@/lib/importes";

const esquemaConcepto = z.object({
  nombre: z
    .string()
    .min(2, { error: "Escribe el nombre del servicio o material." })
    .max(200, { error: "El nombre es demasiado largo (máximo 200 caracteres)." }),
  unidad: z.enum(UNIDADES, { error: "Elige una unidad." }),
  precioCentimos: z
    .number({ error: "Escribe un precio válido, por ejemplo 45,50." })
    .int()
    .max(100_000_000, { error: "El precio es demasiado alto." }),
  ivaPorcentaje: z.union(TIPOS_IVA.map((t) => z.literal(t)), { error: "Elige el tipo de IVA." }),
});

/** Crea (id vacío) o modifica un servicio o material de la lista de precios. Solo el responsable. */
export async function guardarConcepto(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  return conValores(formData, await guardar(texto(formData.get("id")) || null, formData));
}

async function guardar(id: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const datos = esquemaConcepto.safeParse({
    nombre: texto(formData.get("nombre")),
    unidad: texto(formData.get("unidad")),
    precioCentimos: leerEuros(texto(formData.get("precio"))) ?? undefined,
    ivaPorcentaje: Number(texto(formData.get("iva"))),
  });
  if (!datos.success) {
    const { precioCentimos, ivaPorcentaje, ...resto } = z.flattenError(datos.error).fieldErrors;
    return { errores: { ...resto, precio: precioCentimos, iva: ivaPorcentaje } };
  }

  if (id) {
    if (!z.uuid().safeParse(id).success) return { mensaje: "Concepto no encontrado." };
    const [cambiado] = await db
      .update(conceptos)
      .set(datos.data)
      .where(and(eq(conceptos.id, id), eq(conceptos.empresaId, usuario.empresaId)))
      .returning({ id: conceptos.id });
    if (!cambiado) return { mensaje: "Concepto no encontrado." };
  } else {
    await db.insert(conceptos).values({ ...datos.data, empresaId: usuario.empresaId });
  }

  revalidatePath("/panel/precios");
  redirect("/panel/precios");
}

/**
 * Borra un concepto de la lista. Los presupuestos guardan una copia de cada línea,
 * así que borrar un concepto no altera ningún presupuesto ya hecho.
 */
export async function borrarConcepto(id: string): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  if (!z.uuid().safeParse(id).success) return { mensaje: "Concepto no encontrado." };
  await db.delete(conceptos).where(and(eq(conceptos.id, id), eq(conceptos.empresaId, usuario.empresaId)));
  revalidatePath("/panel/precios");
  redirect("/panel/precios");
}
