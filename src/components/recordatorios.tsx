import Link from "next/link";
import { telefonoWhatsApp } from "@/lib/avisos";
import type { CitaManana } from "@/lib/consultas";
import { AvisoRapido } from "./avisos";

const formatoHora = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

/** Citas de mañana con su botón para recordárselas al cliente por WhatsApp. */
export function RecordatoriosManana({
  citas,
  empresa,
  remitente,
}: {
  citas: CitaManana[];
  empresa: string;
  remitente: string;
}) {
  if (citas.length === 0) return null;
  const pendientes = citas.filter((c) => !c.recordado).length;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Recordatorios para mañana</h2>
        <p className="text-sm text-zinc-600">
          {pendientes === 0 ? "Todos enviados" : `${pendientes} por enviar`}
        </p>
      </div>
      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {citas.map((c) => {
          const direccion = [c.direccion, [c.codigoPostal, c.localidad].filter(Boolean).join(" ")].filter(Boolean).join(", ");
          return (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3 sm:gap-4">
              <span className="cifra w-12 shrink-0 text-marca-700">{c.fechaCita && formatoHora.format(c.fechaCita)}</span>
              <Link href={`/panel/trabajos/${c.id}`} className="min-w-0 flex-1 hover:text-marca-700">
                <span className="block truncate font-semibold text-zinc-950">{c.clienteNombre}</span>
                <span className="block truncate text-sm text-zinc-600">
                  <span className="cifra">#{c.numero}</span> {c.titulo}
                  {c.tecnicoNombre && ` · ${c.tecnicoNombre}`}
                </span>
              </Link>
              <AvisoRapido
                trabajoId={c.id}
                tipo="recordatorio"
                telefono={telefonoWhatsApp(c.clienteTelefono)}
                hecho={c.recordado}
                textoHecho="Recordado"
                datos={{
                  cliente: c.clienteNombre,
                  empresa,
                  remitente,
                  titulo: c.titulo,
                  fechaCita: c.fechaCita?.toISOString() ?? null,
                  direccion: direccion || null,
                  tecnico: c.tecnicoNombre,
                }}
              >
                Recordar
              </AvisoRapido>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
