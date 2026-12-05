"use client";

import { useActionState, useState } from "react";
import { avisarPago } from "@/acciones/suscripcion-cliente";
import { BotonEnviar } from "@/components/boton-enviar";
import { Aviso, Campo, Selector } from "@/components/ui";
import { nombreMetodo, type MetodoCobro } from "@/lib/cobros";
import { aTextoEuros } from "@/lib/importes";

const METODOS: MetodoCobro[] = ["bizum", "transferencia", "efectivo", "otro"];

/** «Ya he pagado»: el responsable avisa del pago para que lo confirmes. */
export function FormularioAvisoPago({ cuotaCentimos }: { cuotaCentimos: number | null }) {
  const [estado, accion] = useActionState(avisarPago, undefined);
  const v = estado?.ok ? undefined : estado?.valores;
  const [meses, setMeses] = useState(Number(v?.meses ?? 1));
  const [importe, setImporte] = useState<string | null>(v?.importe ?? null);
  const propuesto = cuotaCentimos ? aTextoEuros(cuotaCentimos * meses) : "";

  if (estado?.ok) return <Aviso tipo="exito">{estado.mensaje}</Aviso>;

  return (
    <form action={accion} className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-zinc-950">¿Ya has pagado?</h3>
        <p className="text-sm text-zinc-500">Avísanos aquí y lo confirmaremos en cuanto nos llegue.</p>
      </div>
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Selector
          etiqueta="Meses que pagas"
          name="meses"
          value={String(meses)}
          onChange={(e) => setMeses(Number(e.target.value))}
          opciones={[1, 3, 6, 12].map((n) => ({ valor: String(n), texto: n === 1 ? "1 mes" : `${n} meses` }))}
          errores={estado?.errores?.meses}
        />
        <Campo
          etiqueta="Importe pagado"
          name="importe"
          inputMode="decimal"
          placeholder="0,00"
          value={importe ?? propuesto}
          onChange={(e) => setImporte(e.target.value)}
          errores={estado?.errores?.importe}
        />
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium text-zinc-800">Cómo has pagado</legend>
        <div className="flex flex-wrap gap-2">
          {METODOS.map((m) => (
            <label key={m} className="cursor-pointer">
              <input type="radio" name="metodo" value={m} defaultChecked={v?.metodo === m} className="peer sr-only" />
              <span className="block rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 transition-colors peer-checked:border-zinc-950 peer-checked:bg-zinc-950 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-marca-600 hover:border-marca-600">
                {nombreMetodo[m]}
              </span>
            </label>
          ))}
        </div>
        {estado?.errores?.metodo && <p className="text-sm text-red-600">{estado.errores.metodo[0]}</p>}
      </fieldset>
      <Campo etiqueta="Nota (opcional)" name="nota" placeholder="Referencia de la transferencia, quién lo paga…" defaultValue={v?.nota ?? ""} />
      <BotonEnviar className="w-full" textoPendiente="Enviando…">Ya he pagado</BotonEnviar>
    </form>
  );
}
