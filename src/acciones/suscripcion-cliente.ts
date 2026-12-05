"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/db";
import { pagosSuscripcion } from "@/db/schema";
import { METODOS_COBRO, nombreMetodo } from "@/lib/cobros";
import { correoConfigurado, enviarCorreo } from "@/lib/correo";
import { correoAvisoPago } from "@/lib/correo-factura";
import { ajustesDeFacturacion, hayPagoPorConfirmar, suscripcionDe } from "@/lib/consultas-suscripcion";
import { exigirPropietario } from "@/lib/dal";
import { conValores, texto, type EstadoFormulario } from "@/lib/formularios";
import { hoyMadrid, leerEuros, verEuros } from "@/lib/importes";
import { finDePeriodo, inicioSiguientePago } from "@/lib/suscripcion";
import { erroresDe, MAX, MAX_CENTIMOS, opcional } from "@/lib/validaciones";

const esquemaAviso = z.object({
  importe: z
    .string()
    .transform((v) => leerEuros(v))
    .refine((v): v is number => v !== null && v > 0, { error: "Escribe cuánto has pagado, por ejemplo 25." })
    .refine((v) => v <= MAX_CENTIMOS, { error: "El importe es demasiado alto." }),
  metodo: z.enum(METODOS_COBRO, { error: "Elige cómo has pagado." }),
  meses: z.coerce.number().int().min(1).max(12, { error: "Elige cuántos meses pagas." }),
  nota: opcional(MAX.corto * 2),
});

/**
 * El responsable de la empresa avisa de que ha pagado la suscripción (Bizum, transferencia…).
 * Queda pendiente hasta que el superadmin confirme que le ha llegado.
 */
export async function avisarPago(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();

  const datos = esquemaAviso.safeParse({
    importe: texto(formData.get("importe")),
    metodo: texto(formData.get("metodo")),
    meses: texto(formData.get("meses")),
    nota: texto(formData.get("nota")),
  });
  if (!datos.success) return conValores(formData, { errores: erroresDe(datos.error) });
  const d = datos.data;

  if (await hayPagoPorConfirmar(usuario.empresaId)) {
    return { mensaje: "Ya nos has avisado de un pago. En cuanto lo comprobemos, lo verás confirmado aquí." };
  }
  const suscripcion = await suscripcionDe(usuario.empresaId);
  if (!suscripcion) return { mensaje: "Empresa no encontrada." };

  const cubreDesde = inicioSiguientePago(suscripcion.pagadoHasta, suscripcion.pruebaHasta);
  await db.insert(pagosSuscripcion).values({
    empresaId: usuario.empresaId,
    importeCentimos: d.importe,
    fecha: hoyMadrid(),
    metodo: d.metodo,
    cubreDesde,
    cubreHasta: finDePeriodo(cubreDesde, d.meses),
    nota: d.nota,
    confirmado: false,
    avisadoPor: usuario.id,
  });

  // Te avisa por correo, si está configurado. Si falla, el aviso igualmente queda en tu panel.
  const ajustes = await ajustesDeFacturacion();
  if (ajustes?.email && correoConfigurado()) {
    const correo = correoAvisoPago({
      empresa: usuario.empresaNombre ?? "Una empresa",
      persona: usuario.nombre,
      importe: verEuros(d.importe),
      metodo: nombreMetodo[d.metodo],
      meses: d.meses,
      nota: d.nota,
    });
    await enviarCorreo({ para: ajustes.email, ...correo, nombreRemitente: "Plumiks" });
  }

  revalidatePath("/panel", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true, mensaje: "¡Gracias! Hemos recibido tu aviso. En cuanto comprobemos el pago, lo verás confirmado." };
}
