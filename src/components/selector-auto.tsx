"use client";

import type { ComponentProps } from "react";
import { claseInput } from "./ui";

/** Desplegable de filtro que envía su formulario al cambiar (sin botón de «Aplicar»). */
export function SelectorAuto({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={`${claseInput} ${className}`}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    />
  );
}
