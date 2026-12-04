CREATE TYPE "public"."origen_tramo" AS ENUM('app', 'manual');--> statement-breakpoint
CREATE TABLE "correcciones_jornada" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"tramo_id" uuid NOT NULL,
	"inicio_anterior" timestamp with time zone,
	"fin_anterior" timestamp with time zone,
	"inicio_nuevo" timestamp with time zone,
	"fin_nuevo" timestamp with time zone,
	"anulado" boolean DEFAULT false NOT NULL,
	"motivo" text NOT NULL,
	"usuario_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tramos_jornada" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone,
	"origen" "origen_tramo" DEFAULT 'app' NOT NULL,
	"anulado_en" timestamp with time zone,
	"creado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tramos_fin_despues_de_inicio" CHECK ("tramos_jornada"."fin" is null or "tramos_jornada"."fin" > "tramos_jornada"."inicio")
);
--> statement-breakpoint
ALTER TABLE "correcciones_jornada" ADD CONSTRAINT "correcciones_jornada_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correcciones_jornada" ADD CONSTRAINT "correcciones_jornada_tramo_id_tramos_jornada_id_fk" FOREIGN KEY ("tramo_id") REFERENCES "public"."tramos_jornada"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correcciones_jornada" ADD CONSTRAINT "correcciones_jornada_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tramos_jornada" ADD CONSTRAINT "tramos_jornada_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tramos_jornada" ADD CONSTRAINT "tramos_jornada_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tramos_jornada" ADD CONSTRAINT "tramos_jornada_creado_por_usuarios_id_fk" FOREIGN KEY ("creado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "correcciones_jornada_tramo_idx" ON "correcciones_jornada" USING btree ("tramo_id");--> statement-breakpoint
CREATE INDEX "tramos_empresa_usuario_inicio_idx" ON "tramos_jornada" USING btree ("empresa_id","usuario_id","inicio");--> statement-breakpoint
CREATE UNIQUE INDEX "tramos_uno_abierto_por_usuario" ON "tramos_jornada" USING btree ("usuario_id") WHERE "tramos_jornada"."fin" is null and "tramos_jornada"."anulado_en" is null;