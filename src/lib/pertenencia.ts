/**
 * Comprobaciones de pertenencia: un formulario puede traer identificadores
 * manipulados, así que antes de usar un cliente, aseguradora, técnico o
 * trabajo verificamos que es de la empresa del usuario conectado.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { aseguradoras, clientes, trabajos, usuarios } from "@/db/schema";

const esUuid = (id: string) => z.uuid().safeParse(id).success;

export async function clienteDeEmpresa(id: string, empresaId: string) {
  if (!esUuid(id)) return null;
  const [fila] = await db
    .select({ id: clientes.id, nombre: clientes.nombre })
    .from(clientes)
    .where(and(eq(clientes.id, id), eq(clientes.empresaId, empresaId)));
  return fila ?? null;
}

export async function aseguradoraDeEmpresa(id: string, empresaId: string) {
  if (!esUuid(id)) return null;
  const [fila] = await db
    .select({ id: aseguradoras.id, nombre: aseguradoras.nombre })
    .from(aseguradoras)
    .where(and(eq(aseguradoras.id, id), eq(aseguradoras.empresaId, empresaId)));
  return fila ?? null;
}

export async function tecnicoDeEmpresa(id: string, empresaId: string) {
  if (!esUuid(id)) return null;
  const [fila] = await db
    .select({ id: usuarios.id, nombre: usuarios.nombre })
    .from(usuarios)
    .where(and(eq(usuarios.id, id), eq(usuarios.empresaId, empresaId), eq(usuarios.activo, true)));
  return fila ?? null;
}

export async function trabajoDeEmpresa(id: string, empresaId: string) {
  if (!esUuid(id)) return null;
  const [fila] = await db
    .select({
      id: trabajos.id,
      estado: trabajos.estado,
      tecnicoId: trabajos.tecnicoId,
      fechaCita: trabajos.fechaCita,
      fechaFinalizacion: trabajos.fechaFinalizacion,
    })
    .from(trabajos)
    .where(and(eq(trabajos.id, id), eq(trabajos.empresaId, empresaId)));
  return fila ?? null;
}
