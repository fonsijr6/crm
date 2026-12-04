import "server-only";
import { tipoImagen } from "./almacen";

const MAX_FIRMA = 300 * 1024;

/** La firma llega como imagen PNG en formato data URL desde el panel de firma. null si no es válida. */
export function leerFirma(dataUrl: string): Uint8Array | null {
  const coincide = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!coincide) return null;
  const datos = new Uint8Array(Buffer.from(coincide[1], "base64"));
  if (datos.length === 0 || datos.length > MAX_FIRMA || tipoImagen(datos)?.tipo !== "image/png") return null;
  return datos;
}
