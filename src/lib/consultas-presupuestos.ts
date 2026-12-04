/** Consultas de lectura de presupuestos y de la lista de precios. */
import "server-only";
import { and, asc, desc, eq, inArray, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { clientes, conceptos, lineasPresupuesto, presupuestos, trabajos } from "@/db/schema";

export const FILTROS_PRESUPUESTOS = {
  abiertos: { texto: "Pendientes", estados: ["borrador", "enviado"] },
  aceptados: { texto: "Aceptados", estados: ["aceptado"] },
  rechazados: { texto: "Rechazados", estados: ["rechazado"] },
  todos: { texto: "Todos", estados: null },
} as const;
export type FiltroPresupuestos = keyof typeof FILTROS_PRESUPUESTOS;

export async function listarPresupuestos(
  empresaId: string,
  opciones: { filtro?: FiltroPresupuestos; creadoPor?: string; trabajoId?: string; clienteId?: string } = {},
) {
  const condiciones: (SQL | undefined)[] = [eq(presupuestos.empresaId, empresaId)];
  const estados = opciones.filtro ? FILTROS_PRESUPUESTOS[opciones.filtro].estados : null;
  if (estados) condiciones.push(inArray(presupuestos.estado, [...estados]));
  if (opciones.creadoPor) condiciones.push(eq(presupuestos.creadoPor, opciones.creadoPor));
  if (opciones.trabajoId) condiciones.push(eq(presupuestos.trabajoId, opciones.trabajoId));
  if (opciones.clienteId) condiciones.push(eq(presupuestos.clienteId, opciones.clienteId));

  return db
    .select({
      id: presupuestos.id,
      anio: presupuestos.anio,
      numero: presupuestos.numero,
      titulo: presupuestos.titulo,
      estado: presupuestos.estado,
      validoHasta: presupuestos.validoHasta,
      totalCentimos: presupuestos.totalCentimos,
      creadoEn: presupuestos.creadoEn,
      clienteNombre: clientes.nombre,
      trabajoNumero: trabajos.numero,
    })
    .from(presupuestos)
    .innerJoin(clientes, eq(clientes.id, presupuestos.clienteId))
    .leftJoin(trabajos, eq(trabajos.id, presupuestos.trabajoId))
    .where(and(...condiciones))
    .orderBy(desc(presupuestos.anio), desc(presupuestos.numero))
    .limit(200);
}
export type FilaPresupuesto = Awaited<ReturnType<typeof listarPresupuestos>>[number];

/** Presupuesto completo con sus líneas (sin comprobar permisos: hazlo antes). */
export async function obtenerPresupuesto(id: string) {
  const [[p], lineas] = await Promise.all([
    db
      .select({
        id: presupuestos.id,
        anio: presupuestos.anio,
        numero: presupuestos.numero,
        titulo: presupuestos.titulo,
        notas: presupuestos.notas,
        estado: presupuestos.estado,
        validoHasta: presupuestos.validoHasta,
        baseCentimos: presupuestos.baseCentimos,
        ivaCentimos: presupuestos.ivaCentimos,
        totalCentimos: presupuestos.totalCentimos,
        enviadoEn: presupuestos.enviadoEn,
        respondidoEn: presupuestos.respondidoEn,
        aceptadoPor: presupuestos.aceptadoPor,
        motivoRechazo: presupuestos.motivoRechazo,
        firmaUrl: presupuestos.firmaUrl,
        creadoEn: presupuestos.creadoEn,
        trabajoId: presupuestos.trabajoId,
        trabajoNumero: trabajos.numero,
        trabajoTitulo: trabajos.titulo,
        clienteId: clientes.id,
        clienteNombre: clientes.nombre,
        clienteNif: clientes.nif,
        clienteTelefono: clientes.telefono,
        clienteEmail: clientes.email,
        clienteDireccion: clientes.direccion,
        clienteCodigoPostal: clientes.codigoPostal,
        clienteLocalidad: clientes.localidad,
      })
      .from(presupuestos)
      .innerJoin(clientes, eq(clientes.id, presupuestos.clienteId))
      .leftJoin(trabajos, eq(trabajos.id, presupuestos.trabajoId))
      .where(eq(presupuestos.id, id)),
    db
      .select({
        concepto: lineasPresupuesto.concepto,
        unidad: lineasPresupuesto.unidad,
        cantidad: lineasPresupuesto.cantidad,
        precioCentimos: lineasPresupuesto.precioCentimos,
        ivaPorcentaje: lineasPresupuesto.ivaPorcentaje,
      })
      .from(lineasPresupuesto)
      .where(eq(lineasPresupuesto.presupuestoId, id))
      .orderBy(asc(lineasPresupuesto.orden)),
  ]);
  return p ? { ...p, lineas } : null;
}
export type PresupuestoCompleto = NonNullable<Awaited<ReturnType<typeof obtenerPresupuesto>>>;

export async function listarConceptos(empresaId: string) {
  return db
    .select({
      id: conceptos.id,
      nombre: conceptos.nombre,
      unidad: conceptos.unidad,
      precioCentimos: conceptos.precioCentimos,
      ivaPorcentaje: conceptos.ivaPorcentaje,
    })
    .from(conceptos)
    .where(eq(conceptos.empresaId, empresaId))
    .orderBy(asc(conceptos.nombre));
}
export type Concepto = Awaited<ReturnType<typeof listarConceptos>>[number];
