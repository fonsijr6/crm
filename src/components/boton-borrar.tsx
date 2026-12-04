"use client";

import { useActionState } from "react";
import type { EstadoFormulario } from "@/lib/formularios";
import { Aviso } from "./ui";

/** Botón de borrar con confirmación. Si el servidor lo impide, muestra el motivo. */
export function BotonBorrar({
  accion,
  pregunta,
  texto = "Borrar",
}: {
  accion: () => Promise<EstadoFormulario>;
  pregunta: string;
  texto?: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, undefined);

  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (!confirm(pregunta)) e.preventDefault();
      }}
      className="space-y-2"
    >
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <button
        type="submit"
        disabled={pendiente}
        className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950"
      >
        {pendiente ? "Borrando…" : texto}
      </button>
    </form>
  );
}
