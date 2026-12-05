/**
 * Facturas de la suscripción: numeración y desglose del IVA.
 * Módulo normal (sin "server-only"): también lo usan los componentes del navegador.
 */

export type TipoDocumento = "factura" | "recibo";

/** F-2026-0001 (factura) o R-2026-0001 (recibo de pago). */
export const verNumeroDocumento = (tipo: TipoDocumento, anio: number, numero: number) =>
  `${tipo === "factura" ? "F" : "R"}-${anio}-${String(numero).padStart(4, "0")}`;

export const nombreDocumento: Record<TipoDocumento, string> = { factura: "Factura", recibo: "Recibo" };

/** Aviso que llevan los recibos: no sirven como factura. */
export const AVISO_RECIBO = "Este documento es un justificante de pago y no es una factura.";

/**
 * Lo que te pagaron es el total con IVA incluido: se separa en base e IVA.
 * 25,00 € al 21 % → base 20,66 € + IVA 4,34 €.
 */
export function desglosarIva(totalCentimos: number, ivaPorcentaje: number) {
  const baseCentimos = Math.round((totalCentimos * 100) / (100 + ivaPorcentaje));
  return { baseCentimos, cuotaIvaCentimos: totalCentimos - baseCentimos, totalCentimos };
}

/** Dirección en una línea: «C/ Mayor 1, 28001 Madrid, Madrid». */
export const unirDireccion = (
  direccion: string | null,
  codigoPostal: string | null,
  localidad: string | null,
  provincia: string | null,
) =>
  [direccion, [codigoPostal, localidad].filter(Boolean).join(" "), provincia !== localidad ? provincia : null]
    .filter(Boolean)
    .join(", ") || null;
