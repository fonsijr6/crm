/**
 * Genera el PDF de un parte de trabajo firmado (A4): datos del trabajo, lo realizado,
 * la firma del cliente y un anexo con las fotos de antes y después.
 */
import "server-only";
import { PDFDocument, StandardFonts, type PDFImage } from "pdf-lib";
import { CONTENIDO, Documento, GRIS, incrustar, limpiar, MARGEN } from "./pdf";

export type DatosPdfParte = {
  empresa: string;
  numero: number;
  titulo: string;
  cliente: string;
  telefonoCliente: string | null;
  direccion: string | null;
  aseguradora: string | null;
  numeroSiniestro: string | null;
  numeroPoliza: string | null;
  tecnico: string | null;
  llegada: string;
  salida: string | null;
  duracion: string | null;
  trabajoRealizado: string;
  materiales: string | null;
  firmadoPor: string;
  firmadoEn: string;
  firma: Uint8Array | null;
  fotosAntes: Uint8Array[];
  fotosDespues: Uint8Array[];
};

export async function generarPdfParte(d: DatosPdfParte): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpiar(`Parte de trabajo #${d.numero} - ${d.empresa}`));
  pdf.setAuthor(limpiar(d.empresa));
  pdf.setCreator("Plumiks");
  const doc = new Documento(pdf, await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold));

  // --- Cabecera -------------------------------------------------------------------
  doc.linea(d.empresa, { tamano: 18, fuente: doc.negrita });
  doc.y -= 4;
  doc.linea("PARTE DE TRABAJO", { tamano: 11, fuente: doc.negrita, color: GRIS });
  doc.linea(`Trabajo nº ${d.numero} · ${d.llegada}`, { tamano: 10, color: GRIS });

  doc.titulo("Datos del trabajo");
  doc.dato("Trabajo", `#${d.numero} ${d.titulo}`);
  doc.dato("Cliente", d.cliente);
  doc.dato("Teléfono", d.telefonoCliente);
  doc.dato("Dirección", d.direccion);
  doc.dato("Aseguradora", d.aseguradora);
  doc.dato("Nº de siniestro", d.numeroSiniestro);
  doc.dato("Nº de póliza", d.numeroPoliza);
  doc.dato("Técnico", d.tecnico);

  doc.titulo("Horario");
  doc.dato("Llegada", d.llegada);
  doc.dato("Salida", d.salida);
  doc.dato("Duración", d.duracion);

  doc.titulo("Trabajo realizado");
  doc.parrafo(d.trabajoRealizado);

  if (d.materiales) {
    doc.titulo("Materiales utilizados");
    doc.parrafo(d.materiales);
  }

  // --- Firma ------------------------------------------------------------------------
  doc.titulo("Conformidad del cliente");
  const firma = d.firma ? await incrustar(pdf, d.firma) : null;
  doc.asegurar(130);
  if (firma) {
    doc.y -= 6;
    const h = doc.imagen(firma, MARGEN, doc.y, 220, 90);
    doc.y -= h + 4;
    doc.pagina.drawLine({ start: { x: MARGEN, y: doc.y }, end: { x: MARGEN + 220, y: doc.y }, thickness: 0.5, color: GRIS });
  }
  doc.linea(d.firmadoPor, { fuente: doc.negrita });
  doc.linea(`Firmado el ${d.firmadoEn}`, { tamano: 9, color: GRIS });

  // --- Anexo fotográfico ------------------------------------------------------------------
  const grupos = [
    { titulo: "Fotos de antes", fotos: d.fotosAntes },
    { titulo: "Fotos de después", fotos: d.fotosDespues },
  ];
  if (grupos.some((g) => g.fotos.length > 0)) {
    doc.nuevaPagina();
    doc.linea("ANEXO FOTOGRÁFICO", { tamano: 12, fuente: doc.negrita });
    doc.linea(`Parte de trabajo nº ${d.numero} · ${d.empresa}`, { tamano: 9, color: GRIS });

    const hueco = 12;
    const anchoCelda = (CONTENIDO - hueco) / 2;
    const altoCelda = 200;
    for (const grupo of grupos) {
      const imagenes = (await Promise.all(grupo.fotos.map((f) => incrustar(pdf, f)))).filter((i): i is PDFImage => !!i);
      if (imagenes.length === 0) continue;
      doc.titulo(grupo.titulo);
      for (let i = 0; i < imagenes.length; i += 2) {
        doc.asegurar(altoCelda + hueco);
        const arriba = doc.y - 4;
        let altoFila = 0;
        imagenes.slice(i, i + 2).forEach((img, col) => {
          altoFila = Math.max(altoFila, doc.imagen(img, MARGEN + col * (anchoCelda + hueco), arriba, anchoCelda, altoCelda));
        });
        doc.y = arriba - altoFila - hueco;
      }
    }
  }

  // --- Pie con número de página -----------------------------------------------------------
  const paginas = pdf.getPages();
  paginas.forEach((p, i) => {
    const texto = limpiar(`${d.empresa} · Parte nº ${d.numero} · Página ${i + 1} de ${paginas.length}`);
    p.drawText(texto, { x: MARGEN, y: MARGEN - 20, size: 8, font: doc.normal, color: GRIS });
  });

  return pdf.save();
}
