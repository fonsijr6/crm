"use client";

import { useActionState } from "react";
import { guardarCliente } from "@/acciones/clientes";
import { nombreTipoCliente, TIPOS_CLIENTE } from "@/lib/etiquetas";
import { BotonEnviar } from "./boton-enviar";
import { AreaTexto, Aviso, Campo, Selector, Tarjeta } from "./ui";

export type DatosCliente = {
  id: string;
  tipo: string;
  nombre: string;
  nif: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  codigoPostal: string | null;
  localidad: string | null;
  provincia: string | null;
  notas: string | null;
};

export function FormularioCliente({ cliente }: { cliente?: DatosCliente }) {
  const [estado, accion] = useActionState(guardarCliente, undefined);
  const e = estado?.errores;
  // Valor inicial: lo último escrito (si hubo error) o lo guardado.
  const v = (campo: keyof DatosCliente) =>
    estado?.valores?.[campo] ?? (cliente?.[campo] as string | null | undefined) ?? "";

  return (
    <form action={accion} className="space-y-6">
      {cliente && <input type="hidden" name="id" value={cliente.id} />}
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <Tarjeta className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Campo etiqueta="Nombre" name="nombre" defaultValue={v("nombre")} required errores={e?.nombre} />
          <Selector
            etiqueta="Tipo"
            name="tipo"
            defaultValue={v("tipo") || "particular"}
            opciones={TIPOS_CLIENTE.map((t) => ({ valor: t, texto: nombreTipoCliente[t] }))}
            errores={e?.tipo}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Teléfono" name="telefono" type="tel" autoComplete="off" defaultValue={v("telefono")} errores={e?.telefono} />
          <Campo etiqueta="Email" name="email" type="email" defaultValue={v("email")} errores={e?.email} />
          <Campo etiqueta="NIF / CIF" name="nif" autoCapitalize="characters" defaultValue={v("nif")} errores={e?.nif} />
        </div>
        <Campo etiqueta="Dirección" name="direccion" defaultValue={v("direccion")} errores={e?.direccion} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Código postal" name="codigoPostal" inputMode="numeric" defaultValue={v("codigoPostal")} errores={e?.codigoPostal} />
          <Campo etiqueta="Localidad" name="localidad" defaultValue={v("localidad")} errores={e?.localidad} />
          <Campo etiqueta="Provincia" name="provincia" defaultValue={v("provincia")} errores={e?.provincia} />
        </div>
        <AreaTexto etiqueta="Notas" name="notas" defaultValue={v("notas")} placeholder="Horario preferido, acceso, llaves…" errores={e?.notas} />
      </Tarjeta>
      <div className="flex justify-end">
        <BotonEnviar>{cliente ? "Guardar cambios" : "Crear cliente"}</BotonEnviar>
      </div>
    </form>
  );
}
