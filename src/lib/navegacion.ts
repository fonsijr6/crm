/** Secciones del panel según el rol (módulo normal: lo usan componentes de servidor y de cliente). */
/** `tambien`: otras rutas que cuentan como esta sección (p. ej. la lista de precios dentro de Presupuestos). */
export type Enlace = { href: string; texto: string; tambien?: string[] };

export const ENLACES_PROPIETARIO: Enlace[] = [
  { href: "/panel", texto: "Inicio" },
  { href: "/panel/trabajos", texto: "Trabajos" },
  { href: "/panel/presupuestos", texto: "Presupuestos", tambien: ["/panel/precios"] },
  { href: "/panel/cobros", texto: "Cobros" },
  { href: "/panel/clientes", texto: "Clientes" },
  { href: "/panel/aseguradoras", texto: "Aseguradoras" },
  // Las valoraciones se abren desde Equipo (son de cada técnico).
  { href: "/panel/equipo", texto: "Equipo", tambien: ["/panel/valoraciones"] },
];

export const ENLACES_TECNICO: Enlace[] = [
  { href: "/panel", texto: "Hoy" },
  { href: "/panel/trabajos", texto: "Mis trabajos" },
  { href: "/panel/presupuestos", texto: "Presupuestos" },
  { href: "/panel/valoraciones", texto: "Mis valoraciones" },
];
