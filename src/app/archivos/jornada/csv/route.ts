import { esPropietario, usuarioActual } from "@/lib/dal";
import { diaMadrid, leerMes, verHora, verHorasDecimales } from "@/lib/jornada";
import { tramosParaExportar } from "@/lib/consultas-jornada";

/** Un campo de CSV (separado por «;», como lo abre Excel en español). */
const campo = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV del mes: todo el equipo (responsable) o solo lo propio (técnico). */
export async function GET(request: Request) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const parametros = new URL(request.url).searchParams;
  const mes = leerMes(parametros.get("mes") ?? undefined);
  const persona = esPropietario(usuario) ? (parametros.get("persona") ?? undefined) : usuario.id;
  if (persona && !/^[0-9a-f-]{36}$/i.test(persona)) return new Response("No encontrado", { status: 404 });

  const tramos = await tramosParaExportar(usuario.empresaId, mes, persona);
  const ahora = new Date();
  const filas = [
    ["Persona", "Fecha", "Entrada", "Salida", "Horas", "Minutos", "Origen", "Estado", "Corregido"],
    ...tramos.map((t) => {
      const minutos = t.anuladoEn ? 0 : Math.round(((t.fin ?? ahora).getTime() - t.inicio.getTime()) / 60000);
      return [
        t.persona,
        diaMadrid(t.inicio),
        verHora(t.inicio),
        t.fin ? verHora(t.fin) : "",
        verHorasDecimales(minutos),
        String(minutos),
        t.origen === "manual" ? "Añadido a mano" : "Fichado",
        t.anuladoEn ? "Anulado" : t.fin ? "Válido" : "En curso",
        t.corregido ? "Sí" : "No",
      ];
    }),
  ];
  // BOM para que Excel lea bien las tildes.
  const csv = "\uFEFF" + filas.map((f) => f.map(campo).join(";")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jornada-${mes}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
