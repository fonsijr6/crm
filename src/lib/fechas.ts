/**
 * Fechas en hora de España (Europe/Madrid), sea cual sea la zona horaria del servidor.
 * Vercel ejecuta en UTC, así que no podemos fiarnos de la hora local del servidor.
 */
const ZONA = "Europe/Madrid";

const formatoFechaHora = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: ZONA,
});
const formatoFecha = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: ZONA });
const formatoCita = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: ZONA,
});

export const verFechaHora = (d: Date) => formatoFechaHora.format(d);
export const verFecha = (d: Date) => formatoFecha.format(d);
export const verCita = (d: Date) => formatoCita.format(d);

/** Duración legible entre dos instantes: "45 min", "2 h", "1 h 30 min". */
export function verDuracion(inicio: Date, fin: Date): string {
  const minutos = Math.max(0, Math.round((fin.getTime() - inicio.getTime()) / 60000));
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Diferencia en milisegundos entre la hora de Madrid y UTC en un instante dado. */
function desfaseMadrid(instante: Date): number {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: ZONA,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(instante)
      .map((p) => [p.type, p.value]),
  );
  const comoUtc = Date.UTC(
    Number(partes.year),
    Number(partes.month) - 1,
    Number(partes.day),
    Number(partes.hour),
    Number(partes.minute),
    Number(partes.second),
  );
  return comoUtc - instante.getTime();
}

/** Convierte el valor de un <input type="datetime-local"> (hora de Madrid) a Date. */
export function desdeInputFecha(valor: string | null | undefined): Date | null {
  if (!valor || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const comoUtc = new Date(`${valor}:00Z`);
  // Dos pasadas para acertar también en los cambios de hora de verano/invierno.
  let resultado = new Date(comoUtc.getTime() - desfaseMadrid(comoUtc));
  resultado = new Date(comoUtc.getTime() - desfaseMadrid(resultado));
  return resultado;
}

/** Convierte una fecha al formato de <input type="datetime-local"> en hora de Madrid. */
export function aInputFecha(d: Date | null | undefined): string {
  if (!d) return "";
  // El formato sueco (sv-SE) es "AAAA-MM-DD HH:MM:SS".
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(d)
    .replace(" ", "T");
}
