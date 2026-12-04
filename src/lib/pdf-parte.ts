/**
 * Genera el PDF de un parte de trabajo firmado (A4): datos del trabajo, lo realizado,
 * la firma del cliente y un anexo con las fotos de antes y después.
 */
import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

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

const ANCHO = 595.28; // A4 en puntos
const ALTO = 841.89;
const MARGEN = 50;
const PIE = 30; // espacio reservado abajo para el número de página
const CONTENIDO = ANCHO - MARGEN * 2;

const NEGRO = rgb(0.07, 0.09, 0.15);
const GRIS = rgb(0.42, 0.45, 0.5);
const LINEA = rgb(0.85, 0.86, 0.88);

/** Caracteres que admiten las fuentes estándar del PDF (WinAnsi): quita emojis y similares. */
const EXTRA_WINANSI = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
function limpiar(texto: string): string {
  return [...texto.replace(/\r/g, "").replace(/\t/g, " ")]
    .filter((c) => {
      const n = c.codePointAt(0)!;
      return n === 10 || (n >= 32 && n <= 126) || (n >= 160 && n <= 255) || EXTRA_WINANSI.includes(c);
    })
    .join("")
    // Lo que deja un emoji quitado: espacios dobles o un espacio antes de la puntuación.
    .replace(/ {2,}/g, " ")
    .replace(/ +([.,;:!?)])/g, "$1")
    .replace(/ +\n/g, "\n");
}

/** Parte un texto en líneas que caben en `ancho` (respeta los saltos de línea). */
function envolver(texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] {
  const lineas: string[] = [];
  for (const parrafo of limpiar(texto).split("\n")) {
    let actual = "";
    for (let palabra of parrafo.split(/ +/)) {
      // Palabras más largas que la línea (p. ej. un enlace): se cortan.
      while (fuente.widthOfTextAtSize(palabra, tamano) > ancho) {
        let corte = palabra.length - 1;
        while (corte > 1 && fuente.widthOfTextAtSize(palabra.slice(0, corte), tamano) > ancho) corte--;
        if (actual) {
          lineas.push(actual);
          actual = "";
        }
        lineas.push(palabra.slice(0, corte));
        palabra = palabra.slice(corte);
      }
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (fuente.widthOfTextAtSize(prueba, tamano) <= ancho) actual = prueba;
      else {
        lineas.push(actual);
        actual = palabra;
      }
    }
    lineas.push(actual);
  }
  return lineas;
}

/** Escribe de arriba abajo y crea páginas nuevas cuando no cabe lo siguiente. */
class Documento {
  pagina!: PDFPage;
  y = 0;
  readonly pdf: PDFDocument;
  readonly normal: PDFFont;
  readonly negrita: PDFFont;

  constructor(pdf: PDFDocument, normal: PDFFont, negrita: PDFFont) {
    this.pdf = pdf;
    this.normal = normal;
    this.negrita = negrita;
    this.nuevaPagina();
  }

  nuevaPagina() {
    this.pagina = this.pdf.addPage([ANCHO, ALTO]);
    this.y = ALTO - MARGEN;
  }

  /** Garantiza `alto` puntos libres en la página actual (si no, salta de página). */
  asegurar(alto: number) {
    if (this.y - alto < MARGEN + PIE) this.nuevaPagina();
  }

  linea(texto: string, opciones: { tamano?: number; fuente?: PDFFont; color?: typeof NEGRO; x?: number } = {}) {
    const tamano = opciones.tamano ?? 10;
    this.asegurar(tamano * 1.4);
    this.y -= tamano * 1.15;
    this.pagina.drawText(limpiar(texto), {
      x: opciones.x ?? MARGEN,
      y: this.y,
      size: tamano,
      font: opciones.fuente ?? this.normal,
      color: opciones.color ?? NEGRO,
    });
    this.y -= tamano * 0.3;
  }

  parrafo(texto: string, tamano = 10) {
    for (const l of envolver(texto, this.normal, tamano, CONTENIDO)) this.linea(l, { tamano });
  }

  titulo(texto: string) {
    this.asegurar(40);
    this.y -= 14;
    this.linea(texto.toUpperCase(), { tamano: 9, fuente: this.negrita, color: GRIS });
    this.pagina.drawLine({
      start: { x: MARGEN, y: this.y },
      end: { x: ANCHO - MARGEN, y: this.y },
      thickness: 0.5,
      color: LINEA,
    });
    this.y -= 6;
  }

  /** Fila "Etiqueta   valor" (el valor puede ocupar varias líneas). */
  dato(etiqueta: string, valor: string | null) {
    if (!valor) return;
    const columna = 115;
    const lineas = envolver(valor, this.normal, 10, CONTENIDO - columna);
    lineas.forEach((l, i) => {
      this.asegurar(14);
      this.y -= 11.5;
      if (i === 0) this.pagina.drawText(limpiar(etiqueta), { x: MARGEN, y: this.y, size: 9, font: this.normal, color: GRIS });
      this.pagina.drawText(l, { x: MARGEN + columna, y: this.y, size: 10, font: this.normal, color: NEGRO });
      this.y -= 3;
    });
  }

  /** Dibuja una imagen ajustada a la caja (sin deformarla). Devuelve el alto usado. */
  imagen(img: PDFImage, x: number, yArriba: number, anchoMax: number, altoMax: number) {
    const escala = Math.min(anchoMax / img.width, altoMax / img.height, 1.5);
    const w = img.width * escala;
    const h = img.height * escala;
    this.pagina.drawImage(img, { x, y: yArriba - h, width: w, height: h });
    return h;
  }
}

async function incrustar(pdf: PDFDocument, datos: Uint8Array): Promise<PDFImage | null> {
  try {
    if (datos[0] === 0xff && datos[1] === 0xd8) return await pdf.embedJpg(datos);
    if (datos[0] === 0x89 && datos[1] === 0x50) return await pdf.embedPng(datos);
  } catch (error) {
    console.error("Imagen no válida en el PDF", error);
  }
  return null; // formato no admitido (p. ej. WebP) o imagen dañada: se omite
}

export async function generarPdfParte(d: DatosPdfParte): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpiar(`Parte de trabajo #${d.numero} - ${d.empresa}`));
  pdf.setAuthor(limpiar(d.empresa));
  pdf.setCreator("CRM para oficios");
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
