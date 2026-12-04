/** Consultas de lectura de presupuestos y de la lista de precios. */
import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { clientes, conceptos, lineasPresupuesto, presupuestos, trabajos } from "@/db/schema";
import { patronBusqueda } from "./formularios";

export const FILTROS_PRESUPUESTOS = {
  abiertos: { texto: "Pendientes", estados: ["borrador", "enviado"] },
  aceptados: { texto: "Aceptados", estados: ["aceptado"] },
  rechazados: { texto: "Rechazados", estados: ["rechazado"] },
  todos: { texto: "Todos", estados: null },
} as const;
export type FiltroPresupuestos = keyof typeof FILTROS_PRESUPUESTOS;

type OpcionesPresupuestos = {
  filtro?: FiltroPresupuestos;
  creadoPor?: string;
  trabajoId?: string;
  clienteId?: string;
  /** Número (P-2026-0003 o 3), título o cliente. */
  busqueda?: string;
  limite?: number;
  desde?: number;
};

function condicionesPresupuestos(empresaId: string, opciones: OpcionesPresupuestos, sinEstado = false) {
  const condiciones: (SQL | undefined)[] = [eq(presupuestos.empresaId, empresaId)];
  const estados = opciones.filtro ? FILTROS_PRESUPUESTOS[opciones.filtro].estados : null;
  if (estados && !sinEstado) condiciones.push(inArray(presupuestos.estado, [...estados]));
  if (opciones.creadoPor) condiciones.push(eq(presupuestos.creadoPor, opciones.creadoPor));
  if (opciones.trabajoId) condiciones.push(eq(presupuestos.trabajoId, opciones.trabajoId));
  if (opciones.clienteId) condiciones.push(eq(presupuestos.clienteId, opciones.clienteId));
  const busqueda = opciones.busqueda?.trim();
  if (busqueda) {
    const patron = patronBusqueda(busqueda);
    // «P-2026-0003», «2026-3» o «3»: se busca por número (y año si lo trae).
    const ref = /^(?:p-?)?(?:(\d{4})-)?0*(\d{1,6})$/i.exec(busqueda);
    condiciones.push(
      or(
        ref
          ? and(eq(presupuestos.numero, Number(ref[2])), ref[1] ? eq(presupuestos.anio, Number(ref[1])) : undefined)
          : undefined,
        ilike(presupuestos.titulo, patron),
        ilike(clientes.nombre, patron),
      ),
    );
  }
  return and(...condiciones);
}

export async function listarPresupuestos(empresaId: string, opciones: OpcionesPresupuestos = {}) {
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
    .where(condicionesPresupuestos(empresaId, opciones))
    .orderBy(desc(presupuestos.anio), desc(presupuestos.numero))
    .limit(opciones.limite ?? 200)
    .offset(opciones.desde ?? 0);
}

/** Cuántos presupuestos hay en cada filtro con el resto de condiciones. */
export async function contarPresupuestos(empresaId: string, opciones: OpcionesPresupuestos = {}) {
  const filas = await db
    .select({ estado: presupuestos.estado, n: count() })
    .from(presupuestos)
    .innerJoin(clientes, eq(clientes.id, presupuestos.clienteId))
    .where(condicionesPresupuestos(empresaId, opciones, true))
    .groupBy(presupuestos.estado);
  const porEstado = new Map<string, number>(filas.map((f) => [f.estado, f.n]));
  return Object.fromEntries(
    (Object.keys(FILTROS_PRESUPUESTOS) as FiltroPresupuestos[]).map((clave) => {
      const estados = FILTROS_PRESUPUESTOS[clave].estados;
      const total = estados
        ? estados.reduce((s, e) => s + (porEstado.get(e) ?? 0), 0)
        : filas.reduce((s, f) => s + f.n, 0);
      return [clave, total];
    }),
  ) as Record<FiltroPresupuestos, number>;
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
