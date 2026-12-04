import Link from "next/link";
import type { FilaTrabajo } from "@/lib/consultas";
import { verCita } from "@/lib/fechas";
import { EtiquetaEstado, EtiquetaPrioridad } from "./estado";
import { IconoAseguradora, IconoCita, IconoTecnico } from "./iconos";
import { Tarjeta } from "./ui";

/** Lista de trabajos/siniestros, pensada para leerse bien también en el móvil. */
export function ListaTrabajos({ trabajos, vacio }: { trabajos: FilaTrabajo[]; vacio: string }) {
  if (trabajos.length === 0) {
    return <Tarjeta className="py-10 text-center text-sm text-zinc-600">{vacio}</Tarjeta>;
  }

  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {trabajos.map((t) => (
        <li key={t.id}>
          <Link
            href={`/panel/trabajos/${t.id}`}
            className="grid grid-cols-[3.5rem_1fr] gap-x-3 px-4 py-3.5 transition-colors hover:bg-marca-50 sm:grid-cols-[4.5rem_1fr] sm:px-5"
          >
            <span className="cifra pt-px text-lg leading-6 text-marca-700"><span className="text-sm text-marca-500">#</span>{t.numero}</span>
            <span className="min-w-0">
              <span className="flex flex-col items-start gap-1 sm:flex-row sm:justify-between sm:gap-3">
                <span className="min-w-0 font-semibold leading-6 text-zinc-950">{t.titulo}</span>
                <span className="flex shrink-0 items-center gap-1.5 sm:pt-0.5">
                  <EtiquetaPrioridad prioridad={t.prioridad} />
                  <EtiquetaEstado estado={t.estado} />
                </span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-zinc-600">
                {t.clienteNombre}
                {t.localidad && ` · ${t.localidad}`}
              </span>
              <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-zinc-500">
                {t.origen === "aseguradora" && (
                  <span className="inline-flex items-center gap-1">
                    <IconoAseguradora />
                    {t.aseguradoraNombre ?? "Aseguradora"}
                    {t.numeroSiniestro && <span className="cifra text-zinc-700">{t.numeroSiniestro}</span>}
                  </span>
                )}
                {t.fechaCita && (
                  <span className="inline-flex items-center gap-1">
                    <IconoCita />
                    {verCita(t.fechaCita)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <IconoTecnico />
                  {t.tecnicoNombre ?? "Sin técnico"}
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
