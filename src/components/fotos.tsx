"use client";

import { useActionState, useState } from "react";
import { borrarFoto, subirFoto } from "@/acciones/partes";
import { Aviso } from "./ui";
import { IconoCamara, IconoCerrar } from "./iconos";

const LADO_MAXIMO = 1600; // px: suficiente para ver detalles y que pese ~300 KB
const CALIDAD = 0.82;

/** Reduce la foto en el propio móvil antes de subirla (más rápida con poca cobertura). */
async function reducirImagen(archivo: File): Promise<Blob> {
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  } catch {
    return archivo; // formato que el navegador no sabe abrir: se envía tal cual y el servidor decide
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return new Promise((resolver, rechazar) =>
    lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error("No se pudo procesar la foto"))), "image/jpeg", CALIDAD),
  );
}

export type TipoFoto = "foto_antes" | "foto_despues" | "foto";

/** Botón para hacer o elegir fotos. En el móvil ofrece la cámara o la galería. */
export function SubirFotos({
  trabajoId,
  parteId,
  tipo,
  texto,
}: {
  trabajoId: string;
  parteId?: string;
  tipo: TipoFoto;
  texto: string;
}) {
  const [pendientes, setPendientes] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (archivos.length === 0) return;
    setError(null);
    setPendientes(archivos.length);
    for (const archivo of archivos) {
      try {
        const reducida = await reducirImagen(archivo);
        const datos = new FormData();
        datos.set("trabajoId", trabajoId);
        if (parteId) datos.set("parteId", parteId);
        datos.set("tipo", tipo);
        datos.set("archivo", reducida, archivo.name.replace(/\.[^.]+$/, "") + ".jpg");
        const resultado = await subirFoto(datos);
        if (!resultado.ok) setError(resultado.mensaje ?? "No se pudo subir la foto.");
      } catch {
        setError("No se pudo subir una foto. Comprueba la conexión y vuelve a intentarlo.");
      }
      setPendientes((n) => n - 1);
    }
  }

  return (
    <div className="space-y-2">
      <label
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-zinc-300 px-3 py-3 text-sm font-medium text-zinc-700 hover:border-marca-400 hover:text-marca-700 ${
          pendientes > 0 ? "pointer-events-none opacity-60" : ""
        }`}
      >
        <IconoCamara />
        {pendientes > 0 ? `Subiendo ${pendientes} ${pendientes === 1 ? "foto" : "fotos"}…` : texto}
        <input type="file" accept="image/*" multiple className="sr-only" onChange={alElegir} disabled={pendientes > 0} />
      </label>
      {error && <Aviso>{error}</Aviso>}
    </div>
  );
}

export type Foto = { id: string; puedeBorrar: boolean };

/** Cuadrícula de miniaturas; al tocar una se abre en grande. */
export function GaleriaFotos({ fotos, vacio }: { fotos: Foto[]; vacio?: string }) {
  if (fotos.length === 0) {
    return vacio ? <p className="text-sm text-zinc-500">{vacio}</p> : null;
  }
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {fotos.map((f) => (
        <li key={f.id}>
          <Miniatura foto={f} />
        </li>
      ))}
    </ul>
  );
}

function Miniatura({ foto }: { foto: Foto }) {
  const [estado, accion, pendiente] = useActionState(borrarFoto, undefined);

  return (
    <div className={`relative ${pendiente ? "opacity-40" : ""}`}>
      <a href={`/archivos/${foto.id}`} target="_blank" rel="noopener noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por la app */}
        <img
          src={`/archivos/${foto.id}`}
          alt="Foto del trabajo"
          loading="lazy"
          className="aspect-square w-full rounded-lg border border-zinc-200 bg-zinc-100 object-cover"
        />
      </a>
      {foto.puedeBorrar && (
        <form
          action={accion}
          onSubmit={(e) => {
            if (!confirm("¿Borrar esta foto?")) e.preventDefault();
          }}
          className="absolute right-1 top-1"
        >
          <input type="hidden" name="adjuntoId" value={foto.id} />
          <button
            type="submit"
            aria-label="Borrar foto"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/70 text-white hover:bg-red-600"
          >
            <IconoCerrar className="size-4" />
          </button>
        </form>
      )}
      {estado?.mensaje && <p className="mt-1 text-xs text-red-600">{estado.mensaje}</p>}
    </div>
  );
}
