/** true si el error de la base de datos es por un valor duplicado (p. ej. un email ya usado). */
export function esDuplicado(error: unknown): boolean {
  let actual: unknown = error;
  for (let i = 0; i < 3 && actual && typeof actual === "object"; i++) {
    if ((actual as { code?: unknown }).code === "23505") return true;
    actual = (actual as { cause?: unknown }).cause;
  }
  return false;
}
