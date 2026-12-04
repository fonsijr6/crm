"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { registrarAviso } from "@/acciones/avisos";
import { enlaceWhatsApp, MINUTOS_CAMINO, nombreAviso, textoAviso, type DatosAviso, type TipoAviso } from "@/lib/avisos";
import { IconoHecho, IconoMensaje } from "./iconos";
import { claseInput, Tarjeta } from "./ui";

const claseWhatsApp =
  "inline-flex items-center justify-center gap-2 rounded-md bg-green-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-green-800";

/**
 * Botón que abre WhatsApp con el aviso escrito y lo anota en el historial del trabajo.
 * Es un enlace normal (se abre en otra pestaña o en la app de WhatsApp del móvil).
 */
export function BotonAviso({
  trabajoId,
  tipo,
  telefono,
  texto,
  className = claseWhatsApp,
  children,
  alEnviar,
}: {
  trabajoId: string;
  tipo: TipoAviso;
  telefono: string;
  texto: string;
  className?: string;
  children: ReactNode;
  alEnviar?: () => void;
}) {
  const [, empezar] = useTransition();
  return (
    <a
      href={enlaceWhatsApp(telefono, texto)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => {
        alEnviar?.();
        empezar(async () => {
          await registrarAviso(trabajoId, tipo);
        });
      }}
    >
      {children}
    </a>
  );
}

/** Botón rápido de una lista (p. ej. «Recordar»): tras pulsarlo queda marcado como hecho. */
export function AvisoRapido({
  trabajoId,
  tipo,
  telefono,
  datos,
  hecho = false,
  textoHecho,
  children,
  oscuro = false,
  bloque = false,
}: {
  trabajoId: string;
  tipo: TipoAviso;
  telefono: string | null;
  datos: DatosAviso;
  hecho?: boolean;
  textoHecho: string;
  children: ReactNode;
  /** Sobre la placa verde de la agenda. */
  oscuro?: boolean;
  /** Ocupa todo el ancho (en las tarjetas de la agenda). */
  bloque?: boolean;
}) {
  const [enviado, setEnviado] = useState(hecho);
  if (!telefono) {
    return <span className={`text-xs ${oscuro ? "text-marca-200" : "text-zinc-500"}`}>Sin móvil</span>;
  }
  return (
    <BotonAviso
      trabajoId={trabajoId}
      tipo={tipo}
      telefono={telefono}
      texto={textoAviso(tipo, datos)}
      alEnviar={() => setEnviado(true)}
      className={`${bloque ? "w-full" : ""} ${
        enviado
          ? `inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-sm font-semibold ${
              oscuro ? "text-marca-100 hover:bg-marca-800" : "text-marca-700 hover:bg-marca-50"
            }`
          : oscuro
            ? "inline-flex items-center justify-center gap-2 rounded-md border border-marca-300/70 px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-marca-800"
            : `${claseWhatsApp} px-3 py-2.5`
      }`}
    >
      {enviado ? (
        <>
          <IconoHecho />
          {textoHecho}
        </>
      ) : (
        <>
          <IconoMensaje />
          {children}
        </>
      )}
    </BotonAviso>
  );
}

/** Panel de la ficha del trabajo: elegir aviso, retocar el texto y abrir WhatsApp. */
export function AvisarCliente({
  trabajoId,
  clienteId,
  telefono,
  disponibles,
  datos,
  ultimo,
}: {
  trabajoId: string;
  clienteId: string;
  telefono: string | null;
  disponibles: TipoAviso[];
  datos: DatosAviso;
  /** Último aviso anotado, ya formateado («Recordar la cita · ayer, 18:02»). */
  ultimo: string | null;
}) {
  const [tipo, setTipo] = useState<TipoAviso | null>(null);
  const [minutos, setMinutos] = useState<number>(20);
  const [texto, setTexto] = useState("");
  const [enviado, setEnviado] = useState(false);

  function elegir(t: TipoAviso, min = minutos) {
    setTipo(t);
    setEnviado(false);
    setTexto(textoAviso(t, datos, { minutos: min }));
  }

  return (
    <Tarjeta className="space-y-3">
      <h2 className="flex items-center gap-2 text-[1.0625rem] font-extrabold text-zinc-950">
        <IconoMensaje className="size-5 text-marca-700" />
        Avisar al cliente
      </h2>

      {!telefono ? (
        <p className="text-sm text-zinc-600">
          El cliente no tiene un móvil válido.{" "}
          <Link href={`/panel/clientes/${clienteId}/editar`} className="font-semibold text-marca-700 hover:underline">
            Añádelo en su ficha
          </Link>{" "}
          para avisarle por WhatsApp.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de aviso">
            {disponibles.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => elegir(t)}
                aria-pressed={tipo === t}
                className={`rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
                  tipo === t
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-300 bg-white text-zinc-800 hover:border-marca-600 hover:text-marca-800"
                }`}
              >
                {nombreAviso[t]}
              </button>
            ))}
          </div>

          {tipo && (
            <div className="space-y-3">
              {tipo === "camino" && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-zinc-600">Llego en</span>
                  {MINUTOS_CAMINO.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMinutos(m);
                        elegir("camino", m);
                      }}
                      aria-pressed={minutos === m}
                      className={`cifra rounded-md px-2.5 py-1.5 ${
                        minutos === m ? "bg-marca-700 text-white" : "bg-zinc-100 text-zinc-800 hover:bg-zinc-200"
                      }`}
                    >
                      {m}′
                    </button>
                  ))}
                </div>
              )}
              <label className="block space-y-1.5">
                <span className="block text-sm font-medium text-zinc-800">Mensaje</span>
                <textarea
                  value={texto}
                  onChange={(e) => {
                    setTexto(e.target.value);
                    setEnviado(false);
                  }}
                  rows={5}
                  className={claseInput}
                />
              </label>
              <BotonAviso
                trabajoId={trabajoId}
                tipo={tipo}
                telefono={telefono}
                texto={texto}
                alEnviar={() => setEnviado(true)}
                className={`${claseWhatsApp} w-full text-base`}
              >
                <IconoMensaje />
                Abrir WhatsApp
              </BotonAviso>
              {enviado && (
                <p className="flex items-center gap-1.5 text-sm text-marca-700">
                  <IconoHecho />
                  Anotado en el historial. Pulsa enviar en WhatsApp.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {ultimo && <p className="text-xs text-zinc-500">Último aviso: {ultimo}</p>}
    </Tarjeta>
  );
}
