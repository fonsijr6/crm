/**
 * Presupuestos en el servidor: acceso por usuario y aceptación (que crea el trabajo).
 * No es un archivo de acciones ("use server"): estas funciones no se pueden llamar
 * desde el navegador, solo desde acciones y páginas que ya han comprobado permisos.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { db, enLote } from "@/db";
import { clientes, empresas, eventosTrabajo, presupuestos, trabajos } from "@/db/schema";
import { leerBytes } from "./almacen";
import { obtenerPresupuesto } from "./consultas-presupuestos";
import { verFecha, verFechaHora } from "./fechas";
import { generarPdfPresupuesto } from "./pdf-presupuesto";
import { esDuplicado } from "./errores";
import { verFechaCorta, verNumeroPresupuesto, type EstadoPresupuesto } from "./importes";

type UsuarioAcceso = { id: string; empresaId: string; rol: string };

/** Presupuesto que este usuario puede ver: el responsable, todos; un técnico, los que creó él. */
export async function presupuestoAccesible(id: string, usuario: UsuarioAcceso) {
  if (!z.uuid().safeParse(id).success) return null;
  const [p] = await db
    .select({
      id: presupuestos.id,
      empresaId: presupuestos.empresaId,
      anio: presupuestos.anio,
      numero: presupuestos.numero,
      estado: presupuestos.estado,
      clienteId: presupuestos.clienteId,
      trabajoId: presupuestos.trabajoId,
      titulo: presupuestos.titulo,
      validoHasta: presupuestos.validoHasta,
      creadoPor: presupuestos.creadoPor,
      firmaUrl: presupuestos.firmaUrl,
    })
    .from(presupuestos)
    .where(and(eq(presupuestos.id, id), eq(presupuestos.empresaId, usuario.empresaId)));
  if (!p) return null;
  if (usuario.rol !== "propietario" && p.creadoPor !== usuario.id) return null;
  return p;
}

type DatosAceptacion = {
  presupuestoId: string;
  empresaId: string;
  /** null cuando acepta el cliente desde su enlace. */
  usuarioId: string | null;
  /** Estados desde los que se acepta (el cliente solo desde "enviado"). */
  desde: EstadoPresupuesto[];
  aceptadoPor: string | null;
  firmaUrl: string | null;
};

/**
 * Marca el presupuesto como aceptado y, si no estaba ligado a un trabajo, crea uno.
 * Devuelve false si ya no se podía aceptar (otro lo respondió antes, por ejemplo).
 */
export async function aceptarPresupuesto(d: DatosAceptacion): Promise<boolean> {
  // La condición sobre el estado impide aceptar dos veces aunque lleguen dos peticiones a la vez.
  const [p] = await db
    .update(presupuestos)
    .set({ estado: "aceptado", respondidoEn: sql`now()`, aceptadoPor: d.aceptadoPor, firmaUrl: d.firmaUrl })
    .where(
      and(
        eq(presupuestos.id, d.presupuestoId),
        eq(presupuestos.empresaId, d.empresaId),
        inArray(presupuestos.estado, d.desde),
      ),
    )
    .returning({
      anio: presupuestos.anio,
      numero: presupuestos.numero,
      titulo: presupuestos.titulo,
      clienteId: presupuestos.clienteId,
      trabajoId: presupuestos.trabajoId,
      totalCentimos: presupuestos.totalCentimos,
    });
  if (!p) return false;

  const ref = verNumeroPresupuesto(p.anio, p.numero);
  const quien = d.aceptadoPor ? ` por ${d.aceptadoPor}` : "";

  if (p.trabajoId) {
    await enLote([
      // Si el trabajo aún no tiene importe a cobrar, toma el del presupuesto.
      db
        .update(trabajos)
        .set({ importeCentimos: p.totalCentimos })
        .where(and(eq(trabajos.id, p.trabajoId), eq(trabajos.empresaId, d.empresaId), isNull(trabajos.importeCentimos))),
      db.insert(eventosTrabajo).values({
        empresaId: d.empresaId,
        trabajoId: p.trabajoId,
        usuarioId: d.usuarioId,
        nota: `Presupuesto ${ref} aceptado${quien}.`,
      }),
    ]);
    return true;
  }

  // Sin trabajo: se crea uno con los datos del presupuesto y la dirección del cliente.
  const [cliente] = await db
    .select({ direccion: clientes.direccion, codigoPostal: clientes.codigoPostal, localidad: clientes.localidad })
    .from(clientes)
    .where(eq(clientes.id, p.clienteId));

  for (let intento = 1; ; intento++) {
    const trabajoId = randomUUID();
    try {
      await enLote([
        db.insert(trabajos).values({
          id: trabajoId,
          empresaId: d.empresaId,
          titulo: p.titulo,
          descripcion: `Trabajo creado al aceptarse el presupuesto ${ref}.`,
          origen: "particular",
          estado: "nuevo",
          clienteId: p.clienteId,
          importeCentimos: p.totalCentimos,
          direccion: cliente?.direccion ?? null,
          codigoPostal: cliente?.codigoPostal ?? null,
          localidad: cliente?.localidad ?? null,
          creadoPor: d.usuarioId,
          numero: sql`(select coalesce(max(${trabajos.numero}), 0) + 1 from ${trabajos} where ${trabajos.empresaId} = ${d.empresaId})`,
        }),
        db.update(presupuestos).set({ trabajoId }).where(eq(presupuestos.id, d.presupuestoId)),
        db.insert(eventosTrabajo).values({
          empresaId: d.empresaId,
          trabajoId,
          usuarioId: d.usuarioId,
          estadoNuevo: "nuevo",
          nota: `Trabajo creado desde el presupuesto ${ref}, aceptado${quien}.`,
        }),
      ]);
      return true;
    } catch (error) {
      if (esDuplicado(error) && intento < 3) continue;
      throw error;
    }
  }
}

/** PDF del presupuesto y su referencia (sin comprobar permisos: hazlo antes de llamarla). */
export async function pdfPresupuesto(presupuestoId: string) {
  const p = await obtenerPresupuesto(presupuestoId);
  if (!p) return null;
  const [empresa] = await db
    .select({
      nombre: empresas.nombre,
      nif: empresas.nif,
      direccion: empresas.direccion,
      codigoPostal: empresas.codigoPostal,
      localidad: empresas.localidad,
      telefono: empresas.telefono,
      email: empresas.email,
    })
    .from(presupuestos)
    .innerJoin(empresas, eq(empresas.id, presupuestos.empresaId))
    .where(eq(presupuestos.id, p.id));

  const unir = (...partes: (string | null)[]) => partes.filter(Boolean).join(", ") || null;
  const firma = p.firmaUrl ? await leerBytes(p.firmaUrl).catch(() => null) : null;
  const ref = verNumeroPresupuesto(p.anio, p.numero);

  const pdf = await generarPdfPresupuesto({
    referencia: ref,
    titulo: p.titulo,
    fecha: verFecha(p.creadoEn),
    validoHasta: verFechaCorta(p.validoHasta),
    empresa: {
      nombre: empresa.nombre,
      nif: empresa.nif,
      direccion: unir(empresa.direccion, [empresa.codigoPostal, empresa.localidad].filter(Boolean).join(" ")),
      telefono: empresa.telefono,
      email: empresa.email,
    },
    cliente: {
      nombre: p.clienteNombre,
      nif: p.clienteNif,
      direccion: unir(p.clienteDireccion, [p.clienteCodigoPostal, p.clienteLocalidad].filter(Boolean).join(" ")),
      telefono: p.clienteTelefono,
      email: p.clienteEmail,
    },
    lineas: p.lineas,
    notas: p.notas,
    aceptacion:
      p.estado === "aceptado" && p.respondidoEn
        ? { por: p.aceptadoPor, fecha: verFechaHora(p.respondidoEn), firma }
        : null,
  });

  return { pdf, ref };
}

/** Respuesta con el PDF del presupuesto (sin comprobar permisos: hazlo antes de llamarla). */
export async function responderPdfPresupuesto(presupuestoId: string): Promise<Response> {
  const resultado = await pdfPresupuesto(presupuestoId);
  if (!resultado) return new Response("No encontrado", { status: 404 });
  const { pdf, ref } = resultado;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="presupuesto-${ref}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
