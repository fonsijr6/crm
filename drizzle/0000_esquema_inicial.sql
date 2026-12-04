CREATE TYPE "public"."estado_trabajo" AS ENUM('nuevo', 'asignado', 'en_curso', 'pendiente', 'finalizado', 'facturado', 'cobrado', 'cancelado');--> statement-breakpoint
CREATE TYPE "public"."origen_trabajo" AS ENUM('aseguradora', 'particular');--> statement-breakpoint
CREATE TYPE "public"."prioridad_trabajo" AS ENUM('baja', 'normal', 'alta', 'urgente');--> statement-breakpoint
CREATE TYPE "public"."rol_usuario" AS ENUM('superadmin', 'propietario', 'empleado');--> statement-breakpoint
CREATE TYPE "public"."tipo_adjunto" AS ENUM('foto_antes', 'foto_despues', 'foto', 'documento');--> statement-breakpoint
CREATE TYPE "public"."tipo_cliente" AS ENUM('particular', 'empresa', 'comunidad');--> statement-breakpoint
CREATE TABLE "adjuntos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajo_id" uuid NOT NULL,
	"parte_id" uuid,
	"tipo" "tipo_adjunto" DEFAULT 'foto' NOT NULL,
	"url" text NOT NULL,
	"nombre_archivo" text,
	"subido_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aseguradoras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"nif" text,
	"persona_contacto" text,
	"email" text,
	"telefono" text,
	"notas" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"tipo" "tipo_cliente" DEFAULT 'particular' NOT NULL,
	"nombre" text NOT NULL,
	"nif" text,
	"email" text,
	"telefono" text,
	"direccion" text,
	"codigo_postal" text,
	"localidad" text,
	"provincia" text,
	"notas" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"nif" text,
	"gremio" text,
	"email" text,
	"telefono" text,
	"direccion" text,
	"codigo_postal" text,
	"localidad" text,
	"provincia" text,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eventos_trabajo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajo_id" uuid NOT NULL,
	"usuario_id" uuid,
	"estado_anterior" "estado_trabajo",
	"estado_nuevo" "estado_trabajo",
	"nota" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partes_trabajo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajo_id" uuid NOT NULL,
	"tecnico_id" uuid,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone,
	"trabajo_realizado" text,
	"materiales" text,
	"firma_url" text,
	"firmado_por" text,
	"firmado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trabajos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"origen" "origen_trabajo" DEFAULT 'particular' NOT NULL,
	"estado" "estado_trabajo" DEFAULT 'nuevo' NOT NULL,
	"prioridad" "prioridad_trabajo" DEFAULT 'normal' NOT NULL,
	"titulo" text NOT NULL,
	"descripcion" text,
	"cliente_id" uuid NOT NULL,
	"direccion" text,
	"codigo_postal" text,
	"localidad" text,
	"aseguradora_id" uuid,
	"numero_siniestro" text,
	"numero_poliza" text,
	"perito" text,
	"telefono_perito" text,
	"tecnico_id" uuid,
	"fecha_cita" timestamp with time zone,
	"fecha_finalizacion" timestamp with time zone,
	"creado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid,
	"nombre" text NOT NULL,
	"email" text NOT NULL,
	"telefono" text,
	"password_hash" text NOT NULL,
	"rol" "rol_usuario" DEFAULT 'empleado' NOT NULL,
	"oficio" text,
	"activo" boolean DEFAULT true NOT NULL,
	"ultimo_acceso" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_superadmin_sin_empresa" CHECK (("usuarios"."rol" = 'superadmin') = ("usuarios"."empresa_id" is null))
);
--> statement-breakpoint
CREATE TABLE "valoraciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajo_id" uuid NOT NULL,
	"tecnico_id" uuid,
	"token_hash" text NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"puntuacion" smallint,
	"comentario" text,
	"respondida_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valoraciones_puntuacion_rango" CHECK ("valoraciones"."puntuacion" is null or "valoraciones"."puntuacion" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_trabajo_id_trabajos_id_fk" FOREIGN KEY ("trabajo_id") REFERENCES "public"."trabajos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_parte_id_partes_trabajo_id_fk" FOREIGN KEY ("parte_id") REFERENCES "public"."partes_trabajo"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_subido_por_usuarios_id_fk" FOREIGN KEY ("subido_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aseguradoras" ADD CONSTRAINT "aseguradoras_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos_trabajo" ADD CONSTRAINT "eventos_trabajo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos_trabajo" ADD CONSTRAINT "eventos_trabajo_trabajo_id_trabajos_id_fk" FOREIGN KEY ("trabajo_id") REFERENCES "public"."trabajos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos_trabajo" ADD CONSTRAINT "eventos_trabajo_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partes_trabajo" ADD CONSTRAINT "partes_trabajo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partes_trabajo" ADD CONSTRAINT "partes_trabajo_trabajo_id_trabajos_id_fk" FOREIGN KEY ("trabajo_id") REFERENCES "public"."trabajos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partes_trabajo" ADD CONSTRAINT "partes_trabajo_tecnico_id_usuarios_id_fk" FOREIGN KEY ("tecnico_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_aseguradora_id_aseguradoras_id_fk" FOREIGN KEY ("aseguradora_id") REFERENCES "public"."aseguradoras"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_tecnico_id_usuarios_id_fk" FOREIGN KEY ("tecnico_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_creado_por_usuarios_id_fk" FOREIGN KEY ("creado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "valoraciones" ADD CONSTRAINT "valoraciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "valoraciones" ADD CONSTRAINT "valoraciones_trabajo_id_trabajos_id_fk" FOREIGN KEY ("trabajo_id") REFERENCES "public"."trabajos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "valoraciones" ADD CONSTRAINT "valoraciones_tecnico_id_usuarios_id_fk" FOREIGN KEY ("tecnico_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adjuntos_trabajo_idx" ON "adjuntos" USING btree ("trabajo_id");--> statement-breakpoint
CREATE INDEX "aseguradoras_empresa_idx" ON "aseguradoras" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "clientes_empresa_idx" ON "clientes" USING btree ("empresa_id","nombre");--> statement-breakpoint
CREATE INDEX "eventos_trabajo_idx" ON "eventos_trabajo" USING btree ("trabajo_id","creado_en");--> statement-breakpoint
CREATE INDEX "partes_trabajo_idx" ON "partes_trabajo" USING btree ("trabajo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "trabajos_numero_por_empresa" ON "trabajos" USING btree ("empresa_id","numero");--> statement-breakpoint
CREATE INDEX "trabajos_empresa_estado_idx" ON "trabajos" USING btree ("empresa_id","estado");--> statement-breakpoint
CREATE INDEX "trabajos_tecnico_cita_idx" ON "trabajos" USING btree ("tecnico_id","fecha_cita");--> statement-breakpoint
CREATE INDEX "trabajos_cliente_idx" ON "trabajos" USING btree ("cliente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_unico" ON "usuarios" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "usuarios_empresa_idx" ON "usuarios" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "valoraciones_token_unico" ON "valoraciones" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "valoraciones_una_por_trabajo" ON "valoraciones" USING btree ("trabajo_id");--> statement-breakpoint
CREATE INDEX "valoraciones_tecnico_idx" ON "valoraciones" USING btree ("tecnico_id");