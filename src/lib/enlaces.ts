import "server-only";
import { headers } from "next/headers";

/** Dirección pública de la web (la del dominio por el que ha entrado el usuario), para enlaces que se envían. */
export async function origenPublico() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}
