"use client";

import { useActionState, useState } from "react";
import { enviarPresupuesto, enviarPresupuestoPorCorreo, marcarPresupuesto } from "@/acciones/presupuestos";
import { BotonEnviar } from "@/components/boton-enviar";
import { IconoCorreo, IconoHecho, IconoMensaje } from "@/components/iconos";
import { AreaTexto, Aviso, Campo, claseBotonSecundario, Tarjeta } from "@/components/ui";

/** Enviar al cliente: genera el enlace y lo manda por WhatsApp, por email o copiándolo. */
export function EnviarPresupuesto({
  presupuestoId,
  enviado,
  emailCliente,
  correoAutomatico,
}: {
  presupuestoId: string;
  enviado: boolean;
  emailCliente: string | null;
  /** true si la app puede mandar el correo ella misma (con el PDF adjunto). */
  correoAutomatico: boolean;
}) {
  const [estado, accion] = useActionState(enviarPresupuesto, undefined);
  const [copiado, setCopiado] = useState(false);

  if (estado?.enlace) {
    return (
      <div className="space-y-4">
        <a
          href={estado.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-md bg-green-700 px-4 py-3 text-base font-bold text-white hover:bg-green-800"
        >
          <IconoMensaje />
          Enviar por WhatsApp
        </a>

        {correoAutomatico ? (
          <EnviarPorCorreo presupuestoId={presupuestoId} token={estado.token!} emailCliente={emailCliente} />
        ) : (
          <a
            href={`mailto:${encodeURIComponent(emailCliente ?? "")}?subject=${encodeURIComponent(estado.asunto ?? "")}&body=${encodeURIComponent(estado.texto ?? "")}`}
            className={`${claseBotonSecundario} w-full`}
          >
            <IconoCorreo />
            Enviar por email desde mi correo
          </a>
        )}

        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(estado.enlace!);
            setCopiado(true);
          }}
          className={`${claseBotonSecundario} w-full`}
        >
          {copiado ? (
            <>
              <IconoHecho />
              Enlace copiado
            </>
          ) : (
            "Copiar enlace"
          )}
        </button>
        <p className="text-xs text-zinc-500">
          Puedes usar varias formas a la vez: todas llevan el mismo enlace. El cliente puede verlo, descargarlo y
          aceptarlo firmando hasta la fecha de validez. Si generas un enlace nuevo, este dejará de funcionar.
        </p>
      </div>
    );
  }

  return (
    <form action={accion} className="space-y-2">
      <input type="hidden" name="presupuestoId" value={presupuestoId} />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <BotonEnviar secundario={enviado} className="w-full py-3 text-base" textoPendiente="Preparando enlace…">
        {enviado ? "Generar un enlace nuevo" : "Enviar al cliente"}
      </BotonEnviar>
    </form>
  );
}

/** Correo profesional con el PDF adjunto, enviado por la app en nombre de la empresa. */
function EnviarPorCorreo({
  presupuestoId,
  token,
  emailCliente,
}: {
  presupuestoId: string;
  token: string;
  emailCliente: string | null;
}) {
  const [estado, accion] = useActionState(enviarPresupuestoPorCorreo, undefined);
  return (
    <form action={accion} className="space-y-2 rounded-lg border border-zinc-200 p-3">
      <input type="hidden" name="presupuestoId" value={presupuestoId} />
      <input type="hidden" name="token" value={token} />
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <Campo
        etiqueta="Email del cliente"
        name="email"
        type="email"
        required
        defaultValue={estado?.valores?.email ?? emailCliente ?? ""}
        errores={estado?.errores?.email}
        ayuda={emailCliente ? undefined : "Se guardará en su ficha."}
      />
      <BotonEnviar secundario className="w-full" textoPendiente="Enviando…">
        <IconoCorreo />
        {estado?.ok ? "Enviar otra vez" : "Enviar por email con PDF"}
      </BotonEnviar>
    </form>
  );
}

/** El cliente respondió por teléfono o en persona: se marca a mano. */
export function MarcarRespuesta({ presupuestoId }: { presupuestoId: string }) {
  const [estado, accion] = useActionState(marcarPresupuesto, undefined);
  const [decision, setDecision] = useState<"aceptar" | "rechazar" | null>(null);

  return (
    <Tarjeta className="space-y-3">
      <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">¿Te ha respondido de palabra?</h2>
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      {decision === null ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setDecision("aceptar")} className={claseBotonSecundario}>
            Aceptado
          </button>
          <button type="button" onClick={() => setDecision("rechazar")} className={claseBotonSecundario}>
            Rechazado
          </button>
        </div>
      ) : (
        <form action={accion} className="space-y-3">
          <input type="hidden" name="presupuestoId" value={presupuestoId} />
          <input type="hidden" name="decision" value={decision} />
          {decision === "aceptar" ? (
            <Campo
              etiqueta="Quién lo ha aceptado"
              name="aceptadoPor"
              placeholder="Nombre (opcional)"
              ayuda="Si no estaba ligado a un trabajo, se creará uno nuevo."
            />
          ) : (
            <AreaTexto etiqueta="Motivo" name="motivo" rows={2} placeholder="Opcional: precio, plazo, otro profesional…" />
          )}
          <div className="flex gap-2">
            <BotonEnviar className="flex-1">{decision === "aceptar" ? "Marcar aceptado" : "Marcar rechazado"}</BotonEnviar>
            <button type="button" onClick={() => setDecision(null)} className={claseBotonSecundario}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </Tarjeta>
  );
}
