/** Utilidades comunes para generar PDF (A4) con pdf-lib: texto, saltos de página e imágenes. */
import "server-only";
import { rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

export const ANCHO = 595.28; // A4 en puntos
export const ALTO = 841.89;
export const MARGEN = 50;
export const PIE = 30; // espacio reservado abajo para el número de página
export const CONTENIDO = ANCHO - MARGEN * 2;

export const NEGRO = rgb(0.07, 0.09, 0.15);
export const GRIS = rgb(0.42, 0.45, 0.5);
export const LINEA = rgb(0.85, 0.86, 0.88);

/** Caracteres que admiten las fuentes estándar del PDF (WinAnsi): quita emojis y similares. */
const EXTRA_WINANSI = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
export function limpiar(texto: string): string {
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
export function envolver(texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] {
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
export class Documento {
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

export async function incrustar(pdf: PDFDocument, datos: Uint8Array): Promise<PDFImage | null> {
  try {
    if (datos[0] === 0xff && datos[1] === 0xd8) return await pdf.embedJpg(datos);
    if (datos[0] === 0x89 && datos[1] === 0x50) return await pdf.embedPng(datos);
  } catch (error) {
    console.error("Imagen no válida en el PDF", error);
  }
  return null; // formato no admitido (p. ej. WebP) o imagen dañada: se omite
}

