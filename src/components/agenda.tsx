import Link from "next/link";
import type { FilaTrabajo } from "@/lib/consultas";
import { verCita } from "@/lib/fechas";
import { EtiquetaEstado, EtiquetaPrioridad } from "./estado";
import { Tarjeta } from "./ui";

const formatoHora = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});

/** Tarjeta de una cita para el técnico: hora, qué hacer, y botones para llamar y llegar. */
function CitaTecnico({ t, soloHora }: { t: FilaTrabajo; soloHora: boolean }) {
  const direccion = [t.direccion, [t.codigoPostal, t.localidad].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  return (
    <Tarjeta className="space-y-3 p-4">
      <Link href={`/panel/trabajos/${t.id}`} className="block space-y-1">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
            {t.fechaCita ? (soloHora ? formatoHora.format(t.fechaCita) : verCita(t.fechaCita)) : "Sin cita"}
          </p>
          <div className="flex shrink-0 gap-1.5">
            <EtiquetaPrioridad prioridad={t.prioridad} />
            <EtiquetaEstado estado={t.estado} />
          </div>
        </div>
        <p className="font-medium text-zinc-950 dark:text-zinc-50">
          <span className="text-zinc-400">#{t.numero}</span> {t.titulo}
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {t.clienteNombre}
          {direccion && ` · ${direccion}`}
        </p>
      </Link>
      {(t.clienteTelefono || direccion) && (
        <div className="grid grid-cols-2 gap-2">
          {t.clienteTelefono ? (
            <a
              href={`tel:${t.clienteTelefono.replace(/\s/g, "")}`}
              className="rounded-lg bg-green-600 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-green-700"
            >
              📞 Llamar
            </a>
          ) : (
            <span />
          )}
          {direccion && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(direccion)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-blue-600 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-700"
            >
              🧭 Cómo llegar
            </a>
          )}
        </div>
      )}
    </Tarjeta>
  );
}

/** Agenda del técnico: hoy, citas atrasadas, próximos días y trabajos sin cita. */
export function AgendaTecnico({ trabajos }: { trabajos: FilaTrabajo[] }) {
  const porFecha = (a: FilaTrabajo, b: FilaTrabajo) =>
    (a.fechaCita?.getTime() ?? 0) - (b.fechaCita?.getTime() ?? 0);

  const hoy = trabajos.filter((t) => t.diasHastaCita === 0).sort(porFecha);
  const atrasados = trabajos.filter((t) => t.diasHastaCita !== null && t.diasHastaCita < 0).sort(porFecha);
  const proximos = trabajos.filter((t) => t.diasHastaCita !== null && t.diasHastaCita > 0).sort(porFecha);
  const sinCita = trabajos.filter((t) => t.diasHastaCita === null);

  const secciones = [
    { titulo: "Hoy", lista: hoy, soloHora: true, vacio: "No tienes citas para hoy." },
    { titulo: "Con la cita ya pasada", lista: atrasados, soloHora: false, vacio: null },
    { titulo: "Próximos días", lista: proximos, soloHora: false, vacio: null },
    { titulo: "Sin cita", lista: sinCita, soloHora: false, vacio: null },
  ];

  return (
    <div className="space-y-6">
      {secciones.map((s) =>
        s.lista.length === 0 && !s.vacio ? null : (
          <section key={s.titulo} className="space-y-3">
            <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">
              {s.titulo} {s.lista.length > 0 && <span className="text-zinc-400">({s.lista.length})</span>}
            </h2>
            {s.lista.length === 0 ? (
              <Tarjeta className="py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">{s.vacio}</Tarjeta>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {s.lista.map((t) => (
                  <CitaTecnico key={t.id} t={t} soloHora={s.soloHora} />
                ))}
              </div>
            )}
          </section>
        ),
      )}
    </div>
  );
}
