import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { empresas, presupuestos } from "@/db/schema";
import { hashToken } from "./valoraciones";

/** Presupuesto al que da acceso un enlace enviado al cliente (null si el enlace no vale). */
export async function presupuestoPorToken(token: string) {
  if (!token || token.length > 100) return null;
  const [p] = await db
    .select({ id: presupuestos.id, empresa: empresas.nombre })
    .from(presupuestos)
    .innerJoin(empresas, eq(empresas.id, presupuestos.empresaId))
    .where(and(eq(presupuestos.tokenHash, hashToken(token)), eq(empresas.activa, true)));
  return p ?? null;
}
