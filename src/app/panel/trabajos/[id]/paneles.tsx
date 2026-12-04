"use client";

import { useActionState, useState } from "react";
import { empezarParte } from "@/acciones/partes";
import { pedirValoracion } from "@/acciones/valoraciones";
import { asignarTrabajo, cambiarEstado } from "@/acciones/trabajos";
import { ESTADOS, nombreEstado, type Estado } from "@/lib/etiquetas";
import { BotonEnviar } from "@/components/boton-enviar";
import { AreaTexto, Aviso, Campo, claseBotonSecundario, Selector, Tarjeta } from "@/components/ui";
import { IconoEstrella, IconoHecho, IconoParte } from "@/components/iconos";

/** Mensaje de la acción: verde si fue bien, rojo si hubo error. */
function Resultado({ estado }: { estado: Awaited<ReturnType<typeof cambiarEstado>> }) {
  if (!estado?.mensaje) return null;
  return <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>;
}

/**
 * El siguiente paso habitual desde cada estado, como botón de un toque. El primero es el
 * principal. El cobro no está aquí: lo marca solo el panel de cobro al quedar pagado.
 */
const SIGUIENTES: Record<Estado, { estado: Estado; texto: string }[]> = {
  nuevo: [{ estado: "en_curso", texto: "Empezar trabajo" }],
  asignado: [{ estado: "en_curso", texto: "Empezar trabajo" }],
  en_curso: [
    { estado: "finalizado", texto: "Trabajo terminado" },
    { estado: "pendiente", texto: "Dejar en espera" },
  ],
  pendiente: [
    { estado: "en_curso", texto: "Retomar trabajo" },
    { estado: "finalizado", texto: "Trabajo terminado" },
  ],
  finalizado: [{ estado: "facturado", texto: "Marcar facturado" }],
  facturado: [],
  cobrado: [],
  cancelado: [],
};

export function PanelEstado({
  trabajoId,
  estadoActual,
  permitidos,
}: {
  trabajoId: string;
  estadoActual: Estado;
  /** Estados que este usuario puede poner (un técnico no factura, cobra ni cancela). */
  permitidos: Estado[];
}) {
  const [estado, accion] = useActionState(cambiarEstado, undefined);
  const siguientes = SIGUIENTES[estadoActual].filter((s) => permitidos.includes(s.estado));
  const hayOtros = ESTADOS.some((e) => e !== estadoActual && permitidos.includes(e));

  return (
    <Tarjeta className="space-y-3">
      <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">
        {siguientes.length > 0 ? "Siguiente paso" : "Estado"}
      </h2>
      <Resultado estado={estado} />
      {siguientes.length > 0 && (
        <form action={accion} className="flex flex-col gap-2">
          <input type="hidden" name="trabajoId" value={trabajoId} />
          {siguientes.map((s, i) => (
            <BotonEnviar
              key={s.estado}
              name="estado"
              value={s.estado}
              secundario={i > 0}
              className={`w-full ${i === 0 ? "py-3 text-base" : ""}`}
            >
              {s.texto}
            </BotonEnviar>
          ))}
        </form>
      )}
      {/* Lo menos habitual (otro estado, solo una nota) queda plegado. */}
      <details className="group">
        <summary className="cursor-pointer list-none text-sm font-semibold text-marca-700 hover:underline [&::-webkit-details-marker]:hidden">
          {hayOtros ? "Otro estado o añadir una nota" : "Añadir una nota"}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
        </summary>
        <form action={accion} className="mt-3 space-y-3">
          <input type="hidden" name="trabajoId" value={trabajoId} />
          {/* La clave rehace el desplegable cuando cambia el estado guardado: si no, al reiniciarse
              el formulario tras guardar volvería al valor con el que se abrió la página. */}
          <Selector
            key={estadoActual}
            etiqueta="Cambiar a"
            name="estado"
            defaultValue={estadoActual}
            opciones={ESTADOS.filter((e) => e === estadoActual || permitidos.includes(e)).map((e) => ({
              valor: e,
              texto: e === estadoActual ? `${nombreEstado[e]} (actual)` : nombreEstado[e],
            }))}
            errores={estado?.errores?.estado}
          />
          <AreaTexto
            etiqueta="Nota (opcional)"
            name="nota"
            rows={2}
            placeholder="Esperando al perito, falta material…"
            errores={estado?.errores?.nota}
          />
          <BotonEnviar secundario className="w-full">Guardar</BotonEnviar>
        </form>
      </details>
    </Tarjeta>
  );
}

export function PanelAsignacion({
  trabajoId,
  tecnicoId,
  fechaCita,
  tecnicos,
}: {
  trabajoId: string;
  tecnicoId: string | null;
  fechaCita: string;
  tecnicos: { id: string; nombre: string }[];
}) {
  const [estado, accion] = useActionState(asignarTrabajo, undefined);

  return (
    <Tarjeta>
      <form action={accion} className="space-y-3">
        <input type="hidden" name="trabajoId" value={trabajoId} />
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Técnico y cita</h2>
        <Resultado estado={estado} />
        <Selector
          key={tecnicoId ?? ""}
          etiqueta="Técnico"
          name="tecnicoId"
          defaultValue={tecnicoId ?? ""}
          vacio="Sin asignar"
          opciones={tecnicos.map((t) => ({ valor: t.id, texto: t.nombre }))}
          errores={estado?.errores?.tecnicoId}
        />
        <Campo
          key={fechaCita}
          etiqueta="Cita"
          name="fechaCita"
          type="datetime-local"
          defaultValue={fechaCita}
          errores={estado?.errores?.fechaCita}
        />
        <BotonEnviar secundario className="w-full">
          Guardar asignación
        </BotonEnviar>
      </form>
    </Tarjeta>
  );
}

/** Botón grande para empezar un parte al llegar a la obra (registra la hora de llegada). */
export function EmpezarParte({ trabajoId }: { trabajoId: string }) {
  const [estado, accion] = useActionState(empezarParte, undefined);
  return (
    <form action={accion} className="space-y-2">
      <input type="hidden" name="trabajoId" value={trabajoId} />
      <Resultado estado={estado} />
      <BotonEnviar className="w-full py-3 text-base" textoPendiente="Creando parte…">
        <IconoParte />
        Empezar parte de trabajo
      </BotonEnviar>
    </form>
  );
}
/**
 * Pedir la valoración al cliente: genera un enlace de un solo uso y lo prepara para
 * WhatsApp. `pendiente` = ya se envió un enlace que aún no se ha respondido.
 */
export function PedirValoracion({ trabajoId, pendiente }: { trabajoId: string; pendiente: string | null }) {
  const [estado, accion] = useActionState(pedirValoracion, undefined);
  const [copiado, setCopiado] = useState(false);

  if (estado?.enlace) {
    return (
      <div className="space-y-3">
        <a
          href={estado.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-3 text-base font-semibold text-white hover:bg-green-700"
        >
          Enviar por WhatsApp
        </a>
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
        <p className="break-all text-xs text-zinc-500">{estado.enlace}</p>
        <p className="text-xs text-zinc-500">
          El enlace sirve una sola vez y caduca en 30 días. Si generas otro, este dejará de funcionar.
        </p>
      </div>
    );
  }

  return (
    <form action={accion} className="space-y-2">
      <input type="hidden" name="trabajoId" value={trabajoId} />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      {pendiente && <p className="text-sm text-zinc-600">{pendiente}</p>}
      <BotonEnviar secundario={!!pendiente} className="w-full" textoPendiente="Generando enlace…">
        {pendiente ? (
          "Generar un enlace nuevo"
        ) : (
          <>
            <IconoEstrella />
            Pedir valoración al cliente
          </>
        )}
      </BotonEnviar>
    </form>
  );
}