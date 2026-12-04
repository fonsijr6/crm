import { usuarioActual } from "@/lib/dal";
import { presupuestoAccesible, responderPdfPresupuesto } from "@/lib/presupuestos";

/** PDF de un presupuesto: solo para usuarios con acceso a él. */
export async function GET(_: Request, ctx: RouteContext<"/archivos/presupuesto/[id]/pdf">) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const { id } = await ctx.params;
  const p = await presupuestoAccesible(id, { ...usuario, empresaId: usuario.empresaId });
  if (!p) return new Response("No encontrado", { status: 404 });
  return responderPdfPresupuesto(p.id);
}
