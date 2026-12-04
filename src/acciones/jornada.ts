"use server";

/**
 * Registro de jornada. Cada persona ficha lo suyo; el responsable puede corregir,
 * anular o añadir tramos, siempre con un motivo que queda guardado junto a la hora
 * anterior (nada se borra ni se cambia sin dejar rastro).
 */
import { randomUUID } from "node:crypto";
import { refresh, revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db, enLote } from "@/db";
import { correccionesJornada, tramosJornada } from "@/db/schema";
import { exigirPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { esDuplicado } from "@/lib/errores";
import { desdeInputFecha } from "@/lib/fechas";
import { conValores, texto, type EstadoFormulario } from "@/lib/formularios";
import { HORAS_MAX_TRAMO, MAX_MOTIVO, pareceOlvido, verHora, verRango } from "@/lib/jornada";
import { personaDeEmpresa, solapa, tramoAbierto, tramoDeEmpresa } from "@/lib/consultas-jornada";

function terminar() {
  revalidatePath("/panel", "layout");
  refresh();
}

type Errores = Record<string, string[]>;

/** Lee y comprueba un intervalo. `finObligatorio = false` deja el tramo abierto si viene vacío. */
function leerIntervalo(formData: FormData, finObligatorio: boolean) {
  const errores: Errores = {};
  const inicio = desdeInputFecha(texto(formData.get("inicio")));
  const valorFin = texto(formData.get("fin"));
  const fin = valorFin ? desdeInputFecha(valorFin) : null;
  const ahora = Date.now();
  if (!inicio) errores.inicio = ["Indica la hora de entrada."];
  else if (inicio.getTime() > ahora) errores.inicio = ["La entrada no puede ser en el futuro."];
  if (valorFin && !fin) errores.fin = ["La hora de salida no es válida."];
  else if (!fin && finObligatorio) errores.fin = ["Indica la hora de salida."];
  else if (fin && fin.getTime() > ahora) errores.fin = ["La salida no puede ser en el futuro."];
  else if (fin && inicio && fin <= inicio) errores.fin = ["La salida tiene que ser después de la entrada."];
  else if (fin && inicio && fin.getTime() - inicio.getTime() > HORAS_MAX_TRAMO * 3600_000)
    errores.fin = [`Un tramo no puede pasar de ${HORAS_MAX_TRAMO} horas: si fueron dos días, añádelos por separado.`];
  return { inicio, fin, errores };
}

function leerMotivo(formData: FormData, errores: Errores) {
  const motivo = texto(formData.get("motivo"));
  if (motivo.length < 3) errores.motivo = ["Explica brevemente el motivo (queda guardado en el registro)."];
  else if (motivo.length > MAX_MOTIVO) errores.motivo = [`Es demasiado largo (máximo ${MAX_MOTIVO} caracteres).`];
  return motivo;
}

const SOLAPA = "Se pisa con otro tramo de esa persona. Revisa las horas o corrige primero el otro.";

// ---------------------------------------------------------------------------
// Fichar (cada uno lo suyo)
// ---------------------------------------------------------------------------

export async function ficharEntrada(): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  if (await tramoAbierto(usuario.empresaId, usuario.id)) {
    return { mensaje: "Ya tienes la entrada fichada. Ficha la salida primero." };
  }
  try {
    const [t] = await db
      .insert(tramosJornada)
      .values({ empresaId: usuario.empresaId, usuarioId: usuario.id, creadoPor: usuario.id, inicio: new Date() })
      .returning({ inicio: tramosJornada.inicio });
    terminar();
    return { ok: true, mensaje: `Entrada fichada a las ${verHora(t.inicio)}.` };
  } catch (error) {
    // Doble toque: el índice único impide dos entradas abiertas.
    if (esDuplicado(error)) return { mensaje: "Ya tienes la entrada fichada." };
    throw error;
  }
}

/**
 * Ficha la salida ahora. Si la entrada es de hace muchas horas (se olvidó fichar la
 * salida), la persona indica a qué hora salió y queda anotado como corrección.
 */
export async function ficharSalida(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const abierto = await tramoAbierto(usuario.empresaId, usuario.id);
  if (!abierto) return { mensaje: "No tienes ninguna entrada sin salida." };

  const ahora = new Date();
  const valorFin = texto(formData.get("fin"));
  const olvido = pareceOlvido(abierto.inicio, ahora);

  if (!olvido && !valorFin) {
    const [t] = await db
      .update(tramosJornada)
      .set({ fin: ahora })
      .where(and(eq(tramosJornada.id, abierto.id), isNull(tramosJornada.fin)))
      .returning({ fin: tramosJornada.fin });
    terminar();
    return { ok: true, mensaje: t ? `Salida fichada a las ${verHora(ahora)}.` : "La salida ya estaba fichada." };
  }

  // Salida con hora indicada a mano.
  const fin = desdeInputFecha(valorFin);
  const errores: Errores = {};
  if (!fin) errores.fin = ["Indica a qué hora saliste."];
  else if (fin > ahora) errores.fin = ["La salida no puede ser en el futuro."];
  else if (fin <= abierto.inicio) errores.fin = [`Tiene que ser después de la entrada (${verHora(abierto.inicio)}).`];
  else if (fin.getTime() - abierto.inicio.getTime() > HORAS_MAX_TRAMO * 3600_000)
    errores.fin = ["Han pasado demasiadas horas: pide al responsable que lo corrija."];
  const motivo = texto(formData.get("motivo")) || "Olvidé fichar la salida.";
  if (motivo.length > MAX_MOTIVO) errores.motivo = [`Es demasiado largo (máximo ${MAX_MOTIVO} caracteres).`];
  if (Object.keys(errores).length || !fin) return conValores(formData, { errores });

  await enLote([
    db
      .update(tramosJornada)
      .set({ fin })
      .where(and(eq(tramosJornada.id, abierto.id), isNull(tramosJornada.fin))),
    db.insert(correccionesJornada).values({
      empresaId: usuario.empresaId,
      tramoId: abierto.id,
      inicioAnterior: abierto.inicio,
      finAnterior: null,
      inicioNuevo: abierto.inicio,
      finNuevo: fin,
      motivo,
      usuarioId: usuario.id,
    }),
  ]);
  terminar();
  return { ok: true, mensaje: `Salida anotada a las ${verHora(fin)}.` };
}

// ---------------------------------------------------------------------------
// Correcciones (solo el responsable)
// ---------------------------------------------------------------------------

export async function corregirTramo(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const tramo = await tramoDeEmpresa(usuario.empresaId, texto(formData.get("tramoId")));
  if (!tramo || tramo.anuladoEn) return { mensaje: "Ese tramo ya no se puede corregir." };

  // Un tramo cerrado no puede volver a quedar abierto.
  const { inicio, fin, errores } = leerIntervalo(formData, tramo.fin !== null);
  const motivo = leerMotivo(formData, errores);
  if (Object.keys(errores).length || !inicio) return conValores(formData, { errores });
  if (inicio.getTime() === tramo.inicio.getTime() && (fin?.getTime() ?? null) === (tramo.fin?.getTime() ?? null)) {
    return conValores(formData, { mensaje: "No has cambiado ninguna hora." });
  }
  if (await solapa(tramo.usuarioId, inicio, fin, tramo.id)) return conValores(formData, { mensaje: SOLAPA });

  try {
    await enLote([
      db.update(tramosJornada).set({ inicio, fin }).where(eq(tramosJornada.id, tramo.id)),
      db.insert(correccionesJornada).values({
        empresaId: usuario.empresaId,
        tramoId: tramo.id,
        inicioAnterior: tramo.inicio,
        finAnterior: tramo.fin,
        inicioNuevo: inicio,
        finNuevo: fin,
        motivo,
        usuarioId: usuario.id,
      }),
    ]);
  } catch (error) {
    if (esDuplicado(error)) return conValores(formData, { mensaje: SOLAPA });
    throw error;
  }
  terminar();
  return { ok: true, mensaje: "Tramo corregido. El cambio queda anotado en el registro." };
}

export async function anularTramo(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const tramo = await tramoDeEmpresa(usuario.empresaId, texto(formData.get("tramoId")));
  if (!tramo || tramo.anuladoEn) return { mensaje: "Ese tramo ya estaba anulado." };
  const errores: Errores = {};
  const motivo = leerMotivo(formData, errores);
  if (Object.keys(errores).length) return conValores(formData, { errores });

  await enLote([
    db.update(tramosJornada).set({ anuladoEn: new Date() }).where(eq(tramosJornada.id, tramo.id)),
    db.insert(correccionesJornada).values({
      empresaId: usuario.empresaId,
      tramoId: tramo.id,
      inicioAnterior: tramo.inicio,
      finAnterior: tramo.fin,
      anulado: true,
      motivo,
      usuarioId: usuario.id,
    }),
  ]);
  terminar();
  return { ok: true, mensaje: "Tramo anulado. Sigue en el registro, tachado, pero ya no suma horas." };
}

/** Añade un tramo que no se fichó (p. ej. se quedó sin batería). */
export async function anadirTramo(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const persona = await personaDeEmpresa(usuario.empresaId, texto(formData.get("usuarioId")));
  if (!persona) return { mensaje: "Persona no encontrada." };

  const { inicio, fin, errores } = leerIntervalo(formData, true);
  const motivo = leerMotivo(formData, errores);
  if (Object.keys(errores).length || !inicio || !fin) return conValores(formData, { errores });
  if (await solapa(persona.id, inicio, fin)) return conValores(formData, { mensaje: SOLAPA });

  // El id se crea aquí para guardar el tramo y su anotación en una sola operación.
  const id = randomUUID();
  await enLote([
    db
      .insert(tramosJornada)
      .values({ id, empresaId: usuario.empresaId, usuarioId: persona.id, inicio, fin, origen: "manual", creadoPor: usuario.id }),
    db.insert(correccionesJornada).values({
      empresaId: usuario.empresaId,
      tramoId: id,
      inicioNuevo: inicio,
      finNuevo: fin,
      motivo,
      usuarioId: usuario.id,
    }),
  ]);
  terminar();
  return { ok: true, mensaje: `Tramo añadido (${verRango(inicio, fin)}). Queda marcado como añadido a mano, con el motivo.` };
}
