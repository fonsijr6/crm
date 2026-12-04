import Link from "next/link";
import type { FilaTrabajo } from "@/lib/consultas";
import { verCita } from "@/lib/fechas";
import { EtiquetaEstado, EtiquetaPrioridad } from "./estado";
import { Tarjeta } from "./ui";
import { IconoRuta, IconoTelefono } from "./iconos";
import { AvisoRapido } from "./avisos";
import { telefonoWhatsApp } from "@/lib/avisos";

const formatoHora = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});

/**
 * Una cita para el técnico: hora, qué hacer, y botones para llamar y llegar.
 * La `destacada` (la siguiente de hoy) va «rotulada» como la puerta de la furgoneta:
 * nº de siniestro, dirección y teléfono en grande para leerlos de un vistazo.
 */
function CitaTecnico({
  t,
  soloHora,
  destacada = false,
  remite,
}: {
  t: FilaTrabajo;
  soloHora: boolean;
  destacada?: boolean;
  /** Para el botón «Voy de camino» (solo en las citas de hoy). */
  remite?: { empresa: string; remitente: string };
}) {
  const direccion = [t.direccion, [t.codigoPostal, t.localidad].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const cuando = t.fechaCita ? (soloHora ? formatoHora.format(t.fechaCita) : verCita(t.fechaCita)) : "Sin cita";

  return (
    <div
      className={
        destacada
          ? "space-y-4 rounded-t-xl border-b-8 border-franja bg-marca-700 p-5 text-white sm:col-span-2"
          : "space-y-3 rounded-xl border border-zinc-200 bg-white p-4"
      }
    >
      <Link href={`/panel/trabajos/${t.id}`} className="block space-y-1">
        <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          {destacada ? (
            <span className="rotulo whitespace-nowrap text-[1.75rem] sm:text-4xl">{t.numeroSiniestro ?? `#${t.numero}`}</span>
          ) : (
            <span className="cifra text-sm text-marca-700">{cuando}</span>
          )}
          <span className="flex shrink-0 gap-1.5 pt-1">
            <EtiquetaPrioridad prioridad={t.prioridad} />
            <EtiquetaEstado estado={t.estado} />
          </span>
        </span>
        <span className={`block ${destacada ? "text-lg font-bold" : "font-semibold text-zinc-950"}`}>
          {(!destacada || t.numeroSiniestro) && (
            <span className={destacada ? "cifra text-marca-200" : "cifra text-marca-700"}>#{t.numero} </span>
          )}
          {t.titulo}
        </span>
        <span className={`block text-sm ${destacada ? "text-marca-100" : "text-zinc-600"}`}>
          {destacada && <span className="cifra pr-1 text-base text-white">{cuando} ·</span>}
          {t.clienteNombre}
          {direccion && ` · ${direccion}`}
        </span>
        {destacada && t.clienteTelefono && (
          <span className="cifra block pt-1 text-2xl text-franja sm:text-3xl">{t.clienteTelefono}</span>
        )}
      </Link>
      {(t.clienteTelefono || direccion) && (
        <div className="grid grid-cols-2 gap-2">
          {t.clienteTelefono ? (
            <a
              href={`tel:${t.clienteTelefono.replace(/\s/g, "")}`}
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-3 text-sm font-bold ${
                destacada ? "bg-franja text-zinc-950 hover:bg-franja-oscura" : "bg-marca-700 text-white hover:bg-marca-800"
              }`}
            >
              <IconoTelefono />
              Llamar
            </a>
          ) : (
            <span />
          )}
          {direccion && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(direccion)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-3 text-sm font-bold ${
                destacada
                  ? "bg-white text-marca-800 hover:bg-marca-50"
                  : "border border-zinc-300 bg-white text-zinc-900 hover:border-zinc-400 hover:bg-zinc-50"
              }`}
            >
              <IconoRuta />
              Cómo llegar
            </a>
          )}
        </div>
      )}
      {remite && telefonoWhatsApp(t.clienteTelefono) && (
        <AvisoRapido
          trabajoId={t.id}
          tipo="camino"
          telefono={telefonoWhatsApp(t.clienteTelefono)}
          textoHecho="Avisado: vas de camino"
          oscuro={destacada}
          bloque
          datos={{
            cliente: t.clienteNombre,
            empresa: remite.empresa,
            remitente: remite.remitente,
            titulo: t.titulo,
            fechaCita: t.fechaCita?.toISOString() ?? null,
            direccion: direccion || null,
            tecnico: null,
          }}
        >
          Avisar: voy de camino
        </AvisoRapido>
      )}
    </div>
  );
}

/** Agenda del técnico: hoy, citas atrasadas, próximos días y trabajos sin cita. */
export function AgendaTecnico({
  trabajos,
  empresa,
  remitente,
}: {
  trabajos: FilaTrabajo[];
  empresa: string;
  remitente: string;
}) {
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
            <h2 className="text-lg font-extrabold text-zinc-950">
              {s.titulo} {s.lista.length > 0 && <span className="cifra text-zinc-500">({s.lista.length})</span>}
            </h2>
            {s.lista.length === 0 ? (
              <Tarjeta className="py-6 text-center text-sm text-zinc-600">{s.vacio}</Tarjeta>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {s.lista.map((t, i) => (
                  <CitaTecnico
                    key={t.id}
                    t={t}
                    soloHora={s.soloHora}
                    destacada={s.titulo === "Hoy" && i === 0}
                    remite={s.titulo === "Hoy" ? { empresa, remitente } : undefined}
                  />
                ))}
              </div>
            )}
          </section>
        ),
      )}
    </div>
  );
}
