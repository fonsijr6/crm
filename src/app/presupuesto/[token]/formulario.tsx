"use client";

import { useActionState, useState } from "react";
import { responderPresupuesto } from "@/acciones/presupuestos";
import { BotonEnviar } from "@/components/boton-enviar";
import { IconoHecho } from "@/components/iconos";
import { PanelFirma } from "@/components/panel-firma";
import { AreaTexto, Aviso, Campo, claseBotonSecundario } from "@/components/ui";

/** El cliente acepta (con nombre y firma) o rechaza el presupuesto. */
export function FormularioRespuesta({ token, total }: { token: string; total: string }) {
  const [estado, accion] = useActionState(responderPresupuesto, undefined);
  const [rechazando, setRechazando] = useState(false);

  if (estado?.ok) {
    return estado.mensaje === "aceptado" ? (
      <div className="space-y-2 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-marca-700 text-white">
          <IconoHecho className="size-7" />
        </span>
        <p className="text-lg font-extrabold text-zinc-950">¡Presupuesto aceptado!</p>
        <p className="text-sm text-zinc-700">Gracias. Nos pondremos en contacto contigo para organizar el trabajo.</p>
      </div>
    ) : (
      <div className="space-y-2 text-center">
        <p className="text-lg font-extrabold text-zinc-950">Respuesta enviada</p>
        <p className="text-sm text-zinc-700">Gracias por avisarnos. Si cambias de opinión, contacta con nosotros.</p>
      </div>
    );
  }

  if (rechazando) {
    return (
      <form action={accion} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="decision" value="rechazar" />
        {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
        <AreaTexto
          etiqueta="¿Nos cuentas por qué? (opcional)"
          name="motivo"
          rows={3}
          placeholder="Precio, plazo, he elegido a otro profesional…"
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <BotonEnviar secundario className="flex-1" textoPendiente="Enviando…">
            Rechazar presupuesto
          </BotonEnviar>
          <button type="button" onClick={() => setRechazando(false)} className={`${claseBotonSecundario} flex-1`}>
            Volver
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="decision" value="aceptar" />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <Campo
        etiqueta="Tu nombre"
        name="nombre"
        autoComplete="name"
        defaultValue={estado?.valores?.nombre}
        required
        errores={estado?.errores?.nombre}
      />
      <PanelFirma name="firma" etiqueta="Tu firma" error={estado?.errores?.firma} />
      <BotonEnviar className="w-full py-3 text-base" textoPendiente="Aceptando…">
        Aceptar presupuesto · {total}
      </BotonEnviar>
      <button
        type="button"
        onClick={() => setRechazando(true)}
        className="w-full py-2 text-sm font-medium text-zinc-600 underline hover:text-zinc-950"
      >
        No me interesa
      </button>
    </form>
  );
}
