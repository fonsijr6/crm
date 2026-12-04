/**
 * Consultas de cobros. Todas reciben el empresaId del usuario conectado
 * (sacado de su sesión, nunca del formulario o la URL).
 */
import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { aseguradoras, clientes, cobros, eventosTrabajo, presupuestos, trabajos, usuarios } from "@/db/schema";
import { ESTADOS_POR_COBRAR, pendienteDe } from "./cobros";

/** Suma de lo cobrado de un trabajo, calculada en la base de datos. */
const COBRADO = sql<number>`coalesce((select sum(${cobros.importeCentimos}) from ${cobros} where ${cobros.trabajoId} = ${trabajos.id}), 0)`.mapWith(Number);

/** Cobros anotados de un trabajo (el más reciente primero). */
export async function cobrosDelTrabajo(trabajoId: string, empresaId: string) {
  return db
    .select({
      id: cobros.id,
      importeCentimos: cobros.importeCentimos,
      fecha: cobros.fecha,
      metodo: cobros.metodo,
      nota: cobros.nota,
      registradoPor: usuarios.nombre,
    })
    .from(cobros)
    .leftJoin(usuarios, eq(usuarios.id, cobros.registradoPor))
    .where(and(eq(cobros.trabajoId, trabajoId), eq(cobros.empresaId, empresaId)))
    .orderBy(desc(cobros.fecha), desc(cobros.creadoEn));
}

/** Total (IVA incluido) de los presupuestos aceptados del trabajo, o null si no hay ninguno. */
export async function totalPresupuestosAceptados(trabajoId: string, empresaId: string) {
  const [fila] = await db
    .select({
      total: sql<number | null>`sum(${presupuestos.totalCentimos})`.mapWith((v) => (v === null ? null : Number(v))),
    })
    .from(presupuestos)
    .where(
      and(
        eq(presupuestos.trabajoId, trabajoId),
        eq(presupuestos.empresaId, empresaId),
        eq(presupuestos.estado, "aceptado"),
      ),
    );
  return fila?.total ?? null;
}

export const FILTROS_COBROS = {
  todos: { texto: "Por cobrar" },
  particulares: { texto: "De clientes" },
  aseguradoras: { texto: "De aseguradoras" },
  recibidos: { texto: "Cobros recibidos" },
} as const;
export type FiltroCobros = keyof typeof FILTROS_COBROS;

/**
 * Trabajos terminados (finalizados o facturados) que aún no están pagados del todo,
 * del más antiguo al más reciente. Incluye los que no tienen importe puesto.
 */
export async function listarPorCobrar(empresaId: string) {
  const filas = await db
    .select({
      id: trabajos.id,
      numero: trabajos.numero,
      titulo: trabajos.titulo,
      estado: trabajos.estado,
      origen: trabajos.origen,
      importeCentimos: trabajos.importeCentimos,
      cobradoCentimos: COBRADO,
      fechaCita: trabajos.fechaCita,
      direccion: trabajos.direccion,
      codigoPostal: trabajos.codigoPostal,
      localidad: trabajos.localidad,
      numeroSiniestro: trabajos.numeroSiniestro,
      /** Días desde que se terminó (hora de Madrid). */
      dias: sql<number>`((now() at time zone 'Europe/Madrid')::date - (coalesce(${trabajos.fechaFinalizacion}, ${trabajos.actualizadoEn}) at time zone 'Europe/Madrid')::date)`.mapWith(Number),
      clienteNombre: clientes.nombre,
      clienteTelefono: clientes.telefono,
      aseguradoraNombre: aseguradoras.nombre,
      /** Cuándo se le recordó el pago por última vez (o null). */
      ultimoRecordatorio: sql<Date | null>`(
        select max(${eventosTrabajo.creadoEn}) from ${eventosTrabajo}
        where ${eventosTrabajo.trabajoId} = ${trabajos.id} and ${eventosTrabajo.aviso} = 'cobro'
      )`.mapWith((v) => (v ? new Date(v) : null)),
      /** true si se le recordó el pago en los últimos 3 días. */
      recordadoHacePoco: sql<boolean>`exists (
        select 1 from ${eventosTrabajo}
        where ${eventosTrabajo.trabajoId} = ${trabajos.id}
          and ${eventosTrabajo.aviso} = 'cobro'
          and ${eventosTrabajo.creadoEn} > now() - interval '3 days'
      )`,
    })
    .from(trabajos)
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(aseguradoras, eq(aseguradoras.id, trabajos.aseguradoraId))
    .where(and(eq(trabajos.empresaId, empresaId), inArray(trabajos.estado, ESTADOS_POR_COBRAR)))
    .orderBy(asc(sql`coalesce(${trabajos.fechaFinalizacion}, ${trabajos.actualizadoEn})`), asc(trabajos.numero));

  return filas
    .map((f) => ({ ...f, pendienteCentimos: pendienteDe(f.importeCentimos, f.cobradoCentimos) }))
    .filter((f) => f.pendienteCentimos !== 0);
}
export type FilaPorCobrar = Awaited<ReturnType<typeof listarPorCobrar>>[number];

/** Totales a partir de la lista de pendientes. */
export function totalesPorCobrar(filas: FilaPorCobrar[]) {
  let clientesCentimos = 0;
  let aseguradorasCentimos = 0;
  let sinImporte = 0;
  for (const f of filas) {
    if (f.pendienteCentimos === null) sinImporte++;
    else if (f.origen === "aseguradora") aseguradorasCentimos += f.pendienteCentimos;
    else clientesCentimos += f.pendienteCentimos;
  }
  return { totalCentimos: clientesCentimos + aseguradorasCentimos, clientesCentimos, aseguradorasCentimos, sinImporte };
}

/** Lo cobrado en el mes en curso (hora de Madrid). */
export async function cobradoEsteMes(empresaId: string) {
  const [fila] = await db
    .select({ total: sql<number>`coalesce(sum(${cobros.importeCentimos}), 0)`.mapWith(Number) })
    .from(cobros)
    .where(
      and(
        eq(cobros.empresaId, empresaId),
        sql`${cobros.fecha} >= date_trunc('month', now() at time zone 'Europe/Madrid')::date`,
      ),
    );
  return fila?.total ?? 0;
}

/** Total pendiente de cobro (para la cifra del inicio). */
export async function totalPorCobrar(empresaId: string) {
  return totalesPorCobrar(await listarPorCobrar(empresaId));
}

/** Últimos cobros recibidos. */
export async function listarCobrosRecibidos(empresaId: string, limite = 100) {
  return db
    .select({
      id: cobros.id,
      importeCentimos: cobros.importeCentimos,
      fecha: cobros.fecha,
      metodo: cobros.metodo,
      nota: cobros.nota,
      trabajoId: trabajos.id,
      numero: trabajos.numero,
      titulo: trabajos.titulo,
      origen: trabajos.origen,
      clienteNombre: clientes.nombre,
      aseguradoraNombre: aseguradoras.nombre,
    })
    .from(cobros)
    .innerJoin(trabajos, eq(trabajos.id, cobros.trabajoId))
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(aseguradoras, eq(aseguradoras.id, trabajos.aseguradoraId))
    .where(eq(cobros.empresaId, empresaId))
    .orderBy(desc(cobros.fecha), desc(cobros.creadoEn))
    .limit(limite);
}
