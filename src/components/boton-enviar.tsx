"use client";

import { useFormStatus } from "react-dom";
import { claseBoton, claseBotonSecundario } from "./ui";

/** Botón de envío que se desactiva y muestra "Guardando…" mientras el servidor responde. */
export function BotonEnviar({
  children,
  textoPendiente = "Guardando…",
  secundario = false,
  className = "",
  name,
  value,
}: {
  children: React.ReactNode;
  textoPendiente?: string;
  secundario?: boolean;
  className?: string;
  /** Para formularios con varios botones: el pulsado envía su name=value. */
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={`${secundario ? claseBotonSecundario : claseBoton} ${className}`}
    >
      {pending ? textoPendiente : children}
    </button>
  );
}
