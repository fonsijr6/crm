"use client";

import { useActionState } from "react";
import { guardarAseguradora } from "@/acciones/aseguradoras";
import { BotonEnviar } from "./boton-enviar";
import { AreaTexto, Aviso, Campo, Tarjeta } from "./ui";

export type DatosAseguradora = {
  id: string;
  nombre: string;
  nif: string | null;
  personaContacto: string | null;
  email: string | null;
  telefono: string | null;
  notas: string | null;
};

export function FormularioAseguradora({ aseguradora }: { aseguradora?: DatosAseguradora }) {
  const [estado, accion] = useActionState(guardarAseguradora, undefined);
  const e = estado?.errores;
  const v = (campo: keyof DatosAseguradora) => estado?.valores?.[campo] ?? aseguradora?.[campo] ?? "";

  return (
    <form action={accion} className="space-y-6">
      {aseguradora && <input type="hidden" name="id" value={aseguradora.id} />}
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <Tarjeta className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre" name="nombre" defaultValue={v("nombre")} required errores={e?.nombre} />
          <Campo etiqueta="NIF / CIF" name="nif" autoCapitalize="characters" defaultValue={v("nif")} errores={e?.nif} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Persona de contacto" name="personaContacto" defaultValue={v("personaContacto")} errores={e?.personaContacto} />
          <Campo etiqueta="Teléfono" name="telefono" type="tel" defaultValue={v("telefono")} errores={e?.telefono} />
          <Campo etiqueta="Email" name="email" type="email" defaultValue={v("email")} errores={e?.email} />
        </div>
        <AreaTexto
          etiqueta="Notas"
          name="notas"
          defaultValue={v("notas")}
          placeholder="Cómo envían los encargos, plazos de pago, portal web…" errores={e?.notas} />
      </Tarjeta>
      <div className="flex justify-end">
        <BotonEnviar>{aseguradora ? "Guardar cambios" : "Crear aseguradora"}</BotonEnviar>
      </div>
    </form>
  );
}
