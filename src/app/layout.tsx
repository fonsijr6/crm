import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

// Archivo variable con el eje de anchura: normal para la interfaz, ancha para lo rotulado.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: { default: "Plumiks", template: "%s · Plumiks" },
  description:
    "Gestión de siniestros, trabajos, partes firmados y valoraciones para autónomos y pymes de oficios.",
};

export const viewport: Viewport = {
  themeColor: "#0e5a4a",
  // Ocupa toda la pantalla en móviles con muesca: la barra de abajo respeta la zona segura.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
