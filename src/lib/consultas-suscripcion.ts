import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { ajustesFacturacion, empresas, facturas, pagosSuscripcion } from "@/db/schema";

/**
 * Último día pagado (el mayor `cubreHasta` de sus pagos confirmados) como "AAAA-MM-DD", para usar dentro de un select de empresas.
 * - Los nombres de tabla van escritos a mano: Drizzle pone `${empresas.id}` como "id" a secas y, dentro de la
 *   subconsulta, "id" sería el del pago, no el de la empresa.
 * - El ::text hace falta: sin él, el driver devuelve un Date y las comparaciones con fechas en texto fallan.
 */
export const pagadoHastaSql = sql<string | null>`(
  select max(p.cubre_hasta)::text from pagos_suscripcion p
  where p.empresa_id = "empresas"."id" and p.confirmado
)`;

/** Datos de suscripción de una empresa. */
export async function suscripcionDe(empresaId: string) {
  const [fila] = await db
    .select({
      cuotaCentimos: empresas.cuotaCentimos,
      pruebaHasta: empresas.pruebaHasta,
      pagadoHasta: pagadoHastaSql,
    })
    .from(empresas)
    .where(eq(empresas.id, empresaId));
  return fila ?? null;
}

/** Pagos de una empresa (con su factura, si la tiene), del más reciente al más antiguo. */
export function pagosDe(empresaId: string) {
  return db
    .select({
      id: pagosSuscripcion.id,
      importeCentimos: pagosSuscripcion.importeCentimos,
      fecha: pagosSuscripcion.fecha,
      metodo: pagosSuscripcion.metodo,
      cubreDesde: pagosSuscripcion.cubreDesde,
      cubreHasta: pagosSuscripcion.cubreHasta,
      nota: pagosSuscripcion.nota,
      confirmado: pagosSuscripcion.confirmado,
      facturaId: facturas.id,
      facturaTipo: facturas.tipo,
      facturaConcepto: facturas.concepto,
      facturaAnio: facturas.anio,
      facturaNumero: facturas.numero,
      facturaEnviadaEn: facturas.enviadaEn,
      facturaEnviadaA: facturas.enviadaA,
    })
    .from(pagosSuscripcion)
    .leftJoin(facturas, eq(facturas.pagoId, pagosSuscripcion.id))
    .where(eq(pagosSuscripcion.empresaId, empresaId))
    .orderBy(desc(pagosSuscripcion.fecha), desc(pagosSuscripcion.creadoEn));
}

/** ¿Tiene la empresa algún aviso de pago sin confirmar? */
export async function hayPagoPorConfirmar(empresaId: string) {
  const [fila] = await db
    .select({ id: pagosSuscripcion.id })
    .from(pagosSuscripcion)
    .where(and(eq(pagosSuscripcion.empresaId, empresaId), eq(pagosSuscripcion.confirmado, false)))
    .limit(1);
  return !!fila;
}

/** Tus datos fiscales y de pago (null si aún no los has rellenado). */
export async function ajustesDeFacturacion() {
  const [fila] = await db.select().from(ajustesFacturacion).where(eq(ajustesFacturacion.id, 1));
  return fila ?? null;
}

export type AjustesFacturacion = NonNullable<Awaited<ReturnType<typeof ajustesDeFacturacion>>>;
