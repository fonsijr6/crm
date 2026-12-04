"use client";

import { useState } from "react";
import type { Credenciales } from "@/acciones/admin";
import { Aviso, claseBotonSecundario } from "./ui";
import { IconoHecho } from "./iconos";

/** Muestra una vez las credenciales generadas, con un botón para copiarlas y enviarlas al cliente. */
export function PanelCredenciales({ credenciales }: { credenciales: Credenciales }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    const texto =
      `Hola ${credenciales.nombre}, ya tienes acceso al CRM:\n` +
      `Entra en: ${window.location.origin}/login\n` +
      `Email: ${credenciales.email}\n` +
      `Contraseña temporal: ${credenciales.password}\n` +
      `Al entrar por primera vez te pedirá que la cambies.`;
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
  }

  return (
    <div className="space-y-3">
      <Aviso tipo="exito">
        Guarda o envía estas credenciales ahora: <strong>la contraseña no se volverá a mostrar</strong>.
      </Aviso>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm">
        <dt className="text-zinc-500">Email</dt>
        <dd className="font-mono break-all text-zinc-950">{credenciales.email}</dd>
        <dt className="text-zinc-500">Contraseña</dt>
        <dd className="font-mono text-zinc-950">{credenciales.password}</dd>
      </dl>
      <button type="button" onClick={copiar} className={claseBotonSecundario}>
        {copiado ? (
          <>
            <IconoHecho />
            Copiado
          </>
        ) : (
          "Copiar mensaje con los datos de acceso"
        )}
      </button>
    </div>
  );
}
