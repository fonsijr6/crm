/**
 * Avisos al cliente por WhatsApp. Se envían desde el WhatsApp del propio autónomo
 * (enlace wa.me con el texto ya escrito): gratis, sin alta en ninguna API y desde un
 * número que el cliente ya conoce. Este archivo se usa en el navegador y en el servidor.
 */
import type { Estado } from "./etiquetas";
import { verEuros } from "./importes";

export const TIPOS_AVISO = ["cita", "recordatorio", "camino", "terminado", "libre", "cobro"] as const;
export type TipoAviso = (typeof TIPOS_AVISO)[number];

export const nombreAviso: Record<TipoAviso, string> = {
  cita: "Confirmar la cita",
  recordatorio: "Recordar la cita",
  camino: "Voy de camino",
  terminado: "Trabajo terminado",
  libre: "Otro mensaje",
  cobro: "Recordar el pago",
};

/** Lo que queda anotado en el historial del trabajo. */
export const notaAviso: Record<TipoAviso, string> = {
  cita: "Aviso por WhatsApp: cita confirmada.",
  recordatorio: "Aviso por WhatsApp: recordatorio de la cita.",
  camino: "Aviso por WhatsApp: de camino.",
  terminado: "Aviso por WhatsApp: trabajo terminado.",
  libre: "Mensaje por WhatsApp al cliente.",
  cobro: "Aviso por WhatsApp: recordatorio de pago.",
};

export const MINUTOS_CAMINO = [10, 20, 30, 45] as const;

/** Teléfono en formato de WhatsApp (solo dígitos, con prefijo de país). null si no parece válido. */
export function telefonoWhatsApp(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  let digitos = telefono.replace(/[^\d+]/g, "");
  if (digitos.startsWith("+")) digitos = digitos.slice(1);
  else if (digitos.startsWith("00")) digitos = digitos.slice(2);
  else if (/^[6789]\d{8}$/.test(digitos)) digitos = `34${digitos}`; // número español sin prefijo
  return /^\d{10,15}$/.test(digitos) ? digitos : null;
}

export const enlaceWhatsApp = (telefono: string, texto: string) =>
  `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`;

export type DatosAviso = {
  cliente: string;
  empresa: string;
  /** Quien envía el aviso (para «soy Pedro, de …»). */
  remitente: string;
  titulo: string;
  /** Fecha de la cita en ISO, o null si no tiene. */
  fechaCita: string | null;
  direccion: string | null;
  /** Técnico asignado (para «irá Pedro»). */
  tecnico: string | null;
  /** Lo que falta por cobrar, en céntimos (para recordar el pago). */
  pendienteCentimos?: number | null;
};

const ZONA = "Europe/Madrid";
const formatoSemana = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: ZONA });
const formatoDia = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: ZONA });
const formatoHora = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: ZONA });
const formatoClave = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: ZONA });

/** Días entre hoy y la fecha (en el calendario de Madrid): 0 hoy, 1 mañana… */
function diasDesdeHoy(fecha: Date, ahora: Date) {
  const dia = (d: Date) => Date.parse(formatoClave.format(d) + "T00:00:00Z");
  return Math.round((dia(fecha) - dia(ahora)) / 86_400_000);
}

/** «hoy», «mañana» o «el lunes 7 de diciembre». */
function cuandoCita(fecha: Date, ahora: Date) {
  const dias = diasDesdeHoy(fecha, ahora);
  if (dias === 0) return "hoy";
  if (dias === 1) return "mañana";
  return `el ${formatoSemana.format(fecha)} ${formatoDia.format(fecha)}`; // «el martes 8 de diciembre»
}

const nombrePila = (nombre: string) => nombre.trim().split(/\s+/)[0];

/** Texto del aviso, listo para que el autónomo lo retoque antes de enviarlo. */
export function textoAviso(tipo: TipoAviso, d: DatosAviso, opciones: { minutos?: number } = {}, ahora = new Date()) {
  const hola = `Hola ${nombrePila(d.cliente)}`;
  const cita = d.fechaCita ? new Date(d.fechaCita) : null;
  const donde = d.direccion ? ` en ${d.direccion}` : "";

  switch (tipo) {
    case "cita": {
      if (!cita) return `${hola}, `;
      const quien = d.tecnico ? ` Irá ${nombrePila(d.tecnico)}.` : "";
      return (
        `${hola}, te confirmamos la cita con ${d.empresa} ${cuandoCita(cita, ahora)} a las ${formatoHora.format(cita)}${donde}.` +
        `${quien} Si no te viene bien, contéstanos por aquí y lo cambiamos.`
      );
    }
    case "recordatorio": {
      if (!cita) return `${hola}, `;
      return (
        `${hola}, te recordamos que ${cuandoCita(cita, ahora)} a las ${formatoHora.format(cita)} tienes la cita con ` +
        `${d.empresa}${donde}. Si hay algún cambio, avísanos por aquí.`
      );
    }
    case "camino": {
      const llegada = opciones.minutos ? ` Llego en unos ${opciones.minutos} minutos.` : "";
      return `${hola}, soy ${nombrePila(d.remitente)}, de ${d.empresa}. Ya voy de camino.${llegada}`;
    }
    case "terminado":
      return `${hola}, hemos terminado el trabajo «${d.titulo}». Gracias por confiar en ${d.empresa}. Para cualquier cosa, aquí nos tienes.`;
    case "cobro": {
      const cuanto = d.pendienteCentimos ? ` de ${verEuros(d.pendienteCentimos)}` : "";
      return (
        `${hola}, te escribo de ${d.empresa} por el trabajo «${d.titulo}». Nos queda pendiente el pago${cuanto}. ` +
        `Cuando puedas, dinos cómo te viene mejor pagarlo (Bizum, transferencia…). ¡Muchas gracias!`
      );
    }
    case "libre":
      return `${hola}, `;
  }
}

/**
 * Avisos que tienen sentido según el estado del trabajo y su cita.
 * `debeCliente`: el cliente tiene un pago pendiente (no en siniestros: ahí paga la aseguradora).
 */
export function avisosDisponibles(
  estado: Estado,
  fechaCita: string | null,
  debeCliente = false,
  ahora = new Date(),
): TipoAviso[] {
  const abierto = ["nuevo", "asignado", "en_curso", "pendiente"].includes(estado);
  const terminado = ["finalizado", "facturado", "cobrado"].includes(estado);
  const citaPorVenir = !!fechaCita && diasDesdeHoy(new Date(fechaCita), ahora) >= 0;
  const lista: TipoAviso[] = [];
  if (abierto && citaPorVenir) lista.push("cita", "recordatorio");
  if (abierto) lista.push("camino");
  if (terminado) lista.push("terminado");
  if (debeCliente) lista.push("cobro");
  lista.push("libre");
  return lista;
}
