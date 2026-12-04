"use client";

import { useActionState } from "react";
import { guardarConcepto } from "@/acciones/conceptos";
import { aTextoEuros, nombreIva, nombreUnidad, TIPOS_IVA, UNIDADES } from "@/lib/importes";
import { BotonEnviar } from "./boton-enviar";
import { Aviso, Campo, Selector } from "./ui";

export type DatosConcepto = { id: string; nombre: string; unidad: string; precioCentimos: number; ivaPorcentaje: number };

/** Alta o edición de un servicio o material de la lista de precios. */
export function FormularioConcepto({ concepto }: { concepto?: DatosConcepto }) {
  const [estado, accion] = useActionState(guardarConcepto, undefined);
  const e = estado?.errores;
  const v = (campo: string, guardado?: string) => estado?.valores?.[campo] ?? guardado ?? "";

  return (
    <form action={accion} className="space-y-4">
      {concepto && <input type="hidden" name="id" value={concepto.id} />}
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <Campo
        etiqueta="Servicio o material"
        name="nombre"
        placeholder="Hora de mano de obra, desplazamiento, punto de luz, m² de pintura…"
        defaultValue={v("nombre", concepto?.nombre)}
        required
        errores={e?.nombre}
      />
      <div className="grid grid-cols-2 gap-4">
        <Campo
          etiqueta="Precio (€, sin IVA)"
          name="precio"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={v("precio", concepto ? aTextoEuros(concepto.precioCentimos) : undefined)}
          required
          errores={e?.precio}
        />
        <Selector
          etiqueta="Unidad"
          name="unidad"
          defaultValue={v("unidad", concepto?.unidad) || "ud"}
          opciones={UNIDADES.map((u) => ({ valor: u, texto: nombreUnidad[u] }))}
          errores={e?.unidad}
        />
        <div className="col-span-2">
        <Selector
          etiqueta="IVA"
          name="iva"
          defaultValue={v("iva", concepto ? String(concepto.ivaPorcentaje) : undefined) || "21"}
          opciones={TIPOS_IVA.map((t) => ({ valor: String(t), texto: nombreIva[t] }))}
          errores={e?.iva}
        />
        </div>
      </div>
      <BotonEnviar className="w-full sm:w-auto">{concepto ? "Guardar cambios" : "Añadir a la lista"}</BotonEnviar>
    </form>
  );
}
