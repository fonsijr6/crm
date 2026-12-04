"use client";

import Link from "next/link";
import { useActionState } from "react";
import { crearEmpleado } from "@/acciones/equipo";
import { BotonEnviar } from "@/components/boton-enviar";
import { PanelCredenciales } from "@/components/credenciales";
import { Aviso, Campo, claseBotonSecundario, Tarjeta } from "@/components/ui";

export function FormularioEmpleado() {
  const [estado, accion] = useActionState(crearEmpleado, undefined);

  // Alta hecha: se muestran las credenciales una sola vez para pasárselas al empleado.
  if (estado?.credenciales) {
    return (
      <div className="space-y-4">
        <p className="font-medium text-zinc-950">{estado.credenciales.nombre} ya forma parte de tu equipo.</p>
        <PanelCredenciales credenciales={estado.credenciales} />
        <div className="flex flex-wrap gap-2">
          <Link href="/panel/equipo" className={claseBotonSecundario}>
            Volver al equipo
          </Link>
          <a href="/panel/equipo/nuevo" className={claseBotonSecundario}>
            Dar de alta otro
          </a>
        </div>
      </div>
    );
  }

  const v = estado?.valores ?? {};
  const e = estado?.errores ?? {};

  return (
    <form action={accion} className="space-y-6">
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <Tarjeta className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre y apellidos" name="nombre" required defaultValue={v.nombre} errores={e.nombre} autoComplete="off" />
          <Campo
            etiqueta="Email (para entrar)"
            name="email"
            type="email"
            required
            defaultValue={v.email}
            errores={e.email}
            autoComplete="off"
          />
          <Campo etiqueta="Teléfono" name="telefono" type="tel" defaultValue={v.telefono} errores={e.telefono} />
          <Campo etiqueta="Oficio" name="oficio" placeholder="Fontanero, electricista…" defaultValue={v.oficio} errores={e.oficio} />
        </div>
        <p className="text-sm text-zinc-600">
          Se generará una contraseña temporal que el empleado tendrá que cambiar la primera vez que entre. Solo verá los
          trabajos que le asignes.
        </p>
      </Tarjeta>
      <div className="flex justify-end gap-2">
        <Link href="/panel/equipo" className={claseBotonSecundario}>
          Cancelar
        </Link>
        <BotonEnviar textoPendiente="Dando de alta…">Dar de alta</BotonEnviar>
      </div>
    </form>
  );
}
