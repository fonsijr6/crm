/**
 * PDF de una factura de la suscripción (A4), con los datos que exige una factura
 * completa: número, fechas, datos fiscales de ambas partes, concepto, base, IVA y total.
 */
import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { facturas, type DatosFiscales } from "@/db/schema";
import { ANCHO, CONTENIDO, Documento, envolver, GRIS, limpiar, LINEA, MARGEN, NEGRO } from "./pdf";
import { verEuros, verFechaCorta } from "./importes";
import { AVISO_RECIBO, nombreDocumento, verNumeroDocumento } from "./facturas";

type Factura = typeof facturas.$inferSelect;

export async function generarPdfFactura(f: Factura): Promise<Uint8Array> {
  const esRecibo = f.tipo === "recibo";
  const nombre = nombreDocumento[f.tipo];
  const referencia = verNumeroDocumento(f.tipo, f.anio, f.numero);
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpiar(`${nombre} ${referencia} - ${f.emisor.nombre}`));
  pdf.setAuthor(limpiar(f.emisor.nombre));
  pdf.setCreator("Plumiks");
  const doc = new Documento(pdf, await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold));

  const derecha = (texto: string, x: number, tamano = 10, negrita = false) => {
    const fuente = negrita ? doc.negrita : doc.normal;
    const t = limpiar(texto);
    doc.pagina.drawText(t, { x: x - fuente.widthOfTextAtSize(t, tamano), y: doc.y, size: tamano, font: fuente, color: NEGRO });
  };

  // --- Cabecera: quien emite ------------------------------------------------------------
  doc.linea(f.emisor.nombre, { tamano: 18, fuente: doc.negrita });
  const datosEmisor = [f.emisor.nif && `${esRecibo ? "DNI/NIF" : "NIF"} ${f.emisor.nif}`, f.emisor.direccion, f.emisor.telefono, f.emisor.email].filter(Boolean).join(" · ");
  for (const l of envolver(datosEmisor, doc.normal, 9, CONTENIDO)) doc.linea(l, { tamano: 9, color: GRIS });

  doc.y -= 10;
  doc.linea(esRecibo ? "RECIBO DE PAGO" : "FACTURA", { tamano: 11, fuente: doc.negrita, color: GRIS });
  doc.linea(referencia, { tamano: 16, fuente: doc.negrita });
  doc.linea(
    esRecibo
      ? `Fecha: ${verFechaCorta(f.fecha)}` + (f.fechaOperacion && f.fechaOperacion !== f.fecha ? ` · Pagado el ${verFechaCorta(f.fechaOperacion)}` : "")
      : `Fecha de expedición: ${verFechaCorta(f.fecha)}` +
        (f.fechaOperacion && f.fechaOperacion !== f.fecha ? ` · Fecha de la operación: ${verFechaCorta(f.fechaOperacion)}` : ""),
    { tamano: 9.5, color: GRIS },
  );

  const cliente = (r: DatosFiscales) => {
    doc.titulo(esRecibo ? "Recibido de" : "Cliente");
    doc.dato("Nombre o razón social", r.nombre);
    doc.dato("NIF", r.nif);
    doc.dato("Dirección", r.direccion);
  };
  cliente(f.receptor);

  // --- Concepto ------------------------------------------------------------------------------
  doc.titulo("Detalle");
  const xImporte = ANCHO - MARGEN;
  doc.y -= 11;
  doc.pagina.drawText("CONCEPTO", { x: MARGEN, y: doc.y, size: 8, font: doc.negrita, color: GRIS });
  derecha("IMPORTE", xImporte, 8, true);
  doc.y -= 6;
  doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: xImporte, y: doc.y }, thickness: 0.5, color: LINEA });
  const lineas = envolver(f.concepto, doc.normal, 10, CONTENIDO - 110);
  doc.y -= 15;
  lineas.forEach((t, i) => doc.pagina.drawText(t, { x: MARGEN, y: doc.y - i * 12.5, size: 10, font: doc.normal, color: NEGRO }));
  derecha(verEuros(esRecibo ? f.totalCentimos : f.baseCentimos), xImporte, 10, true);
  doc.y -= (lineas.length - 1) * 12.5 + 8;
  doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: xImporte, y: doc.y }, thickness: 0.3, color: LINEA });

  // --- Totales -------------------------------------------------------------------------------
  const filaTotal = (etiqueta: string, valor: string, grande = false) => {
    doc.y -= grande ? 22 : 15;
    const fuente = grande ? doc.negrita : doc.normal;
    const tam = grande ? 11 : 9.5;
    const t = limpiar(etiqueta);
    doc.pagina.drawText(t, { x: xImporte - 120 - fuente.widthOfTextAtSize(t, tam), y: doc.y, size: tam, font: fuente, color: grande ? NEGRO : GRIS });
    derecha(valor, xImporte, grande ? 13 : 9.5, grande);
  };
  doc.y -= 4;
  if (!esRecibo) {
    filaTotal("Base imponible", verEuros(f.baseCentimos));
    filaTotal(f.ivaPorcentaje === 0 ? "IVA (exento)" : `IVA ${f.ivaPorcentaje} %`, verEuros(f.cuotaIvaCentimos));
  }
  filaTotal(esRecibo ? "TOTAL PAGADO" : "TOTAL", verEuros(f.totalCentimos), true);

  doc.y -= 24;
  doc.parrafo(esRecibo ? `Recibido. ${AVISO_RECIBO}` : "Factura pagada.", 9);

  // --- Pie -----------------------------------------------------------------------------------
  const paginas = pdf.getPages();
  paginas.forEach((p, i) => {
    const texto = limpiar(`${f.emisor.nombre} · ${nombre} ${referencia} · Página ${i + 1} de ${paginas.length}`);
    p.drawText(texto, { x: MARGEN, y: MARGEN - 20, size: 8, font: doc.normal, color: GRIS });
  });

  return pdf.save();
}

/** Respuesta HTTP con el PDF de la factura (o 404). `empresaId`: si viene, la factura tiene que ser de esa empresa. */
export async function responderPdfFactura(facturaId: string, empresaId?: string): Promise<Response> {
  const [f] = await db.select().from(facturas).where(eq(facturas.id, facturaId));
  if (!f || (empresaId && f.empresaId !== empresaId)) return new Response("No encontrada", { status: 404 });
  const pdf = await generarPdfFactura(f);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${f.tipo}-${verNumeroDocumento(f.tipo, f.anio, f.numero)}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
