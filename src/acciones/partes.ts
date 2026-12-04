"use server";

import { randomUUID } from "node:crypto";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { db, enLote } from "@/db";
import { adjuntos, eventosTrabajo, partesTrabajo, trabajos } from "@/db/schema";
import { borrarArchivo, guardarArchivo, tipoImagen } from "@/lib/almacen";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { ESTADOS_ABIERTOS, type Estado } from "@/lib/etiquetas";
import { desdeInputFecha } from "@/lib/fechas";
import { conValores, texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { leerFirma } from "@/lib/firma";
import { MAX } from "@/lib/validaciones";
import { parteAccesible, trabajoAccesible } from "@/lib/pertenencia";

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB (en el móvil se reducen a ~300 KB antes de subir)
const MAX_FOTOS_POR_TRABAJO = 100;
const TIPOS_FOTO = ["foto_antes", "foto_despues", "foto"] as const;
const ERROR_ALMACEN = "No se pudo guardar el archivo. Inténtalo de nuevo en unos minutos; si sigue fallando, avisa al administrador.";

// ---------------------------------------------------------------------------
// Empezar un parte (el técnico llega a la obra)
// ---------------------------------------------------------------------------

export async function empezarParte(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const trabajo = await trabajoAccesible(texto(formData.get("trabajoId")), usuario);
  if (!trabajo) return { mensaje: "Trabajo no encontrado." };
  if (!ESTADOS_ABIERTOS.includes(trabajo.estado)) {
    return { mensaje: "El trabajo ya está cerrado: no se pueden añadir partes." };
  }

  const parteId = randomUUID();
  // Si el trabajo no estaba en curso, pasa a "en curso" al empezar el parte.
  const pasaAEnCurso: Estado | null = trabajo.estado !== "en_curso" ? "en_curso" : null;

  await enLote([
    db.insert(partesTrabajo).values({
      id: parteId,
      empresaId: usuario.empresaId,
      trabajoId: trabajo.id,
      tecnicoId: usuario.id,
      inicio: sql`now()`,
    }),
    ...(pasaAEnCurso
      ? [db.update(trabajos).set({ estado: pasaAEnCurso }).where(eq(trabajos.id, trabajo.id))]
      : []),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId: trabajo.id,
      usuarioId: usuario.id,
      estadoAnterior: pasaAEnCurso ? trabajo.estado : null,
      estadoNuevo: pasaAEnCurso,
      nota: "Parte de trabajo iniciado.",
    }),
  ]);

  revalidatePath("/panel", "layout");
  redirect(`/panel/trabajos/${trabajo.id}/partes/${parteId}`);
}

// ---------------------------------------------------------------------------
// Guardar o firmar el parte (un solo formulario con dos botones)
// ---------------------------------------------------------------------------

export async function guardarParte(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const resultado = await guardar(formData);
  formData.delete("firma"); // la imagen de la firma no se devuelve al navegador
  return conValores(formData, resultado);
}

async function guardar(formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const parte = await parteAccesible(texto(formData.get("parteId")), usuario);
  if (!parte) return { mensaje: "Parte no encontrado." };
  if (parte.firmadoEn) return { mensaje: "Este parte ya está firmado y no se puede modificar." };

  const firmar = formData.get("intencion") === "firmar";
  const trabajoRealizado = textoOpcional(formData.get("trabajoRealizado"));
  const materiales = textoOpcional(formData.get("materiales"));
  const inicio = desdeInputFecha(texto(formData.get("inicio")));
  const finTexto = texto(formData.get("fin"));
  const fin = finTexto ? desdeInputFecha(finTexto) : null;

  const errores: Record<string, string[]> = {};
  if (!inicio) errores.inicio = ["Indica la hora de llegada."];
  if (finTexto && !fin) errores.fin = ["La hora de salida no es válida."];
  if (inicio && fin && fin < inicio) errores.fin = ["La salida no puede ser anterior a la llegada."];
  if (inicio && inicio.getTime() > Date.now() + 24 * 3_600_000) errores.inicio = ["La llegada no puede ser en días futuros."];
  if (inicio && fin && fin.getTime() - inicio.getTime() > 24 * 3_600_000) {
    errores.fin = ["Un parte no puede durar más de 24 horas. Haz un parte por cada visita."];
  }
  if (trabajoRealizado && trabajoRealizado.length > MAX.texto) {
    errores.trabajoRealizado = [`Es demasiado largo (máximo ${MAX.texto} caracteres).`];
  }
  if (materiales && materiales.length > MAX.texto) errores.materiales = [`Es demasiado largo (máximo ${MAX.texto} caracteres).`];

  let firma: Uint8Array | null = null;
  let firmadoPor: string | null = null;
  if (firmar) {
    if (!trabajoRealizado) errores.trabajoRealizado = ["Describe el trabajo realizado antes de firmar."];
    firmadoPor = textoOpcional(formData.get("firmadoPor"));
    if (!firmadoPor || firmadoPor.length < 2) errores.firmadoPor = ["Escribe el nombre de quien firma."];
    else if (firmadoPor.length > MAX.nombre) errores.firmadoPor = ["El nombre es demasiado largo."];
    firma = leerFirma(texto(formData.get("firma")));
    if (!firma) errores.firma = ["Falta la firma del cliente."];
  }
  if (Object.keys(errores).length > 0) return { errores };

  if (!firmar) {
    await db
      .update(partesTrabajo)
      .set({ trabajoRealizado, materiales, inicio: inicio!, fin })
      .where(and(eq(partesTrabajo.id, parte.id), isNull(partesTrabajo.firmadoEn)));
    refresh();
    return { ok: true, mensaje: "Parte guardado." };
  }

  // Firmar: se guarda la imagen de la firma y el parte queda cerrado.
  let firmaUrl: string;
  try {
    firmaUrl = await guardarArchivo(
      `empresas/${usuario.empresaId}/trabajos/${parte.trabajoId}/firma-${parte.id}-${randomUUID()}.png`,
      firma!,
      "image/png",
    );
  } catch (error) {
    console.error("No se pudo guardar la firma", error);
    return { mensaje: ERROR_ALMACEN };
  }
  const [firmado] = await db
    .update(partesTrabajo)
    .set({
      trabajoRealizado,
      materiales,
      inicio: inicio!,
      fin: fin ?? sql`now()`,
      firmaUrl,
      firmadoPor,
      firmadoEn: sql`now()`,
    })
    // Solo si nadie lo firmó mientras tanto (dos envíos a la vez).
    .where(and(eq(partesTrabajo.id, parte.id), isNull(partesTrabajo.firmadoEn)))
    .returning({ id: partesTrabajo.id });
  if (!firmado) {
    await borrarArchivo(firmaUrl);
    return { mensaje: "Este parte ya está firmado y no se puede modificar." };
  }

  const finalizar = formData.get("finalizar") === "on" && ESTADOS_ABIERTOS.includes(parte.trabajo.estado);
  await enLote([
    ...(finalizar
      ? [
          db
            .update(trabajos)
            .set({
              estado: "finalizado" as const,
              fechaFinalizacion: parte.trabajo.fechaFinalizacion ?? sql`now()`,
            })
            .where(eq(trabajos.id, parte.trabajoId)),
        ]
      : []),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId: parte.trabajoId,
      usuarioId: usuario.id,
      estadoAnterior: finalizar ? parte.trabajo.estado : null,
      estadoNuevo: finalizar ? ("finalizado" as const) : null,
      nota: `Parte firmado por ${firmadoPor}.`,
    }),
  ]);

  revalidatePath("/panel", "layout");
  refresh();
  return { ok: true, mensaje: finalizar ? "Parte firmado y trabajo finalizado." : "Parte firmado." };
}


// ---------------------------------------------------------------------------
// Borrar un parte sin firmar (las fotos se conservan en el trabajo)
// ---------------------------------------------------------------------------

export async function borrarParte(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const parte = await parteAccesible(texto(formData.get("parteId")), usuario);
  if (!parte) return { mensaje: "Parte no encontrado." };
  if (parte.firmadoEn) return { mensaje: "Un parte firmado no se puede borrar." };
  if (!esPropietario(usuario) && parte.tecnicoId !== usuario.id) {
    return { mensaje: "Solo puede borrarlo quien lo creó o el responsable." };
  }

  await db.delete(partesTrabajo).where(and(eq(partesTrabajo.id, parte.id), isNull(partesTrabajo.firmadoEn)));
  revalidatePath("/panel", "layout");
  redirect(`/panel/trabajos/${parte.trabajoId}`);
}

// ---------------------------------------------------------------------------
// Fotos
// ---------------------------------------------------------------------------

export type ResultadoSubida = { ok: boolean; mensaje?: string };

/** Sube una foto (ya reducida en el navegador) al trabajo y, opcionalmente, a un parte. */
export async function subirFoto(formData: FormData): Promise<ResultadoSubida> {
  const usuario = await exigirUsuarioEmpresa();
  const trabajo = await trabajoAccesible(texto(formData.get("trabajoId")), usuario);
  if (!trabajo) return { ok: false, mensaje: "Trabajo no encontrado." };

  const idParte = texto(formData.get("parteId"));
  let parteId: string | null = null;
  if (idParte) {
    const parte = await parteAccesible(idParte, usuario);
    if (!parte || parte.trabajoId !== trabajo.id) return { ok: false, mensaje: "Parte no encontrado." };
    if (parte.firmadoEn) return { ok: false, mensaje: "El parte ya está firmado: no se pueden añadir fotos." };
    parteId = parte.id;
  }

  const tipo = z.enum(TIPOS_FOTO).catch("foto").parse(texto(formData.get("tipo")));
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return { ok: false, mensaje: "No se recibió ninguna foto." };
  if (archivo.size > MAX_FOTO) return { ok: false, mensaje: "La foto es demasiado grande (máximo 4 MB)." };

  const datos = new Uint8Array(await archivo.arrayBuffer());
  const imagen = tipoImagen(datos);
  if (!imagen) return { ok: false, mensaje: "Formato no admitido. Usa fotos JPG, PNG o WebP." };

  const [{ total }] = await db.select({ total: count() }).from(adjuntos).where(eq(adjuntos.trabajoId, trabajo.id));
  if (total >= MAX_FOTOS_POR_TRABAJO) {
    return { ok: false, mensaje: `Este trabajo ya tiene el máximo de ${MAX_FOTOS_POR_TRABAJO} fotos.` };
  }

  let url: string;
  try {
    url = await guardarArchivo(
      `empresas/${usuario.empresaId}/trabajos/${trabajo.id}/${randomUUID()}${imagen.extension}`,
      datos,
      imagen.tipo,
    );
  } catch (error) {
    console.error("No se pudo guardar la foto", error);
    return { ok: false, mensaje: ERROR_ALMACEN };
  }
  await db.insert(adjuntos).values({
    empresaId: usuario.empresaId,
    trabajoId: trabajo.id,
    parteId,
    tipo,
    url,
    nombreArchivo: archivo.name.slice(0, 200) || null,
    subidoPor: usuario.id,
  });

  refresh();
  return { ok: true };
}

export async function borrarFoto(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const id = texto(formData.get("adjuntoId"));
  if (!z.uuid().safeParse(id).success) return { mensaje: "Foto no encontrada." };

  const [foto] = await db
    .select({
      id: adjuntos.id,
      url: adjuntos.url,
      trabajoId: adjuntos.trabajoId,
      subidoPor: adjuntos.subidoPor,
      parteFirmado: partesTrabajo.firmadoEn,
    })
    .from(adjuntos)
    .leftJoin(partesTrabajo, eq(partesTrabajo.id, adjuntos.parteId))
    .where(and(eq(adjuntos.id, id), eq(adjuntos.empresaId, usuario.empresaId)));
  if (!foto || !(await trabajoAccesible(foto.trabajoId, usuario))) return { mensaje: "Foto no encontrada." };
  if (foto.parteFirmado) return { mensaje: "La foto es de un parte firmado y no se puede borrar." };
  if (!esPropietario(usuario) && foto.subidoPor !== usuario.id) {
    return { mensaje: "Solo puede borrarla quien la subió o el responsable." };
  }

  await db.delete(adjuntos).where(eq(adjuntos.id, foto.id));
  await borrarArchivo(foto.url);
  refresh();
  return { ok: true };
}
