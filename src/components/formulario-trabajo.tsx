"use client";

import { useActionState, useState } from "react";
import { guardarTrabajo } from "@/acciones/trabajos";
import type { OpcionesFormulario } from "@/lib/consultas";
import { nombrePrioridad, PRIORIDADES } from "@/lib/etiquetas";
import { BotonEnviar } from "./boton-enviar";
import { SelectorCliente } from "./selector-cliente";
import { AreaTexto, Aviso, Campo, Selector, Tarjeta } from "./ui";

export type DatosTrabajo = {
  id: string;
  titulo: string;
  descripcion: string | null;
  origen: "aseguradora" | "particular";
  prioridad: string;
  clienteId: string;
  direccion: string | null;
  codigoPostal: string | null;
  localidad: string | null;
  aseguradoraId: string | null;
  numeroSiniestro: string | null;
  numeroPoliza: string | null;
  perito: string | null;
  telefonoPerito: string | null;
  tecnicoId: string | null;
  /** En formato de <input type="datetime-local">, ya en hora de Madrid. */
  fechaCita: string;
};

const NUEVO = "nuevo";

export function FormularioTrabajo({
  trabajo,
  opciones,
  clienteInicialId,
}: {
  trabajo?: DatosTrabajo;
  opciones: OpcionesFormulario;
  clienteInicialId?: string;
}) {
  const [estado, accion] = useActionState(guardarTrabajo, undefined);
  const e = estado?.errores;
  const v = (campo: string, guardado?: string | null) => estado?.valores?.[campo] ?? guardado ?? "";

  const [origen, setOrigen] = useState<"aseguradora" | "particular">(trabajo?.origen ?? "aseguradora");
  // Sin clientes todavía, el formulario empieza directamente en "nuevo cliente".
  const [clienteId, setClienteId] = useState(
    trabajo?.clienteId ?? clienteInicialId ?? (opciones.clientes.length === 0 ? NUEVO : ""),
  );
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [aseguradoraId, setAseguradoraId] = useState(
    trabajo?.aseguradoraId ?? (opciones.aseguradoras.length === 0 ? NUEVO : ""),
  );

  const esSiniestro = origen === "aseguradora";

  return (
    <form action={accion} className="space-y-6">
      {trabajo && <input type="hidden" name="id" value={trabajo.id} />}
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      {e && <Aviso>Revisa los campos marcados en rojo.</Aviso>}

      {/* Tipo de encargo */}
      <input type="hidden" name="origen" value={origen} />
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de trabajo">
        {(
          [
            ["aseguradora", "Siniestro", "Encargo de una aseguradora"],
            ["particular", "Particular", "Encargo directo del cliente"],
          ] as const
        ).map(([valor, titulo, texto]) => (
          <button
            key={valor}
            type="button"
            role="radio"
            aria-checked={origen === valor}
            onClick={() => setOrigen(valor)}
            className={`rounded-xl border-2 p-4 text-left transition ${
              origen === valor
                ? "border-marca-600 bg-marca-50"
                : "border-zinc-200 bg-white hover:border-zinc-300"
            }`}
          >
            <span className="block font-semibold text-zinc-950">{titulo}</span>
            <span className="block text-sm text-zinc-600">{texto}</span>
          </button>
        ))}
      </div>

      {/* Qué hay que hacer */}
      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Trabajo</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Campo
            etiqueta="Título"
            name="titulo"
            placeholder="Fuga en baño, rotura de tubería…"
            defaultValue={v("titulo", trabajo?.titulo)}
            required
            errores={e?.titulo}
          />
          <Selector
            etiqueta="Prioridad"
            name="prioridad"
            defaultValue={v("prioridad", trabajo?.prioridad) || "normal"}
            opciones={PRIORIDADES.map((p) => ({ valor: p, texto: nombrePrioridad[p] }))}
          />
        </div>
        <AreaTexto
          etiqueta="Descripción"
          name="descripcion"
          rows={4}
          placeholder="Qué ha pasado, qué daños hay, qué hay que reparar…"
          defaultValue={v("descripcion", trabajo?.descripcion)} errores={e?.descripcion} />
      </Tarjeta>

      {/* Cliente */}
      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">
          {esSiniestro ? "Asegurado / cliente" : "Cliente"}
        </h2>
        <SelectorCliente
          clientes={opciones.clientes}
          valor={clienteId}
          alCambiar={(id, nombre) => {
            setClienteId(id);
            if (nombre) setNombreNuevo(nombre);
          }}
          errores={e?.clienteId}
        />
        {clienteId === NUEVO && (
          <div className="grid gap-4 rounded-lg bg-zinc-50 p-4 sm:grid-cols-3">
            <Campo
              etiqueta="Nombre"
              name="nuevoClienteNombre"
              key={nombreNuevo}
              defaultValue={v("nuevoClienteNombre") || nombreNuevo}
              required
              errores={e?.nuevoClienteNombre}
            />
            <Campo etiqueta="Teléfono" name="nuevoClienteTelefono" type="tel" defaultValue={v("nuevoClienteTelefono")} errores={e?.nuevoClienteTelefono} />
            <Campo
              etiqueta="Email"
              name="nuevoClienteEmail"
              type="email"
              defaultValue={v("nuevoClienteEmail")}
              errores={e?.nuevoClienteEmail}
            />
          </div>
        )}
        <Campo
          etiqueta="Dirección del trabajo"
          name="direccion"
          autoComplete="street-address"
          defaultValue={v("direccion", trabajo?.direccion)} errores={e?.direccion} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            etiqueta="Código postal"
            name="codigoPostal"
            inputMode="numeric"
            defaultValue={v("codigoPostal", trabajo?.codigoPostal)} errores={e?.codigoPostal} />
          <Campo etiqueta="Localidad" name="localidad" defaultValue={v("localidad", trabajo?.localidad)} errores={e?.localidad} />
        </div>
      </Tarjeta>

      {/* Datos del siniestro */}
      {esSiniestro && (
        <Tarjeta className="space-y-4">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Datos del siniestro</h2>
          <Selector
            etiqueta="Aseguradora"
            name="aseguradoraId"
            value={aseguradoraId}
            onChange={(ev) => setAseguradoraId(ev.target.value)}
            vacio="Sin especificar"
            opciones={[
              { valor: NUEVO, texto: "+ Nueva aseguradora" },
              ...opciones.aseguradoras.map((a) => ({ valor: a.id, texto: a.nombre })),
            ]}
            errores={e?.aseguradoraId}
          />
          {aseguradoraId === NUEVO && (
            <Campo
              etiqueta="Nombre de la aseguradora"
              name="nuevaAseguradoraNombre"
              placeholder="Mapfre, Allianz, Línea Directa…"
              defaultValue={v("nuevaAseguradoraNombre")}
              required
              errores={e?.nuevaAseguradoraNombre}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="Nº de siniestro"
              name="numeroSiniestro"
              defaultValue={v("numeroSiniestro", trabajo?.numeroSiniestro)} errores={e?.numeroSiniestro} />
            <Campo etiqueta="Nº de póliza" name="numeroPoliza" defaultValue={v("numeroPoliza", trabajo?.numeroPoliza)} errores={e?.numeroPoliza} />
            <Campo etiqueta="Perito" name="perito" defaultValue={v("perito", trabajo?.perito)} errores={e?.perito} />
            <Campo
              etiqueta="Teléfono del perito"
              name="telefonoPerito"
              type="tel"
              defaultValue={v("telefonoPerito", trabajo?.telefonoPerito)} errores={e?.telefonoPerito} />
          </div>
        </Tarjeta>
      )}

      {/* Planificación */}
      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Planificación</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Selector
            etiqueta="Técnico"
            name="tecnicoId"
            defaultValue={v("tecnicoId", trabajo?.tecnicoId)}
            vacio="Sin asignar"
            opciones={opciones.tecnicos.map((t) => ({ valor: t.id, texto: t.nombre }))}
            errores={e?.tecnicoId}
          />
          <Campo
            etiqueta="Cita"
            name="fechaCita"
            type="datetime-local"
            defaultValue={v("fechaCita", trabajo?.fechaCita)}
            errores={e?.fechaCita}
          />
        </div>
      </Tarjeta>

      <div className="flex justify-end">
        <BotonEnviar>{trabajo ? "Guardar cambios" : esSiniestro ? "Registrar siniestro" : "Registrar trabajo"}</BotonEnviar>
      </div>
    </form>
  );
}
