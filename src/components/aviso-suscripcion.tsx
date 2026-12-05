import Link from "next/link";
import { esPropietario, usuarioActual } from "@/lib/dal";
import { suscripcionDe } from "@/lib/consultas-suscripcion";
import { verFechaCorta } from "@/lib/importes";
import { DIAS_AVISO, estadoSuscripcion } from "@/lib/suscripcion";

/**
 * Aviso al responsable de la empresa cuando su prueba o lo pagado está a punto
 * de acabar o ya ha acabado. Los técnicos no lo ven. No bloquea nada: el acceso
 * solo se corta cuando el superadmin suspende la empresa.
 */
export async function AvisoSuscripcion() {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId || !esPropietario(usuario)) return null;

  const datos = await suscripcionDe(usuario.empresaId);
  if (!datos) return null;
  const s = estadoSuscripcion(datos);
  const fecha = s.hasta ? verFechaCorta(s.hasta) : "";

  let texto: string | null = null;
  if (s.estado === "prueba" && (s.dias ?? 0) < DIAS_AVISO) {
    texto =
      s.dias === 0
        ? "Tu periodo de prueba termina hoy."
        : `Tu periodo de prueba termina el ${fecha}.`;
    texto += " Si quieres seguir usando el programa, tendrás que pagar la suscripción.";
  } else if (s.estado === "vence_pronto") {
    texto = `Tu suscripción está pagada hasta el ${fecha}. Recuerda renovarla para no perder el acceso.`;
  } else if (s.estado === "vencida") {
    texto = s.nuncaPagado
      ? `Tu periodo de prueba terminó el ${fecha}. Para seguir usando el programa, paga la suscripción.`
      : `Tu suscripción venció el ${fecha}. Renuévala para no perder el acceso.`;
  }
  if (!texto) return null;

  const urgente = s.estado === "vencida";
  return (
    <div
      role="status"
      className={`mb-6 rounded-lg border px-4 py-3 text-sm print:hidden ${
        urgente ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-franja-suave text-amber-900"
      }`}
    >
      {texto}{" "}
      <Link href="/panel/suscripcion" className="font-semibold underline">
        Ver cómo pagar
      </Link>
    </div>
  );
}
