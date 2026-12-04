"use client";

import { useActionState } from "react";
import { empezarParte } from "@/acciones/partes";
import { asignarTrabajo, cambiarEstado } from "@/acciones/trabajos";
import { ESTADOS, nombreEstado, type Estado } from "@/lib/etiquetas";
import { BotonEnviar } from "@/components/boton-enviar";
import { AreaTexto, Aviso, Campo, Selector, Tarjeta } from "@/components/ui";

/** Mensaje de la acción: verde si fue bien, rojo si hubo error. */
function Resultado({ estado }: { estado: Awaited<ReturnType<typeof cambiarEstado>> }) {
  if (!estado?.mensaje) return null;
  return <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>;
}

export function PanelEstado({
  trabajoId,
  estadoActual,
  permitidos,
}: {
  trabajoId: string;
  estadoActual: Estado;
  /** Estados que este usuario puede poner (un técnico no factura, cobra ni cancela). */
  permitidos: Estado[];
}) {
  const [estado, accion] = useActionState(cambiarEstado, undefined);

  return (
    <Tarjeta>
      <form action={accion} className="space-y-3">
        <input type="hidden" name="trabajoId" value={trabajoId} />
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Estado</h2>
        <Resultado estado={estado} />
        <Selector
          etiqueta="Cambiar a"
          name="estado"
          defaultValue={estadoActual}
          opciones={ESTADOS.filter((e) => e === estadoActual || permitidos.includes(e)).map((e) => ({
            valor: e,
            texto: e === estadoActual ? `${nombreEstado[e]} (actual)` : nombreEstado[e],
          }))}
          errores={estado?.errores?.estado}
        />
        <AreaTexto
          etiqueta="Nota (opcional)"
          name="nota"
          rows={2}
          placeholder="Esperando al perito, falta material…"
        />
        <BotonEnviar className="w-full">Guardar</BotonEnviar>
      </form>
    </Tarjeta>
  );
}

export function PanelAsignacion({
  trabajoId,
  tecnicoId,
  fechaCita,
  tecnicos,
}: {
  trabajoId: string;
  tecnicoId: string | null;
  fechaCita: string;
  tecnicos: { id: string; nombre: string }[];
}) {
  const [estado, accion] = useActionState(asignarTrabajo, undefined);

  return (
    <Tarjeta>
      <form action={accion} className="space-y-3">
        <input type="hidden" name="trabajoId" value={trabajoId} />
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Técnico y cita</h2>
        <Resultado estado={estado} />
        <Selector
          etiqueta="Técnico"
          name="tecnicoId"
          defaultValue={tecnicoId ?? ""}
          vacio="Sin asignar"
          opciones={tecnicos.map((t) => ({ valor: t.id, texto: t.nombre }))}
          errores={estado?.errores?.tecnicoId}
        />
        <Campo
          etiqueta="Cita"
          name="fechaCita"
          type="datetime-local"
          defaultValue={fechaCita}
          errores={estado?.errores?.fechaCita}
        />
        <BotonEnviar secundario className="w-full">
          Guardar asignación
        </BotonEnviar>
      </form>
    </Tarjeta>
  );
}

/** Botón grande para empezar un parte al llegar a la obra (registra la hora de llegada). */
export function EmpezarParte({ trabajoId }: { trabajoId: string }) {
  const [estado, accion] = useActionState(empezarParte, undefined);
  return (
    <form action={accion} className="space-y-2">
      <input type="hidden" name="trabajoId" value={trabajoId} />
      <Resultado estado={estado} />
      <BotonEnviar className="w-full py-3 text-base" textoPendiente="Creando parte…">
        🛠️ Empezar parte de trabajo
      </BotonEnviar>
    </form>
  );
}