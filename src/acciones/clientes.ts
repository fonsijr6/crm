"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { clientes, trabajos } from "@/db/schema";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { TIPOS_CLIENTE } from "@/lib/etiquetas";
import { conValores, limpiarEmail, texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { clienteDeEmpresa } from "@/lib/pertenencia";

const esquemaCliente = z.object({
  nombre: z.string().min(2, { error: "Escribe el nombre del cliente." }),
  tipo: z.enum(TIPOS_CLIENTE, { error: "Elige un tipo de cliente." }),
  email: z.email({ error: "El email no es válido." }).nullable(),
});

/** Crea (clienteId = null) o modifica un cliente de la empresa del usuario. */
export async function guardarCliente(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // El id viaja en un campo oculto; guardar() comprueba que el cliente es de la empresa.
  return conValores(formData, await guardar(textoOpcional(formData.get("id")), formData));
}

async function guardar(clienteId: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();

  const email = limpiarEmail(formData.get("email"));
  const datos = esquemaCliente.safeParse({
    nombre: texto(formData.get("nombre")),
    tipo: texto(formData.get("tipo")) || "particular",
    email: email === "" ? null : email,
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };

  const valores = {
    ...datos.data,
    nif: textoOpcional(formData.get("nif"))?.toUpperCase() ?? null,
    telefono: textoOpcional(formData.get("telefono")),
    direccion: textoOpcional(formData.get("direccion")),
    codigoPostal: textoOpcional(formData.get("codigoPostal")),
    localidad: textoOpcional(formData.get("localidad")),
    provincia: textoOpcional(formData.get("provincia")),
    notas: textoOpcional(formData.get("notas")),
  };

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
  const usuario = await exigirUsuarioEmpresa();
  if (!(await clienteDeEmpresa(clienteId, usuario.empresaId))) return { mensaje: "Cliente no encontrado." };

  const [{ n }] = await db.select({ n: count() }).from(trabajos).where(eq(trabajos.clienteId, clienteId));
  if (n > 0) {
    return { mensaje: `No se puede borrar: tiene ${n} ${n === 1 ? "trabajo" : "trabajos"}.` };
  }

  await db.delete(clientes).where(and(eq(clientes.id, clienteId), eq(clientes.empresaId, usuario.empresaId)));
  revalidatePath("/panel", "layout");
  redirect("/panel/clientes");
}
