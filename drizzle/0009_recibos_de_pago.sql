CREATE TYPE "public"."tipo_documento_pago" AS ENUM('factura', 'recibo');--> statement-breakpoint
DROP INDEX "facturas_numero_unico";--> statement-breakpoint
ALTER TABLE "ajustes_facturacion" ADD COLUMN "emite_facturas" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "facturas" ADD COLUMN "tipo" "tipo_documento_pago" DEFAULT 'factura' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "facturas_numero_unico" ON "facturas" USING btree ("tipo","anio","numero");