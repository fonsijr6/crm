/**
 * Reglas de validación comunes a todos los formularios. Módulo normal (sin "server-only"):
 * los límites también se usan en los campos del navegador (maxLength).
 * La validación que manda es siempre la del servidor.
 */
import * as z from "zod";

/** Longitudes máximas de cada tipo de campo. */
export const MAX = {
  nombre: 120,
  titulo: 200,
  corto: 80,
  direccion: 200,
  localidad: 80,
  email: 254,
  telefono: 20,
  nif: 12,
  codigoPostal: 5,
  nota: 2000,
  texto: 5000,
} as const;

/** Importe máximo admitido en cualquier campo de dinero: 1.000.000 €. */
export const MAX_CENTIMOS = 100_000_000;

// ---------------------------------------------------------------------------
// Comprobaciones sueltas
// ---------------------------------------------------------------------------

/** Quita espacios, puntos, guiones y paréntesis: "+34 600-12.34.56" → "+34600123456". */
export const limpiarTelefono = (t: string) => t.replace(/[\s.\-()]/g, "");

/** Teléfono razonable: 9 a 15 cifras; un número español de 9 cifras debe empezar por 6, 7, 8 o 9. */
export function telefonoValido(t: string) {
  const limpio = limpiarTelefono(t);
  if (!/^(\+|00)?\d{9,15}$/.test(limpio)) return false;
  const nacional = limpio.replace(/^(\+34|0034)/, "");
  if (/^\d{9}$/.test(nacional)) return /^[6789]/.test(nacional);
  return true;
}

const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";

/** DNI, NIE o CIF español con su carácter de control. */
export function nifValido(valor: string) {
  const v = valor.toUpperCase().replace(/[\s\-.]/g, "");
  // DNI: 8 cifras + letra. NIE: X/Y/Z + 7 cifras + letra.
  const dni = /^(\d{8})([A-Z])$/.exec(v);
  if (dni) return LETRAS_DNI[Number(dni[1]) % 23] === dni[2];
  const nie = /^([XYZ])(\d{7})([A-Z])$/.exec(v);
  if (nie) return LETRAS_DNI[Number("XYZ".indexOf(nie[1]) + nie[2]) % 23] === nie[3];
  // CIF: letra de tipo de sociedad + 7 cifras + control (cifra o letra).
  const cif = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(v);
  if (cif) {
    const d = cif[2].split("").map(Number);
    let suma = 0;
    d.forEach((n, i) => {
      if (i % 2 === 1) suma += n;
      else {
        const doble = n * 2;
        suma += Math.floor(doble / 10) + (doble % 10);
      }
    });
    const control = (10 - (suma % 10)) % 10;
    return cif[3] === String(control) || cif[3] === "JABCDEFGHI"[control];
  }
  return false;
}

export const normalizarNif = (v: string) => v.toUpperCase().replace(/[\s\-.]/g, "");

/** Código postal español: 5 cifras, provincia del 01 al 52. */
export const codigoPostalValido = (v: string) => /^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/.test(v);

// ---------------------------------------------------------------------------
// Piezas de esquemas (reciben el texto ya recortado)
// ---------------------------------------------------------------------------

const vacioANull = (v: string) => (v === "" ? null : v);

/** Texto obligatorio con mínimo y máximo. */
export const obligatorio = (mensaje: string, max: number = MAX.nombre, min = 2) =>
  z
    .string()
    .min(min, { error: mensaje })
    .max(max, { error: `Es demasiado largo (máximo ${max} caracteres).` });

/** Texto opcional: "" → null. */
export const opcional = (max: number = MAX.corto) =>
  z
    .string()
    .max(max, { error: `Es demasiado largo (máximo ${max} caracteres).` })
    .transform(vacioANull);

export const emailOpcional = z
  .string()
  .transform((v) => v.toLowerCase())
  .pipe(z.union([z.literal(""), z.email({ error: "El email no es válido." }).max(MAX.email)]))
  .transform(vacioANull);

export const emailObligatorio = (mensaje = "Escribe un email válido.") =>
  z
    .string()
    .transform((v) => v.toLowerCase())
    .pipe(z.email({ error: mensaje }).max(MAX.email, { error: "El email es demasiado largo." }));

export const telefonoOpcional = z
  .string()
  .max(MAX.telefono + 10, { error: "El teléfono es demasiado largo." })
  .refine((v) => v === "" || telefonoValido(v), { error: "El teléfono no es válido (p. ej. 600 123 456)." })
  // Se guarda como lo escribió, con los espacios repetidos reducidos a uno.
  .transform((v) => vacioANull(v.replace(/\s+/g, " ")));

export const nifOpcional = z
  .string()
  .transform(normalizarNif)
  .refine((v) => v === "" || nifValido(v), { error: "El NIF/CIF no es válido. Revisa la letra o la última cifra." })
  .transform(vacioANull);

export const codigoPostalOpcional = z
  .string()
  .refine((v) => v === "" || codigoPostalValido(v), { error: "El código postal no es válido: 5 cifras de una provincia española (p. ej. 28001)." })
  .transform(vacioANull);

// ---------------------------------------------------------------------------
// Lectura del formulario
// ---------------------------------------------------------------------------

/** Lee varios campos de un FormData como texto recortado ("" si no vienen). */
export function campos<K extends string>(formData: FormData, nombres: readonly K[]): Record<K, string> {
  return Object.fromEntries(nombres.map((n) => [n, String(formData.get(n) ?? "").trim()])) as Record<K, string>;
}

/** Errores de zod por campo, en el formato que entienden los formularios. */
export const erroresDe = (error: z.ZodError) => z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
