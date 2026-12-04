/** Secciones del panel según el rol (módulo normal: lo usan componentes de servidor y de cliente). */

/** Nombre del icono de cada sección (texto, porque el layout se lo pasa a un componente de cliente). */
export type NombreIcono = "inicio" | "trabajos" | "presupuestos" | "cobros" | "clientes" | "aseguradoras" | "equipo" | "valoraciones" | "jornada";

/** `tambien`: otras rutas que cuentan como esta sección (p. ej. la lista de precios dentro de Presupuestos). */
export type Enlace = { href: string; texto: string; icono: NombreIcono; tambien?: string[] };

export const ENLACES_PROPIETARIO: Enlace[] = [
  { href: "/panel", texto: "Inicio", icono: "inicio" },
  { href: "/panel/trabajos", texto: "Trabajos", icono: "trabajos" },
  { href: "/panel/presupuestos", texto: "Presupuestos", icono: "presupuestos", tambien: ["/panel/precios"] },
  { href: "/panel/cobros", texto: "Cobros", icono: "cobros" },
  { href: "/panel/clientes", texto: "Clientes", icono: "clientes" },
  { href: "/panel/aseguradoras", texto: "Aseguradoras", icono: "aseguradoras" },
  // Las valoraciones se abren desde Equipo (son de cada técnico).
  { href: "/panel/equipo", texto: "Equipo", icono: "equipo", tambien: ["/panel/valoraciones"] },
  { href: "/panel/jornada", texto: "Jornada", icono: "jornada" },
];

export const ENLACES_TECNICO: Enlace[] = [
  { href: "/panel", texto: "Hoy", icono: "inicio" },
  { href: "/panel/trabajos", texto: "Mis trabajos", icono: "trabajos" },
  { href: "/panel/jornada", texto: "Jornada", icono: "jornada" },
  { href: "/panel/presupuestos", texto: "Presupuestos", icono: "presupuestos" },
  { href: "/panel/valoraciones", texto: "Valoraciones", icono: "valoraciones" },
];

/** ¿Está el usuario dentro de esta sección? */
export function enSeccion(ruta: string, e: Enlace) {
  return e.href === "/panel" ? ruta === "/panel" : [e.href, ...(e.tambien ?? [])].some((r) => ruta.startsWith(r));
}
