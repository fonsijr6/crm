"use server";

import { refresh } from "next/cache";
import { db } from "@/db";
import { eventosTrabajo } from "@/db/schema";
import { notaAviso, TIPOS_AVISO, type TipoAviso } from "@/lib/avisos";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { trabajoAccesible } from "@/lib/pertenencia";

/**
 * Anota en el historial del trabajo que se ha abierto WhatsApp con un aviso para el cliente.
 * (El envío lo hace el autónomo desde su WhatsApp; aquí solo queda constancia.)
 */
export async function registrarAviso(trabajoId: string, tipo: TipoAviso): Promise<{ ok: boolean }> {
  const usuario = await exigirUsuarioEmpresa();
  if (!TIPOS_AVISO.includes(tipo)) return { ok: false };
  const trabajo = await trabajoAccesible(trabajoId, usuario);
  if (!trabajo) return { ok: false };

  await db.insert(eventosTrabajo).values({
    empresaId: usuario.empresaId,
    trabajoId: trabajo.id,
    usuarioId: usuario.id,
    aviso: tipo,
    nota: notaAviso[tipo],
  });
  refresh();
  return { ok: true };
}
