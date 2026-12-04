import { createHash } from "node:crypto";
import type { Estado } from "@/lib/etiquetas";

/** Días que vale el enlace de valoración. */
export const DIAS_VALIDEZ_VALORACION = 30;

/** Solo se pide valoración de trabajos terminados. */
export const ESTADOS_VALORABLES: Estado[] = ["finalizado", "facturado", "cobrado"];

/** En la base de datos solo se guarda el hash del token del enlace, nunca el token. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export { telefonoWhatsApp } from "./avisos";
