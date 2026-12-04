/** Resultado que devuelven las acciones de formulario para mostrar errores en pantalla. */
export type EstadoFormulario =
  | {
      errores?: Record<string, string[] | undefined>;
      mensaje?: string;
      /** true cuando la acción ha ido bien (el mensaje se muestra en verde). */
      ok?: boolean;
      /** Lo que escribió el usuario, para no perderlo si hay un error (React vacía el formulario al enviarlo). */
      valores?: Record<string, string>;
    }
  | undefined;

const CAMPOS_PRIVADOS = /password|contrase|^actual$|^nueva$|^repetir$/i;

/** Copia los campos enviados (sin los internos de Next.js ni contraseñas) para devolverlos con los errores. */
export function valoresDe(formData: FormData): Record<string, string> {
  const valores: Record<string, string> = {};
  for (const [clave, valor] of formData.entries()) {
    if (clave.startsWith("$") || CAMPOS_PRIVADOS.test(clave) || typeof valor !== "string") continue;
    valores[clave] = valor;
  }
  return valores;
}

/** Añade al resultado de una acción los valores enviados (si la acción devolvió algo, es que hubo error). */
export function conValores<T extends EstadoFormulario>(formData: FormData, resultado: T): T {
  return resultado ? { ...resultado, valores: valoresDe(formData) } : resultado;
}

/** Quita espacios y pasa a minúsculas antes de validar un email. */
export function limpiarEmail(valor: FormDataEntryValue | null) {
  return String(valor ?? "").trim().toLowerCase();
}

/** Texto de un formulario recortado ("" si no viene). */
export function texto(valor: FormDataEntryValue | null) {
  return String(valor ?? "").trim();
}

/** Escapa % y _ para usar un texto del usuario dentro de un ILIKE de PostgreSQL. */
export function patronBusqueda(texto: string) {
  return `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Texto opcional de un formulario: recorta espacios y convierte "" en null. */
export function textoOpcional(valor: FormDataEntryValue | null) {
  const texto = String(valor ?? "").trim();
  return texto === "" ? null : texto;
}
