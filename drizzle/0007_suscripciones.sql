CREATE TABLE "pagos_suscripcion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"importe_centimos" integer NOT NULL,
	"fecha" date NOT NULL,
	"metodo" "metodo_cobro" NOT NULL,
	"cubre_desde" date NOT NULL,
	"cubre_hasta" date NOT NULL,
	"nota" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pagos_suscripcion_importe_positivo" CHECK ("pagos_suscripcion"."importe_centimos" > 0),
	CONSTRAINT "pagos_suscripcion_periodo" CHECK ("pagos_suscripcion"."cubre_hasta" >= "pagos_suscripcion"."cubre_desde")
);
--> statement-breakpoint
ALTER TABLE "empresas" ADD COLUMN "cuota_centimos" integer;--> statement-breakpoint
ALTER TABLE "empresas" ADD COLUMN "prueba_hasta" date;--> statement-breakpoint
ALTER TABLE "empresas" ADD COLUMN "nota_suscripcion" text;--> statement-breakpoint
ALTER TABLE "pagos_suscripcion" ADD CONSTRAINT "pagos_suscripcion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pagos_suscripcion_empresa_idx" ON "pagos_suscripcion" USING btree ("empresa_id","cubre_hasta");--> statement-breakpoint
CREATE INDEX "pagos_suscripcion_fecha_idx" ON "pagos_suscripcion" USING btree ("fecha");--> statement-breakpoint
ALTER TABLE "empresas" ADD CONSTRAINT "empresas_cuota_no_negativa" CHECK ("empresas"."cuota_centimos" is null or "empresas"."cuota_centimos" >= 0);