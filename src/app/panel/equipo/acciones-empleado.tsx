"use client";

import { useActionState } from "react";
import { cambiarActivoEmpleado, restablecerPasswordEmpleado } from "@/acciones/equipo";
import { BotonEnviar } from "@/components/boton-enviar";
import { PanelCredenciales } from "@/components/credenciales";
import { Aviso } from "@/components/ui";

/** Botones de un empleado: desactivar/reactivar y restablecer contraseña. */
export function AccionesEmpleado({ usuarioId, activo, nombre }: { usuarioId: string; activo: boolean; nombre: string }) {
  const [estadoActivo, accionActivo] = useActionState(cambiarActivoEmpleado, undefined);
  const [estadoClave, accionClave] = useActionState(restablecerPasswordEmpleado, undefined);

  if (estadoClave?.credenciales) {
    return (
      <div className="w-full">
        <PanelCredenciales credenciales={estadoClave.credenciales} />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
      {estadoActivo?.mensaje && <Aviso tipo={estadoActivo.ok ? "exito" : "error"}>{estadoActivo.mensaje}</Aviso>}
      {estadoClave?.mensaje && <Aviso>{estadoClave.mensaje}</Aviso>}
      <div className="flex flex-wrap gap-2">
        {activo && (
          <form
            action={accionClave}
            onSubmit={(e) => {
              if (!confirm(`Se generará una contraseña temporal nueva para ${nombre} y se cerrarán sus sesiones. ¿Continuar?`)) {
                e.preventDefault();
              }
            }}
          >
            <input type="hidden" name="usuarioId" value={usuarioId} />
            <BotonEnviar secundario textoPendiente="Generando…">
              Nueva contraseña
            </BotonEnviar>
          </form>
        )}
        <form
          action={accionActivo}
          onSubmit={(e) => {
            if (activo && !confirm(`${nombre} dejará de poder entrar. Sus trabajos e historial se conservan. ¿Continuar?`)) {
              e.preventDefault();
            }
          }}
        >
          <input type="hidden" name="usuarioId" value={usuarioId} />
          <input type="hidden" name="activo" value={activo ? "false" : "true"} />
          <BotonEnviar secundario textoPendiente="Aplicando…">
            {activo ? "Desactivar" : "Reactivar"}
          </BotonEnviar>
        </form>
      </div>
    </div>
  );
}
