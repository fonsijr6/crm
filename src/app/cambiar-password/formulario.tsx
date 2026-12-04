"use client";

import { useActionState } from "react";
import { cambiarPassword } from "@/acciones/auth";
import { Aviso, Campo, Tarjeta } from "@/components/ui";
import { BotonEnviar } from "@/components/boton-enviar";

export function FormularioCambioPassword() {
  const [estado, accion] = useActionState(cambiarPassword, undefined);

  return (
    <Tarjeta>
      <form action={accion} className="space-y-4">
        {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
        <Campo
          etiqueta="Contraseña actual"
          name="actual"
          type="password"
          autoComplete="current-password"
          required
          errores={estado?.errores?.actual}
        />
        <Campo
          etiqueta="Nueva contraseña"
          name="nueva"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          ayuda="Mínimo 10 caracteres, con letras y números."
          errores={estado?.errores?.nueva}
        />
        <Campo
          etiqueta="Repite la nueva contraseña"
          name="repetir"
          type="password"
          autoComplete="new-password"
          required
          errores={estado?.errores?.repetir}
        />
        <BotonEnviar className="w-full">Guardar contraseña</BotonEnviar>
      </form>
    </Tarjeta>
  );
}
