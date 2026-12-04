import { createHash } from "node:crypto";
import type { Estado } from "@/lib/etiquetas";

/** Días que vale el enlace de valoración. */
export const DIAS_VALIDEZ_VALORACION = 30;

/** Solo se pide valoración de trabajos terminados. */
export const ESTADOS_VALORABLES: Estado[] = ["finalizado", "facturado", "cobrado"];

/** En la base de datos solo se guarda el hash del token del enlace, nunca el token. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Teléfono en formato de WhatsApp (solo dígitos, con prefijo de país). null si no parece válido. */
export function telefonoWhatsApp(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  let digitos = telefono.replace(/[^\d+]/g, "");
  if (digitos.startsWith("+")) digitos = digitos.slice(1);
  else if (digitos.startsWith("00")) digitos = digitos.slice(2);
  else if (/^[6789]\d{8}$/.test(digitos)) digitos = `34${digitos}`; // número español sin prefijo
  return /^\d{10,15}$/.test(digitos) ? digitos : null;
}
