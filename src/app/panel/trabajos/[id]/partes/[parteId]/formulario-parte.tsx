"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { guardarParte } from "@/acciones/partes";
import { PanelFirma } from "@/components/panel-firma";
import { AreaTexto, Aviso, Campo, claseBoton, claseBotonSecundario, Tarjeta } from "@/components/ui";

type Datos = {
  parteId: string;
  inicio: string;
  fin: string;
  trabajoRealizado: string;
  materiales: string;
  /** Nombre del cliente, para proponerlo como firmante. */
  cliente: string;
  /** Si el trabajo sigue abierto, se ofrece finalizarlo al firmar. */
  trabajoAbierto: boolean;
};

export function FormularioParte({ datos }: { datos: Datos }) {
  const [estado, accion] = useActionState(guardarParte, undefined);
  const v = estado?.valores ?? {};
  const e = estado?.errores ?? {};
  // Tras un error se muestra lo último que se escribió; si no, lo guardado.
  const valor = (campo: keyof Datos) => v[campo] ?? String(datos[campo]);

  return (
    <form action={accion} className="space-y-6">
      <input type="hidden" name="parteId" value={datos.parteId} />
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}

      <Tarjeta className="space-y-4">
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Trabajo realizado</h2>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Llegada" name="inicio" type="datetime-local" required defaultValue={valor("inicio")} errores={e.inicio} />
          <Campo etiqueta="Salida" name="fin" type="datetime-local" defaultValue={valor("fin")} errores={e.fin} />
        </div>
        <AreaTexto
          etiqueta="¿Qué se ha hecho?"
          name="trabajoRealizado"
          rows={4}
          placeholder="Sustituida la llave de paso y reparada la junta del bajante…"
          defaultValue={valor("trabajoRealizado")}
          errores={e.trabajoRealizado}
        />
        <AreaTexto
          etiqueta="Materiales usados"
          name="materiales"
          rows={3}
          placeholder={"1 llave de paso 1/2\"\n2 m de tubo multicapa"}
          defaultValue={valor("materiales")}
        />
        <p className="text-xs text-zinc-500">Si no pones la hora de salida, al firmar se usará la hora actual.</p>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Conformidad del cliente</h2>
        <Campo
          etiqueta="Nombre de quien firma"
          name="firmadoPor"
          defaultValue={v.firmadoPor ?? datos.cliente}
          errores={e.firmadoPor}
          autoComplete="off"
        />
        <PanelFirma name="firma" error={e.firma} />
        {datos.trabajoAbierto && (
          <label className="flex items-center gap-2 text-sm text-zinc-800 dark:text-zinc-200">
            <input
              type="checkbox"
              name="finalizar"
              defaultChecked={v.finalizar !== undefined ? v.finalizar === "on" : true}
              className="h-4 w-4"
            />
            Marcar el trabajo como finalizado al firmar
          </label>
        )}
        <p className="text-xs text-zinc-500">Una vez firmado, el parte ya no se puede modificar.</p>
      </Tarjeta>

      <Botones />
    </form>
  );
}

/** Dos botones en el mismo formulario: el servidor sabe cuál se pulsó por "intencion". */
function Botones() {
  const { pending, data } = useFormStatus();
  const pulsado = data?.get("intencion");
  return (
    <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 dark:border-zinc-800 dark:bg-black/90">
      <button type="submit" name="intencion" value="guardar" disabled={pending} className={`${claseBotonSecundario} flex-1 sm:flex-none`}>
        {pending && pulsado === "guardar" ? "Guardando…" : "Guardar"}
      </button>
      <button type="submit" name="intencion" value="firmar" disabled={pending} className={`${claseBoton} flex-1 sm:flex-none`}>
        {pending && pulsado === "firmar" ? "Firmando…" : "Firmar y cerrar parte"}
      </button>
    </div>
  );
}
