import { usuarioActual } from "@/lib/dal";
import { presupuestoAccesible } from "@/lib/presupuestos";
import { responderArchivo } from "@/lib/servir-archivo";

/** Firma con la que el cliente aceptó un presupuesto: solo para usuarios con acceso a él. */
export async function GET(_: Request, ctx: RouteContext<"/archivos/presupuesto/[id]/firma">) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const { id } = await ctx.params;
  const p = await presupuestoAccesible(id, { ...usuario, empresaId: usuario.empresaId });
  return responderArchivo(p?.firmaUrl);
}
