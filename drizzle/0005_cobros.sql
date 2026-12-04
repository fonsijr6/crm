CREATE TYPE "public"."metodo_cobro" AS ENUM('efectivo', 'bizum', 'transferencia', 'tarjeta', 'otro');--> statement-breakpoint
ALTER TYPE "public"."tipo_aviso" ADD VALUE 'cobro';--> statement-breakpoint
CREATE TABLE "cobros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajo_id" uuid NOT NULL,
	"importe_centimos" integer NOT NULL,
	"fecha" date NOT NULL,
	"metodo" "metodo_cobro" NOT NULL,
	"nota" text,
	"registrado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cobros_importe_positivo" CHECK ("cobros"."importe_centimos" > 0)
);
--> statement-breakpoint
ALTER TABLE "trabajos" ADD COLUMN "importe_centimos" integer;--> statement-breakpoint
ALTER TABLE "cobros" ADD CONSTRAINT "cobros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobros" ADD CONSTRAINT "cobros_trabajo_id_trabajos_id_fk" FOREIGN KEY ("trabajo_id") REFERENCES "public"."trabajos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobros" ADD CONSTRAINT "cobros_registrado_por_usuarios_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cobros_trabajo_idx" ON "cobros" USING btree ("trabajo_id");--> statement-breakpoint
CREATE INDEX "cobros_empresa_fecha_idx" ON "cobros" USING btree ("empresa_id","fecha");--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_importe_positivo" CHECK ("trabajos"."importe_centimos" is null or "trabajos"."importe_centimos" >= 0);