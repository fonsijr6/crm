import type { ReactNode, SVGProps } from "react";

/**
 * Iconos de Plumiks: rejilla de 24, trazo de 2 y remates redondos.
 * Heredan el color del texto (currentColor) y el tamaño por defecto es 1em.
 */
type PropsIcono = SVGProps<SVGSVGElement> & { className?: string };

function Icono({ children, className = "size-[1.1em]", ...props }: PropsIcono & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconoVolver = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M15 18 9 12l6-6" />
  </Icono>
);

export const IconoAseguradora = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6Z" />
  </Icono>
);

export const IconoCita = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Icono>
);

export const IconoTecnico = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20.5c.8-3.8 3.6-6 7-6s6.2 2.2 7 6" />
  </Icono>
);

export const IconoTelefono = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M6.6 3.5H9l1.5 4-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4 1.5v2.4a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />
  </Icono>
);

export const IconoCamara = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M3.5 8.5a2 2 0 0 1 2-2h2l1.5-2h6l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />
    <circle cx="12" cy="13" r="3.5" />
  </Icono>
);

export const IconoDocumento = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z" />
    <path d="M14 3.5v5h5M12 11.5v6M9.5 15l2.5 2.5 2.5-2.5" />
  </Icono>
);

export const IconoParte = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V2.5h6V4M8.5 10h7M8.5 14h7M8.5 18h4" />
  </Icono>
);

export const IconoHecho = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icono>
);

export const IconoCerrar = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icono>
);

/** Estrella rellena (las valoraciones). */
export const IconoEstrella = ({ className = "size-[1.1em]", ...p }: PropsIcono) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`inline-block shrink-0 ${className}`} {...p}>
    <path
      fill="currentColor"
      d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8Z"
    />
  </svg>
);

export const IconoRuta = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </Icono>
);

export const IconoMas = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icono>
);

/** Bocadillo de mensaje (avisos al cliente por WhatsApp). */
export const IconoMensaje = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z" />
    <path d="M8.5 9h7M8.5 12h4.5" />
  </Icono>
);

export const IconoCorreo = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
  </Icono>
);

export const IconoInicio = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H5.5A1.5 1.5 0 0 1 4 19Z" />
  </Icono>
);

/** Llave inglesa (trabajos). */
export const IconoTrabajos = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M14.5 5.5a4 4 0 0 0 4.9 4.9l-8.6 8.6a2 2 0 0 1-2.8-2.8l8.6-8.6a4 4 0 0 1-2.1-2.1Zm0 0L17 3l1.5 3.5L22 8l-2.6 2.4" />
  </Icono>
);

export const IconoEuro = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M17.5 6.5A6.5 6.5 0 1 0 17.5 17.5M4 10h9M4 14h9" />
  </Icono>
);

export const IconoClientes = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="9" cy="8.5" r="3" />
    <path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M15.5 5.8a3 3 0 0 1 0 5.4M17.5 14.8c1.8.6 3 2.2 3.5 4.7" />
  </Icono>
);

/** Tres puntos (más secciones). */
export const IconoMasOpciones = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="5.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
  </Icono>
);

/** Reloj (registro de jornada). */
export const IconoReloj = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Icono>
);
