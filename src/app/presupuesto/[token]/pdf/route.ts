import { presupuestoPorToken } from "@/lib/presupuesto-publico";
import { responderPdfPresupuesto } from "@/lib/presupuestos";

/** PDF para el cliente, desde el enlace que se le envió. */
export async function GET(_: Request, ctx: RouteContext<"/presupuesto/[token]/pdf">) {
  const { token } = await ctx.params;
  const p = await presupuestoPorToken(token);
  if (!p) return new Response("Enlace no válido", { status: 404 });
  return responderPdfPresupuesto(p.id);
}
