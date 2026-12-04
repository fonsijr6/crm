"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { enSeccion, type Enlace, type NombreIcono } from "@/lib/navegacion";
import {
  IconoAseguradora,
  IconoClientes,
  IconoDocumento,
  IconoEstrella,
  IconoEuro,
  IconoInicio,
  IconoMas,
  IconoMasOpciones,
  IconoReloj,
  IconoTecnico,
  IconoTrabajos,
} from "./iconos";

const ICONOS: Record<NombreIcono, (p: { className?: string }) => React.ReactNode> = {
  inicio: IconoInicio,
  trabajos: IconoTrabajos,
  presupuestos: IconoDocumento,
  cobros: IconoEuro,
  clientes: IconoClientes,
  aseguradoras: IconoAseguradora,
  equipo: IconoTecnico,
  valoraciones: IconoEstrella,
  jornada: IconoReloj,
};

/** En la barra de abajo caben 5 huecos: si hay más secciones, las 4 primeras y «Más». */
const HUECOS = 5;

/** Páginas con el botón flotante «+ Trabajo» (en el móvil). */
const CON_BOTON_NUEVO = ["/panel", "/panel/trabajos", "/panel/clientes"];

/**
 * Navegación del panel: pestañas en la cabecera (tableta y ordenador) y, en el móvil,
 * una barra fija abajo, al alcance del pulgar. `nuevo`: destino del botón flotante «+ Trabajo».
 * Debe ir dentro de <Suspense> (lee la URL).
 */
export function NavegacionPanel({ enlaces, nuevo }: { enlaces: Enlace[]; nuevo?: string }) {
  const ruta = usePathname();
  return (
    <>
      <BarraNavegacion ruta={ruta} enlaces={enlaces} />
      <BarraMovil ruta={ruta} enlaces={enlaces} />
      {/* Solo en los listados desde los que se da de alta un trabajo: en una ficha o un
          formulario taparía sus botones. */}
      {nuevo && CON_BOTON_NUEVO.includes(ruta) && (
        <Link
          href={nuevo}
          aria-label="Nuevo trabajo"
          className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 inline-flex items-center gap-1.5 rounded-full bg-franja px-5 py-3.5 text-base font-bold text-zinc-950 shadow-lg shadow-zinc-950/25 active:scale-95 md:hidden print:hidden"
        >
          <IconoMas className="size-5" />
          Trabajo
        </Link>
      )}
    </>
  );
}

/**
 * Pestañas de la cabecera, sin resaltar nada mientras se resuelven la URL y el usuario.
 * Solo desde tableta: en el móvil manda la barra de abajo.
 */
export function BarraNavegacion({ ruta, enlaces }: { ruta: string | null; enlaces: Enlace[] }) {
  return (
    <nav aria-label="Secciones" className="hidden min-h-12 md:block print:hidden">
      <ul className="flex gap-1 overflow-x-auto px-2 [scrollbar-width:none]">
        {enlaces.map((e) => {
          const activo = ruta !== null && enSeccion(ruta, e);
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                aria-current={activo ? "page" : undefined}
                className={`block whitespace-nowrap rounded-t-md px-3.5 py-3 text-[0.9375rem] font-semibold transition-colors ${
                  activo
                    ? "bg-marca-800 text-white shadow-[inset_0_-3px_0_var(--color-franja)]"
                    : "text-marca-100 hover:bg-marca-800/60 hover:text-white"
                }`}
              >
                {e.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function BarraMovil({ ruta, enlaces }: { ruta: string; enlaces: Enlace[] }) {
  const [abierto, setAbierto] = useState(false);
  // Al cambiar de página se cierra el menú «Más».
  const [rutaVista, setRutaVista] = useState(ruta);
  if (rutaVista !== ruta) {
    setRutaVista(ruta);
    setAbierto(false);
  }
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (ev: KeyboardEvent) => ev.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [abierto]);

  const caben = enlaces.length <= HUECOS;
  const fijos = caben ? enlaces : enlaces.slice(0, HUECOS - 1);
  const resto = caben ? [] : enlaces.slice(HUECOS - 1);
  const restoActivo = resto.some((e) => enSeccion(ruta, e));

  return (
    <div className="md:hidden print:hidden">
      {abierto && (
        <>
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setAbierto(false)}
            className="fixed inset-0 z-40 bg-zinc-950/40"
          />
          <ul
            id="menu-mas"
            className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 overflow-hidden rounded-xl bg-white py-1 text-zinc-950 shadow-xl"
          >
            {resto.map((e) => {
              const Icono = ICONOS[e.icono];
              const activo = enSeccion(ruta, e);
              return (
                <li key={e.href}>
                  <Link
                    href={e.href}
                    aria-current={activo ? "page" : undefined}
                    className={`flex items-center gap-3 px-4 py-3.5 text-base font-semibold ${
                      activo ? "bg-marca-50 text-marca-700" : "active:bg-zinc-100"
                    }`}
                  >
                    <Icono className="size-5 text-marca-700" />
                    {e.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <nav
        aria-label="Secciones (móvil)"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgb(0_0_0/0.06)]"
      >
        <ul className="flex">
          {fijos.map((e) => (
            <li key={e.href} className="min-w-0 flex-1">
              <PestanaMovil
                href={e.href}
                texto={e.texto}
                icono={ICONOS[e.icono]}
                activo={enSeccion(ruta, e)}
              />
            </li>
          ))}
          {resto.length > 0 && (
            <li className="min-w-0 flex-1">
              <button
                type="button"
                aria-expanded={abierto}
                aria-controls="menu-mas"
                onClick={() => setAbierto((a) => !a)}
                className={`relative flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold ${
                  restoActivo || abierto ? "text-marca-700" : "text-zinc-500"
                }`}
              >
                {restoActivo && <Marca />}
                <IconoMasOpciones className="size-6" />
                Más
              </button>
            </li>
          )}
        </ul>
      </nav>
    </div>
  );
}

function PestanaMovil({
  href,
  texto,
  icono: Icono,
  activo,
}: {
  href: string;
  texto: string;
  icono: (p: { className?: string }) => React.ReactNode;
  activo: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`relative flex h-16 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.6875rem] font-semibold tracking-tight ${
        activo ? "text-marca-700" : "text-zinc-500 active:text-zinc-950"
      }`}
    >
      {activo && <Marca />}
      <Icono className="size-6" />
      <span className="max-w-full truncate">{texto}</span>
    </Link>
  );
}

/** Raya ámbar encima de la pestaña activa (la franja de la marca). */
function Marca() {
  return <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[3px] rounded-b bg-franja" />;
}
