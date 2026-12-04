"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const enlaces = [
  { href: "/panel", texto: "Inicio" },
  { href: "/panel/trabajos", texto: "Trabajos" },
  { href: "/panel/clientes", texto: "Clientes" },
  { href: "/panel/aseguradoras", texto: "Aseguradoras" },
];

/** Barra con la sección actual resaltada. Debe ir dentro de <Suspense> (lee la URL). */
export function NavegacionPanel() {
  return <BarraNavegacion ruta={usePathname()} />;
}

/** La misma barra sin resaltar nada: se muestra mientras se resuelve la URL. */
export function BarraNavegacion({ ruta }: { ruta: string | null }) {
  return (
    <nav className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <ul className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2">
        {enlaces.map((e) => {
          const activo = ruta !== null && (e.href === "/panel" ? ruta === "/panel" : ruta.startsWith(e.href));
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                aria-current={activo ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition ${
                  activo
                    ? "border-blue-600 text-blue-700 dark:text-blue-400"
                    : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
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
