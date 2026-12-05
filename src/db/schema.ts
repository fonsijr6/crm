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
  numeric,
  date,
  jsonb,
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

/** Avisos al cliente por WhatsApp que se anotan en el historial del trabajo. */
export const tipoAviso = pgEnum("tipo_aviso", ["cita", "recordatorio", "camino", "terminado", "libre", "cobro"]);

/** Cómo pagó el cliente (o la aseguradora). */
export const metodoCobro = pgEnum("metodo_cobro", ["efectivo", "bizum", "transferencia", "tarjeta", "otro"]);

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
  /** Cuota mensual pactada con la empresa (null: aún sin cuota, o gratis). */
  cuotaCentimos: integer("cuota_centimos"),
  /** Último día de la prueba gratis (null: sin prueba). */
  pruebaHasta: date("prueba_hasta", { mode: "string" }),
  /** Notas internas del superadmin sobre lo pactado (tarifa, descuentos, cómo paga…). */
  notaSuscripcion: text("nota_suscripcion"),
  ...fechas,
}, (t) => [check("empresas_cuota_no_negativa", sql`${t.cuotaCentimos} is null or ${t.cuotaCentimos} >= 0`)]);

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

    /** Importe total a cobrar, IVA incluido, en céntimos. Vacío = aún sin decidir. */
    importeCentimos: integer("importe_centimos"),

    creadoPor: uuid("creado_por").references(() => usuarios.id, { onDelete: "set null" }),
    ...fechas,
  },
  (t) => [
    uniqueIndex("trabajos_numero_por_empresa").on(t.empresaId, t.numero),
    index("trabajos_empresa_estado_idx").on(t.empresaId, t.estado),
    index("trabajos_tecnico_cita_idx").on(t.tecnicoId, t.fechaCita),
    index("trabajos_cliente_idx").on(t.clienteId),
    check("trabajos_importe_positivo", sql`${t.importeCentimos} is null or ${t.importeCentimos} >= 0`),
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
    /** Si el evento es un aviso al cliente por WhatsApp, de qué tipo. */
    aviso: tipoAviso("aviso"),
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

// ---------------------------------------------------------------------------
// Lista de precios de cada empresa (servicios y materiales que crea el propio autónomo)
// ---------------------------------------------------------------------------

/** Tipos de IVA admitidos en España: general, reducido, superreducido y exento. */
const ivaValido = (columna: unknown) => sql`${columna} in (0, 4, 10, 21)`;

export const conceptos = pgTable(
  "conceptos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(), // p. ej. "Hora de mano de obra", "Cambio de grifo"
    unidad: text("unidad").notNull().default("ud"), // ud, h, m, m2, m3, kg, l, servicio
    /** Precio sin IVA, en céntimos (evita errores de redondeo con decimales). */
    precioCentimos: integer("precio_centimos").notNull(),
    ivaPorcentaje: smallint("iva_porcentaje").notNull().default(21),
    ...fechas,
  },
  (t) => [
    index("conceptos_empresa_idx").on(t.empresaId, t.nombre),
    check("conceptos_precio_positivo", sql`${t.precioCentimos} >= 0`),
    check("conceptos_iva_valido", ivaValido(t.ivaPorcentaje)),
  ],
);

// ---------------------------------------------------------------------------
// Presupuestos (se envían por enlace; el cliente los acepta firmando)
// ---------------------------------------------------------------------------

/** "Caducado" no se guarda: es un presupuesto enviado cuya fecha de validez ya pasó. */
export const estadoPresupuesto = pgEnum("estado_presupuesto", ["borrador", "enviado", "aceptado", "rechazado"]);

export const presupuestos = pgTable(
  "presupuestos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    /** Numeración por empresa y año: P-2026-0001, P-2026-0002... */
    anio: smallint("anio").notNull(),
    numero: integer("numero").notNull(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "no action" }),
    /** Trabajo al que pertenece (o el que se creó al aceptarlo). */
    trabajoId: uuid("trabajo_id").references(() => trabajos.id, { onDelete: "set null" }),
    titulo: text("titulo").notNull(),
    /** Condiciones, plazos, forma de pago... (lo ve el cliente). */
    notas: text("notas"),
    estado: estadoPresupuesto("estado").notNull().default("borrador"),
    validoHasta: date("valido_hasta", { mode: "string" }).notNull(),

    // Totales en céntimos, calculados al guardar desde las líneas.
    baseCentimos: integer("base_centimos").notNull().default(0),
    ivaCentimos: integer("iva_centimos").notNull().default(0),
    totalCentimos: integer("total_centimos").notNull().default(0),

    // Enlace para el cliente: solo guardamos el hash del token.
    tokenHash: text("token_hash"),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),

    // Respuesta del cliente
    respondidoEn: timestamp("respondido_en", { withTimezone: true }),
    aceptadoPor: text("aceptado_por"),
    firmaUrl: text("firma_url"),
    motivoRechazo: text("motivo_rechazo"),

    creadoPor: uuid("creado_por").references(() => usuarios.id, { onDelete: "set null" }),
    ...fechas,
  },
  (t) => [
    uniqueIndex("presupuestos_numero_por_empresa").on(t.empresaId, t.anio, t.numero),
    uniqueIndex("presupuestos_token_unico").on(t.tokenHash),
    index("presupuestos_empresa_estado_idx").on(t.empresaId, t.estado),
    index("presupuestos_trabajo_idx").on(t.trabajoId),
    index("presupuestos_cliente_idx").on(t.clienteId),
  ],
);

export const lineasPresupuesto = pgTable(
  "lineas_presupuesto",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    presupuestoId: uuid("presupuesto_id")
      .notNull()
      .references(() => presupuestos.id, { onDelete: "cascade" }),
    orden: smallint("orden").notNull(),
    // Copia de los datos (no un enlace a la lista de precios): si el precio cambia
    // después, el presupuesto ya enviado no se altera.
    concepto: text("concepto").notNull(),
    unidad: text("unidad").notNull(),
    cantidad: numeric("cantidad", { precision: 12, scale: 2, mode: "number" }).notNull(),
    precioCentimos: integer("precio_centimos").notNull(),
    ivaPorcentaje: smallint("iva_porcentaje").notNull(),
  },
  (t) => [
    index("lineas_presupuesto_idx").on(t.presupuestoId, t.orden),
    check("lineas_iva_valido", ivaValido(t.ivaPorcentaje)),
  ],
);

// ---------------------------------------------------------------------------
// Cobros (pagos recibidos de cada trabajo: anticipos, pagos parciales o el total)
// ---------------------------------------------------------------------------

export const cobros = pgTable(
  "cobros",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    trabajoId: uuid("trabajo_id")
      .notNull()
      .references(() => trabajos.id, { onDelete: "cascade" }),
    importeCentimos: integer("importe_centimos").notNull(),
    /** Día en que se cobró (hora de Madrid). */
    fecha: date("fecha", { mode: "string" }).notNull(),
    metodo: metodoCobro("metodo").notNull(),
    nota: text("nota"),
    registradoPor: uuid("registrado_por").references(() => usuarios.id, { onDelete: "set null" }),
    creadoEn: fechas.creadoEn,
  },
  (t) => [
    index("cobros_trabajo_idx").on(t.trabajoId),
    index("cobros_empresa_fecha_idx").on(t.empresaId, t.fecha),
    check("cobros_importe_positivo", sql`${t.importeCentimos} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Registro de jornada (obligatorio para quien tiene trabajadores: art. 34.9 ET)
// ---------------------------------------------------------------------------

/** "app": fichado en el momento; "manual": añadido después por el responsable (con motivo). */
export const origenTramo = pgEnum("origen_tramo", ["app", "manual"]);

/**
 * Un tramo trabajado: de una entrada a su salida. Las pausas son el hueco entre tramos.
 * Nunca se borra (hay que conservarlo 4 años): si estaba mal se corrige o se anula,
 * y cada cambio queda en `correcciones_jornada` con la hora anterior y el motivo.
 */
export const tramosJornada = pgTable(
  "tramos_jornada",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    // Sin borrado en cascada: el registro de una persona se conserva aunque deje la empresa.
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "no action" }),
    inicio: timestamp("inicio", { withTimezone: true }).notNull(),
    fin: timestamp("fin", { withTimezone: true }),
    origen: origenTramo("origen").notNull().default("app"),
    /** Si se anuló (fichaje por error): no cuenta, pero se sigue viendo. */
    anuladoEn: timestamp("anulado_en", { withTimezone: true }),
    creadoPor: uuid("creado_por").references(() => usuarios.id, { onDelete: "set null" }),
    creadoEn: fechas.creadoEn,
  },
  (t) => [
    index("tramos_empresa_usuario_inicio_idx").on(t.empresaId, t.usuarioId, t.inicio),
    // Como mucho una entrada sin salida por persona (evita fichar dos veces la entrada).
    uniqueIndex("tramos_uno_abierto_por_usuario").on(t.usuarioId).where(sql`${t.fin} is null and ${t.anuladoEn} is null`),
    check("tramos_fin_despues_de_inicio", sql`${t.fin} is null or ${t.fin} > ${t.inicio}`),
  ],
);

/** Historial de cambios de un tramo: alta manual, corrección de horas o anulación. */
export const correccionesJornada = pgTable(
  "correcciones_jornada",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    tramoId: uuid("tramo_id")
      .notNull()
      .references(() => tramosJornada.id, { onDelete: "cascade" }),
    /** Null en un alta manual. */
    inicioAnterior: timestamp("inicio_anterior", { withTimezone: true }),
    finAnterior: timestamp("fin_anterior", { withTimezone: true }),
    inicioNuevo: timestamp("inicio_nuevo", { withTimezone: true }),
    finNuevo: timestamp("fin_nuevo", { withTimezone: true }),
    anulado: boolean("anulado").notNull().default(false),
    motivo: text("motivo").notNull(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
    creadoEn: fechas.creadoEn,
  },
  (t) => [index("correcciones_jornada_tramo_idx").on(t.tramoId)],
);

// ---------------------------------------------------------------------------
// Suscripción: pagos que cada empresa te hace a ti por usar el CRM
// ---------------------------------------------------------------------------

/** Cada pago cubre un periodo; la empresa está pagada hasta el mayor `cubreHasta`. */
export const pagosSuscripcion = pgTable(
  "pagos_suscripcion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    importeCentimos: integer("importe_centimos").notNull(),
    /** Día en que te pagaron. */
    fecha: date("fecha", { mode: "string" }).notNull(),
    metodo: metodoCobro("metodo").notNull(),
    cubreDesde: date("cubre_desde", { mode: "string" }).notNull(),
    cubreHasta: date("cubre_hasta", { mode: "string" }).notNull(),
    nota: text("nota"),
    /** false: el cliente avisó desde su panel de que ha pagado y falta que lo confirmes. No cuenta hasta entonces. */
    confirmado: boolean("confirmado").notNull().default(true),
    /** Quién avisó del pago desde el panel (null si lo anotaste tú). */
    avisadoPor: uuid("avisado_por").references(() => usuarios.id, { onDelete: "set null" }),
    creadoEn: fechas.creadoEn,
  },
  (t) => [
    index("pagos_suscripcion_empresa_idx").on(t.empresaId, t.cubreHasta),
    index("pagos_suscripcion_fecha_idx").on(t.fecha),
    check("pagos_suscripcion_importe_positivo", sql`${t.importeCentimos} > 0`),
    check("pagos_suscripcion_periodo", sql`${t.cubreHasta} >= ${t.cubreDesde}`),
  ],
);

/** Tus datos fiscales y cómo te pueden pagar (una sola fila, id = 1). */
export const ajustesFacturacion = pgTable(
  "ajustes_facturacion",
  {
    id: smallint("id").primaryKey().default(1),
    nombre: text("nombre").notNull(),
    nif: text("nif").notNull(),
    direccion: text("direccion"),
    codigoPostal: text("codigo_postal"),
    localidad: text("localidad"),
    provincia: text("provincia"),
    email: text("email"),
    telefono: text("telefono"),
    /** Datos para pagar que ve el cliente en su panel. */
    iban: text("iban"),
    bizum: text("bizum"),
    instruccionesPago: text("instrucciones_pago"),
    ivaPorcentaje: smallint("iva_porcentaje").notNull().default(21),
    /** true cuando estás dado de alta y puedes emitir facturas con IVA. Si no, se hacen recibos de pago. */
    emiteFacturas: boolean("emite_facturas").notNull().default(false),
    actualizadoEn: fechas.actualizadoEn,
  },
  (t) => [
    check("ajustes_facturacion_una_fila", sql`${t.id} = 1`),
    check("ajustes_facturacion_iva", sql`${t.ivaPorcentaje} between 0 and 100`),
  ],
);

/** «factura»: factura con IVA (estás dado de alta). «recibo»: justificante de pago, no es una factura. */
export const tipoDocumentoPago = pgEnum("tipo_documento_pago", ["factura", "recibo"]);

/** Datos fiscales de quien emite o recibe una factura, copiados en el momento de hacerla. */
export type DatosFiscales = {
  nombre: string;
  /** Puede faltar en el cliente de un recibo. */
  nif: string | null;
  direccion: string | null;
  email?: string | null;
  telefono?: string | null;
};

/**
 * Facturas que emites a las empresas por la suscripción. No se borran nunca
 * (la numeración tiene que ser correlativa) y guardan una copia de los datos
 * de ambas partes, para que la factura no cambie si luego se editan.
 */
export const facturas = pgTable(
  "facturas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "no action" }),
    pagoId: uuid("pago_id")
      .notNull()
      .references(() => pagosSuscripcion.id, { onDelete: "no action" }),
    /** Cada tipo lleva su propia numeración: F-2026-0001 y R-2026-0001. */
    tipo: tipoDocumentoPago("tipo").notNull().default("factura"),
    anio: smallint("anio").notNull(),
    numero: integer("numero").notNull(),
    /** Fecha de expedición. */
    fecha: date("fecha", { mode: "string" }).notNull(),
    /** Fecha de la operación (el día del pago), si es distinta de la de expedición. */
    fechaOperacion: date("fecha_operacion", { mode: "string" }),
    emisor: jsonb("emisor").$type<DatosFiscales>().notNull(),
    receptor: jsonb("receptor").$type<DatosFiscales>().notNull(),
    concepto: text("concepto").notNull(),
    baseCentimos: integer("base_centimos").notNull(),
    ivaPorcentaje: smallint("iva_porcentaje").notNull(),
    cuotaIvaCentimos: integer("cuota_iva_centimos").notNull(),
    totalCentimos: integer("total_centimos").notNull(),
    enviadaEn: timestamp("enviada_en", { withTimezone: true }),
    enviadaA: text("enviada_a"),
    creadoEn: fechas.creadoEn,
  },
  (t) => [
    uniqueIndex("facturas_numero_unico").on(t.tipo, t.anio, t.numero),
    uniqueIndex("facturas_pago_unico").on(t.pagoId),
    index("facturas_empresa_idx").on(t.empresaId),
    check("facturas_total", sql`${t.totalCentimos} = ${t.baseCentimos} + ${t.cuotaIvaCentimos}`),
  ],
);
