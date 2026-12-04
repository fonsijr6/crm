/** PDF mensual del registro de jornada de una persona, con espacio para las firmas. */
import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { ANCHO, CONTENIDO, Documento, GRIS, LINEA, limpiar, MARGEN, NEGRO } from "./pdf";

export type DatosPdfJornada = {
  empresa: string;
  nifEmpresa: string | null;
  persona: string;
  mes: string; // "diciembre de 2026"
  dias: { dia: string; tramos: string; horas: string; nota?: string }[];
  total: string;
  diasTrabajados: number;
  correcciones: { texto: string; motivo: string; cuando: string }[];
  generado: string;
};

export async function generarPdfJornada(d: DatosPdfJornada): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpiar(`Registro de jornada - ${d.persona} - ${d.mes}`));
  pdf.setAuthor(limpiar(d.empresa));
  pdf.setCreator("Plumiks");
  const doc = new Documento(pdf, await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold));

  doc.linea(d.empresa, { tamano: 18, fuente: doc.negrita });
  doc.y -= 4;
  doc.linea("REGISTRO DE JORNADA", { tamano: 11, fuente: doc.negrita, color: GRIS });
  doc.linea(`Artículo 34.9 del Estatuto de los Trabajadores · ${d.mes}`, { tamano: 9, color: GRIS });

  doc.titulo("Datos");
  doc.dato("Empresa", d.empresa);
  doc.dato("NIF/CIF", d.nifEmpresa);
  doc.dato("Trabajador/a", d.persona);
  doc.dato("Periodo", d.mes);
  doc.dato("Total", `${d.total} en ${d.diasTrabajados} ${d.diasTrabajados === 1 ? "día" : "días"}`);

  // --- Tabla de días ------------------------------------------------------------------
  doc.titulo("Jornada diaria");
  const xTramos = MARGEN + 95;
  const xHoras = ANCHO - MARGEN;
  const fila = (dia: string, tramos: string, horas: string, negrita = false) => {
    const fuente = negrita ? doc.negrita : doc.normal;
    doc.asegurar(16);
    doc.y -= 12;
    doc.pagina.drawText(limpiar(dia), { x: MARGEN, y: doc.y, size: 9.5, font: fuente, color: NEGRO });
    doc.pagina.drawText(limpiar(tramos), { x: xTramos, y: doc.y, size: 9.5, font: fuente, color: NEGRO });
    const h = limpiar(horas);
    doc.pagina.drawText(h, { x: xHoras - fuente.widthOfTextAtSize(h, 9.5), y: doc.y, size: 9.5, font: fuente, color: NEGRO });
    doc.y -= 5;
    doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: ANCHO - MARGEN, y: doc.y }, thickness: 0.4, color: LINEA });
  };
  fila("Día", "Entrada - salida", "Horas", true);
  if (d.dias.length === 0) doc.parrafo("Sin fichajes en este periodo.");
  for (const dia of d.dias) {
    fila(dia.dia, dia.tramos, dia.horas);
    if (dia.nota) doc.linea(dia.nota, { tamano: 8, color: GRIS, x: xTramos });
  }
  fila("Total", "", d.total, true);

  if (d.correcciones.length > 0) {
    doc.titulo("Correcciones del registro");
    for (const c of d.correcciones) {
      doc.parrafo(`${c.texto}. Motivo: ${c.motivo} (${c.cuando})`, 9);
      doc.y -= 2;
    }
  }

  // --- Firmas -------------------------------------------------------------------------
  doc.asegurar(110);
  doc.y -= 50;
  const ancho = (CONTENIDO - 40) / 2;
  for (const [i, texto] of ["Firma de la empresa", "Firma del trabajador/a"].entries()) {
    const x = MARGEN + i * (ancho + 40);
    doc.pagina.drawLine({ start: { x, y: doc.y }, end: { x: x + ancho, y: doc.y }, thickness: 0.6, color: GRIS });
    doc.pagina.drawText(texto, { x, y: doc.y - 12, size: 9, font: doc.normal, color: GRIS });
  }
  doc.y -= 30;
  doc.linea(`Generado con Plumiks el ${d.generado}. Este registro se conserva durante 4 años.`, { tamano: 8, color: GRIS });

  // Número de página
  const paginas = pdf.getPages();
  paginas.forEach((p, i) =>
    p.drawText(`${i + 1} / ${paginas.length}`, { x: ANCHO - MARGEN - 20, y: 20, size: 8, font: doc.normal, color: GRIS }),
  );
  return pdf.save();
}
