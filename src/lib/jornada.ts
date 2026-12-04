/**
 * Registro de jornada: utilidades sin base de datos (sirven en servidor y en cliente).
 * Todo en hora de Madrid. Un «tramo» va de una entrada a su salida; las pausas son
 * el hueco entre tramos. Cada tramo cuenta en el día en que empezó.
 */
import { hoyMadrid } from "./importes";

const ZONA = "Europe/Madrid";

/** Con una entrada abierta más de estas horas, se pregunta la hora de salida en vez de usar «ahora». */
export const HORAS_OLVIDO = 12;
/** Un tramo no puede durar más (evita errores como fichar la salida días después). */
export const HORAS_MAX_TRAMO = 24;
export const MAX_MOTIVO = 300;

const formatoHora = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: ZONA });
const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const formatoMes = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

/** "08:02" */
export const verHora = (d: Date) => formatoHora.format(d);

/** 445 → "7 h 25 min" */
export function verMinutos(minutos: number) {
  const total = Math.max(0, Math.round(minutos));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** 445 → "7:25" (para tablas y el CSV). */
export function verHorasDecimales(minutos: number) {
  const total = Math.max(0, Math.round(minutos));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Día de Madrid de un instante: "2026-12-04". */
export const diaMadrid = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: ZONA }).format(d);

/** "2026-12-04" → "jue, 4 dic" */
export function verDia(dia: string) {
  const [a, m, d] = dia.split("-").map(Number);
  return formatoDia.format(new Date(Date.UTC(a, m - 1, d)));
}

// ---------------------------------------------------------------------------
// Meses ("AAAA-MM")
// ---------------------------------------------------------------------------

export const mesActual = () => hoyMadrid().slice(0, 7);

/** Mes de la URL, o el actual si no es válido o es futuro. */
export function leerMes(valor: string | string[] | undefined): string {
  const v = typeof valor === "string" ? valor : "";
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(v) && v <= mesActual() ? v : mesActual();
}

export function sumarMeses(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** "2026-12" → "diciembre de 2026" */
export function nombreMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return formatoMes.format(new Date(Date.UTC(a, m - 1, 1)));
}

/** ¿La entrada abierta lleva tanto que seguramente se olvidó fichar la salida? */
export const pareceOlvido = (inicio: Date, ahora: Date) =>
  ahora.getTime() - inicio.getTime() > HORAS_OLVIDO * 3600_000;

/** Tramos agrupados por día, con el total de cada día (los anulados se listan pero no suman). */
export function agruparPorDia<T extends { inicio: Date; fin: Date | null; anuladoEn: Date | null }>(
  tramos: T[],
  ahora: Date,
) {
  const dias = new Map<string, { tramos: T[]; minutos: number }>();
  for (const t of tramos) {
    const dia = diaMadrid(t.inicio);
    const grupo = dias.get(dia) ?? { tramos: [], minutos: 0 };
    grupo.tramos.push(t);
    if (!t.anuladoEn) grupo.minutos += minutosDe(t, ahora);
    dias.set(dia, grupo);
  }
  return [...dias.entries()].map(([dia, g]) => ({ dia, ...g }));
}

/** Minutos de un tramo (si sigue abierto, hasta `ahora`). */
export const minutosDe = (t: { inicio: Date; fin: Date | null }, ahora: Date) =>
  Math.max(0, ((t.fin ?? ahora).getTime() - t.inicio.getTime()) / 60000);

/** "jue, 4 dic 08:00–14:00" (o "… 08:00, sin salida"). */
export function verRango(inicio: Date, fin: Date | null) {
  return `${verDia(diaMadrid(inicio))} ${verHora(inicio)}${fin ? `–${verHora(fin)}` : ", sin salida"}`;
}

/** Texto de un cambio del registro: alta manual, anulación o corrección de horas. */
export function describirCorreccion(c: {
  inicioAnterior: Date | null;
  finAnterior: Date | null;
  inicioNuevo: Date | null;
  finNuevo: Date | null;
  anulado: boolean;
}) {
  if (c.anulado && c.inicioAnterior) return `Anulado: ${verRango(c.inicioAnterior, c.finAnterior)}`;
  if (!c.inicioAnterior && c.inicioNuevo) return `Añadido a mano: ${verRango(c.inicioNuevo, c.finNuevo)}`;
  if (c.inicioAnterior && c.inicioNuevo)
    return `${verRango(c.inicioAnterior, c.finAnterior)} → ${verRango(c.inicioNuevo, c.finNuevo)}`;
  return "Cambio en el registro";
}
