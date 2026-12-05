import * as z from "zod";
import { esPropietario, usuarioActual } from "@/lib/dal";
import { responderPdfFactura } from "@/lib/pdf-factura";

/** PDF de una factura: el superadmin, cualquiera; el responsable de una empresa, solo las suyas. */
export async function GET(_: Request, ctx: RouteContext<"/archivos/factura/[id]/pdf">) {
  const usuario = await usuarioActual();
  if (!usuario || usuario.debeCambiarPassword) return new Response("No autorizado", { status: 401 });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response("No encontrada", { status: 404 });

  if (usuario.rol === "superadmin") return responderPdfFactura(id);
  if (usuario.empresaId && esPropietario(usuario)) return responderPdfFactura(id, usuario.empresaId);
  return new Response("No autorizado", { status: 403 });
}
