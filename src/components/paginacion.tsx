import Link from "next/link";
import { IconoVolver } from "./iconos";

export const POR_PAGINA = 30;

/** Número de página de la URL (?p=2), entre 1 y 10.000. */
export function leerPagina(valor: unknown) {
  const n = typeof valor === "string" ? Number.parseInt(valor, 10) : 1;
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 10_000) : 1;
}

/**
 * «1–30 de 245» y los botones Anterior / Siguiente. Son enlaces normales:
 * funcionan sin JavaScript y se pueden guardar o compartir.
 * `enlace(p)` construye la URL de la página p conservando los filtros.
 */
export function Paginacion({
  pagina,
  total,
  enlace,
  porPagina = POR_PAGINA,
}: {
  pagina: number;
  total: number;
  enlace: (pagina: number) => string;
  porPagina?: number;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina && pagina === 1) return null;
  const desde = Math.min(total, (pagina - 1) * porPagina + 1);
  const hasta = Math.min(total, pagina * porPagina);
  const clase =
    "inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-900 hover:border-marca-600 hover:text-marca-800";
  const inactivo = "inline-flex items-center gap-1 rounded-md border border-zinc-200 px-3.5 py-2 text-sm font-semibold text-zinc-400";

  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-3 pt-1">
      {pagina > 1 ? (
        <Link href={enlace(pagina - 1)} className={clase} rel="prev">
          <IconoVolver />
          Anterior
        </Link>
      ) : (
        <span className={inactivo} aria-hidden="true">
          <IconoVolver />
          Anterior
        </span>
      )}
      <p className="text-sm text-zinc-600">
        <span className="cifra text-zinc-950">
          {desde}–{hasta}
        </span>{" "}
        de <span className="cifra text-zinc-950">{total}</span>
      </p>
      {pagina < paginas ? (
        <Link href={enlace(pagina + 1)} className={clase} rel="next">
          Siguiente
          <IconoVolver className="size-[1.1em] rotate-180" />
        </Link>
      ) : (
        <span className={inactivo} aria-hidden="true">
          Siguiente
          <IconoVolver className="size-[1.1em] rotate-180" />
        </span>
      )}
    </nav>
  );
}

/** URL con los parámetros indicados (los vacíos se omiten). */
export function url(ruta: string, parametros: Record<string, string | number | null | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(parametros)) {
    if (v !== null && v !== undefined && v !== "" && !(k === "p" && v === 1)) p.set(k, String(v));
  }
  const q = p.toString();
  return q ? `${ruta}?${q}` : ruta;
}
