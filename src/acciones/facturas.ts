"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { ajustesFacturacion, empresas, facturas, pagosSuscripcion } from "@/db/schema";
import { correoConfigurado, enviarCorreo } from "@/lib/correo";
import { correoFactura } from "@/lib/correo-factura";
import { ajustesDeFacturacion } from "@/lib/consultas-suscripcion";
import { exigirSuperadmin } from "@/lib/dal";
import { esDuplicado } from "@/lib/errores";
import { desglosarIva, nombreDocumento, unirDireccion, verNumeroDocumento, type TipoDocumento } from "@/lib/facturas";
import { conValores, texto, type EstadoFormulario } from "@/lib/formularios";
import { hoyMadrid, TIPOS_IVA, verEuros } from "@/lib/importes";
import { generarPdfFactura } from "@/lib/pdf-factura";
import {
  campos,
  codigoPostalOpcional,
  emailObligatorio,
  emailOpcional,
  erroresDe,
  MAX,
  nifValido,
  normalizarNif,
  obligatorio,
  opcional,
  telefonoOpcional,
} from "@/lib/validaciones";

const uuidValido = (id: string) => z.uuid().safeParse(id).success;

const nifObligatorio = z
  .string()
  .transform(normalizarNif)
  .refine((v) => nifValido(v), { error: "El NIF/CIF no es válido. Revisa la letra o la última cifra." });

/** IBAN con su dígito de control (mod 97). Se guarda sin espacios y en mayúsculas. */
function ibanValido(iban: string) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const reordenado = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let resto = 0;
  for (const cifra of reordenado) resto = (resto * 10 + Number(cifra)) % 97;
  return resto === 1;
}

// ---------------------------------------------------------------------------
// Tus datos fiscales y de pago
// ---------------------------------------------------------------------------

const esquemaAjustes = z.object({
  nombre: obligatorio("Escribe tu nombre completo o razón social."),
  nif: nifObligatorio,
  direccion: opcional(MAX.direccion),
  codigoPostal: codigoPostalOpcional,
  localidad: opcional(MAX.localidad),
  provincia: opcional(MAX.localidad),
  email: emailOpcional,
  telefono: telefonoOpcional,
  iban: z
    .string()
    .transform((v) => v.replace(/\s+/g, "").toUpperCase())
    .refine((v) => v === "" || ibanValido(v), { error: "El IBAN no es válido. Revisa que esté completo." })
    .transform((v) => (v === "" ? null : v)),
  bizum: telefonoOpcional,
  instruccionesPago: opcional(MAX.nota),
  ivaPorcentaje: z.coerce.number().refine((v) => (TIPOS_IVA as readonly number[]).includes(v), { error: "Elige el IVA." }),
  emiteFacturas: z.string().transform((v) => v === "on"),
});
const CAMPOS_AJUSTES = Object.keys(esquemaAjustes.shape) as (keyof typeof esquemaAjustes.shape)[];

export async function guardarAjustes(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  const datos = esquemaAjustes.safeParse(campos(formData, CAMPOS_AJUSTES));
  if (!datos.success) return conValores(formData, { errores: erroresDe(datos.error) });

  await db
    .insert(ajustesFacturacion)
    .values({ id: 1, ...datos.data })
    .onConflictDoUpdate({ target: ajustesFacturacion.id, set: datos.data });

  revalidatePath("/admin", "layout");
  revalidatePath("/panel", "layout");
  return { ok: true, mensaje: "Datos guardados." };
}

// ---------------------------------------------------------------------------
// Emitir la factura de un pago
// ---------------------------------------------------------------------------

const esquemaFactura = z.object({
  nombre: obligatorio("Escribe el nombre o la razón social del cliente."),
  nif: nifObligatorio,
  direccion: obligatorio("Escribe la dirección del cliente (la pide la factura).", MAX.direccion * 2, 5),
  concepto: obligatorio("Escribe el concepto.", MAX.titulo, 5),
});

/** En un recibo, el NIF y la dirección del cliente son opcionales. */
const esquemaRecibo = z.object({
  nombre: obligatorio("Escribe el nombre del cliente."),
  nif: z
    .string()
    .transform(normalizarNif)
    .refine((v) => v === "" || nifValido(v), { error: "El NIF/CIF no es válido. Revisa la letra o la última cifra." })
    .transform((v) => (v === "" ? null : v)),
  direccion: opcional(MAX.direccion * 2),
  concepto: obligatorio("Escribe el concepto.", MAX.titulo, 5),
});

export async function emitirFactura(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  const pagoId = texto(formData.get("pagoId"));
  if (!uuidValido(pagoId)) return { mensaje: "Pago no válido." };

  const ajustes = await ajustesDeFacturacion();
  if (!ajustes) return { mensaje: "Antes de hacer facturas o recibos, rellena tus datos en «Mis datos de facturación»." };
  const tipo: TipoDocumento = ajustes.emiteFacturas ? "factura" : "recibo";

  const datos = (tipo === "factura" ? esquemaFactura : esquemaRecibo).safeParse(campos(formData, ["nombre", "nif", "direccion", "concepto"]));
  if (!datos.success) return conValores(formData, { errores: erroresDe(datos.error) });
  const d = datos.data;

  const [pago] = await db
    .select({
      empresaId: pagosSuscripcion.empresaId,
      importeCentimos: pagosSuscripcion.importeCentimos,
      fecha: pagosSuscripcion.fecha,
      confirmado: pagosSuscripcion.confirmado,
      emailEmpresa: empresas.email,
    })
    .from(pagosSuscripcion)
    .innerJoin(empresas, eq(empresas.id, pagosSuscripcion.empresaId))
    .where(eq(pagosSuscripcion.id, pagoId));
  if (!pago) return { mensaje: "Pago no encontrado." };
  if (!pago.confirmado) return { mensaje: "Confirma primero que el pago te ha llegado." };

  const hoy = hoyMadrid();
  const anio = Number(hoy.slice(0, 4));
  // Sin alta no se cobra IVA: el recibo es por el total.
  const iva = tipo === "factura" ? ajustes.ivaPorcentaje : 0;
  const importes = desglosarIva(pago.importeCentimos, iva);
  const valores = {
    empresaId: pago.empresaId,
    pagoId,
    tipo,
    anio,
    // Siguiente número del año para ese tipo. Si dos chocan, el índice único lo impide y se reintenta.
    numero: sql<number>`(select coalesce(max(${facturas.numero}), 0) + 1 from ${facturas} where ${facturas.anio} = ${anio} and ${facturas.tipo} = ${tipo})`,
    fecha: hoy,
    fechaOperacion: pago.fecha,
    emisor: {
      nombre: ajustes.nombre,
      nif: ajustes.nif,
      direccion: unirDireccion(ajustes.direccion, ajustes.codigoPostal, ajustes.localidad, ajustes.provincia),
      email: ajustes.email,
      telefono: ajustes.telefono,
    },
    receptor: { nombre: d.nombre, nif: d.nif, direccion: d.direccion, email: pago.emailEmpresa },
    concepto: d.concepto,
    ivaPorcentaje: iva,
    ...importes,
  };

  let creada: { anio: number; numero: number } | undefined;
  for (let intento = 0; intento < 3 && !creada; intento++) {
    try {
      [creada] = await db.insert(facturas).values(valores).returning({ anio: facturas.anio, numero: facturas.numero });
    } catch (error) {
      if (!esDuplicado(error)) throw error;
      const [yaTiene] = await db.select({ id: facturas.id }).from(facturas).where(eq(facturas.pagoId, pagoId));
      if (yaTiene) return { mensaje: "Este pago ya tiene factura o recibo." };
    }
  }
  if (!creada) return { mensaje: "No se ha podido numerar el documento. Inténtalo de nuevo." };

  revalidatePath(`/admin/empresas/${pago.empresaId}`);
  revalidatePath("/panel", "layout");
  return { ok: true, mensaje: `${nombreDocumento[tipo]} ${verNumeroDocumento(tipo, creada.anio, creada.numero)} creado.` };
}

// ---------------------------------------------------------------------------
// Enviar la factura por correo
// ---------------------------------------------------------------------------

export async function enviarFactura(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  const facturaId = texto(formData.get("facturaId"));
  if (!uuidValido(facturaId)) return { mensaje: "Factura no válida." };

  const para = emailObligatorio("Escribe el email al que enviarla.").safeParse(texto(formData.get("para")));
  if (!para.success) return conValores(formData, { errores: { para: [para.error.issues[0]?.message ?? "Escribe un email válido."] } });

  if (!correoConfigurado()) {
    return { mensaje: "El envío de correos no está configurado (faltan RESEND_API_KEY y CORREO_REMITENTE). Descarga el PDF y envíalo desde tu correo." };
  }

  const [f] = await db.select().from(facturas).where(eq(facturas.id, facturaId));
  if (!f) return { mensaje: "Factura no encontrada." };
  const [empresa] = await db.select({ nombre: empresas.nombre }).from(empresas).where(eq(empresas.id, f.empresaId));

  const referencia = verNumeroDocumento(f.tipo, f.anio, f.numero);
  const correo = correoFactura({
    tipo: f.tipo,
    empresa: empresa?.nombre ?? f.receptor.nombre,
    referencia,
    total: verEuros(f.totalCentimos),
    concepto: f.concepto,
    emisor: f.emisor.nombre,
  });
  const resultado = await enviarCorreo({
    para: para.data,
    asunto: correo.asunto,
    html: correo.html,
    texto: correo.texto,
    nombreRemitente: "Plumiks",
    responderA: f.emisor.email,
    adjuntos: [{ nombre: `${f.tipo}-${referencia}.pdf`, contenido: await generarPdfFactura(f) }],
  });
  if (!resultado.ok) return { mensaje: resultado.error };

  await db
    .update(facturas)
    .set({ enviadaEn: new Date(), enviadaA: para.data })
    .where(eq(facturas.id, facturaId));
  revalidatePath(`/admin/empresas/${f.empresaId}`);
  return { ok: true, mensaje: `${nombreDocumento[f.tipo]} enviado a ${para.data}.` };
}

/** Apunta que lo has mandado tú (por WhatsApp o desde tu correo). */
export async function marcarEnviada(facturaId: string, via: string): Promise<EstadoFormulario> {
  await exigirSuperadmin();
  if (!uuidValido(facturaId)) return { mensaje: "Documento no válido." };
  const [f] = await db
    .update(facturas)
    .set({ enviadaEn: new Date(), enviadaA: via.slice(0, MAX.email) })
    .where(eq(facturas.id, facturaId))
    .returning({ empresaId: facturas.empresaId });
  if (f) revalidatePath(`/admin/empresas/${f.empresaId}`);
  return undefined;
}
