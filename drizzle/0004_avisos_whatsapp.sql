CREATE TYPE "public"."tipo_aviso" AS ENUM('cita', 'recordatorio', 'camino', 'terminado', 'libre');--> statement-breakpoint
ALTER TABLE "eventos_trabajo" ADD COLUMN "aviso" "tipo_aviso";