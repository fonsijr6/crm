/**
 * Esquema de la base de datos del CRM.
 *
 * Regla de oro (multi-empresa): todas las tablas de negocio llevan `empresaId`.
 * Cada consulta de la aplicación debe filtrar por la empresa del usuario
 * conectado, para que ninguna empresa pueda ver datos de otra.
 */
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  smallint,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Columnas de fecha comunes
const fechas = {
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ---------------------------------------------------------------------------
// Enumerados
// ---------------------------------------------------------------------------

/** superadmin = tú (gestionas todas las empresas). propietario = dueño de la pyme / autónomo. */
export const rolUsuario = pgEnum("rol_usuario", ["superadmin", "propietario", "empleado"]);

export const tipoCliente = pgEnum("tipo_cliente", ["particular", "empresa", "comunidad"]);

/** De dónde viene el trabajo: encargo de una aseguradora (siniestro) o de un particular. */
export const origenTrabajo = pgEnum("origen_trabajo", ["aseguradora", "particular"]);

export const estadoTrabajo = pgEnum("estado_trabajo", [
  "nuevo", // recién entrado, sin asignar
  "asignado", // tiene técnico y/o cita
  "en_curso", // el técnico está trabajando
  "pendiente", // a la espera de material, perito, permiso, etc.
  "finalizado", // trabajo terminado
  "facturado",
  "cobrado",
  "cancelado",
]);

export const prioridadTrabajo = pgEnum("prioridad_trabajo", ["baja", "normal", "alta", "urgente"]);

export const tipoAdjunto = pgEnum("tipo_adjunto", ["foto_antes", "foto_despues", "foto", "documento"]);

// ---------------------------------------------------------------------------
// Empresas (cada pyme o autónomo que tú das de alta)
// ---------------------------------------------------------------------------

export const empresas = pgTable("empresas", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: text("nombre").notNull(),
  nif: text("nif"),
  gremio: text("gremio"), // fontanería, electricidad, cristalería, multiservicios...
  email: text("email"),
  telefono: text("telefono"),
  direccion: text("direccion"),
  codigoPostal: text("codigo_postal"),
  localidad: text("localidad"),
  provincia: text("provincia"),
  activa: boolean("activa").notNull().default(true), // para suspender el acceso si deja de pagar
  ...fechas,
});

// ---------------------------------------------------------------------------
// Usuarios (tú, los dueños y sus empleados)
// ---------------------------------------------------------------------------

export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Vacío solo para el superadmin. */
    empresaId: uuid("empresa_id").references(() => empresas.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    email: text("email").notNull(),
    telefono: text("telefono"),
    passwordHash: text("password_hash").notNull(),
    rol: rolUsuario("rol").notNull().default("empleado"),
    oficio: text("oficio"), // especialidad del técnico
    activo: boolean("activo").notNull().default(true),
    /** true cuando la contraseña la puso el administrador: se pide cambiarla al entrar. */
    debeCambiarPassword: boolean("debe_cambiar_password").notNull().default(true),
    /** Protección contra ataques de fuerza bruta en el inicio de sesión. */
    intentosFallidos: integer("intentos_fallidos").notNull().default(0),
    bloqueadoHasta: timestamp("bloqueado_hasta", { withTimezone: true }),
    ultimoAcceso: timestamp("ultimo_acceso", { withTimezone: true }),
    ...fechas,
  },
  (t) => [
    uniqueIndex("usuarios_email_unico").on(sql`lower(${t.email})`),
    index("usuarios_empresa_idx").on(t.empresaId),
    check(
      "usuarios_superadmin_sin_empresa",
      sql`(${t.rol} = 'superadmin') = (${t.empresaId} is null)`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Sesiones (un registro por cada dispositivo con la sesión iniciada)
// ---------------------------------------------------------------------------

export const sesiones = pgTable(
  "sesiones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    /** Hash SHA-256 del token de la cookie; el token en claro solo lo tiene el navegador. */
    tokenHash: text("token_hash").notNull(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    creadoEn: fechas.creadoEn,
  },
  (t) => [
    uniqueIndex("sesiones_token_unico").on(t.tokenHash),
    index("sesiones_usuario_idx").on(t.usuarioId),
  ],
);

// ---------------------------------------------------------------------------
// Clientes de cada empresa (asegurados, particulares, comunidades...)
// ---------------------------------------------------------------------------

export const clientes = pgTable(
  "clientes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    tipo: tipoCliente("tipo").notNull().default("particular"),
    nombre: text("nombre").notNull(),
    nif: text("nif"),
    email: text("email"),
    telefono: text("telefono"),
    direccion: text("direccion"),
    codigoPostal: text("codigo_postal"),
    localidad: text("localidad"),
    provincia: text("provincia"),
    notas: text("notas"),
    ...fechas,
  },
  (t) => [index("clientes_empresa_idx").on(t.empresaId, t.nombre)],
);

// ---------------------------------------------------------------------------
// Aseguradoras con las que trabaja cada empresa
// ---------------------------------------------------------------------------

export const aseguradoras = pgTable(
  "aseguradoras",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    nif: text("nif"),
    personaContacto: text("persona_contacto"),
    email: text("email"),
    telefono: text("telefono"),
    notas: text("notas"),
    ...fechas,
  },
  (t) => [index("aseguradoras_empresa_idx").on(t.empresaId)],
);

// ---------------------------------------------------------------------------
// Trabajos / siniestros (el expediente central)
// ---------------------------------------------------------------------------

export const trabajos = pgTable(
  "trabajos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    /** Número correlativo dentro de cada empresa: 1, 2, 3... */
    numero: integer("numero").notNull(),
    origen: origenTrabajo("origen").notNull().default("particular"),
    estado: estadoTrabajo("estado").notNull().default("nuevo"),
    prioridad: prioridadTrabajo("prioridad").notNull().default("normal"),
    titulo: text("titulo").notNull(), // p. ej. "Fuga en baño"
    descripcion: text("descripcion"),

    clienteId: uuid("cliente_id")
      .notNull()
      // "no action": no se puede borrar un cliente con trabajos, pero sí la empresa entera en cascada.
      .references(() => clientes.id, { onDelete: "no action" }),
    /** Dirección donde se hace el trabajo (puede no ser la del cliente). */
    direccion: text("direccion"),
    codigoPostal: text("codigo_postal"),
    localidad: text("localidad"),

    // Datos del siniestro (solo si origen = aseguradora)
    aseguradoraId: uuid("aseguradora_id").references(() => aseguradoras.id, {
      onDelete: "no action",
    }),
    numeroSiniestro: text("numero_siniestro"), // referencia de la aseguradora
    numeroPoliza: text("numero_poliza"),
    perito: text("perito"),
    telefonoPerito: text("telefono_perito"),

    // Planificación
    tecnicoId: uuid("tecnico_id").references(() => usuarios.id, { onDelete: "set null" }),
    fechaCita: timestamp("fecha_cita", { withTimezone: true }),
    fechaFinalizacion: timestamp("fecha_finalizacion", { withTimezone: true }),

    creadoPor: uuid("creado_por").references(() => usuarios.id, { onDelete: "set null" }),
    ...fechas,
  },
  (t) => [
    uniqueIndex("trabajos_numero_por_empresa").on(t.empresaId, t.numero),
    index("trabajos_empresa_estado_idx").on(t.empresaId, t.estado),
    index("trabajos_tecnico_cita_idx").on(t.tecnicoId, t.fechaCita),
    index("trabajos_cliente_idx").on(t.clienteId),
  ],
);

// ---------------------------------------------------------------------------
// Historial de cada trabajo (cambios de estado, notas, quién hizo qué)
// ---------------------------------------------------------------------------

export const eventosTrabajo = pgTable(
  "eventos_trabajo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    trabajoId: uuid("trabajo_id")
      .notNull()
      .references(() => trabajos.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
    estadoAnterior: estadoTrabajo("estado_anterior"),
    estadoNuevo: estadoTrabajo("estado_nuevo"),
    nota: text("nota"),
    creadoEn: fechas.creadoEn,
  },
  (t) => [index("eventos_trabajo_idx").on(t.trabajoId, t.creadoEn)],
);

// ---------------------------------------------------------------------------
// Partes de trabajo (cada visita del técnico, firmada por el cliente)
// ---------------------------------------------------------------------------

export const partesTrabajo = pgTable(
  "partes_trabajo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    trabajoId: uuid("trabajo_id")
      .notNull()
      .references(() => trabajos.id, { onDelete: "cascade" }),
    tecnicoId: uuid("tecnico_id").references(() => usuarios.id, { onDelete: "set null" }),
    inicio: timestamp("inicio", { withTimezone: true }).notNull(),
    fin: timestamp("fin", { withTimezone: true }),
    trabajoRealizado: text("trabajo_realizado"),
    materiales: text("materiales"),
    /** Firma del cliente: ruta de la imagen guardada en el almacenamiento de archivos. */
    firmaUrl: text("firma_url"),
    firmadoPor: text("firmado_por"), // nombre de quien firma
    firmadoEn: timestamp("firmado_en", { withTimezone: true }),
    ...fechas,
  },
  (t) => [index("partes_trabajo_idx").on(t.trabajoId)],
);

// ---------------------------------------------------------------------------
// Fotos y documentos
// ---------------------------------------------------------------------------

export const adjuntos = pgTable(
  "adjuntos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    trabajoId: uuid("trabajo_id")
      .notNull()
      .references(() => trabajos.id, { onDelete: "cascade" }),
    parteId: uuid("parte_id").references(() => partesTrabajo.id, { onDelete: "set null" }),
    tipo: tipoAdjunto("tipo").notNull().default("foto"),
    url: text("url").notNull(),
    nombreArchivo: text("nombre_archivo"),
    subidoPor: uuid("subido_por").references(() => usuarios.id, { onDelete: "set null" }),
    creadoEn: fechas.creadoEn,
  },
  (t) => [index("adjuntos_trabajo_idx").on(t.trabajoId)],
);

// ---------------------------------------------------------------------------
// Valoraciones del cliente al técnico (enlace de un solo uso, sin registro)
// ---------------------------------------------------------------------------

export const valoraciones = pgTable(
  "valoraciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    trabajoId: uuid("trabajo_id")
      .notNull()
      .references(() => trabajos.id, { onDelete: "cascade" }),
    tecnicoId: uuid("tecnico_id").references(() => usuarios.id, { onDelete: "set null" }),
    /** Solo guardamos el hash del token del enlace, nunca el token en claro. */
    tokenHash: text("token_hash").notNull(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    puntuacion: smallint("puntuacion"), // 1 a 5; vacío hasta que el cliente responde
    comentario: text("comentario"),
    respondidaEn: timestamp("respondida_en", { withTimezone: true }),
    creadoEn: fechas.creadoEn,
  },
  (t) => [
    uniqueIndex("valoraciones_token_unico").on(t.tokenHash),
    uniqueIndex("valoraciones_una_por_trabajo").on(t.trabajoId),
    index("valoraciones_tecnico_idx").on(t.tecnicoId),
    check(
      "valoraciones_puntuacion_rango",
      sql`${t.puntuacion} is null or ${t.puntuacion} between 1 and 5`,
    ),
  ],
);
