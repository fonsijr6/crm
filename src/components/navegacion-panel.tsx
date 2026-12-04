"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Enlace } from "@/lib/navegacion";

/** Barra con la sección actual resaltada. Debe ir dentro de <Suspense> (lee la URL). */
export function NavegacionPanel({ enlaces }: { enlaces: Enlace[] }) {
  return <BarraNavegacion ruta={usePathname()} enlaces={enlaces} />;
}

/**
 * La barra sin resaltar nada: se muestra mientras se resuelven la URL y el usuario.
 * En el móvil se desplaza en horizontal; el borde derecho se difumina para que
 * se note que hay más secciones.
 */
export function BarraNavegacion({ ruta, enlaces }: { ruta: string | null; enlaces: Enlace[] }) {
  return (
    <nav aria-label="Secciones" className="print:hidden min-h-12">
      <ul className="flex gap-1 overflow-x-auto px-2 [mask-image:linear-gradient(to_right,black_82%,transparent)] [scrollbar-width:none] lg:[mask-image:none]">
        {enlaces.map((e) => {
          const activo =
            ruta !== null &&
            (e.href === "/panel"
              ? ruta === "/panel"
              : [e.href, ...(e.tambien ?? [])].some((r) => ruta.startsWith(r)));
          return (
            <li key={e.href} className="last:pr-8 lg:last:pr-0">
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
