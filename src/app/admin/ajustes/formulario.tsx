"use client";

import { useActionState } from "react";
import { guardarAjustes } from "@/acciones/facturas";
import { BotonEnviar } from "@/components/boton-enviar";
import { AreaTexto, Aviso, Campo, Selector, Tarjeta } from "@/components/ui";
import type { AjustesFacturacion } from "@/lib/consultas-suscripcion";
import { nombreIva, TIPOS_IVA } from "@/lib/importes";

export function FormularioAjustes({ ajustes }: { ajustes: AjustesFacturacion | null }) {
  const [estado, accion] = useActionState(guardarAjustes, undefined);
  const e = estado?.errores;
  const valor = (campo: keyof AjustesFacturacion) => estado?.valores?.[campo] ?? String(ajustes?.[campo] ?? "");

  return (
    <form action={accion} className="space-y-6">
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}

      <Tarjeta className="space-y-3">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">¿Facturas o recibos?</h2>
        <label className="flex items-start gap-3 text-sm text-zinc-800">
          <input
            type="checkbox"
            name="emiteFacturas"
            // Al volver con errores, el navegador solo envía la casilla si estaba marcada.
            defaultChecked={estado?.valores ? estado.valores.emiteFacturas === "on" : !!ajustes?.emiteFacturas}
            className="mt-0.5 size-4 accent-marca-700"
          />
          <span>
            <span className="font-medium">Estoy dado de alta y emito facturas</span>
            <span className="block text-zinc-500">
              Desmarcado: a cada pago le haces un <strong>recibo de pago</strong> sin IVA, que dice que no es una factura, y
              tus clientes no ven «IVA incluido». Márcalo el día que te des de alta: desde entonces harás facturas con IVA.
            </span>
          </span>
        </label>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <div>
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Tus datos</h2>
          <p className="text-sm text-zinc-500">Salen en los recibos y facturas. Si no estás dado de alta, pon tu nombre y tu DNI.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo o razón social" name="nombre" defaultValue={valor("nombre")} required errores={e?.nombre} />
          <Campo etiqueta="DNI / NIF" name="nif" defaultValue={valor("nif")} required errores={e?.nif} />
        </div>
        <Campo etiqueta="Dirección" name="direccion" defaultValue={valor("direccion")} errores={e?.direccion} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Código postal" name="codigoPostal" defaultValue={valor("codigoPostal")} errores={e?.codigoPostal} />
          <Campo etiqueta="Localidad" name="localidad" defaultValue={valor("localidad")} errores={e?.localidad} />
          <Campo etiqueta="Provincia" name="provincia" defaultValue={valor("provincia")} errores={e?.provincia} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            etiqueta="Email"
            name="email"
            type="email"
            defaultValue={valor("email")}
            errores={e?.email}
            ayuda="Aquí te llegan los avisos de pago y las respuestas a las facturas."
          />
          <Campo etiqueta="Teléfono" name="telefono" type="tel" defaultValue={valor("telefono")} errores={e?.telefono} />
        </div>
        <div className="sm:max-w-xs">
          <Selector
            etiqueta="IVA de la suscripción"
            name="ivaPorcentaje"
            // Solo se aplica en las facturas; los recibos van sin IVA.
            defaultValue={valor("ivaPorcentaje") || "21"}
            opciones={TIPOS_IVA.map((t) => ({ valor: String(t), texto: nombreIva[t] }))}
            errores={e?.ivaPorcentaje}
          />
        </div>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <div>
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Cómo te pueden pagar</h2>
          <p className="text-sm text-zinc-500">Rellena solo lo que uses. Tus clientes lo verán en su panel.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="IBAN para transferencias" name="iban" defaultValue={valor("iban")} autoCapitalize="characters" spellCheck={false} errores={e?.iban} />
          <Campo etiqueta="Teléfono de Bizum" name="bizum" type="tel" defaultValue={valor("bizum")} errores={e?.bizum} />
        </div>
        <AreaTexto
          etiqueta="Instrucciones (opcional)"
          name="instruccionesPago"
          placeholder="Pon en el concepto el nombre de tu empresa. Si prefieres pagar en efectivo, llámame."
          defaultValue={valor("instruccionesPago")}
          errores={e?.instruccionesPago}
        />
      </Tarjeta>

      <div className="flex justify-end">
        <BotonEnviar>Guardar</BotonEnviar>
      </div>
    </form>
  );
}
