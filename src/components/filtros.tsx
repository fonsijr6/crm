import Link from "next/link";

/** Fila de filtros como enlaces (funciona sin JavaScript). El activo va relleno en tinta. */
export function Filtros({
  opciones,
  activo,
}: {
  opciones: { clave: string; texto: string; href: string; cuenta?: number }[];
  activo: string;
}) {
  return (
    <nav aria-label="Filtros" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {opciones.map((o) => (
        <Link
          key={o.clave}
          href={o.href}
          aria-current={o.clave === activo ? "page" : undefined}
          className={`whitespace-nowrap rounded-md border px-3.5 py-2 text-sm font-semibold transition-colors ${
            o.clave === activo
              ? "border-zinc-950 bg-zinc-950 text-white"
              : "border-zinc-300 bg-white text-zinc-800 hover:border-marca-600 hover:text-marca-800"
          }`}
        >
          {o.texto}
          {o.cuenta !== undefined && (
            <span className={`cifra ml-1.5 text-xs ${o.clave === activo ? "text-zinc-300" : "text-zinc-500"}`}>{o.cuenta}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
