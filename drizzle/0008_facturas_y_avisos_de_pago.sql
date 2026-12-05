CREATE TABLE "ajustes_facturacion" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"nombre" text NOT NULL,
	"nif" text NOT NULL,
	"direccion" text,
	"codigo_postal" text,
	"localidad" text,
	"provincia" text,
	"email" text,
	"telefono" text,
	"iban" text,
	"bizum" text,
	"instrucciones_pago" text,
	"iva_porcentaje" smallint DEFAULT 21 NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ajustes_facturacion_una_fila" CHECK ("ajustes_facturacion"."id" = 1),
	CONSTRAINT "ajustes_facturacion_iva" CHECK ("ajustes_facturacion"."iva_porcentaje" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "facturas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"pago_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"fecha_operacion" date,
	"emisor" jsonb NOT NULL,
	"receptor" jsonb NOT NULL,
	"concepto" text NOT NULL,
	"base_centimos" integer NOT NULL,
	"iva_porcentaje" smallint NOT NULL,
	"cuota_iva_centimos" integer NOT NULL,
	"total_centimos" integer NOT NULL,
	"enviada_en" timestamp with time zone,
	"enviada_a" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "facturas_total" CHECK ("facturas"."total_centimos" = "facturas"."base_centimos" + "facturas"."cuota_iva_centimos")
);
--> statement-breakpoint
ALTER TABLE "pagos_suscripcion" ADD COLUMN "confirmado" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "pagos_suscripcion" ADD COLUMN "avisado_por" uuid;--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_pago_id_pagos_suscripcion_id_fk" FOREIGN KEY ("pago_id") REFERENCES "public"."pagos_suscripcion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "facturas_numero_unico" ON "facturas" USING btree ("anio","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "facturas_pago_unico" ON "facturas" USING btree ("pago_id");--> statement-breakpoint
CREATE INDEX "facturas_empresa_idx" ON "facturas" USING btree ("empresa_id");--> statement-breakpoint
ALTER TABLE "pagos_suscripcion" ADD CONSTRAINT "pagos_suscripcion_avisado_por_usuarios_id_fk" FOREIGN KEY ("avisado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;