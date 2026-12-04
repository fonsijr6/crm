/** Secciones del panel según el rol (módulo normal: lo usan componentes de servidor y de cliente). */
export type Enlace = { href: string; texto: string };

export const ENLACES_PROPIETARIO: Enlace[] = [
  { href: "/panel", texto: "Inicio" },
  { href: "/panel/trabajos", texto: "Trabajos" },
  { href: "/panel/clientes", texto: "Clientes" },
  { href: "/panel/aseguradoras", texto: "Aseguradoras" },
  { href: "/panel/equipo", texto: "Equipo" },
];

export const ENLACES_TECNICO: Enlace[] = [
  { href: "/panel", texto: "Hoy" },
  { href: "/panel/trabajos", texto: "Mis trabajos" },
];
