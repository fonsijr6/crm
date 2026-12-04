import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adjuntos, aseguradoras, clientes, empresas, partesTrabajo, trabajos, usuarios } from "@/db/schema";
import { leerBytes } from "@/lib/almacen";
import { usuarioActual } from "@/lib/dal";
import { aInputFecha, verDuracion, verFechaHora } from "@/lib/fechas";
import { parteAccesible } from "@/lib/pertenencia";
import { generarPdfParte } from "@/lib/pdf-parte";

/** PDF de un parte firmado: solo para usuarios con acceso a ese trabajo. */
export async function GET(_: Request, ctx: RouteContext<"/archivos/parte/[parteId]/pdf">) {
  const usuario = await usuarioActual();
  if (!usuario?.empresaId) return new Response("No autorizado", { status: 401 });
  const { parteId } = await ctx.params;
  const parte = await parteAccesible(parteId, { ...usuario, empresaId: usuario.empresaId });
  if (!parte?.firmadoEn) return new Response("No encontrado", { status: 404 });

  const [[d], fotos] = await Promise.all([
    db
      .select({
        empresa: empresas.nombre,
        numero: trabajos.numero,
        titulo: trabajos.titulo,
        direccion: trabajos.direccion,
        codigoPostal: trabajos.codigoPostal,
        localidad: trabajos.localidad,
        numeroSiniestro: trabajos.numeroSiniestro,
        numeroPoliza: trabajos.numeroPoliza,
        aseguradora: aseguradoras.nombre,
        cliente: clientes.nombre,
        telefonoCliente: clientes.telefono,
        tecnico: usuarios.nombre,
        materiales: partesTrabajo.materiales,
        firmadoPor: partesTrabajo.firmadoPor,
      })
      .from(partesTrabajo)
      .innerJoin(trabajos, eq(trabajos.id, partesTrabajo.trabajoId))
      .innerJoin(empresas, eq(empresas.id, trabajos.empresaId))
      .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
      .leftJoin(aseguradoras, eq(aseguradoras.id, trabajos.aseguradoraId))
      .leftJoin(usuarios, eq(usuarios.id, partesTrabajo.tecnicoId))
      .where(eq(partesTrabajo.id, parte.id)),
    db
      .select({ tipo: adjuntos.tipo, url: adjuntos.url })
      .from(adjuntos)
      .where(and(eq(adjuntos.parteId, parte.id), eq(adjuntos.empresaId, usuario.empresaId)))
      .orderBy(asc(adjuntos.creadoEn)),
  ]);

  // Se leen todas las imágenes a la vez (las que fallen se omiten del PDF).
  const leer = (urls: string[]) => Promise.all(urls.map((u) => leerBytes(u).catch(() => null)));
  const [firma, antes, despues] = await Promise.all([
    parte.firmaUrl ? leerBytes(parte.firmaUrl).catch(() => null) : null,
    leer(fotos.filter((f) => f.tipo === "foto_antes").map((f) => f.url)),
    leer(fotos.filter((f) => f.tipo !== "foto_antes").map((f) => f.url)),
  ]);
  const validas = (lista: (Uint8Array | null)[]) => lista.filter((b): b is Uint8Array => !!b);

  const pdf = await generarPdfParte({
    empresa: d.empresa,
    numero: d.numero,
    titulo: d.titulo,
    cliente: d.cliente,
    telefonoCliente: d.telefonoCliente,
    direccion: [d.direccion, [d.codigoPostal, d.localidad].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
    aseguradora: d.aseguradora,
    numeroSiniestro: d.numeroSiniestro,
    numeroPoliza: d.numeroPoliza,
    tecnico: d.tecnico,
    llegada: verFechaHora(parte.inicio),
    salida: parte.fin ? verFechaHora(parte.fin) : null,
    duracion: parte.fin ? verDuracion(parte.inicio, parte.fin) : null,
    trabajoRealizado: parte.trabajoRealizado ?? "",
    materiales: d.materiales,
    firmadoPor: d.firmadoPor ?? "",
    firmadoEn: verFechaHora(parte.firmadoEn),
    firma,
    fotosAntes: validas(antes),
    fotosDespues: validas(despues),
  });

  const nombre = `parte-${d.numero}-${aInputFecha(parte.inicio).slice(0, 10)}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
