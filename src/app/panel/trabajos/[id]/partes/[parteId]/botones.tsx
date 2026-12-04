"use client";

import { useActionState } from "react";
import { borrarParte } from "@/acciones/partes";
import { Aviso, claseBotonSecundario } from "@/components/ui";

/** Abre el diálogo de impresión del navegador (desde ahí se puede guardar como PDF). */
export function BotonImprimir() {
  return (
    <button type="button" onClick={() => window.print()} className={`${claseBotonSecundario} print:hidden`}>
      🖨️ Imprimir / PDF
    </button>
  );
}

export function BorrarParte({ parteId }: { parteId: string }) {
  const [estado, accion, pendiente] = useActionState(borrarParte, undefined);
  return (
    <form
      action={accion}
      onSubmit={(e) => {
        if (!confirm("¿Borrar este parte? Las fotos se conservan en el trabajo.")) e.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="parteId" value={parteId} />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      <button
        type="submit"
        disabled={pendiente}
        className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950"
      >
        {pendiente ? "Borrando…" : "Borrar parte"}
      </button>
    </form>
  );
}
