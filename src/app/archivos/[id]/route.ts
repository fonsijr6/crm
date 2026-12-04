import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { adjuntos } from "@/db/schema";
import { usuarioActual } from "@/lib/dal";
import { trabajoAccesible } from "@/lib/pertenencia";
import { responderArchivo } from "@/lib/servir-archivo";

/** Foto de un trabajo: solo para usuarios de la empresa con acceso a ese trabajo. */
export async function GET(_: Request, ctx: RouteContext<"/archivos/[id]">) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response("No encontrado", { status: 404 });

  const [foto] = await db
    .select({ url: adjuntos.url, trabajoId: adjuntos.trabajoId })
    .from(adjuntos)
    .where(and(eq(adjuntos.id, id), eq(adjuntos.empresaId, usuario.empresaId)));
  if (!foto || !(await trabajoAccesible(foto.trabajoId, { ...usuario, empresaId: usuario.empresaId }))) {
    return new Response("No encontrado", { status: 404 });
  }
  return responderArchivo(foto.url);
}
