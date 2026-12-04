"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { clientes, trabajos } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { TIPOS_CLIENTE } from "@/lib/etiquetas";
import { conValores, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import {
  campos,
  codigoPostalOpcional,
  emailOpcional,
  erroresDe,
  MAX,
  nifOpcional,
  obligatorio,
  opcional,
  telefonoOpcional,
} from "@/lib/validaciones";
import { clienteDeEmpresa } from "@/lib/pertenencia";

const esquemaCliente = z.object({
  nombre: obligatorio("Escribe el nombre del cliente."),
  tipo: z.enum(TIPOS_CLIENTE, { error: "Elige un tipo de cliente." }),
  email: emailOpcional,
  telefono: telefonoOpcional,
  nif: nifOpcional,
  direccion: opcional(MAX.direccion),
  codigoPostal: codigoPostalOpcional,
  localidad: opcional(MAX.localidad),
  provincia: opcional(MAX.localidad),
  notas: opcional(MAX.nota),
});
const CAMPOS = ["nombre", "tipo", "email", "telefono", "nif", "direccion", "codigoPostal", "localidad", "provincia", "notas"] as const;

/** Crea (clienteId = null) o modifica un cliente de la empresa del usuario. */
export async function guardarCliente(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // El id viaja en un campo oculto; guardar() comprueba que el cliente es de la empresa.
  return conValores(formData, await guardar(textoOpcional(formData.get("id")), formData));
}

async function guardar(clienteId: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();

  const leidos = campos(formData, CAMPOS);
  const datos = esquemaCliente.safeParse({ ...leidos, tipo: leidos.tipo || "particular" });
  if (!datos.success) return { errores: erroresDe(datos.error) };
  const valores = datos.data;

  let id = clienteId;
  if (id) {
    if (!(await clienteDeEmpresa(id, usuario.empresaId))) return { mensaje: "Cliente no encontrado." };
    await db
      .update(clientes)
      .set(valores)
      .where(and(eq(clientes.id, id), eq(clientes.empresaId, usuario.empresaId)));
  } else {
    const [nuevo] = await db
      .insert(clientes)
      .values({ ...valores, empresaId: usuario.empresaId })
      .returning({ id: clientes.id });
    id = nuevo.id;
  }

  revalidatePath("/panel", "layout");
  redirect(`/panel/clientes/${id}`);
}

/** Borra un cliente solo si no tiene trabajos (los expedientes nunca se pierden). */
export async function borrarCliente(clienteId: string): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  if (!(await clienteDeEmpresa(clienteId, usuario.empresaId))) return { mensaje: "Cliente no encontrado." };

  const [{ n }] = await db.select({ n: count() }).from(trabajos).where(eq(trabajos.clienteId, clienteId));
  if (n > 0) {
    return { mensaje: `No se puede borrar: tiene ${n} ${n === 1 ? "trabajo" : "trabajos"}.` };
  }

  await db.delete(clientes).where(and(eq(clientes.id, clienteId), eq(clientes.empresaId, usuario.empresaId)));
  revalidatePath("/panel", "layout");
  redirect("/panel/clientes");
}
