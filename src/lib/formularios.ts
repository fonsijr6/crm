/** Resultado que devuelven las acciones de formulario para mostrar errores en pantalla. */
export type EstadoFormulario =
  | { errores?: Record<string, string[] | undefined>; mensaje?: string }
  | undefined;

/** Quita espacios y pasa a minúsculas antes de validar un email. */
export function limpiarEmail(valor: FormDataEntryValue | null) {
  return String(valor ?? "").trim().toLowerCase();
}

/** Texto opcional de un formulario: recorta espacios y convierte "" en null. */
export function textoOpcional(valor: FormDataEntryValue | null) {
  const texto = String(valor ?? "").trim();
  return texto === "" ? null : texto;
}
