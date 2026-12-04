import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { aInputFecha, verFechaHora } from "@/lib/fechas";
import { hoyMadrid } from "@/lib/importes";
import {
  describirCorreccion,
  leerMes,
  mesActual,
  minutosDe,
  nombreMes,
  sumarMeses,
  verDia,
  verHora,
  verMinutos,
} from "@/lib/jornada";
import { datosFichaje, personaDeEmpresa, registroMes, resumenEquipoMes } from "@/lib/consultas-jornada";
import { AnadirTramo, CorregirTramo, Fichaje } from "@/components/jornada";
import { IconoDocumento } from "@/components/iconos";
import { Cargando, claseBotonSecundario, Encabezado, Pastilla, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Registro de jornada" };

type Parametros = PageProps<"/panel/jornada">["searchParams"];

export default function PaginaJornada(props: PageProps<"/panel/jornada">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Jornada searchParams={props.searchParams} />
    </Suspense>
  );
}

const url = (mes: string, persona?: string) =>
  `/panel/jornada?${new URLSearchParams({ mes, ...(persona ? { persona } : {}) })}`;

async function Jornada({ searchParams }: { searchParams: Parametros }) {
  const usuario = await exigirUsuarioEmpresa();
  const propietario = esPropietario(usuario);
  const p = await searchParams;
  const mes = leerMes(p.mes);
  // Un técnico solo ve su propio registro; el responsable, el de cualquiera.
  const personaId = propietario ? (typeof p.persona === "string" ? p.persona : null) : usuario.id;
  const fichaje = await datosFichaje(usuario.empresaId, usuario.id);

  return (
    <div className="space-y-6">
      <Encabezado
        volver={propietario && personaId ? { href: url(mes), texto: "Todo el equipo" } : undefined}
        titulo="Registro de jornada"
        subtitulo="Horas de entrada y salida de cada día. Se guardan 4 años y cualquier corrección queda anotada."
      />
      {/* Cada uno ficha lo suyo: arriba si mira su propio registro o el resumen del equipo. */}
      {(!personaId || personaId === usuario.id) && (
        <div className="max-w-md">
          <Fichaje {...fichaje} />
        </div>
      )}
      {personaId ? (
        <RegistroPersona
          empresaId={usuario.empresaId}
          personaId={personaId}
          mes={mes}
          propietario={propietario}
        />
      ) : (
        <ResumenEquipo empresaId={usuario.empresaId} mes={mes} />
      )}
    </div>
  );
}

function SelectorMes({ mes, persona }: { mes: string; persona?: string }) {
  const siguiente = sumarMeses(mes, 1);
  return (
    <nav aria-label="Mes" className="flex items-center gap-2">
      <Link href={url(sumarMeses(mes, -1), persona)} className={`${claseBotonSecundario} px-3`} aria-label="Mes anterior">
        ‹
      </Link>
      <span className="min-w-40 text-center font-semibold text-zinc-950 first-letter:uppercase">{nombreMes(mes)}</span>
      {siguiente <= mesActual() ? (
        <Link href={url(siguiente, persona)} className={`${claseBotonSecundario} px-3`} aria-label="Mes siguiente">
          ›
        </Link>
      ) : (
        <span className={`${claseBotonSecundario} px-3 opacity-40`} aria-hidden="true">
          ›
        </span>
      )}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Responsable: resumen del mes de todo el equipo
// ---------------------------------------------------------------------------

async function ResumenEquipo({ empresaId, mes }: { empresaId: string; mes: string }) {
  const equipo = await resumenEquipoMes(empresaId, mes);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Equipo</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SelectorMes mes={mes} />
          <a href={`/archivos/jornada/csv?mes=${mes}`} className={claseBotonSecundario} download>
            <IconoDocumento />
            CSV del mes
          </a>
        </div>
      </div>
      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {equipo.map((f) => {
          return (
            <li key={f.id}>
              <Link href={url(mes, f.id)} className="flex items-center gap-4 px-4 py-3.5 hover:bg-zinc-50">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-semibold text-zinc-950">
                    <span className="truncate">{f.nombre}</span>
                    {!f.activo && <Pastilla className="bg-zinc-200 text-zinc-700">Baja</Pastilla>}
                  </span>
                  <span className="block text-sm text-zinc-600">
                    {f.abiertoDesde ? (
                      f.olvido ? (
                        <span className="font-medium text-red-700">
                          Entrada sin salida desde {verFechaHora(f.abiertoDesde)}: ¿se olvidó de fichar?
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-green-700">
                          <span aria-hidden="true" className="size-2 rounded-full bg-green-600" />
                          Trabajando desde las {verHora(f.abiertoDesde)}
                        </span>
                      )
                    ) : (
                      `${f.dias} ${f.dias === 1 ? "día" : "días"} con fichajes`
                    )}
                  </span>
                </span>
                <span className="cifra shrink-0 text-right font-semibold text-zinc-950">{verMinutos(f.minutos)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-zinc-500">
        Pulsa en una persona para ver sus días, corregir un fichaje o descargar su registro en PDF para firmarlo.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Registro de una persona (lo suyo, para un técnico; cualquiera, para el responsable)
// ---------------------------------------------------------------------------

async function RegistroPersona({
  empresaId,
  personaId,
  mes,
  propietario,
}: {
  empresaId: string;
  personaId: string;
  mes: string;
  propietario: boolean;
}) {
  const persona = await personaDeEmpresa(empresaId, personaId);
  if (!persona) notFound();
  const registro = await registroMes(empresaId, persona.id, mes);
  // Para añadir un tramo se propone hoy (o el último día del mes si es un mes pasado).
  const hoy = hoyMadrid();
  const sugerencia = mes === mesActual() ? hoy : `${mes}-${String(new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate()).padStart(2, "0")}`;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">
            {persona.nombre}
            {!persona.activo && <span className="ml-2 align-middle"><Pastilla className="bg-zinc-200 text-zinc-700">Baja</Pastilla></span>}
          </h2>
          <p className="text-sm text-zinc-600">
            <span className="cifra font-semibold text-zinc-950">{verMinutos(registro.totalMinutos)}</span> en{" "}
            {registro.diasTrabajados} {registro.diasTrabajados === 1 ? "día" : "días"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectorMes mes={mes} persona={propietario ? persona.id : undefined} />
          <a href={`/archivos/jornada/pdf?mes=${mes}&persona=${persona.id}`} className={claseBotonSecundario} download>
            <IconoDocumento />
            PDF para firmar
          </a>
        </div>
      </div>

      {propietario && (
        <Tarjeta>
          <AnadirTramo usuarioId={persona.id} sugerencia={sugerencia} />
        </Tarjeta>
      )}

      {registro.dias.length === 0 ? (
        <Tarjeta>
          <p className="text-sm text-zinc-500">No hay fichajes en {nombreMes(mes)}.</p>
        </Tarjeta>
      ) : (
        <ol className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {[...registro.dias].reverse().map((d) => (
            <li key={d.dia} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold text-zinc-950 first-letter:uppercase">{verDia(d.dia)}</span>
                <span className="cifra font-semibold text-zinc-950">{verMinutos(d.minutos)}</span>
              </div>
              <ul className="mt-1.5 space-y-2">
                {d.tramos.map((t) => (
                  <li key={t.id} className="text-sm">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`cifra ${t.anuladoEn ? "text-zinc-400 line-through" : "text-zinc-800"}`}>
                        {verHora(t.inicio)} – {t.fin ? verHora(t.fin) : "…"}
                      </span>
                      {!t.anuladoEn && (
                        <span className="text-zinc-500">{verMinutos(minutosDe(t, registro.ahora))}</span>
                      )}
                      {!t.fin && !t.anuladoEn && <Pastilla className="bg-green-100 text-green-800">En curso</Pastilla>}
                      {t.anuladoEn && <Pastilla className="bg-zinc-200 text-zinc-700">Anulado</Pastilla>}
                      {t.origen === "manual" && <Pastilla className="bg-franja-suave text-amber-900">Añadido a mano</Pastilla>}
                      {t.corregido && t.origen !== "manual" && !t.anuladoEn && (
                        <Pastilla className="bg-franja-suave text-amber-900">Corregido</Pastilla>
                      )}
                    </div>
                    {propietario && !t.anuladoEn && (
                      <div className="mt-1">
                        <CorregirTramo tramoId={t.id} inicio={aInputFecha(t.inicio)} fin={aInputFecha(t.fin)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      {registro.correcciones.length > 0 && (
        <Tarjeta className="space-y-3">
          <h3 className="font-extrabold text-zinc-950">Cambios en el registro</h3>
          <ul className="space-y-3">
            {registro.correcciones.map((c) => (
              <li key={c.id} className="text-sm">
                <p className="text-zinc-950">{describirCorreccion(c)}</p>
                <p className="text-zinc-700">Motivo: {c.motivo}</p>
                <p className="text-xs text-zinc-500">
                  {verFechaHora(c.creadoEn)}
                  {c.autor && ` · ${c.autor}`}
                </p>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </section>
  );
}
