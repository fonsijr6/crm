import Link from "next/link";
import type { FilaTrabajo } from "@/lib/consultas";
import { verCita } from "@/lib/fechas";
import { EtiquetaEstado, EtiquetaPrioridad } from "./estado";
import { Tarjeta } from "./ui";

/** Lista de trabajos/siniestros, pensada para leerse bien también en el móvil. */
export function ListaTrabajos({ trabajos, vacio }: { trabajos: FilaTrabajo[]; vacio: string }) {
  if (trabajos.length === 0) {
    return (
      <Tarjeta className="py-10 text-center text-sm text-zinc-600 dark:text-zinc-400">{vacio}</Tarjeta>
    );
  }

  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
      {trabajos.map((t) => (
        <li key={t.id}>
          <Link
            href={`/panel/trabajos/${t.id}`}
            className="block px-4 py-3 transition hover:bg-zinc-50 dark:hover:bg-zinc-900"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 font-medium text-zinc-950 dark:text-zinc-50">
                <span className="text-zinc-400">#{t.numero}</span> {t.titulo}
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                <EtiquetaPrioridad prioridad={t.prioridad} />
                <EtiquetaEstado estado={t.estado} />
              </div>
            </div>
            <p className="mt-1 truncate text-sm text-zinc-600 dark:text-zinc-400">
              {t.clienteNombre}
              {t.localidad && ` · ${t.localidad}`}
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-zinc-500">
              {t.origen === "aseguradora" && (
                <span>
                  🛡 {t.aseguradoraNombre ?? "Aseguradora"}
                  {t.numeroSiniestro && ` · nº ${t.numeroSiniestro}`}
                </span>
              )}
              {t.fechaCita && <span>📅 {verCita(t.fechaCita)}</span>}
              <span>{t.tecnicoNombre ? `👷 ${t.tecnicoNombre}` : "Sin técnico"}</span>
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
