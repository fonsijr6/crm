ALTER TABLE "trabajos" DROP CONSTRAINT "trabajos_cliente_id_clientes_id_fk";
--> statement-breakpoint
ALTER TABLE "trabajos" DROP CONSTRAINT "trabajos_aseguradora_id_aseguradoras_id_fk";
--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos" ADD CONSTRAINT "trabajos_aseguradora_id_aseguradoras_id_fk" FOREIGN KEY ("aseguradora_id") REFERENCES "public"."aseguradoras"("id") ON DELETE no action ON UPDATE no action;