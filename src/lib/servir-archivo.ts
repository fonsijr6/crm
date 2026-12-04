import "server-only";
import { leerArchivo } from "@/lib/almacen";

/** Respuesta con un archivo privado (solo imágenes; caché solo en el navegador del usuario). */
export async function responderArchivo(referencia: string | null | undefined): Promise<Response> {
  if (!referencia) return new Response("No encontrado", { status: 404 });
  const archivo = await leerArchivo(referencia);
  if (!archivo || !archivo.tipo.startsWith("image/")) return new Response("No encontrado", { status: 404 });
  return new Response(archivo.cuerpo, {
    headers: {
      "Content-Type": archivo.tipo,
      // Cada archivo tiene un nombre único que no cambia: se puede guardar en caché, pero solo privada.
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
