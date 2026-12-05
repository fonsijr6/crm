"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { empresas, facturas, pagosSuscripcion } from "@/db/schema";
import { METODOS_COBRO } from "@/lib/cobros";
import { exigirSuperadmin } from "@/lib/dal";
import { conValores, texto, type EstadoFormulario } from "@/lib/formularios";
import { hoyMadrid, leerEuros, verEuros, verFechaCorta } from "@/lib/importes";
import { finDePeriodo, sumarDias } from "@/lib/suscripcion";
import { erroresDe, MAX, MAX_CENTIMOS, opcional } from "@/lib/validaciones";

const fechaValida = (mensaje: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: mensaje })
    .refine((v) => !Number.isNaN(Date.parse(v)), { error: "La fecha no es válida." });

const empresaIdValido = (id: string) => z.uuid().safeParse(id).success;

function terminar(empresaId: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${empresaId}`);
  // Lo que ve el responsable de la empresa (aviso y página de suscripción).
  revalidatePath("/panel", "layout");
}

// ---------------------------------------------------------------------------
// Alargar (o dar) la prueba gratis con un clic
// ---------------------------------------------------------------------------

export async function alargarPrueba(empresaId: string, dias: number): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  if (!empresaIdValido(empresaId) || !Number.isInteger(dias) || dias < 1 || dias > 365) {
    return { mensaje: "No se ha podido alargar la prueba." };
  }
  const [empresa] = await db.select({ pruebaHasta: empresas.pruebaHasta }).from(empresas).where(eq(empresas.id, empresaId));
  if (!empresa) return { mensaje: "Empresa no encontrada." };

  // Si la prueba sigue en marcha, se suma a su final; si ya acabó (o no tenía), cuenta desde hoy.
  const hoy = hoyMadrid();
  const base = empresa.pruebaHasta && empresa.pruebaHasta >= hoy ? empresa.pruebaHasta : hoy;
  const pruebaHasta = sumarDias(base, dias);
  await db.update(empresas).set({ pruebaHasta }).where(eq(empresas.id, empresaId));

  terminar(empresaId);
  return { ok: true, mensaje: `Prueba gratis hasta el ${verFechaCorta(pruebaHasta)}.` };
}

// ---------------------------------------------------------------------------
// Cuota y prueba gratis
// ---------------------------------------------------------------------------

const esquemaPlan = z.object({
  cuota: z
    .string()
    .transform((v) => (v === "" ? null : leerEuros(v)))
    .refine((v) => v === null || v >= 0, { error: "Escribe una cuota válida, por ejemplo 25 o 29,90." })
    .refine((v) => v === null || v <= MAX_CENTIMOS, { error: "La cuota es demasiado alta." }),
  pruebaHasta: z.union([z.literal("").transform(() => null), fechaValida("Elige la fecha de fin de la prueba.")]),
  nota: opcional(MAX.nota),
});

export async function guardarPlan(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  const empresaId = texto(formData.get("empresaId"));
  if (!empresaIdValido(empresaId)) return { mensaje: "Empresa no válida." };

  const datos = esquemaPlan.safeParse({
    cuota: texto(formData.get("cuota")),
    pruebaHasta: texto(formData.get("pruebaHasta")),
    nota: texto(formData.get("nota")),
  });
  if (!datos.success) return conValores(formData, { errores: erroresDe(datos.error) });
  const d = datos.data;

  await db
    .update(empresas)
    .set({ cuotaCentimos: d.cuota, pruebaHasta: d.pruebaHasta, notaSuscripcion: d.nota })
    .where(eq(empresas.id, empresaId));

  terminar(empresaId);
  return { ok: true, mensaje: "Cuota y prueba guardadas." };
}

// ---------------------------------------------------------------------------
// Anotar un pago (efectivo, Bizum, transferencia…)
// ---------------------------------------------------------------------------

const esquemaPago = z.object({
  importe: z
    .string()
    .transform((v) => leerEuros(v))
    .refine((v): v is number => v !== null && v > 0, { error: "Escribe cuánto te han pagado, por ejemplo 25." })
    .refine((v) => v <= MAX_CENTIMOS, { error: "El importe es demasiado alto." }),
  fecha: fechaValida("Elige el día del pago.").refine((v) => v <= hoyMadrid(), {
    error: "La fecha no puede ser futura.",
  }),
  metodo: z.enum(METODOS_COBRO, { error: "Elige cómo te han pagado." }),
  cubreDesde: fechaValida("Elige desde qué día cubre el pago."),
  meses: z.coerce
    .number({ error: "Elige cuántos meses cubre." })
    .int()
    .min(1, { error: "Como mínimo, 1 mes." })
    .max(24, { error: "Como máximo, 24 meses." }),
  nota: opcional(MAX.corto * 2),
});

export async function registrarPago(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  const empresaId = texto(formData.get("empresaId"));
  if (!empresaIdValido(empresaId)) return { mensaje: "Empresa no válida." };

  const datos = esquemaPago.safeParse({
    importe: texto(formData.get("importe")),
    fecha: texto(formData.get("fecha")),
    metodo: texto(formData.get("metodo")),
    cubreDesde: texto(formData.get("cubreDesde")),
    meses: texto(formData.get("meses")),
    nota: texto(formData.get("nota")),
  });
  if (!datos.success) return conValores(formData, { errores: erroresDe(datos.error) });
  const d = datos.data;

  const [empresa] = await db.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId));
  if (!empresa) return { mensaje: "Empresa no encontrada." };

  const cubreHasta = finDePeriodo(d.cubreDesde, d.meses);
  await db.insert(pagosSuscripcion).values({
    empresaId,
    importeCentimos: d.importe,
    fecha: d.fecha,
    metodo: d.metodo,
    cubreDesde: d.cubreDesde,
    cubreHasta,
    nota: d.nota,
  });

  terminar(empresaId);
  return { ok: true, mensaje: `Pago de ${verEuros(d.importe)} anotado. Pagado hasta el ${verFechaCorta(cubreHasta)}.` };
}

/** El cliente avisó desde su panel de que ha pagado y ya has comprobado que te ha llegado. */
export async function confirmarPago(pagoId: string, empresaId: string): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  if (!empresaIdValido(pagoId) || !empresaIdValido(empresaId)) return { mensaje: "Pago no válido." };
  await db
    .update(pagosSuscripcion)
    .set({ confirmado: true })
    .where(and(eq(pagosSuscripcion.id, pagoId), eq(pagosSuscripcion.empresaId, empresaId)));
  terminar(empresaId);
  return undefined;
}

/** Borra un pago anotado por error, o rechaza un aviso de pago que no te ha llegado. */
export async function borrarPago(pagoId: string, empresaId: string): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  if (!empresaIdValido(pagoId) || !empresaIdValido(empresaId)) return { mensaje: "Pago no válido." };

  // Una factura emitida no se puede deshacer: la numeración tiene que quedar completa.
  // Un recibo sí: se borra junto con el pago.
  const [documento] = await db
    .select({ id: facturas.id, tipo: facturas.tipo })
    .from(facturas)
    .where(and(eq(facturas.pagoId, pagoId), eq(facturas.empresaId, empresaId)))
    .limit(1);
  if (documento?.tipo === "factura") return { mensaje: "Este pago ya tiene factura y no se puede borrar." };
  if (documento) await db.delete(facturas).where(eq(facturas.id, documento.id));

  await db
    .delete(pagosSuscripcion)
    .where(and(eq(pagosSuscripcion.id, pagoId), eq(pagosSuscripcion.empresaId, empresaId)));

  terminar(empresaId);
  return undefined;
}
