import { eq } from "drizzle-orm";
import { db } from "@/db";
import { empresas } from "@/db/schema";
import { esPropietario, usuarioActual } from "@/lib/dal";
import { verFechaHora } from "@/lib/fechas";
import { describirCorreccion, leerMes, minutosDe, nombreMes, verDia, verHora, verMinutos } from "@/lib/jornada";
import { personaDeEmpresa, registroMes } from "@/lib/consultas-jornada";
import { generarPdfJornada } from "@/lib/pdf-jornada";

/** PDF del registro de un mes. Un técnico solo puede descargar el suyo. */
export async function GET(request: Request) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const parametros = new URL(request.url).searchParams;
  const mes = leerMes(parametros.get("mes") ?? undefined);
  const personaId = esPropietario(usuario) ? (parametros.get("persona") ?? usuario.id) : usuario.id;

  const [persona, [empresa]] = await Promise.all([
    personaDeEmpresa(usuario.empresaId, personaId).catch(() => null),
    db.select({ nombre: empresas.nombre, nif: empresas.nif }).from(empresas).where(eq(empresas.id, usuario.empresaId)),
  ]);
  if (!persona || !empresa) return new Response("No encontrado", { status: 404 });

  const r = await registroMes(usuario.empresaId, persona.id, mes);
  const pdf = await generarPdfJornada({
    empresa: empresa.nombre,
    nifEmpresa: empresa.nif,
    persona: persona.nombre,
    mes: nombreMes(mes),
    dias: r.dias.map((d) => {
      const validos = d.tramos.filter((t) => !t.anuladoEn);
      const anulados = d.tramos.length - validos.length;
      return {
        dia: verDia(d.dia),
        tramos: validos.map((t) => `${verHora(t.inicio)} - ${t.fin ? verHora(t.fin) : "(sin salida)"}`).join("   ") || "-",
        horas: verMinutos(validos.reduce((s, t) => s + minutosDe(t, r.ahora), 0)),
        nota: anulados > 0 ? `${anulados} ${anulados === 1 ? "tramo anulado" : "tramos anulados"} (ver correcciones)` : undefined,
      };
    }),
    total: verMinutos(r.totalMinutos),
    diasTrabajados: r.diasTrabajados,
    correcciones: [...r.correcciones].reverse().map((c) => ({
      // Las fuentes básicas del PDF no tienen la flecha.
      texto: describirCorreccion(c).replace(" → ", ", cambiado a: "),
      motivo: c.motivo,
      cuando: `${verFechaHora(c.creadoEn)}${c.autor ? `, ${c.autor}` : ""}`,
    })),
    generado: verFechaHora(r.ahora),
  });

  const nombre = `jornada-${persona.nombre.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase()}-${mes}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
