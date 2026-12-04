"use client";

import { useActionState } from "react";
import { restablecerPassword } from "@/acciones/admin";
import { Aviso } from "@/components/ui";
import { BotonEnviar } from "@/components/boton-enviar";
import { PanelCredenciales } from "@/components/credenciales";

export function BotonRestablecer({ usuarioId }: { usuarioId: string }) {
  const [estado, accion] = useActionState(restablecerPassword, undefined);

  if (estado?.credenciales) {
    return (
      <div className="w-full">
        <PanelCredenciales credenciales={estado.credenciales} />
      </div>
    );
  }

  return (
    <form
      action={accion}
      onSubmit={(e) => {
        if (!confirm("Se generará una contraseña temporal nueva y se cerrarán sus sesiones. ¿Continuar?")) {
          e.preventDefault();
        }
      }}
      className="space-y-2"
    >
      <input type="hidden" name="usuarioId" value={usuarioId} />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <BotonEnviar secundario textoPendiente="Generando…">
        Restablecer contraseña
      </BotonEnviar>
    </form>
  );
}
