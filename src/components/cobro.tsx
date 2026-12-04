"use client";

import { useActionState, useState } from "react";
import { borrarCobro, guardarImporte, registrarCobro } from "@/acciones/cobros";
import { METODOS_COBRO, nombreMetodo, type MetodoCobro } from "@/lib/cobros";
import { aTextoEuros, hoyMadrid, verEuros, verFechaCorta } from "@/lib/importes";
import { BotonBorrar } from "./boton-borrar";
import { BotonEnviar } from "./boton-enviar";
import { IconoHecho } from "./iconos";
import { Aviso, Campo, claseBotonSecundario, Tarjeta } from "./ui";

export type CobroAnotado = {
  id: string;
  importeCentimos: number;
  fecha: string;
  metodo: MetodoCobro;
  nota: string | null;
  registradoPor: string | null;
};

/** Importe, lo cobrado y lo pendiente de un trabajo, con los formularios para anotar cobros. */
export function PanelCobro({
  trabajoId,
  importeCentimos,
  cobros,
  sugerido,
  cancelado,
}: {
  trabajoId: string;
  importeCentimos: number | null;
  cobros: CobroAnotado[];
  /** Total de los presupuestos aceptados, para proponerlo como importe. */
  sugerido: number | null;
  cancelado: boolean;
}) {
  const cobrado = cobros.reduce((s, c) => s + c.importeCentimos, 0);
  const pendiente = importeCentimos === null ? null : Math.max(0, importeCentimos - cobrado);
  const [cambiando, setCambiando] = useState(false);

  return (
    <Tarjeta className="space-y-4" >
      <h2 id="cobro" className="scroll-mt-6 text-[1.0625rem] font-extrabold text-zinc-950">
        Cobro
      </h2>

      {importeCentimos === null || cambiando ? (
        <FormularioImporte
          trabajoId={trabajoId}
          actual={importeCentimos}
          sugerido={sugerido}
          alTerminar={importeCentimos === null ? undefined : () => setCambiando(false)}
        />
      ) : (
        <div className="space-y-2">
          <dl className="space-y-1 text-sm">
            <Fila etiqueta="Importe (IVA incl.)" valor={verEuros(importeCentimos)} />
            <Fila etiqueta="Cobrado" valor={verEuros(cobrado)} />
          </dl>
          {pendiente === 0 ? (
            <p className="flex items-center gap-1.5 rounded-md bg-marca-50 px-3 py-2 text-sm font-semibold text-marca-800">
              <IconoHecho />
              Pagado del todo
            </p>
          ) : (
            <p className="flex items-baseline justify-between rounded-md bg-franja-suave px-3 py-2">
              <span className="text-sm font-semibold text-amber-900">Pendiente</span>
              <span className="cifra text-xl text-zinc-950">{verEuros(pendiente ?? 0)}</span>
            </p>
          )}
          <button
            type="button"
            onClick={() => setCambiando(true)}
            className="text-sm font-medium text-marca-700 hover:underline"
          >
            Cambiar importe
          </button>
          {sugerido !== null && sugerido !== importeCentimos && (
            <p className="text-xs text-zinc-500">Los presupuestos aceptados suman {verEuros(sugerido)}.</p>
          )}
        </div>
      )}

      {cobros.length > 0 && (
        <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
          {cobros.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-2 py-2 text-sm">
              <span className="min-w-0">
                <span className="cifra block text-zinc-950">{verEuros(c.importeCentimos)}</span>
                <span className="block text-xs text-zinc-500">
                  {verFechaCorta(c.fecha)} · {nombreMetodo[c.metodo]}
                  {c.registradoPor && ` · ${c.registradoPor}`}
                </span>
                {c.nota && <span className="block text-xs text-zinc-600">{c.nota}</span>}
              </span>
              <BotonBorrar
                accion={borrarCobro.bind(null, c.id)}
                pregunta={`¿Borrar el cobro de ${verEuros(c.importeCentimos)} del ${verFechaCorta(c.fecha)}?`}
              />
            </li>
          ))}
        </ul>
      )}

      {!cancelado && pendiente !== 0 && (
        // La clave hace que el formulario se vacíe y proponga el nuevo pendiente tras cada cobro.
        <FormularioCobro key={`${cobros.length}-${pendiente}`} trabajoId={trabajoId} pendiente={pendiente} />
      )}
    </Tarjeta>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-zinc-600">{etiqueta}</dt>
      <dd className="cifra text-zinc-950">{valor}</dd>
    </div>
  );
}

function FormularioImporte({
  trabajoId,
  actual,
  sugerido,
  alTerminar,
}: {
  trabajoId: string;
  actual: number | null;
  sugerido: number | null;
  alTerminar?: () => void;
}) {
  const [estado, accion] = useActionState(async (previo: Awaited<ReturnType<typeof guardarImporte>>, datos: FormData) => {
    const resultado = await guardarImporte(previo, datos);
    if (resultado?.ok) alTerminar?.();
    return resultado;
  }, undefined);
  const inicial = actual ?? sugerido;

  return (
    <form action={accion} className="space-y-3">
      <input type="hidden" name="trabajoId" value={trabajoId} />
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <Campo
        etiqueta="Importe a cobrar (IVA incluido)"
        name="importe"
        inputMode="decimal"
        placeholder="0,00"
        defaultValue={estado?.valores?.importe ?? (inicial !== null ? aTextoEuros(inicial) : "")}
        errores={estado?.errores?.importe}
        ayuda={
          actual === null && sugerido !== null
            ? "Propuesto a partir de los presupuestos aceptados."
            : actual === null
              ? "Lo que le vas a cobrar al cliente o a la aseguradora."
              : "Déjalo vacío para quitar el importe."
        }
      />
      <div className="flex gap-2">
        <BotonEnviar secundario className="flex-1">
          Guardar importe
        </BotonEnviar>
        {alTerminar && (
          <button type="button" onClick={alTerminar} className={claseBotonSecundario}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function FormularioCobro({ trabajoId, pendiente }: { trabajoId: string; pendiente: number | null }) {
  const [estado, accion] = useActionState(registrarCobro, undefined);
  const valores = estado?.ok ? undefined : estado?.valores;

  return (
    <form action={accion} className="space-y-3">
      <input type="hidden" name="trabajoId" value={trabajoId} />
      <h3 className="text-sm font-bold text-zinc-950">Anotar un cobro</h3>
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <div className="grid grid-cols-2 gap-3">
        <Campo
          etiqueta="Importe"
          name="importe"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={valores?.importe ?? (pendiente ? aTextoEuros(pendiente) : "")}
          errores={estado?.errores?.importe}
        />
        <Campo
          etiqueta="Fecha"
          name="fecha"
          type="date"
          max={hoyMadrid()}
          defaultValue={valores?.fecha ?? hoyMadrid()}
          errores={estado?.errores?.fecha}
        />
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium text-zinc-800">Forma de pago</legend>
        <div className="flex flex-wrap gap-2">
          {METODOS_COBRO.map((m) => (
            <label key={m} className="cursor-pointer">
              <input
                type="radio"
                name="metodo"
                value={m}
                defaultChecked={valores?.metodo === m}
                className="peer sr-only"
              />
              <span className="block rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 transition-colors peer-checked:border-zinc-950 peer-checked:bg-zinc-950 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-marca-600 hover:border-marca-600">
                {nombreMetodo[m]}
              </span>
            </label>
          ))}
        </div>
        {estado?.errores?.metodo && <p className="text-sm text-red-600">{estado.errores.metodo[0]}</p>}
      </fieldset>
      <Campo
        etiqueta="Nota (opcional)"
        name="nota"
        placeholder="Señal, pago a cuenta…"
        defaultValue={valores?.nota ?? ""}
      />
      <BotonEnviar className="w-full">Anotar cobro</BotonEnviar>
    </form>
  );
}
