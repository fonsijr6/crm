/**
 * Suscripción de cada empresa al CRM (lo que te pagan a ti): prueba gratis,
 * periodos pagados y estado. Módulo normal (sin "server-only"): lo usan
 * también los formularios del navegador. Las fechas van como "AAAA-MM-DD".
 */
import { hoyMadrid } from "./importes";

/** Días de prueba gratis que se proponen al dar de alta una empresa. */
export const DIAS_PRUEBA = 30;

/** Con cuántos días de antelación se avisa de que la prueba o lo pagado se acaba. */
export const DIAS_AVISO = 7;

/** A partir de cuántos usuarios activos conviene subirle la cuota (tarifa de equipo). */
export const USUARIOS_TARIFA_BASE = 3;

export type EstadoSuscripcion = "sin_cuota" | "prueba" | "al_dia" | "vence_pronto" | "vencida";

export type Suscripcion = {
  estado: EstadoSuscripcion;
  /** Hasta qué día tiene acceso pagado o de prueba (null si nunca lo tuvo). */
  hasta: string | null;
  /** Días que le quedan (≥ 0) o, si está vencida, días que lleva vencida. */
  dias: number | null;
  /** true si nunca ha pagado (para decir «prueba acabada» en vez de «pago vencido»). */
  nuncaPagado: boolean;
};

const aUtc = (fecha: string) => {
  const [a, m, d] = fecha.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
};
const deUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Días de `desde` a `hasta` (negativo si `hasta` es anterior). */
export const diasEntre = (desde: string, hasta: string) => Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);

export const sumarDias = (fecha: string, dias: number) => deUtc(aUtc(fecha) + dias * 86_400_000);

/**
 * Último día que cubren `meses` meses empezando en `desde`:
 * 2026-01-15 + 1 mes → 2026-02-14; 2026-01-31 + 1 mes → 2026-02-28.
 */
export function finDePeriodo(desde: string, meses: number) {
  const [a, m, d] = desde.split("-").map(Number);
  const ultimoDiaMes = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  const mismoDia = Date.UTC(a, m - 1 + meses, Math.min(d, ultimoDiaMes));
  // Si el día no existe en el mes destino (31 → feb), el periodo acaba el último día de ese mes.
  return d > ultimoDiaMes ? deUtc(mismoDia) : deUtc(mismoDia - 86_400_000);
}

/** Desde qué día debería empezar a contar el próximo pago. */
export function inicioSiguientePago(pagadoHasta: string | null, pruebaHasta: string | null, hoy = hoyMadrid()) {
  const fin = [pagadoHasta, pruebaHasta].filter((f): f is string => !!f).sort().at(-1);
  return fin ? sumarDias(fin, 1) : hoy;
}

export function estadoSuscripcion(
  e: { cuotaCentimos: number | null; pruebaHasta: string | null; pagadoHasta: string | null },
  hoy = hoyMadrid(),
): Suscripcion {
  const nuncaPagado = !e.pagadoHasta;

  if (e.pagadoHasta && e.pagadoHasta >= hoy) {
    const dias = diasEntre(hoy, e.pagadoHasta);
    // Si además tiene prueba más allá de lo pagado, cuenta hasta el final de la prueba.
    if (e.pruebaHasta && e.pruebaHasta > e.pagadoHasta) {
      return { estado: "prueba", hasta: e.pruebaHasta, dias: diasEntre(hoy, e.pruebaHasta), nuncaPagado };
    }
    return { estado: dias < DIAS_AVISO ? "vence_pronto" : "al_dia", hasta: e.pagadoHasta, dias, nuncaPagado };
  }
  if (e.pruebaHasta && e.pruebaHasta >= hoy) {
    return { estado: "prueba", hasta: e.pruebaHasta, dias: diasEntre(hoy, e.pruebaHasta), nuncaPagado };
  }

  const fin = [e.pagadoHasta, e.pruebaHasta].filter((f): f is string => !!f).sort().at(-1) ?? null;
  // Nunca tuvo prueba ni pagos (aún sin pactar) o es gratis (cuota 0): no hay nada vencido.
  if (!fin || e.cuotaCentimos === 0) return { estado: "sin_cuota", hasta: fin, dias: null, nuncaPagado };
  return { estado: "vencida", hasta: fin, dias: diasEntre(fin, hoy), nuncaPagado };
}

export const nombreEstadoSuscripcion: Record<EstadoSuscripcion, string> = {
  sin_cuota: "Sin cuota",
  prueba: "En prueba",
  al_dia: "Al día",
  vence_pronto: "Vence pronto",
  vencida: "Pago pendiente",
};

export const colorEstadoSuscripcion: Record<EstadoSuscripcion, string> = {
  sin_cuota: "bg-zinc-200 text-zinc-700",
  prueba: "bg-marca-50 text-marca-800",
  al_dia: "bg-green-100 text-green-800",
  vence_pronto: "bg-franja-suave text-amber-900",
  vencida: "bg-red-100 text-red-800",
};

/** Texto corto para el estado, p. ej. «Prueba: quedan 5 días» o «Pago pendiente desde hace 3 días». */
export function resumenSuscripcion(s: Suscripcion) {
  const d = s.dias ?? 0;
  const plural = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
  switch (s.estado) {
    case "sin_cuota":
      return "Sin cuota ni prueba";
    case "prueba":
      return d === 0 ? "La prueba acaba hoy" : `Prueba: quedan ${plural(d)}`;
    case "al_dia":
    case "vence_pronto":
      return d === 0 ? "Pagado hasta hoy" : `Pagado: quedan ${plural(d)}`;
    case "vencida":
      return `${s.nuncaPagado ? "Prueba acabada" : "Pago vencido"} hace ${plural(d)}`;
  }
}
