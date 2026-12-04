/**
 * Almacenamiento de archivos (fotos y firmas).
 *
 * - Con BLOB_READ_WRITE_TOKEN o BLOB_STORE_ID: Vercel Blob en modo PRIVADO. Los archivos no son
 *   accesibles por URL; la aplicación los sirve en /archivos/... tras comprobar permisos.
 * - Sin token, fuera de Vercel (desarrollo y pruebas): carpeta local .almacen-local/.
 * - Sin token en Vercel: error claro, para no perder archivos en silencio.
 */
import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

const PREFIJO_LOCAL = "local:";
const CARPETA_LOCAL = path.resolve(process.cwd(), ".almacen-local");

// Vercel conecta Blob de dos formas: con una clave (BLOB_READ_WRITE_TOKEN) o, en los
// almacenes nuevos, con el identificador del almacén (BLOB_STORE_ID) y un token automático.
const usaBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

/** Ruta local segura (impide salir de la carpeta con "../"). */
function rutaLocal(ruta: string) {
  const destino = path.resolve(CARPETA_LOCAL, ruta);
  if (!destino.startsWith(CARPETA_LOCAL + path.sep)) throw new Error("Ruta de archivo no válida");
  return destino;
}

const TIPOS_POR_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/** Guarda el archivo y devuelve la referencia que se guarda en la base de datos. */
export async function guardarArchivo(ruta: string, datos: Uint8Array, tipo: string): Promise<string> {
  if (usaBlob()) {
    const resultado = await put(ruta, Buffer.from(datos), {
      access: "private",
      contentType: tipo,
      addRandomSuffix: false,
    });
    return resultado.url;
  }
  if (process.env.VERCEL) {
    throw new Error("Falta conectar el almacenamiento de archivos (Vercel Blob) al proyecto.");
  }
  const destino = rutaLocal(ruta);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, datos);
  return PREFIJO_LOCAL + ruta;
}

/** Lee un archivo guardado. null si no existe. */
export async function leerArchivo(referencia: string): Promise<{ cuerpo: BodyInit; tipo: string } | null> {
  if (referencia.startsWith(PREFIJO_LOCAL)) {
    const ruta = referencia.slice(PREFIJO_LOCAL.length);
    try {
      const datos = await readFile(rutaLocal(ruta));
      return { cuerpo: new Uint8Array(datos), tipo: TIPOS_POR_EXTENSION[path.extname(ruta)] ?? "application/octet-stream" };
    } catch {
      return null;
    }
  }
  const resultado = await get(referencia, { access: "private" });
  if (!resultado || resultado.statusCode !== 200) return null;
  return { cuerpo: resultado.stream, tipo: resultado.blob.contentType };
}

/** Lee un archivo entero en memoria (para incrustarlo, p. ej. en un PDF). null si no existe. */
export async function leerBytes(referencia: string): Promise<Uint8Array | null> {
  const archivo = await leerArchivo(referencia);
  if (!archivo) return null;
  return new Uint8Array(await new Response(archivo.cuerpo).arrayBuffer());
}

/** Borra un archivo. Si falla no interrumpe nada: como mucho queda un archivo huérfano. */
export async function borrarArchivo(referencia: string) {
  try {
    if (referencia.startsWith(PREFIJO_LOCAL)) await unlink(rutaLocal(referencia.slice(PREFIJO_LOCAL.length)));
    else await del(referencia);
  } catch (error) {
    console.error("No se pudo borrar el archivo", referencia, error);
  }
}

/** Tipo real de una imagen según sus primeros bytes (no nos fiamos de lo que diga el navegador). */
export function tipoImagen(datos: Uint8Array): { tipo: string; extension: string } | null {
  const b = datos;
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipo: "image/jpeg", extension: ".jpg" };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { tipo: "image/png", extension: ".png" };
  if (
    b.length > 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP"
  ) {
    return { tipo: "image/webp", extension: ".webp" };
  }
  return null;
}
