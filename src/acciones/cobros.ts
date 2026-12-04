"use server";

import { refresh, revalidatePath } from "next/cache";
import { and, desc, eq, sql } from "drizzle-orm";
import * as z from "zod";
import { db, enLote } from "@/db";
import { cobros, eventosTrabajo, trabajos } from "@/db/schema";
import { estadoTrasCobro, METODOS_COBRO, nombreMetodo } from "@/lib/cobros";
import { exigirPropietario } from "@/lib/dal";
import { nombreEstado, type Estado } from "@/lib/etiquetas";
import { texto, type EstadoFormulario } from "@/lib/formularios";
import { MAX, MAX_CENTIMOS, opcional } from "@/lib/validaciones";
import { hoyMadrid, leerEuros, verEuros } from "@/lib/importes";
import { trabajoDeEmpresa } from "@/lib/pertenencia";

type Trabajo = NonNullable<Awaited<ReturnType<typeof trabajoDeEmpresa>>>;
type Usuario = Awaited<ReturnType<typeof exigirPropietario>>;

/** Suma de lo cobrado de un trabajo. */
async function cobradoDe(trabajoId: string) {
  const [fila] = await db
    .select({ total: sql<number>`coalesce(sum(${cobros.importeCentimos}), 0)`.mapWith(Number) })
    .from(cobros)
    .where(eq(cobros.trabajoId, trabajoId));
  return fila?.total ?? 0;
}

/** Estado que tenía el trabajo antes de pasar a «cobrado» (para deshacerlo si se borra un cobro). */
async function estadoAntesDeCobrado(trabajoId: string): Promise<Estado> {
  const [ev] = await db
    .select({ anterior: eventosTrabajo.estadoAnterior })
    .from(eventosTrabajo)
    .where(and(eq(eventosTrabajo.trabajoId, trabajoId), eq(eventosTrabajo.estadoNuevo, "cobrado")))
    .orderBy(desc(eventosTrabajo.creadoEn))
    .limit(1);
  const anterior = ev?.anterior;
  return anterior && anterior !== "cobrado" ? anterior : "finalizado";
}

/** Consultas para cambiar el estado del trabajo si el cambio en los cobros lo pide. */
async function cambioDeEstado(t: Trabajo, usuario: Usuario, importe: number | null, cobrado: number) {
  const anterior = t.estado === "cobrado" ? await estadoAntesDeCobrado(t.id) : undefined;
  const nuevo = estadoTrasCobro(t.estado, importe, cobrado, anterior);
  if (!nuevo) return { nuevo: null, consultas: [] };
  return {
    nuevo,
    consultas: [
      db
        .update(trabajos)
        .set({ estado: nuevo })
        .where(and(eq(trabajos.id, t.id), eq(trabajos.empresaId, usuario.empresaId))),
      db.insert(eventosTrabajo).values({
        empresaId: usuario.empresaId,
        trabajoId: t.id,
        usuarioId: usuario.id,
        estadoAnterior: t.estado,
        estadoNuevo: nuevo,
        nota: nuevo === "cobrado" ? "Pagado del todo." : "Ya no está pagado del todo.",
      }),
    ],
  };
}

function terminar(trabajoId: string) {
  revalidatePath("/panel", "layout");
  revalidatePath(`/panel/trabajos/${trabajoId}`);
  refresh();
}

// ---------------------------------------------------------------------------
// Importe a cobrar
// ---------------------------------------------------------------------------

export async function guardarImporte(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const t = await trabajoDeEmpresa(texto(formData.get("trabajoId")), usuario.empresaId);
  if (!t) return { mensaje: "Trabajo no encontrado." };

  const valor = texto(formData.get("importe"));
  const importe = valor === "" ? null : leerEuros(valor);
  if (valor !== "" && importe === null) {
    return { errores: { importe: ["Escribe un importe válido, por ejemplo 150 o 150,50."] } };
  }
  if (importe !== null && importe > MAX_CENTIMOS) return { errores: { importe: ["El importe es demasiado alto."] } };
  if (importe === t.importeCentimos) return { ok: true, mensaje: "El importe no ha cambiado." };

  const { nuevo, consultas } = await cambioDeEstado(t, usuario, importe, await cobradoDe(t.id));
  await enLote([
    db
      .update(trabajos)
      .set({ importeCentimos: importe })
      .where(and(eq(trabajos.id, t.id), eq(trabajos.empresaId, usuario.empresaId))),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId: t.id,
      usuarioId: usuario.id,
      nota: importe === null ? "Importe a cobrar quitado." : `Importe a cobrar: ${verEuros(importe)}.`,
    }),
    ...consultas,
  ]);

  terminar(t.id);
  return {
    ok: true,
    mensaje: nuevo ? `Importe guardado. El trabajo pasa a «${nombreEstado[nuevo]}».` : "Importe guardado.",
  };
}

// ---------------------------------------------------------------------------
// Anotar un cobro
// ---------------------------------------------------------------------------

const esquemaCobro = z.object({
  importe: z
    .string()
    .transform((v) => leerEuros(v))
    .refine((v): v is number => v !== null && v > 0, { error: "Escribe cuánto has cobrado, por ejemplo 80 o 80,50." })
    .refine((v) => v <= MAX_CENTIMOS, { error: "El importe es demasiado alto." }),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige la fecha del cobro." })
    .refine((v) => !Number.isNaN(Date.parse(v)), { error: "La fecha no es válida." })
    .refine((v) => v <= hoyMadrid(), { error: "La fecha no puede ser futura." }),
  metodo: z.enum(METODOS_COBRO, { error: "Elige cómo te han pagado." }),
  nota: opcional(MAX.corto * 2),
});

export async function registrarCobro(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const t = await trabajoDeEmpresa(texto(formData.get("trabajoId")), usuario.empresaId);
  if (!t) return { mensaje: "Trabajo no encontrado." };
  if (t.estado === "cancelado") return { mensaje: "El trabajo está cancelado." };

  const datos = esquemaCobro.safeParse({
    importe: texto(formData.get("importe")),
    fecha: texto(formData.get("fecha")),
    metodo: texto(formData.get("metodo")),
    nota: texto(formData.get("nota")),
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };
  const { importe, fecha, metodo, nota } = datos.data;

  const cobrado = (await cobradoDe(t.id)) + importe;
  const { nuevo, consultas } = await cambioDeEstado(t, usuario, t.importeCentimos, cobrado);
  await enLote([
    db.insert(cobros).values({
      empresaId: usuario.empresaId,
      trabajoId: t.id,
      importeCentimos: importe,
      fecha,
      metodo,
      nota,
      registradoPor: usuario.id,
    }),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId: t.id,
      usuarioId: usuario.id,
      nota: `Cobro de ${verEuros(importe)} (${nombreMetodo[metodo].toLowerCase()})${nota ? `: ${nota}` : "."}`,
    }),
    ...consultas,
  ]);

  terminar(t.id);
  return {
    ok: true,
    mensaje: nuevo === "cobrado" ? "Cobro anotado. El trabajo queda pagado del todo." : "Cobro anotado.",
  };
}

// ---------------------------------------------------------------------------
// Borrar un cobro anotado por error
// ---------------------------------------------------------------------------

export async function borrarCobro(id: string): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  if (!z.uuid().safeParse(id).success) return { mensaje: "Cobro no encontrado." };
  const [cobro] = await db
    .select({ trabajoId: cobros.trabajoId, importeCentimos: cobros.importeCentimos })
    .from(cobros)
    .where(and(eq(cobros.id, id), eq(cobros.empresaId, usuario.empresaId)));
  if (!cobro) return { mensaje: "Cobro no encontrado." };
  const t = await trabajoDeEmpresa(cobro.trabajoId, usuario.empresaId);
  if (!t) return { mensaje: "Trabajo no encontrado." };

  const cobrado = (await cobradoDe(t.id)) - cobro.importeCentimos;
  const { consultas } = await cambioDeEstado(t, usuario, t.importeCentimos, cobrado);
  await enLote([
    db.delete(cobros).where(and(eq(cobros.id, id), eq(cobros.empresaId, usuario.empresaId))),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId: t.id,
      usuarioId: usuario.id,
      nota: `Cobro de ${verEuros(cobro.importeCentimos)} borrado.`,
    }),
    ...consultas,
  ]);

  terminar(t.id);
  return undefined;
}
