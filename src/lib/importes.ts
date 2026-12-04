/**
 * Importes y presupuestos: cálculo de totales, IVA y formato.
 * Módulo normal (sin "server-only"): lo usan también los formularios del navegador
 * para enseñar los totales en vivo con exactamente las mismas reglas que el servidor.
 *
 * Todo el dinero se maneja en CÉNTIMOS enteros para evitar errores de redondeo.
 */

export const TIPOS_IVA = [21, 10, 4, 0] as const;
export type TipoIva = (typeof TIPOS_IVA)[number];

export const nombreIva: Record<TipoIva, string> = {
  21: "21 % (general)",
  10: "10 % (reducido)",
  4: "4 % (superreducido)",
  0: "0 % (exento)",
};

/** Unidades de medida para cualquier oficio. */
export const UNIDADES = ["ud", "h", "m", "m2", "m3", "kg", "l", "servicio"] as const;
export type Unidad = (typeof UNIDADES)[number];

export const nombreUnidad: Record<Unidad, string> = {
  ud: "ud",
  h: "h",
  m: "m",
  m2: "m²",
  m3: "m³",
  kg: "kg",
  l: "l",
  servicio: "servicio",
};

export const verUnidad = (u: string) => nombreUnidad[u as Unidad] ?? u;

const formatoEuros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
const formatoNumero = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

/** 123456 → "1.234,56 €" */
export const verEuros = (centimos: number) => formatoEuros.format(centimos / 100);

/** 2.5 → "2,5" */
export const verCantidad = (n: number) => formatoNumero.format(n);

/** Céntimos → texto para un campo de formulario: 4550 → "45,50". */
export const aTextoEuros = (centimos: number) => (centimos / 100).toFixed(2).replace(".", ",");

/**
 * Lee un número escrito a la española ("1.234,56", "45,5", "45.50", "45 €").
 * Devuelve null si no es un número válido.
 */
export function leerNumero(texto: string): number | null {
  let t = texto.replace(/[€\s]/g, "");
  if (t === "") return null;
  // Con coma: los puntos son de miles. Sin coma: un único punto es el decimal.
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) ?? []).length > 1) t = t.replace(/\./g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** "45,50" → 4550 céntimos. null si no es válido o es negativo. */
export function leerEuros(texto: string): number | null {
  const n = leerNumero(texto);
  if (n === null || n < 0) return null;
  return Math.round(n * 100);
}

export type LineaImporte = { cantidad: number; precioCentimos: number; ivaPorcentaje: number };

/** Importe sin IVA de una línea, redondeado al céntimo. */
export const importeLinea = (l: Pick<LineaImporte, "cantidad" | "precioCentimos">) =>
  Math.round(l.cantidad * l.precioCentimos);

export type Totales = {
  baseCentimos: number;
  ivaCentimos: number;
  totalCentimos: number;
  /** Desglose por tipo de IVA (solo los tipos usados), de mayor a menor. */
  porTipo: { porcentaje: number; baseCentimos: number; cuotaCentimos: number }[];
};

/** Base, IVA por tipo y total. El IVA se calcula sobre la base de cada tipo (como en una factura). */
export function calcularTotales(lineas: LineaImporte[]): Totales {
  const bases = new Map<number, number>();
  for (const l of lineas) bases.set(l.ivaPorcentaje, (bases.get(l.ivaPorcentaje) ?? 0) + importeLinea(l));

  const porTipo = [...bases.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([porcentaje, baseCentimos]) => ({
      porcentaje,
      baseCentimos,
      cuotaCentimos: Math.round((baseCentimos * porcentaje) / 100),
    }));
  const baseCentimos = porTipo.reduce((s, t) => s + t.baseCentimos, 0);
  const ivaCentimos = porTipo.reduce((s, t) => s + t.cuotaCentimos, 0);
  return { baseCentimos, ivaCentimos, totalCentimos: baseCentimos + ivaCentimos, porTipo };
}

/** P-2026-0001 */
export const verNumeroPresupuesto = (anio: number, numero: number) =>
  `P-${anio}-${String(numero).padStart(4, "0")}`;

// ---------------------------------------------------------------------------
// Estados
// ---------------------------------------------------------------------------

export const ESTADOS_PRESUPUESTO = ["borrador", "enviado", "aceptado", "rechazado"] as const;
export type EstadoPresupuesto = (typeof ESTADOS_PRESUPUESTO)[number];
/** Lo que se enseña: además de los guardados, "caducado" (enviado y fuera de plazo). */
export type EstadoVisible = EstadoPresupuesto | "caducado";

export const DIAS_VALIDEZ_PRESUPUESTO = 30;

/** Hoy en Madrid como "AAAA-MM-DD" (las fechas de validez se comparan así). */
export const hoyMadrid = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());

/** "AAAA-MM-DD" dentro de `dias` días, en Madrid. */
export function fechaDentroDe(dias: number) {
  const [a, m, d] = hoyMadrid().split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "2026-12-31" → "31 dic 2026" */
export function verFechaCorta(fecha: string) {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(Date.UTC(a, m - 1, d)),
  );
}

export function estadoVisible(estado: EstadoPresupuesto, validoHasta: string): EstadoVisible {
  return estado === "enviado" && validoHasta < hoyMadrid() ? "caducado" : estado;
}

export const nombreEstadoPresupuesto: Record<EstadoVisible, string> = {
  borrador: "Borrador",
  enviado: "Enviado",
  aceptado: "Aceptado",
  rechazado: "Rechazado",
  caducado: "Caducado",
};

export const colorEstadoPresupuesto: Record<EstadoVisible, string> = {
  borrador: "bg-zinc-200 text-zinc-800",
  enviado: "bg-franja-suave text-amber-900",
  aceptado: "bg-marca-700 text-white",
  rechazado: "bg-red-100 text-red-800",
  caducado: "bg-zinc-100 text-zinc-600 line-through",
};

/** Se puede modificar mientras el cliente no haya respondido. */
export const esEditable = (estado: EstadoPresupuesto) => estado === "borrador" || estado === "enviado";
