CREATE TYPE "public"."estado_presupuesto" AS ENUM('borrador', 'enviado', 'aceptado', 'rechazado');--> statement-breakpoint
CREATE TABLE "conceptos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"unidad" text DEFAULT 'ud' NOT NULL,
	"precio_centimos" integer NOT NULL,
	"iva_porcentaje" smallint DEFAULT 21 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conceptos_precio_positivo" CHECK ("conceptos"."precio_centimos" >= 0),
	CONSTRAINT "conceptos_iva_valido" CHECK ("conceptos"."iva_porcentaje" in (0, 4, 10, 21))
);
--> statement-breakpoint
CREATE TABLE "lineas_presupuesto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"presupuesto_id" uuid NOT NULL,
	"orden" smallint NOT NULL,
	"concepto" text NOT NULL,
	"unidad" text NOT NULL,
	"cantidad" numeric(12, 2) NOT NULL,
	"precio_centimos" integer NOT NULL,
	"iva_porcentaje" smallint NOT NULL,
	CONSTRAINT "lineas_iva_valido" CHECK ("lineas_presupuesto"."iva_porcentaje" in (0, 4, 10, 21))
);
--> statement-breakpoint
CREATE TABLE "presupuestos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"cliente_id" uuid NOT NULL,
	"trabajo_id" uuid,
	"titulo" text NOT NULL,
	"notas" text,
	"estado" "estado_presupuesto" DEFAULT 'borrador' NOT NULL,
	"valido_hasta" date NOT NULL,
	"base_centimos" integer DEFAULT 0 NOT NULL,
	"iva_centimos" integer DEFAULT 0 NOT NULL,
	"total_centimos" integer DEFAULT 0 NOT NULL,
	"token_hash" text,
	"enviado_en" timestamp with time zone,
	"respondido_en" timestamp with time zone,
	"aceptado_por" text,
	"firma_url" text,
	"motivo_rechazo" text,
	"creado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conceptos" ADD CONSTRAINT "conceptos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lineas_presupuesto" ADD CONSTRAINT "lineas_presupuesto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lineas_presupuesto" ADD CONSTRAINT "lineas_presupuesto_presupuesto_id_presupuestos_id_fk" FOREIGN KEY ("presupuesto_id") REFERENCES "public"."presupuestos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos" ADD CONSTRAINT "presupuestos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos" ADD CONSTRAINT "presupuestos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos" ADD CONSTRAINT "presupuestos_trabajo_id_trabajos_id_fk" FOREIGN KEY ("trabajo_id") REFERENCES "public"."trabajos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos" ADD CONSTRAINT "presupuestos_creado_por_usuarios_id_fk" FOREIGN KEY ("creado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conceptos_empresa_idx" ON "conceptos" USING btree ("empresa_id","nombre");--> statement-breakpoint
CREATE INDEX "lineas_presupuesto_idx" ON "lineas_presupuesto" USING btree ("presupuesto_id","orden");--> statement-breakpoint
CREATE UNIQUE INDEX "presupuestos_numero_por_empresa" ON "presupuestos" USING btree ("empresa_id","anio","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "presupuestos_token_unico" ON "presupuestos" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "presupuestos_empresa_estado_idx" ON "presupuestos" USING btree ("empresa_id","estado");--> statement-breakpoint
CREATE INDEX "presupuestos_trabajo_idx" ON "presupuestos" USING btree ("trabajo_id");--> statement-breakpoint
CREATE INDEX "presupuestos_cliente_idx" ON "presupuestos" USING btree ("cliente_id");