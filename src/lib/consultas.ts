/**
 * Consultas de lectura del panel de empresa. Todas reciben el empresaId del
 * usuario conectado (sacado de su sesión, nunca del formulario o la URL).
 */
import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { aseguradoras, clientes, eventosTrabajo, trabajos, usuarios } from "@/db/schema";
import { ESTADOS_ABIERTOS, type Estado } from "./etiquetas";
import { patronBusqueda } from "./formularios";

const tecnico = alias(usuarios, "tecnico");

/** true si la cita del trabajo es hoy en hora de Madrid (calculado en la base de datos). */
const CITA_HOY = sql`(${trabajos.fechaCita} at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date`;

export const FILTROS_TRABAJOS = {
  abiertos: { texto: "Abiertos", estados: ESTADOS_ABIERTOS },
  terminados: { texto: "Terminados", estados: ["finalizado", "facturado"] as Estado[] },
  cobrados: { texto: "Cobrados", estados: ["cobrado"] as Estado[] },
  cancelados: { texto: "Cancelados", estados: ["cancelado"] as Estado[] },
  todos: { texto: "Todos", estados: null },
} as const;
export type FiltroTrabajos = keyof typeof FILTROS_TRABAJOS;

export function esFiltro(valor: unknown): valor is FiltroTrabajos {
  return typeof valor === "string" && valor in FILTROS_TRABAJOS;
}

type OpcionesTrabajos = {
  filtro?: FiltroTrabajos;
  busqueda?: string;
  clienteId?: string;
  aseguradoraId?: string;
  /** Solo los trabajos de este técnico; "sin" = los que no tienen técnico. */
  tecnicoId?: string;
  /** Solo los que tienen cita hoy (hora de Madrid). */
  soloHoy?: boolean;
  limite?: number;
  /** Saltar los primeros (para paginar). */
  desde?: number;
};

/** Condiciones comunes del listado y del recuento (sin el filtro de estado si `sinEstado`). */
function condicionesTrabajos(empresaId: string, opciones: OpcionesTrabajos, sinEstado = false) {
  const condiciones: (SQL | undefined)[] = [eq(trabajos.empresaId, empresaId)];

  const estados = FILTROS_TRABAJOS[opciones.filtro ?? "todos"].estados;
  if (estados && !sinEstado) condiciones.push(inArray(trabajos.estado, estados));
  if (opciones.clienteId) condiciones.push(eq(trabajos.clienteId, opciones.clienteId));
  if (opciones.aseguradoraId) condiciones.push(eq(trabajos.aseguradoraId, opciones.aseguradoraId));
  if (opciones.tecnicoId === "sin") condiciones.push(isNull(trabajos.tecnicoId));
  else if (opciones.tecnicoId) condiciones.push(eq(trabajos.tecnicoId, opciones.tecnicoId));
  if (opciones.soloHoy) condiciones.push(sql`(${CITA_HOY})`);

  const busqueda = opciones.busqueda?.trim();
  if (busqueda) {
    const patron = patronBusqueda(busqueda);
    const numero = /^#?\d{1,9}$/.test(busqueda) ? Number(busqueda.replace("#", "")) : null;
    condiciones.push(
      or(
        numero !== null ? eq(trabajos.numero, numero) : undefined,
        ilike(trabajos.titulo, patron),
        ilike(trabajos.numeroSiniestro, patron),
        ilike(trabajos.localidad, patron),
        ilike(trabajos.direccion, patron),
        ilike(clientes.nombre, patron),
        ilike(clientes.telefono, patron),
      ),
    );
  }
  return and(...condiciones);
}

export async function listarTrabajos(empresaId: string, opciones: OpcionesTrabajos = {}) {
  return db
    .select({
      id: trabajos.id,
      numero: trabajos.numero,
      titulo: trabajos.titulo,
      estado: trabajos.estado,
      prioridad: trabajos.prioridad,
      origen: trabajos.origen,
      localidad: trabajos.localidad,
      direccion: trabajos.direccion,
      codigoPostal: trabajos.codigoPostal,
      numeroSiniestro: trabajos.numeroSiniestro,
      fechaCita: trabajos.fechaCita,
      /** Días hasta la cita en hora de Madrid: 0 = hoy, negativo = ya pasó, null = sin cita. */
      diasHastaCita: sql<number | null>`((${trabajos.fechaCita} at time zone 'Europe/Madrid')::date - (now() at time zone 'Europe/Madrid')::date)`,
      creadoEn: trabajos.creadoEn,
      clienteNombre: clientes.nombre,
      clienteTelefono: clientes.telefono,
      aseguradoraNombre: aseguradoras.nombre,
      tecnicoNombre: tecnico.nombre,
    })
    .from(trabajos)
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(aseguradoras, eq(aseguradoras.id, trabajos.aseguradoraId))
    .leftJoin(tecnico, eq(tecnico.id, trabajos.tecnicoId))
    .where(condicionesTrabajos(empresaId, opciones))
    .orderBy(
      // Primero lo urgente, luego por cita más próxima, y lo más reciente.
      sql`case ${trabajos.prioridad} when 'urgente' then 0 when 'alta' then 1 else 2 end`,
      sql`${trabajos.fechaCita} asc nulls last`,
      desc(trabajos.numero),
    )
    .limit(opciones.limite ?? 100)
    .offset(opciones.desde ?? 0);
}

/**
 * Cuántos trabajos hay en cada filtro de estado con el resto de condiciones
 * (búsqueda, técnico…). Sirve para los contadores y para paginar.
 */
export async function contarTrabajos(empresaId: string, opciones: OpcionesTrabajos = {}) {
  const filas = await db
    .select({ estado: trabajos.estado, n: count() })
    .from(trabajos)
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .where(condicionesTrabajos(empresaId, opciones, true))
    .groupBy(trabajos.estado);
  const porEstado = new Map(filas.map((f) => [f.estado, f.n]));
  return Object.fromEntries(
    (Object.keys(FILTROS_TRABAJOS) as FiltroTrabajos[]).map((clave) => {
      const estados = FILTROS_TRABAJOS[clave].estados;
      const total = estados
        ? estados.reduce((s, e) => s + (porEstado.get(e) ?? 0), 0)
        : filas.reduce((s, f) => s + f.n, 0);
      return [clave, total];
    }),
  ) as Record<FiltroTrabajos, number>;
}

export type FilaTrabajo = Awaited<ReturnType<typeof listarTrabajos>>[number];

/** Listas para los desplegables de los formularios. */
export async function opcionesFormulario(empresaId: string) {
  const [listaClientes, listaAseguradoras, tecnicos] = await Promise.all([
    db
      .select({ id: clientes.id, nombre: clientes.nombre, telefono: clientes.telefono })
      .from(clientes)
      .where(eq(clientes.empresaId, empresaId))
      .orderBy(asc(clientes.nombre)),
    db
      .select({ id: aseguradoras.id, nombre: aseguradoras.nombre })
      .from(aseguradoras)
      .where(eq(aseguradoras.empresaId, empresaId))
      .orderBy(asc(aseguradoras.nombre)),
    listarTecnicos(empresaId),
  ]);
  return { clientes: listaClientes, aseguradoras: listaAseguradoras, tecnicos };
}

/** Personas activas de la empresa a las que se puede asignar un trabajo. */
export function listarTecnicos(empresaId: string) {
  return db
    .select({ id: usuarios.id, nombre: usuarios.nombre })
    .from(usuarios)
    .where(and(eq(usuarios.empresaId, empresaId), eq(usuarios.activo, true)))
    .orderBy(asc(usuarios.nombre));
}

export type OpcionesFormulario = Awaited<ReturnType<typeof opcionesFormulario>>;

/** Cifras del panel de inicio. Las fechas se calculan en la base de datos en hora de Madrid. */
export async function resumenPanel(empresaId: string, tecnicoId?: string) {
  const [fila] = await db
    .select({
      abiertos: sql<number>`count(*) filter (where ${inArray(trabajos.estado, ESTADOS_ABIERTOS)})`.mapWith(Number),
      sinAsignar: sql<number>`count(*) filter (where ${trabajos.estado} = 'nuevo')`.mapWith(Number),
      urgentes: sql<number>`count(*) filter (where ${trabajos.prioridad} = 'urgente' and ${inArray(trabajos.estado, ESTADOS_ABIERTOS)})`.mapWith(Number),
      citasHoy: sql<number>`count(*) filter (where ${CITA_HOY})`.mapWith(Number),
    })
    .from(trabajos)
    .where(and(eq(trabajos.empresaId, empresaId), tecnicoId ? eq(trabajos.tecnicoId, tecnicoId) : undefined));
  return fila;
}

/** Próximas citas (desde hoy, hora de Madrid) de trabajos abiertos. */
export async function proximasCitas(empresaId: string, limite = 5) {
  return db
    .select({
      id: trabajos.id,
      numero: trabajos.numero,
      titulo: trabajos.titulo,
      fechaCita: trabajos.fechaCita,
      localidad: trabajos.localidad,
      clienteNombre: clientes.nombre,
      tecnicoNombre: tecnico.nombre,
    })
    .from(trabajos)
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(tecnico, eq(tecnico.id, trabajos.tecnicoId))
    .where(
      and(
        eq(trabajos.empresaId, empresaId),
        inArray(trabajos.estado, ESTADOS_ABIERTOS),
        sql`(${trabajos.fechaCita} at time zone 'Europe/Madrid')::date >= (now() at time zone 'Europe/Madrid')::date`,
      ),
    )
    .orderBy(asc(trabajos.fechaCita))
    .limit(limite);
}

/**
 * Citas de mañana (hora de Madrid) de trabajos abiertos, para enviar el recordatorio.
 * `recordado` indica si ya se mandó un recordatorio en los últimos dos días.
 */
export async function citasDeManana(empresaId: string, tecnicoId?: string) {
  return db
    .select({
      id: trabajos.id,
      numero: trabajos.numero,
      titulo: trabajos.titulo,
      fechaCita: trabajos.fechaCita,
      direccion: trabajos.direccion,
      codigoPostal: trabajos.codigoPostal,
      localidad: trabajos.localidad,
      clienteNombre: clientes.nombre,
      clienteTelefono: clientes.telefono,
      tecnicoNombre: tecnico.nombre,
      recordado: sql<boolean>`exists (
        select 1 from ${eventosTrabajo}
        where ${eventosTrabajo.trabajoId} = ${trabajos.id}
          and ${eventosTrabajo.aviso} = 'recordatorio'
          and ${eventosTrabajo.creadoEn} > now() - interval '2 days'
      )`,
    })
    .from(trabajos)
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(tecnico, eq(tecnico.id, trabajos.tecnicoId))
    .where(
      and(
        eq(trabajos.empresaId, empresaId),
        tecnicoId ? eq(trabajos.tecnicoId, tecnicoId) : undefined,
        inArray(trabajos.estado, ESTADOS_ABIERTOS),
        sql`(${trabajos.fechaCita} at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date + 1`,
      ),
    )
    .orderBy(asc(trabajos.fechaCita));
}
export type CitaManana = Awaited<ReturnType<typeof citasDeManana>>[number];
