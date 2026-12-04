/**
 * Cobros: formas de pago y reglas de saldo. Módulo normal (sin "server-only"):
 * lo usan también los formularios del navegador.
 */
import type { Estado } from "./etiquetas";

export const METODOS_COBRO = ["efectivo", "bizum", "transferencia", "tarjeta", "otro"] as const;
export type MetodoCobro = (typeof METODOS_COBRO)[number];

export const nombreMetodo: Record<MetodoCobro, string> = {
  efectivo: "Efectivo",
  bizum: "Bizum",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
  otro: "Otro",
};

/** Trabajos que ya están hechos y esperan el pago (los que salen en «Por cobrar»). */
export const ESTADOS_POR_COBRAR: Estado[] = ["finalizado", "facturado"];

/** A partir de cuántos días sin cobrar un trabajo terminado se marca como atrasado. */
export const DIAS_ATRASO = 30;

/** Lo que falta por cobrar (nunca negativo). null si el trabajo aún no tiene importe. */
export function pendienteDe(importeCentimos: number | null, cobradoCentimos: number) {
  return importeCentimos === null ? null : Math.max(0, importeCentimos - cobradoCentimos);
}

/**
 * Estado al que pasa el trabajo tras un cambio en sus cobros:
 * - pagado del todo y terminado → «cobrado»;
 * - estaba «cobrado» y ya no cubre el importe → vuelve a `anterior`.
 * null si no cambia. Sin importe no se sabe si está pagado: no se toca el estado.
 */
export function estadoTrasCobro(
  estado: Estado,
  importeCentimos: number | null,
  cobradoCentimos: number,
  anterior: Estado = "finalizado",
): Estado | null {
  if (importeCentimos === null) return null;
  const cubierto = cobradoCentimos >= importeCentimos;
  if (cubierto && importeCentimos > 0 && ESTADOS_POR_COBRAR.includes(estado)) return "cobrado";
  if (!cubierto && estado === "cobrado") return anterior;
  return null;
}
