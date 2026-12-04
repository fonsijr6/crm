import { Suspense } from "react";
import Link from "next/link";
import { salir } from "@/acciones/auth";
import { usuarioActual } from "@/lib/dal";

/**
 * Barra superior. El marco es estático; el título (si depende de la empresa)
 * y los datos del usuario se cargan en cada petición dentro de <Suspense>.
 */
export function Cabecera({ titulo, inicio }: { titulo?: string; inicio: string }) {
  return (
    <header className="print:hidden border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Suspense fallback={<div className="h-5 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />}>
          <ContenidoCabecera titulo={titulo} inicio={inicio} />
        </Suspense>
      </div>
    </header>
  );
}

async function ContenidoCabecera({ titulo, inicio }: { titulo?: string; inicio: string }) {
  const usuario = await usuarioActual();

  return (
    <>
      <Link href={inicio} className="min-w-0">
        <span className="block truncate text-base font-semibold text-zinc-950 dark:text-zinc-50">
          {titulo ?? usuario?.empresaNombre ?? "Mi empresa"}
        </span>
      </Link>
      {usuario && (
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-zinc-600 sm:inline dark:text-zinc-400">{usuario.nombre}</span>
          <Link
            href="/cambiar-password"
            className="text-sm text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            Contraseña
          </Link>
          <form action={salir}>
            <button
              type="submit"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Salir
            </button>
          </form>
        </div>
      )}
    </>
  );
}
