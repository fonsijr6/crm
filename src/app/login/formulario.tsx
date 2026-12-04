"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/acciones/auth";
import { Aviso, Campo, Tarjeta } from "@/components/ui";
import { BotonEnviar } from "@/components/boton-enviar";

export function FormularioLogin() {
  const [estado, accion] = useActionState(iniciarSesion, undefined);

  return (
    <Tarjeta>
      <form action={accion} className="space-y-4">
        {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
        <Campo
          etiqueta="Email"
          name="email" defaultValue={estado?.valores?.email}
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          errores={estado?.errores?.email}
        />
        <Campo
          etiqueta="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          errores={estado?.errores?.password}
        />
        <BotonEnviar textoPendiente="Entrando…" className="w-full">
          Entrar
        </BotonEnviar>
      </form>
    </Tarjeta>
  );
}
