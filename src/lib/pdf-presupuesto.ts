/**
 * PDF de un presupuesto (A4). Delante va el negocio (sus datos, su nombre);
 * Plumiks solo aparece discreto en el pie.
 */
import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { ANCHO, CONTENIDO, Documento, envolver, GRIS, incrustar, limpiar, LINEA, MARGEN, NEGRO } from "./pdf";
import { calcularTotales, importeLinea, verCantidad, verEuros, verUnidad } from "./importes";

export type DatosPdfPresupuesto = {
  referencia: string;
  titulo: string;
  fecha: string;
  validoHasta: string;
  empresa: {
    nombre: string;
    nif: string | null;
    direccion: string | null;
    telefono: string | null;
    email: string | null;
  };
  cliente: {
    nombre: string;
    nif: string | null;
    direccion: string | null;
    telefono: string | null;
    email: string | null;
  };
  lineas: { concepto: string; unidad: string; cantidad: number; precioCentimos: number; ivaPorcentaje: number }[];
  notas: string | null;
  aceptacion: { por: string | null; fecha: string; firma: Uint8Array | null } | null;
};

// Columnas de la tabla (x de inicio y ancho). Todas, salvo el concepto, alineadas a la derecha.
const COL = {
  concepto: { x: MARGEN, w: 220 },
  cantidad: { x: MARGEN + 220, w: 70 },
  precio: { x: MARGEN + 290, w: 75 },
  iva: { x: MARGEN + 365, w: 40 },
  importe: { x: MARGEN + 405, w: CONTENIDO - 405 },
};

export async function generarPdfPresupuesto(d: DatosPdfPresupuesto): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpiar(`Presupuesto ${d.referencia} - ${d.empresa.nombre}`));
  pdf.setAuthor(limpiar(d.empresa.nombre));
  pdf.setCreator("Plumiks");
  const doc = new Documento(pdf, await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold));

  /** Texto alineado a la derecha dentro de una columna, en la línea actual (doc.y). */
  const derecha = (texto: string, col: { x: number; w: number }, tamano = 9.5, negrita = false) => {
    const fuente = negrita ? doc.negrita : doc.normal;
    const t = limpiar(texto);
    doc.pagina.drawText(t, { x: col.x + col.w - fuente.widthOfTextAtSize(t, tamano), y: doc.y, size: tamano, font: fuente, color: NEGRO });
  };

  // --- Cabecera: el negocio ------------------------------------------------------------
  doc.linea(d.empresa.nombre, { tamano: 18, fuente: doc.negrita });
  const datosEmpresa = [d.empresa.nif && `NIF ${d.empresa.nif}`, d.empresa.direccion, d.empresa.telefono, d.empresa.email]
    .filter(Boolean)
    .join(" · ");
  if (datosEmpresa) for (const l of envolver(datosEmpresa, doc.normal, 9, CONTENIDO)) doc.linea(l, { tamano: 9, color: GRIS });

  doc.y -= 10;
  doc.linea("PRESUPUESTO", { tamano: 11, fuente: doc.negrita, color: GRIS });
  doc.linea(d.referencia, { tamano: 16, fuente: doc.negrita });
  doc.linea(`Fecha: ${d.fecha} · Válido hasta: ${d.validoHasta}`, { tamano: 9.5, color: GRIS });

  doc.titulo("Cliente");
  doc.dato("Nombre", d.cliente.nombre);
  doc.dato("NIF", d.cliente.nif);
  doc.dato("Dirección", d.cliente.direccion);
  doc.dato("Teléfono", d.cliente.telefono);
  doc.dato("Email", d.cliente.email);

  doc.titulo(d.titulo);

  // --- Tabla de conceptos ------------------------------------------------------------------
  const cabeceraTabla = () => {
    doc.asegurar(30);
    doc.y -= 11;
    const opciones = { y: doc.y, size: 8, font: doc.negrita, color: GRIS };
    doc.pagina.drawText("CONCEPTO", { ...opciones, x: COL.concepto.x });
    for (const [col, texto] of [
      [COL.cantidad, "CANTIDAD"],
      [COL.precio, "PRECIO"],
      [COL.iva, "IVA"],
      [COL.importe, "IMPORTE"],
    ] as const) {
      doc.pagina.drawText(texto, { ...opciones, x: col.x + col.w - doc.negrita.widthOfTextAtSize(texto, 8) });
    }
    doc.y -= 6;
    doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: ANCHO - MARGEN, y: doc.y }, thickness: 0.5, color: LINEA });
  };
  cabeceraTabla();

  for (const l of d.lineas) {
    const lineasConcepto = envolver(l.concepto, doc.normal, 9.5, COL.concepto.w - 10);
    const alto = lineasConcepto.length * 12 + 8;
    const paginaAntes = doc.pagina;
    doc.asegurar(alto);
    if (doc.pagina !== paginaAntes) cabeceraTabla();
    doc.y -= 15;
    lineasConcepto.forEach((t, i) => {
      doc.pagina.drawText(t, { x: COL.concepto.x, y: doc.y - i * 12, size: 9.5, font: doc.normal, color: NEGRO });
    });
    derecha(`${verCantidad(l.cantidad)} ${verUnidad(l.unidad)}`, COL.cantidad);
    derecha(verEuros(l.precioCentimos), COL.precio);
    derecha(`${l.ivaPorcentaje} %`, COL.iva);
    derecha(verEuros(importeLinea(l)), COL.importe, 9.5, true);
    doc.y -= (lineasConcepto.length - 1) * 12 + 7;
    doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: ANCHO - MARGEN, y: doc.y }, thickness: 0.3, color: LINEA });
  }

  // --- Totales -------------------------------------------------------------------------
  const totales = calcularTotales(d.lineas);
  const etiquetas = { x: MARGEN + 260, w: 145 };
  const filaTotal = (etiqueta: string, valor: string, grande = false) => {
    doc.asegurar(grande ? 26 : 16);
    doc.y -= grande ? 20 : 14;
    const fuente = grande ? doc.negrita : doc.normal;
    const t = limpiar(etiqueta);
    doc.pagina.drawText(t, {
      x: etiquetas.x + etiquetas.w - fuente.widthOfTextAtSize(t, grande ? 11 : 9.5),
      y: doc.y,
      size: grande ? 11 : 9.5,
      font: fuente,
      color: grande ? NEGRO : GRIS,
    });
    derecha(valor, COL.importe, grande ? 13 : 9.5, grande);
  };
  doc.y -= 4;
  filaTotal("Base imponible", verEuros(totales.baseCentimos));
  for (const t of totales.porTipo) {
    filaTotal(t.porcentaje === 0 ? "Exento de IVA" : `IVA ${t.porcentaje} % sobre ${verEuros(t.baseCentimos)}`, verEuros(t.cuotaCentimos));
  }
  filaTotal("TOTAL", verEuros(totales.totalCentimos), true);

  if (d.notas) {
    doc.titulo("Condiciones y notas");
    doc.parrafo(d.notas, 9.5);
  }

  // --- Aceptación ------------------------------------------------------------------------
  if (d.aceptacion) {
    doc.titulo("Aceptación del cliente");
    const firma = d.aceptacion.firma ? await incrustar(pdf, d.aceptacion.firma) : null;
    doc.asegurar(130);
    if (firma) {
      doc.y -= 6;
      const h = doc.imagen(firma, MARGEN, doc.y, 220, 90);
      doc.y -= h + 4;
      doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: MARGEN + 220, y: doc.y }, thickness: 0.5, color: GRIS });
    }
    if (d.aceptacion.por) doc.linea(d.aceptacion.por, { fuente: doc.negrita });
    doc.linea(`Aceptado el ${d.aceptacion.fecha}`, { tamano: 9, color: GRIS });
  }

  // --- Pie -----------------------------------------------------------------------------------
  const paginas = pdf.getPages();
  paginas.forEach((p, i) => {
    const texto = limpiar(`${d.empresa.nombre} · Presupuesto ${d.referencia} · Página ${i + 1} de ${paginas.length}`);
    p.drawText(texto, { x: MARGEN, y: MARGEN - 20, size: 8, font: doc.normal, color: GRIS });
    const marca = "Hecho con Plumiks";
    p.drawText(marca, { x: ANCHO - MARGEN - doc.normal.widthOfTextAtSize(marca, 7), y: MARGEN - 20, size: 7, font: doc.normal, color: GRIS });
  });

  return pdf.save();
}
