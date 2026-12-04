"use client";

import { useActionState } from "react";
import { anadirTramo, anularTramo, corregirTramo, ficharEntrada, ficharSalida } from "@/acciones/jornada";
import { verHora, verMinutos } from "@/lib/jornada";
import { BotonEnviar } from "./boton-enviar";
import { Aviso, Campo, Tarjeta } from "./ui";

type Resultado = Awaited<ReturnType<typeof ficharSalida>>;

function Mensaje({ estado }: { estado: Resultado }) {
  if (!estado?.mensaje) return null;
  return <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>;
}

/**
 * Fichar entrada o salida con un toque. Si la entrada es de hace muchas horas
 * (`olvido`), pide la hora a la que se salió en vez de ficharla «ahora».
 */
export function Fichaje({
  abiertoDesde,
  minutosHoy,
  olvido,
  ahora,
}: {
  /** ISO de la entrada sin salida, si la hay. */
  abiertoDesde: string | null;
  /** Minutos trabajados hoy (contando el tramo abierto hasta ahora). */
  minutosHoy: number;
  olvido: boolean;
  /** Ahora, en formato de <input type="datetime-local"> (para proponerlo como hora de salida). */
  ahora: string;
}) {
  const [entrada, accionEntrada] = useActionState(ficharEntrada, undefined);
  const [salida, accionSalida] = useActionState(ficharSalida, undefined);
  const desde = abiertoDesde ? new Date(abiertoDesde) : null;
  // El mensaje de la última acción: con la entrada abierta, el de fichar entrada (o el error
  // al intentar salir); sin ella, el de fichar salida (o el error al intentar entrar).
  const ultimo = desde ? (salida && !salida.ok ? salida : entrada) : entrada && !entrada.ok ? entrada : salida;

  return (
    <Tarjeta className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Jornada</h2>
        <p className="text-sm text-zinc-600">
          Hoy: <span className="cifra font-semibold text-zinc-950">{verMinutos(minutosHoy)}</span>
        </p>
      </div>
      <p className="flex items-center gap-2 text-sm font-medium text-zinc-800">
        <span
          aria-hidden="true"
          className={`size-2.5 rounded-full ${desde ? "bg-green-600 shadow-[0_0_0_3px_rgb(22_163_74/0.2)]" : "bg-zinc-300"}`}
        />
        {desde
          ? olvido
            ? `Entrada sin salida desde el ${desde.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" })} a las ${verHora(desde)}`
            : `Trabajando desde las ${verHora(desde)}`
          : "Fuera de jornada"}
      </p>
      <Mensaje estado={ultimo} />

      {!desde && (
        <form action={accionEntrada}>
          <BotonEnviar className="w-full py-3.5 text-base" textoPendiente="Fichando…">
            Fichar entrada
          </BotonEnviar>
        </form>
      )}

      {desde && !olvido && (
        <form action={accionSalida} className="space-y-2">
          <BotonEnviar secundario className="w-full py-3.5 text-base" textoPendiente="Fichando…">
            Fichar salida
          </BotonEnviar>
          <p className="text-center text-xs text-zinc-500">Para una pausa, ficha la salida y luego otra entrada.</p>
        </form>
      )}

      {desde && olvido && (
        <form action={accionSalida} className="space-y-3">
          <p className="text-sm text-zinc-700">Parece que se olvidó fichar la salida. ¿A qué hora saliste?</p>
          <Campo
            etiqueta="Hora de salida"
            name="fin"
            id="fichaje-fin"
            type="datetime-local"
            required
            defaultValue={salida?.valores?.fin ?? ahora}
            max={ahora}
            errores={salida?.errores?.fin}
          />
          <Campo
            etiqueta="Motivo"
            name="motivo"
            id="fichaje-motivo"
            defaultValue={salida?.valores?.motivo ?? "Olvidé fichar la salida."}
            errores={salida?.errores?.motivo}
          />
          <BotonEnviar className="w-full" textoPendiente="Guardando…">
            Anotar la salida
          </BotonEnviar>
        </form>
      )}
    </Tarjeta>
  );
}

/** Corregir las horas de un tramo o anularlo (responsable). Plegado por defecto. */
export function CorregirTramo({
  tramoId,
  inicio,
  fin,
}: {
  tramoId: string;
  /** Horas actuales en formato datetime-local. `fin` vacío = sigue abierto. */
  inicio: string;
  fin: string;
}) {
  const [correccion, accionCorregir] = useActionState(corregirTramo, undefined);
  const [anulacion, accionAnular] = useActionState(anularTramo, undefined);
  const v = correccion?.valores;

  return (
    <details className="group">
      <summary className="cursor-pointer list-none text-xs font-semibold text-marca-700 hover:underline [&::-webkit-details-marker]:hidden">
        Corregir
      </summary>
      <div className="mt-3 space-y-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <form action={accionCorregir} className="space-y-3">
          <input type="hidden" name="tramoId" value={tramoId} />
          <Mensaje estado={correccion} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo
              etiqueta="Entrada"
              name="inicio"
              id={`${tramoId}-inicio`}
              type="datetime-local"
              required
              defaultValue={v?.inicio ?? inicio}
              errores={correccion?.errores?.inicio}
            />
            <Campo
              etiqueta="Salida"
              name="fin"
              id={`${tramoId}-fin`}
              type="datetime-local"
              required={fin !== ""}
              defaultValue={v?.fin ?? fin}
              ayuda={fin === "" ? "Déjala vacía si sigue trabajando." : undefined}
              errores={correccion?.errores?.fin}
            />
          </div>
          <Campo
            etiqueta="Motivo del cambio"
            name="motivo"
            id={`${tramoId}-motivo`}
            required
            placeholder="Fichó tarde por no tener cobertura…"
            defaultValue={v?.motivo ?? ""}
            errores={correccion?.errores?.motivo}
          />
          <BotonEnviar className="w-full sm:w-auto">Guardar corrección</BotonEnviar>
        </form>

        <form action={accionAnular} className="space-y-2 border-t border-zinc-200 pt-4">
          <input type="hidden" name="tramoId" value={tramoId} />
          <Mensaje estado={anulacion} />
          <Campo
            etiqueta="Anular este tramo (fichado por error)"
            name="motivo"
            id={`${tramoId}-motivo-anular`}
            required
            placeholder="Motivo: fichó dos veces…"
            defaultValue={anulacion?.valores?.motivo ?? ""}
            errores={anulacion?.errores?.motivo}
          />
          <BotonEnviar secundario className="w-full text-red-700 sm:w-auto" textoPendiente="Anulando…">
            Anular tramo
          </BotonEnviar>
        </form>
      </div>
    </details>
  );
}

/** Añadir a mano un tramo que no se fichó (responsable). */
export function AnadirTramo({ usuarioId, sugerencia }: { usuarioId: string; sugerencia: string }) {
  const [estado, accion] = useActionState(anadirTramo, undefined);
  const v = estado?.valores;
  // Tras enviarlo se queda abierto, para que se vea el resultado (o el error).
  return (
    <details className="group" open={estado ? true : undefined}>
      <summary className="cursor-pointer list-none text-sm font-semibold text-marca-700 hover:underline [&::-webkit-details-marker]:hidden">
        + Añadir un tramo que no se fichó
      </summary>
      <form action={accion} className="mt-3 space-y-3">
        <input type="hidden" name="usuarioId" value={usuarioId} />
        <Mensaje estado={estado} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo
            etiqueta="Entrada"
            name="inicio"
            id="nuevo-inicio"
            type="datetime-local"
            required
            defaultValue={v?.inicio ?? `${sugerencia}T08:00`}
            errores={estado?.errores?.inicio}
          />
          <Campo
            etiqueta="Salida"
            name="fin"
            id="nuevo-fin"
            type="datetime-local"
            required
            defaultValue={v?.fin ?? `${sugerencia}T14:00`}
            errores={estado?.errores?.fin}
          />
        </div>
        <Campo
          etiqueta="Motivo"
          name="motivo"
          id="nuevo-motivo"
          required
          placeholder="Se quedó sin batería y no pudo fichar…"
          defaultValue={v?.motivo ?? ""}
          errores={estado?.errores?.motivo}
        />
        <BotonEnviar className="w-full sm:w-auto">Añadir tramo</BotonEnviar>
      </form>
    </details>
  );
}
