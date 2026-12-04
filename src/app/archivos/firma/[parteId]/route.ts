import { usuarioActual } from "@/lib/dal";
import { parteAccesible } from "@/lib/pertenencia";
import { responderArchivo } from "@/lib/servir-archivo";

/** Firma del cliente en un parte: solo para usuarios con acceso a ese trabajo. */
export async function GET(_: Request, ctx: RouteContext<"/archivos/firma/[parteId]">) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const { parteId } = await ctx.params;
  const parte = await parteAccesible(parteId, { ...usuario, empresaId: usuario.empresaId });
  return responderArchivo(parte?.firmaUrl);
}
