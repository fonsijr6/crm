"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { db, enLote } from "@/db";
import { clientes, conceptos, empresas, eventosTrabajo, lineasPresupuesto, presupuestos, trabajos } from "@/db/schema";
import { borrarArchivo, guardarArchivo } from "@/lib/almacen";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { origenPublico } from "@/lib/enlaces";
import { esDuplicado } from "@/lib/errores";
import { leerFirma } from "@/lib/firma";
import { conValores, texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import {
  calcularTotales,
  esEditable,
  fechaDentroDe,
  hoyMadrid,
  leerEuros,
  leerNumero,
  TIPOS_IVA,
  UNIDADES,
  verEuros,
  verFechaCorta,
  verNumeroPresupuesto,
  type TipoIva,
} from "@/lib/importes";
import { clienteDeEmpresa, trabajoAccesible } from "@/lib/pertenencia";
import { aceptarPresupuesto, pdfPresupuesto, presupuestoAccesible } from "@/lib/presupuestos";
import { correoConfigurado, enviarCorreo } from "@/lib/correo";
import { correoPresupuesto, type DatosCorreoPresupuesto } from "@/lib/correo-presupuesto";
import { hashToken, telefonoWhatsApp } from "@/lib/valoraciones";
import { emailObligatorio, MAX, opcional, telefonoOpcional } from "@/lib/validaciones";

const NUEVO = "nuevo"; // valor del desplegable para "crear un cliente nuevo"
const MAX_LINEAS = 100;

/** Una línea tal y como la envía el formulario (todo texto, como lo escribió el usuario). */
const esquemaLineaEnviada = z.object({
  concepto: z.string(),
  unidad: z.string(),
  cantidad: z.string(),
  precio: z.string(),
  iva: z.union([z.string(), z.number()]),
  guardar: z.boolean().optional(),
});

type LineaValida = {
  concepto: string;
  unidad: string;
  cantidad: number;
  precioCentimos: number;
  ivaPorcentaje: TipoIva;
  guardar: boolean;
};

/** Valida las líneas. Devuelve las líneas o la lista de errores ("Línea 2: …"). */
function leerLineas(json: string): { lineas: LineaValida[] } | { errores: string[] } {
  let crudo: unknown;
  try {
    crudo = JSON.parse(json || "[]");
  } catch {
    return { errores: ["No se han podido leer las líneas. Recarga la página e inténtalo de nuevo."] };
  }
  const lista = z.array(esquemaLineaEnviada).max(MAX_LINEAS).safeParse(crudo);
  if (!lista.success) return { errores: [`Revisa las líneas (máximo ${MAX_LINEAS}).`] };

  const errores: string[] = [];
  const lineas: LineaValida[] = [];
  lista.data.forEach((l, i) => {
    const concepto = l.concepto.trim();
    // Una línea totalmente vacía se ignora (la última suele estar sin rellenar).
    if (!concepto && !l.precio.trim() && (!l.cantidad.trim() || l.cantidad.trim() === "1")) return;
    const n = `Línea ${i + 1}`;
    const cantidad = leerNumero(l.cantidad);
    const precioCentimos = leerEuros(l.precio);
    const iva = Number(l.iva);
    if (concepto.length < 2) errores.push(`${n}: escribe el concepto.`);
    else if (concepto.length > 300) errores.push(`${n}: el concepto es demasiado largo.`);
    if (cantidad === null || cantidad <= 0 || cantidad > 1_000_000) errores.push(`${n}: la cantidad no es válida.`);
    if (precioCentimos === null || precioCentimos > 100_000_000) errores.push(`${n}: el precio no es válido.`);
    if (!(UNIDADES as readonly string[]).includes(l.unidad)) errores.push(`${n}: elige la unidad.`);
    if (!(TIPOS_IVA as readonly number[]).includes(iva)) errores.push(`${n}: elige el IVA.`);
    if (errores.length === 0) {
      lineas.push({
        concepto,
        unidad: l.unidad,
        cantidad: Math.round(cantidad! * 100) / 100,
        precioCentimos: precioCentimos!,
        ivaPorcentaje: iva as TipoIva,
        guardar: !!l.guardar,
      });
    }
  });
  if (errores.length) return { errores };
  if (lineas.length === 0) return { errores: ["Añade al menos una línea al presupuesto."] };
  return { lineas };
}

const esquemaPresupuesto = z
  .object({
    titulo: z
      .string()
      .min(3, { error: "Describe el trabajo que presupuestas (p. ej. «Reforma de baño»)." })
      .max(200, { error: "El título es demasiado largo." }),
    clienteId: z.string(),
    nuevoClienteNombre: z.string().max(MAX.nombre, { error: "El nombre es demasiado largo." }),
    nuevoClienteTelefono: telefonoOpcional,
    notas: opcional(MAX.texto),
    validoHasta: z.iso
      .date({ error: "Elige hasta qué día es válido el presupuesto." })
      .refine((v) => v <= fechaDentroDe(366), { error: "La validez no puede pasar de un año." }),
  })
  .refine((d) => d.clienteId !== NUEVO || d.nuevoClienteNombre.length >= 2, {
    path: ["nuevoClienteNombre"],
    error: "Escribe el nombre del nuevo cliente.",
  });

// ---------------------------------------------------------------------------
// Crear o modificar
// ---------------------------------------------------------------------------

/** Crea (id vacío) o modifica un presupuesto. Lo pueden hacer el responsable y los técnicos. */
export async function guardarPresupuesto(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  return conValores(formData, await guardar(textoOpcional(formData.get("id")), formData));
}

async function guardar(presupuestoId: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const { empresaId } = usuario;

  const actual = presupuestoId ? await presupuestoAccesible(presupuestoId, usuario) : null;
  if (presupuestoId && !actual) return { mensaje: "Presupuesto no encontrado." };
  if (actual && !esEditable(actual.estado)) {
    return { mensaje: "El cliente ya ha respondido a este presupuesto: no se puede modificar." };
  }

  const datos = esquemaPresupuesto.safeParse({
    titulo: texto(formData.get("titulo")),
    clienteId: texto(formData.get("clienteId")),
    nuevoClienteNombre: texto(formData.get("nuevoClienteNombre")),
    nuevoClienteTelefono: texto(formData.get("nuevoClienteTelefono")),
    notas: texto(formData.get("notas")),
    validoHasta: texto(formData.get("validoHasta")),
  });
  const lectura = leerLineas(texto(formData.get("lineas")));
  const errores: Record<string, string[] | undefined> = datos.success ? {} : z.flattenError(datos.error).fieldErrors;
  if ("errores" in lectura) errores.lineas = lectura.errores;
  if (!datos.success || "errores" in lectura) return { errores };
  const d = datos.data;
  const { lineas } = lectura;

  // --- Trabajo y cliente -------------------------------------------------------
  // Si el presupuesto es de un trabajo, el cliente es el del trabajo.
  let trabajoId: string | null = actual?.trabajoId ?? null;
  let clienteId: string;
  let nuevoCliente: typeof clientes.$inferInsert | null = null;
  const idTrabajo = actual ? null : textoOpcional(formData.get("trabajoId"));
  if (idTrabajo) {
    const trabajo = await trabajoAccesible(idTrabajo, usuario);
    if (!trabajo) return { mensaje: "Trabajo no encontrado." };
    const [t] = await db.select({ clienteId: trabajos.clienteId }).from(trabajos).where(eq(trabajos.id, trabajo.id));
    trabajoId = trabajo.id;
    clienteId = t.clienteId;
  } else if (actual?.trabajoId) {
    clienteId = actual.clienteId;
  } else if (d.clienteId === NUEVO) {
    clienteId = randomUUID();
    nuevoCliente = {
      id: clienteId,
      empresaId,
      nombre: d.nuevoClienteNombre,
      telefono: d.nuevoClienteTelefono,
    };
  } else {
    const cliente = await clienteDeEmpresa(d.clienteId, empresaId);
    if (!cliente) return { errores: { clienteId: ["Elige un cliente o crea uno nuevo."] } };
    clienteId = cliente.id;
  }

  const totales = calcularTotales(lineas);
  const valores = {
    titulo: d.titulo,
    notas: d.notas,
    clienteId,
    trabajoId,
    validoHasta: d.validoHasta,
    baseCentimos: totales.baseCentimos,
    ivaCentimos: totales.ivaCentimos,
    totalCentimos: totales.totalCentimos,
  };

  const filasLineas = (id: string) =>
    lineas.map((l, orden) => ({
      empresaId,
      presupuestoId: id,
      orden,
      concepto: l.concepto,
      unidad: l.unidad,
      cantidad: l.cantidad,
      precioCentimos: l.precioCentimos,
      ivaPorcentaje: l.ivaPorcentaje,
    }));

  // Líneas marcadas "guardar en mi lista de precios" (solo el responsable gestiona la lista).
  const nuevosConceptos = esPropietario(usuario) ? await conceptosNuevos(empresaId, lineas) : [];
  // Inserciones previas (cliente nuevo, conceptos nuevos); se construyen en cada intento.
  const previas = () => [
    ...(nuevoCliente ? [db.insert(clientes).values(nuevoCliente)] : []),
    ...(nuevosConceptos.length ? [db.insert(conceptos).values(nuevosConceptos)] : []),
  ];

  let id: string;
  if (actual) {
    id = actual.id;
    await enLote([
      ...previas(),
      db
        .update(presupuestos)
        .set(valores)
        .where(and(eq(presupuestos.id, id), eq(presupuestos.empresaId, empresaId))),
      db.delete(lineasPresupuesto).where(eq(lineasPresupuesto.presupuestoId, id)),
      db.insert(lineasPresupuesto).values(filasLineas(id)),
    ]);
  } else {
    const anio = Number(hoyMadrid().slice(0, 4));
    // Numeración correlativa por empresa y año; si dos se crean a la vez y chocan, se reintenta.
    for (let intento = 1; ; intento++) {
      id = randomUUID();
      try {
        await enLote([
          ...previas(),
          db.insert(presupuestos).values({
            ...valores,
            id,
            empresaId,
            anio,
            creadoPor: usuario.id,
            numero: sql`(select coalesce(max(${presupuestos.numero}), 0) + 1 from ${presupuestos} where ${presupuestos.empresaId} = ${empresaId} and ${presupuestos.anio} = ${anio})`,
          }),
          db.insert(lineasPresupuesto).values(filasLineas(id)),
        ]);
        break;
      } catch (error) {
        // El lote es una transacción: si falla, no se ha guardado nada y se puede repetir entero.
        if (esDuplicado(error) && intento < 3) continue;
        throw error;
      }
    }
  }

  revalidatePath("/panel", "layout");
  redirect(`/panel/presupuestos/${id}`);
}

/** Conceptos marcados para guardar que aún no están en la lista (mismo nombre, sin distinguir mayúsculas). */
async function conceptosNuevos(empresaId: string, lineas: LineaValida[]) {
  const marcadas = lineas.filter((l) => l.guardar);
  if (marcadas.length === 0) return [];
  const existentes = await db
    .select({ nombre: conceptos.nombre })
    .from(conceptos)
    .where(eq(conceptos.empresaId, empresaId));
  const vistos = new Set(existentes.map((c) => c.nombre.toLocaleLowerCase("es")));
  const nuevos: (typeof conceptos.$inferInsert)[] = [];
  for (const l of marcadas) {
    const clave = l.concepto.toLocaleLowerCase("es");
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    nuevos.push({
      empresaId,
      nombre: l.concepto,
      unidad: l.unidad,
      precioCentimos: l.precioCentimos,
      ivaPorcentaje: l.ivaPorcentaje,
    });
  }
  return nuevos;
}

// ---------------------------------------------------------------------------
// Enviar al cliente (genera el enlace y el mensaje de WhatsApp)
// ---------------------------------------------------------------------------

export type EstadoEnviarPresupuesto =
  | (NonNullable<EstadoFormulario> & {
      enlace?: string;
      /** Token del enlace: se reenvía para mandarlo también por email sin invalidarlo. */
      token?: string;
      whatsapp?: string;
      /** Para abrir el correo del propio autónomo si el envío automático no está configurado. */
      asunto?: string;
      texto?: string;
    })
  | undefined;

export async function enviarPresupuesto(
  _: EstadoEnviarPresupuesto,
  formData: FormData,
): Promise<EstadoEnviarPresupuesto> {
  const usuario = await exigirUsuarioEmpresa();
  const p = await presupuestoAccesible(texto(formData.get("presupuestoId")), usuario);
  if (!p) return { mensaje: "Presupuesto no encontrado." };
  if (!esEditable(p.estado)) return { mensaje: "El cliente ya ha respondido a este presupuesto." };
  if (p.validoHasta < hoyMadrid()) {
    return { mensaje: "La fecha de validez ya ha pasado. Edita el presupuesto y pon una fecha nueva antes de enviarlo." };
  }

  // Cada envío genera un enlace nuevo y el anterior deja de valer (solo guardamos el hash).
  const token = randomBytes(24).toString("base64url");
  const [actualizado] = await db
    .update(presupuestos)
    .set({ tokenHash: hashToken(token), estado: "enviado", enviadoEn: sql`now()` })
    .where(and(eq(presupuestos.id, p.id), inArray(presupuestos.estado, ["borrador", "enviado"])))
    .returning({ totalCentimos: presupuestos.totalCentimos });
  if (!actualizado) return { mensaje: "El cliente ya ha respondido a este presupuesto." };

  const [datos] = await db
    .select({ empresa: empresas.nombre, cliente: clientes.nombre, telefono: clientes.telefono })
    .from(presupuestos)
    .innerJoin(empresas, eq(empresas.id, presupuestos.empresaId))
    .innerJoin(clientes, eq(clientes.id, presupuestos.clienteId))
    .where(eq(presupuestos.id, p.id));

  const enlace = `${await origenPublico()}/presupuesto/${token}`;
  const mensaje =
    `Hola ${datos.cliente.split(" ")[0]}, te enviamos el presupuesto ${verNumeroPresupuesto(p.anio, p.numero)} ` +
    `de ${datos.empresa} («${p.titulo}») por ${verEuros(actualizado.totalCentimos)} IVA incluido. ` +
    `Puedes verlo y aceptarlo desde aquí: ${enlace}`;
  const whatsapp = `https://wa.me/${telefonoWhatsApp(datos.telefono) ?? ""}?text=${encodeURIComponent(mensaje)}`;
  const correo = correoPresupuesto(await datosCorreo(p.id, enlace, usuario.nombre));

  refresh();
  return { ok: true, enlace, token, whatsapp, asunto: correo.asunto, texto: correo.texto };
}

/** Datos para el correo del presupuesto. */
async function datosCorreo(presupuestoId: string, enlace: string, remitente: string): Promise<DatosCorreoPresupuesto> {
  const [d] = await db
    .select({
      anio: presupuestos.anio,
      numero: presupuestos.numero,
      titulo: presupuestos.titulo,
      totalCentimos: presupuestos.totalCentimos,
      validoHasta: presupuestos.validoHasta,
      cliente: clientes.nombre,
      empresa: empresas.nombre,
      telefono: empresas.telefono,
      email: empresas.email,
      direccion: empresas.direccion,
      codigoPostal: empresas.codigoPostal,
      localidad: empresas.localidad,
    })
    .from(presupuestos)
    .innerJoin(empresas, eq(empresas.id, presupuestos.empresaId))
    .innerJoin(clientes, eq(clientes.id, presupuestos.clienteId))
    .where(eq(presupuestos.id, presupuestoId));
  const lugar = [d.codigoPostal, d.localidad].filter(Boolean).join(" ");
  return {
    cliente: d.cliente,
    empresa: {
      nombre: d.empresa,
      telefono: d.telefono,
      email: d.email,
      direccion: [d.direccion, lugar].filter(Boolean).join(", ") || null,
    },
    referencia: verNumeroPresupuesto(d.anio, d.numero),
    titulo: d.titulo,
    total: verEuros(d.totalCentimos),
    validoHasta: verFechaCorta(d.validoHasta),
    enlace,
    remitente,
  };
}

// ---------------------------------------------------------------------------
// Enviar por email (con el PDF adjunto), usando el enlace ya generado
// ---------------------------------------------------------------------------

export async function enviarPresupuestoPorCorreo(
  _: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const resultado = await porCorreo(formData);
  return resultado?.ok ? resultado : conValores(formData, resultado);
}

async function porCorreo(formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  if (!correoConfigurado()) return { mensaje: "El envío de correos no está configurado." };
  const p = await presupuestoAccesible(texto(formData.get("presupuestoId")), usuario);
  if (!p) return { mensaje: "Presupuesto no encontrado." };

  const email = emailObligatorio("Escribe el email del cliente.").safeParse(texto(formData.get("email")));
  if (!email.success) return { errores: { email: email.error.issues.map((i) => i.message) } };

  // El token tiene que ser el del enlace vigente: así el email lleva el mismo enlace que el WhatsApp.
  const token = texto(formData.get("token"));
  const [vigente] = await db
    .select({ id: presupuestos.id, clienteId: presupuestos.clienteId, trabajoId: presupuestos.trabajoId })
    .from(presupuestos)
    .where(
      and(
        eq(presupuestos.id, p.id),
        eq(presupuestos.empresaId, usuario.empresaId),
        eq(presupuestos.tokenHash, hashToken(token)),
        eq(presupuestos.estado, "enviado"),
      ),
    );
  if (!vigente) return { mensaje: "Este enlace ya no es el vigente. Recarga la página y vuelve a enviarlo." };

  const [empresa] = await db
    .select({ email: empresas.email })
    .from(empresas)
    .where(eq(empresas.id, usuario.empresaId));
  const generado = await pdfPresupuesto(p.id);
  if (!generado) return { mensaje: "Presupuesto no encontrado." };

  const enlace = `${await origenPublico()}/presupuesto/${token}`;
  const datos = await datosCorreo(p.id, enlace, usuario.nombre);
  const correo = correoPresupuesto(datos);
  const envio = await enviarCorreo({
    para: email.data,
    asunto: correo.asunto,
    html: correo.html,
    texto: correo.texto,
    nombreRemitente: datos.empresa.nombre,
    // Las respuestas del cliente van a la empresa (o, si no tiene email, a quien lo envía).
    responderA: empresa?.email ?? usuario.email,
    adjuntos: [{ nombre: `presupuesto-${generado.ref}.pdf`, contenido: generado.pdf }],
  });
  if (!envio.ok) return { mensaje: envio.error };

  // Si el cliente no tenía email, se le guarda para la próxima vez.
  await enLote([
    db
      .update(clientes)
      .set({ email: email.data })
      .where(and(eq(clientes.id, vigente.clienteId), eq(clientes.empresaId, usuario.empresaId), isNull(clientes.email))),
    ...(vigente.trabajoId
      ? [
          db.insert(eventosTrabajo).values({
            empresaId: usuario.empresaId,
            trabajoId: vigente.trabajoId,
            usuarioId: usuario.id,
            nota: `Presupuesto ${generado.ref} enviado por email a ${email.data}.`,
          }),
        ]
      : []),
  ]);

  refresh();
  return { ok: true, mensaje: `Enviado a ${email.data}.` };
}

// ---------------------------------------------------------------------------
// Marcar a mano (el cliente respondió por teléfono o en persona)
// ---------------------------------------------------------------------------

export async function marcarPresupuesto(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const p = await presupuestoAccesible(texto(formData.get("presupuestoId")), usuario);
  if (!p) return { mensaje: "Presupuesto no encontrado." };
  if (!esEditable(p.estado)) return { mensaje: "Este presupuesto ya tiene respuesta." };

  if (formData.get("decision") === "aceptar") {
    const ok = await aceptarPresupuesto({
      presupuestoId: p.id,
      empresaId: usuario.empresaId,
      usuarioId: usuario.id,
      desde: ["borrador", "enviado"],
      aceptadoPor: textoOpcional(formData.get("aceptadoPor"))?.slice(0, MAX.nombre) ?? null,
      firmaUrl: null,
    });
    if (!ok) return { mensaje: "Este presupuesto ya tiene respuesta." };
  } else {
    await rechazar(p.id, usuario.empresaId, usuario.id, ["borrador", "enviado"], textoOpcional(formData.get("motivo")));
  }

  revalidatePath("/panel", "layout");
  refresh();
  return { ok: true };
}

async function rechazar(
  presupuestoId: string,
  empresaId: string,
  usuarioId: string | null,
  desde: ("borrador" | "enviado")[],
  motivo: string | null,
) {
  const [p] = await db
    .update(presupuestos)
    .set({ estado: "rechazado", respondidoEn: sql`now()`, motivoRechazo: motivo?.slice(0, 1000) ?? null })
    .where(
      and(eq(presupuestos.id, presupuestoId), eq(presupuestos.empresaId, empresaId), inArray(presupuestos.estado, desde)),
    )
    .returning({ anio: presupuestos.anio, numero: presupuestos.numero, trabajoId: presupuestos.trabajoId });
  if (!p) return false;
  if (p.trabajoId) {
    await db.insert(eventosTrabajo).values({
      empresaId,
      trabajoId: p.trabajoId,
      usuarioId,
      nota: `Presupuesto ${verNumeroPresupuesto(p.anio, p.numero)} rechazado${motivo ? `: «${motivo}»` : "."}`,
    });
  }
  return true;
}

/** Borra un presupuesto que el cliente no ha aceptado. */
export async function borrarPresupuesto(id: string): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const p = await presupuestoAccesible(id, usuario);
  if (!p) return { mensaje: "Presupuesto no encontrado." };
  if (p.estado === "aceptado") return { mensaje: "Un presupuesto aceptado no se puede borrar." };
  await db.delete(presupuestos).where(and(eq(presupuestos.id, p.id), eq(presupuestos.empresaId, usuario.empresaId)));
  revalidatePath("/panel", "layout");
  redirect("/panel/presupuestos");
}

// ---------------------------------------------------------------------------
// Respuesta del cliente (sin registro, desde su enlace)
// ---------------------------------------------------------------------------

export async function responderPresupuesto(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const token = texto(formData.get("token"));
  const decision = texto(formData.get("decision"));

  const [p] = await db
    .select({ id: presupuestos.id, empresaId: presupuestos.empresaId })
    .from(presupuestos)
    .innerJoin(empresas, eq(empresas.id, presupuestos.empresaId))
    .where(
      and(
        eq(presupuestos.tokenHash, hashToken(token)),
        eq(presupuestos.estado, "enviado"),
        gte(presupuestos.validoHasta, hoyMadrid()),
        eq(empresas.activa, true),
      ),
    );
  if (!p) return { mensaje: "Este presupuesto ya no se puede responder: ya tiene respuesta, ha caducado o se ha enviado uno nuevo." };

  if (decision === "rechazar") {
    await rechazar(p.id, p.empresaId, null, ["enviado"], textoOpcional(formData.get("motivo")));
    revalidatePath("/panel", "layout");
    return { ok: true, mensaje: "rechazado" };
  }

  const nombre = textoOpcional(formData.get("nombre"));
  const firma = leerFirma(texto(formData.get("firma") ?? ""));
  const errores: Record<string, string[]> = {};
  if (!nombre || nombre.length < 2) errores.nombre = ["Escribe tu nombre."];
  else if (nombre.length > MAX.nombre) errores.nombre = ["El nombre es demasiado largo."];
  if (!firma) errores.firma = ["Firma dentro del recuadro para aceptar."];
  if (Object.keys(errores).length) return { errores, valores: { nombre: nombre ?? "" } };

  let firmaUrl: string;
  try {
    firmaUrl = await guardarArchivo(
      `empresas/${p.empresaId}/presupuestos/${p.id}/firma-${randomUUID()}.png`,
      firma!,
      "image/png",
    );
  } catch (error) {
    console.error("No se pudo guardar la firma del presupuesto", error);
    return { mensaje: "No se ha podido guardar la firma. Inténtalo de nuevo en unos minutos." };
  }

  const ok = await aceptarPresupuesto({
    presupuestoId: p.id,
    empresaId: p.empresaId,
    usuarioId: null,
    desde: ["enviado"],
    aceptadoPor: nombre,
    firmaUrl,
  });
  if (!ok) {
    await borrarArchivo(firmaUrl);
    return { mensaje: "Este presupuesto ya tiene respuesta." };
  }

  revalidatePath("/panel", "layout");
  return { ok: true, mensaje: "aceptado" };
}
