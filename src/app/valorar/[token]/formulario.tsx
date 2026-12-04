"use client";

import { useActionState, useState } from "react";
import { enviarValoracion } from "@/acciones/valoraciones";
import { BotonEnviar } from "@/components/boton-enviar";
import { AreaTexto, Aviso } from "@/components/ui";
import { IconoEstrella } from "@/components/iconos";

const TEXTOS = ["", "Muy mal", "Mal", "Normal", "Bien", "¡Excelente!"];

export function FormularioValoracion({ token }: { token: string }) {
  const [estado, accion] = useActionState(enviarValoracion, undefined);
  const [puntuacion, setPuntuacion] = useState(0);
  const [encima, setEncima] = useState(0);
  const mostrada = encima || puntuacion;

  if (estado?.ok) {
    return (
      <div className="space-y-2 text-center">
        <p className="flex justify-center gap-1 text-franja">
          {Array.from({ length: puntuacion }, (_, i) => (
            <IconoEstrella key={i} className="size-9" />
          ))}
        </p>
        <p className="text-lg font-semibold text-zinc-950">¡Muchas gracias!</p>
        <p className="text-sm">Tu valoración nos ayuda a seguir mejorando.</p>
      </div>
    );
  }

  return (
    <form action={accion} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}

      <fieldset>
        <legend className="sr-only">Puntuación de 1 a 5 estrellas</legend>
        <div className="flex justify-center gap-1" onMouseLeave={() => setEncima(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              onMouseEnter={() => setEncima(n)}
              className={`cursor-pointer select-none p-1 transition-colors ${
                n <= mostrada ? "text-franja" : "text-zinc-300"
              }`}
            >
              <input
                type="radio"
                name="puntuacion"
                value={n}
                checked={puntuacion === n}
                onChange={() => setPuntuacion(n)}
                className="sr-only"
                aria-label={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
              />
              <IconoEstrella className="size-11" />
            </label>
          ))}
        </div>
        <p className="mt-2 h-5 text-center text-sm font-medium text-zinc-700">{TEXTOS[mostrada]}</p>
        {estado?.errores?.puntuacion?.map((m) => (
          <p key={m} className="text-center text-sm text-red-600">
            {m}
          </p>
        ))}
      </fieldset>

      <AreaTexto
        etiqueta="¿Quieres contarnos algo más? (opcional)"
        name="comentario"
        rows={3}
        maxLength={1000}
        defaultValue={estado?.valores?.comentario}
        errores={estado?.errores?.comentario}
      />
      <BotonEnviar className="w-full py-3 text-base" textoPendiente="Enviando…">
        Enviar valoración
      </BotonEnviar>
    </form>
  );
}
