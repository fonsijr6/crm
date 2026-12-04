/** Consultas del registro de jornada. Siempre filtradas por empresa. */
import "server-only";
import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { correccionesJornada, tramosJornada, usuarios } from "@/db/schema";
import { aInputFecha } from "@/lib/fechas";
import { agruparPorDia, minutosDe, pareceOlvido } from "@/lib/jornada";

/** Instante en que empieza un mes ("AAAA-MM") en Madrid. */
const inicioMes = (mes: string) => sql`(${`${mes}-01`}::timestamp at time zone 'Europe/Madrid')`;
const finMes = (mes: string) => sql`((${`${mes}-01`}::timestamp + interval '1 month') at time zone 'Europe/Madrid')`;
const delMes = (mes: string) =>
  and(sql`${tramosJornada.inicio} >= ${inicioMes(mes)}`, sql`${tramosJornada.inicio} < ${finMes(mes)}`);

const columnasTramo = {
  id: tramosJornada.id,
  inicio: tramosJornada.inicio,
  fin: tramosJornada.fin,
  origen: tramosJornada.origen,
  anuladoEn: tramosJornada.anuladoEn,
};

/** La entrada sin salida de una persona (como mucho hay una). */
export async function tramoAbierto(empresaId: string, usuarioId: string) {
  const [t] = await db
    .select(columnasTramo)
    .from(tramosJornada)
    .where(
      and(
        eq(tramosJornada.empresaId, empresaId),
        eq(tramosJornada.usuarioId, usuarioId),
        isNull(tramosJornada.fin),
        isNull(tramosJornada.anuladoEn),
      ),
    );
  return t ?? null;
}

/** Lo fichado hoy (Madrid) por una persona, sin anulados. */
export function tramosDeHoy(empresaId: string, usuarioId: string) {
  return db
    .select(columnasTramo)
    .from(tramosJornada)
    .where(
      and(
        eq(tramosJornada.empresaId, empresaId),
        eq(tramosJornada.usuarioId, usuarioId),
        isNull(tramosJornada.anuladoEn),
        sql`(${tramosJornada.inicio} at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date`,
      ),
    )
    .orderBy(asc(tramosJornada.inicio));
}

/** Todos los tramos del mes de una persona (también los anulados), con si se han corregido. */
export function tramosDelMes(empresaId: string, usuarioId: string, mes: string) {
  return db
    .select({
      ...columnasTramo,
      corregido: sql<boolean>`exists (select 1 from correcciones_jornada c where c.tramo_id = "tramos_jornada"."id")`,
    })
    .from(tramosJornada)
    .where(and(eq(tramosJornada.empresaId, empresaId), eq(tramosJornada.usuarioId, usuarioId), delMes(mes)))
    .orderBy(asc(tramosJornada.inicio));
}

const autor = alias(usuarios, "autor");

/** Cambios hechos a los tramos del mes de una persona (para el registro y el PDF). */
export function correccionesDelMes(empresaId: string, usuarioId: string, mes: string) {
  return db
    .select({
      id: correccionesJornada.id,
      inicioAnterior: correccionesJornada.inicioAnterior,
      finAnterior: correccionesJornada.finAnterior,
      inicioNuevo: correccionesJornada.inicioNuevo,
      finNuevo: correccionesJornada.finNuevo,
      anulado: correccionesJornada.anulado,
      motivo: correccionesJornada.motivo,
      creadoEn: correccionesJornada.creadoEn,
      autor: autor.nombre,
    })
    .from(correccionesJornada)
    .innerJoin(tramosJornada, eq(tramosJornada.id, correccionesJornada.tramoId))
    .leftJoin(autor, eq(autor.id, correccionesJornada.usuarioId))
    .where(and(eq(correccionesJornada.empresaId, empresaId), eq(tramosJornada.usuarioId, usuarioId), delMes(mes)))
    .orderBy(desc(correccionesJornada.creadoEn));
}

/**
 * Resumen del mes de todo el equipo: horas, días trabajados y si está fichado ahora.
 * Salen las personas activas y también las que ya no lo están pero fichan ese mes
 * (su registro se conserva).
 */
export async function resumenEquipoMes(empresaId: string, mes: string) {
  const delMesSql = sql`${tramosJornada.inicio} >= ${inicioMes(mes)} and ${tramosJornada.inicio} < ${finMes(mes)}`;
  const filas = await db
    .select({
      id: usuarios.id,
      nombre: usuarios.nombre,
      activo: usuarios.activo,
      minutos: sql<number>`coalesce(sum(extract(epoch from (coalesce(${tramosJornada.fin}, now()) - ${tramosJornada.inicio})) / 60) filter (where ${delMesSql} and ${tramosJornada.anuladoEn} is null), 0)`.mapWith(Number),
      dias: sql<number>`count(distinct (${tramosJornada.inicio} at time zone 'Europe/Madrid')::date) filter (where ${delMesSql} and ${tramosJornada.anuladoEn} is null)`.mapWith(Number),
      abiertoDesde: sql<Date | null>`max(${tramosJornada.inicio}) filter (where ${tramosJornada.fin} is null and ${tramosJornada.anuladoEn} is null)`.mapWith(
        (v: string | null) => (v ? new Date(v) : null),
      ),
    })
    .from(usuarios)
    .leftJoin(tramosJornada, and(eq(tramosJornada.usuarioId, usuarios.id), eq(tramosJornada.empresaId, empresaId)))
    .where(eq(usuarios.empresaId, empresaId))
    .groupBy(usuarios.id)
    .orderBy(asc(usuarios.nombre));
  const ahora = new Date();
  return filas
    .filter((f) => f.activo || f.dias > 0 || f.abiertoDesde)
    .map((f) => ({ ...f, olvido: !!f.abiertoDesde && pareceOlvido(f.abiertoDesde, ahora) }));
}

/** Quién está fichado ahora mismo (para el inicio del responsable). */
export function fichadosAhora(empresaId: string) {
  return db
    .select({ nombre: usuarios.nombre, desde: tramosJornada.inicio })
    .from(tramosJornada)
    .innerJoin(usuarios, eq(usuarios.id, tramosJornada.usuarioId))
    .where(
      and(eq(tramosJornada.empresaId, empresaId), isNull(tramosJornada.fin), isNull(tramosJornada.anuladoEn)),
    )
    .orderBy(asc(tramosJornada.inicio));
}

/** Una persona de la empresa (activa o no: los registros de quien se fue también se consultan). */
export async function personaDeEmpresa(empresaId: string, usuarioId: string) {
  const [p] = await db
    .select({ id: usuarios.id, nombre: usuarios.nombre, activo: usuarios.activo })
    .from(usuarios)
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.empresaId, empresaId)));
  return p ?? null;
}

/** Un tramo de la empresa (para corregirlo o anularlo). */
export async function tramoDeEmpresa(empresaId: string, tramoId: string) {
  const [t] = await db
    .select({ ...columnasTramo, usuarioId: tramosJornada.usuarioId })
    .from(tramosJornada)
    .where(and(eq(tramosJornada.id, tramoId), eq(tramosJornada.empresaId, empresaId)));
  return t ?? null;
}

/** ¿Se pisa [inicio, fin) con otro tramo válido de la misma persona? (`fin` null = sigue abierto). */
export async function solapa(usuarioId: string, inicio: Date, fin: Date | null, excepto?: string) {
  const [fila] = await db
    .select({ id: tramosJornada.id })
    .from(tramosJornada)
    .where(
      and(
        eq(tramosJornada.usuarioId, usuarioId),
        isNull(tramosJornada.anuladoEn),
        excepto ? sql`${tramosJornada.id} <> ${excepto}` : undefined,
        fin ? sql`${tramosJornada.inicio} < ${fin.toISOString()}` : undefined,
        or(isNull(tramosJornada.fin), sql`${tramosJornada.fin} > ${inicio.toISOString()}`),
      ),
    )
    .limit(1);
  return !!fila;
}

/** Lo que necesita el botón de fichar de una persona. */
export async function datosFichaje(empresaId: string, usuarioId: string) {
  const [abierto, hoy] = await Promise.all([tramoAbierto(empresaId, usuarioId), tramosDeHoy(empresaId, usuarioId)]);
  const ahora = new Date();
  return {
    abiertoDesde: abierto?.inicio.toISOString() ?? null,
    minutosHoy: hoy.reduce((s, t) => s + minutosDe(t, ahora), 0),
    olvido: !!abierto && pareceOlvido(abierto.inicio, ahora),
    ahora: aInputFecha(ahora),
  };
}

/** El registro de un mes de una persona: días con sus tramos y totales, y los cambios hechos. */
export async function registroMes(empresaId: string, usuarioId: string, mes: string) {
  const [tramos, correcciones] = await Promise.all([
    tramosDelMes(empresaId, usuarioId, mes),
    correccionesDelMes(empresaId, usuarioId, mes),
  ]);
  const ahora = new Date();
  const dias = agruparPorDia(tramos, ahora);
  return {
    dias,
    totalMinutos: dias.reduce((s, d) => s + d.minutos, 0),
    diasTrabajados: dias.filter((d) => d.minutos > 0).length,
    correcciones,
    ahora,
  };
}

/** Todos los tramos del mes (de una persona o de toda la empresa), para el CSV. */
export function tramosParaExportar(empresaId: string, mes: string, usuarioId?: string) {
  return db
    .select({
      persona: usuarios.nombre,
      inicio: tramosJornada.inicio,
      fin: tramosJornada.fin,
      origen: tramosJornada.origen,
      anuladoEn: tramosJornada.anuladoEn,
      corregido: sql<boolean>`exists (select 1 from correcciones_jornada c where c.tramo_id = "tramos_jornada"."id")`,
    })
    .from(tramosJornada)
    .innerJoin(usuarios, eq(usuarios.id, tramosJornada.usuarioId))
    .where(
      and(eq(tramosJornada.empresaId, empresaId), delMes(mes), usuarioId ? eq(tramosJornada.usuarioId, usuarioId) : undefined),
    )
    .orderBy(asc(usuarios.nombre), asc(tramosJornada.inicio));
}
