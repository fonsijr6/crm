import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("Falta la variable de entorno DATABASE_URL");
}

export const db = drizzle(neon(process.env.DATABASE_URL), { schema });

/**
 * Ejecuta varias consultas en una sola transacción: o se aplican todas o ninguna.
 * Acepta una lista construida dinámicamente (p. ej. con inserciones opcionales).
 */
export async function enLote(consultas: BatchItem<"pg">[]) {
  if (consultas.length === 0) return [];
  return db.batch(consultas as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}
