"use client";

import { useFormStatus } from "react-dom";
import { claseBoton, claseBotonSecundario } from "./ui";

/** Botón de envío que se desactiva y muestra "Guardando…" mientras el servidor responde. */
export function BotonEnviar({
  children,
  textoPendiente = "Guardando…",
  secundario = false,
  className = "",
}: {
  children: React.ReactNode;
  textoPendiente?: string;
  secundario?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${secundario ? claseBotonSecundario : claseBoton} ${className}`}
    >
      {pending ? textoPendiente : children}
    </button>
  );
}
