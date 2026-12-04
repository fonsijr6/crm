/**
 * Cifrado de contraseñas con scrypt (incluido en Node.js, sin dependencias).
 *
 * Formato guardado: scrypt$N$r$p$sal$hash (sal y hash en base64).
 * Este archivo no usa alias "@/..." para que también lo pueda importar
 * el script scripts/crear-superadmin.ts.
 */
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const LONGITUD = 64;

function scryptAsync(password: string, sal: Buffer, opciones: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), sal, LONGITUD, opciones, (err, clave) =>
      err ? reject(err) : resolve(clave),
    );
  });
}

export async function cifrarPassword(password: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await scryptAsync(password, sal, { N, r: R, p: P });
  return ["scrypt", N, R, P, sal.toString("base64"), hash.toString("base64")].join("$");
}

export async function comprobarPassword(password: string, guardado: string): Promise<boolean> {
  const partes = guardado.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;
  const [, n, r, p, salB64, hashB64] = partes;
  const esperado = Buffer.from(hashB64, "base64");
  const calculado = await scryptAsync(password, Buffer.from(salB64, "base64"), {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

/** Hash de relleno: se usa cuando el email no existe, para no revelarlo por el tiempo de respuesta. */
export const HASH_FALSO =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(LONGITUD).toString("base64");

/** Contraseña temporal legible para dar al cliente (sin caracteres confusos como 0/O o 1/l). */
export function generarPasswordTemporal(longitud = 12): string {
  const caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(longitud);
  let resultado = "";
  for (let i = 0; i < longitud; i++) resultado += caracteres[bytes[i] % caracteres.length];
  return resultado;
}

/** Reglas mínimas de contraseña (también se usan en el script de superadmin). */
export function validarPassword(password: string): string | null {
  if (password.length < 10) return "Debe tener al menos 10 caracteres.";
  if (password.length > 128) return "Es demasiado larga (máximo 128 caracteres).";
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password))
    return "Debe incluir letras y números.";
  return null;
}
