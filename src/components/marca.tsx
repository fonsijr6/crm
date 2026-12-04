/**
 * Insignia de Plumiks: un escudo de puerta de furgoneta con la franja ámbar
 * y la P rotulada. Todo en trazados (sin fuentes) para que se vea igual en
 * el favicon, la app y los PDF.
 */
export const TRAZOS_EMBLEMA = {
  borde: "M32 2 58 10v20c0 16-12 26-26 32C18 56 6 46 6 30V10Z",
  campo: "M32 7.2 53 13.6V30c0 13-10 21.6-21 26.6C21 51.6 11 43 11 30V13.6Z",
  franja: "M13.2 40h37.6l-3.9 6H17.1Z",
  letra:
    "M22 15h13c5.6 0 9.2 3.5 9.2 8.5S40.6 32 35 32h-6v4.5h-7Zm7 5.6v5.8h5.4c2 0 3.1-1.1 3.1-2.9s-1.1-2.9-3.1-2.9Z",
} as const;

export function Emblema({ className = "size-10", titulo }: { className?: string; titulo?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={titulo ? "img" : undefined}
      aria-hidden={titulo ? undefined : true}
    >
      {titulo && <title>{titulo}</title>}
      <path d={TRAZOS_EMBLEMA.borde} fill="#ffffff" />
      <path d={TRAZOS_EMBLEMA.campo} fill="#0e5a4a" />
      <path d={TRAZOS_EMBLEMA.franja} fill="#f2a900" />
      <path d={TRAZOS_EMBLEMA.letra} fill="#ffffff" />
    </svg>
  );
}

/** Insignia + nombre rotulado. `tono` según el fondo sobre el que va. */
export function Marca({ tono = "claro", className = "" }: { tono?: "claro" | "oscuro"; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Emblema className="size-9 shrink-0 drop-shadow-sm" />
      <span className={`rotulo text-xl ${tono === "claro" ? "text-zinc-950" : "text-white"}`}>Plumiks</span>
    </span>
  );
}
