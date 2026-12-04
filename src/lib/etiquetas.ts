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
  nuevo: "bg-zinc-200 text-zinc-800",
  asignado: "bg-white text-zinc-950 ring-1 ring-inset ring-zinc-950",
  en_curso: "bg-franja-suave text-amber-900",
  pendiente: "bg-orange-100 text-orange-800",
  finalizado: "bg-marca-100 text-marca-800",
  facturado: "bg-marca-700 text-white",
  cobrado: "bg-zinc-950 text-white",
  cancelado: "bg-zinc-100 text-zinc-600 line-through",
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
