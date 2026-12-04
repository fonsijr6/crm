/** Nombres en pantalla y colores de los estados, prioridades y tipos. */

export const ESTADOS = [
  "nuevo",
  "asignado",
  "en_curso",
  "pendiente",
  "finalizado",
  "facturado",
  "cobrado",
  "cancelado",
] as const;
export type Estado = (typeof ESTADOS)[number];

export const ESTADOS_ABIERTOS: Estado[] = ["nuevo", "asignado", "en_curso", "pendiente"];

/** Estados que puede poner un técnico (facturar, cobrar o cancelar es cosa del responsable). */
export const ESTADOS_TECNICO: Estado[] = ["en_curso", "pendiente", "finalizado"];

export const nombreEstado: Record<Estado, string> = {
  nuevo: "Nuevo",
  asignado: "Asignado",
  en_curso: "En curso",
  pendiente: "Pendiente",
  finalizado: "Finalizado",
  facturado: "Facturado",
  cobrado: "Cobrado",
  cancelado: "Cancelado",
};

export const colorEstado: Record<Estado, string> = {
  nuevo: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  asignado: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
  en_curso: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  pendiente: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  finalizado: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  facturado: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  cobrado: "bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
  cancelado: "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

export const PRIORIDADES = ["baja", "normal", "alta", "urgente"] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

export const nombrePrioridad: Record<Prioridad, string> = {
  baja: "Baja",
  normal: "Normal",
  alta: "Alta",
  urgente: "Urgente",
};

export const TIPOS_CLIENTE = ["particular", "empresa", "comunidad"] as const;
export const nombreTipoCliente: Record<(typeof TIPOS_CLIENTE)[number], string> = {
  particular: "Particular",
  empresa: "Empresa",
  comunidad: "Comunidad de vecinos",
};
