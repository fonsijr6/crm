import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { salir } from "@/acciones/auth";
import { usuarioActual } from "@/lib/dal";
import { Emblema } from "./marca";

/**
 * Cabecera «rotulada»: el campo verde de la carrocería con la insignia y el
 * nombre del negocio. `children` es la navegación: desde tableta, en su propia fila de
 * pestañas para que el nombre del negocio nunca se corte; en el móvil va en una barra abajo.
 * La franja ámbar la pone el layout.
 * El marco es estático; el nombre y el usuario se cargan dentro de <Suspense>.
 */
export function Cabecera({ titulo, inicio, children }: { titulo?: string; inicio: string; children?: ReactNode }) {
  return (
    <header className="print:hidden bg-marca-700 text-white">
      <div
        className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 ${
          children ? "py-3 md:pb-0" : "py-3"
        }`}
      >
        <Suspense fallback={<div className="order-1 h-12 w-56 animate-pulse rounded bg-marca-600" />}>
          <ContenidoCabecera titulo={titulo} inicio={inicio} />
        </Suspense>
        {children && (
          <div className="order-3 -mx-4 min-w-0 basis-[calc(100%+2rem)] md:mt-2">
            {children}
          </div>
        )}
      </div>
    </header>
  );
}

async function ContenidoCabecera({ titulo, inicio }: { titulo?: string; inicio: string }) {
  const usuario = await usuarioActual();
  const nombre = titulo ?? usuario?.empresaNombre ?? "Mi empresa";

  return (
    <>
      <Link href={inicio} className="order-1 flex min-w-0 items-center gap-3 rounded-md">
        <Emblema className="size-10 shrink-0 drop-shadow sm:size-12" />
        <span className="min-w-0">
          <span className="rotulo block truncate text-lg sm:text-2xl">{nombre}</span>
          <span className="block text-[0.6875rem] font-semibold tracking-[0.14em] text-marca-200 uppercase">
            Plumiks
          </span>
        </span>
      </Link>
      {usuario && (
        <div className="order-2 flex shrink-0 items-center gap-1">
          {usuario.rol === "propietario" && (
            <Link
              href="/panel/suscripcion"
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-marca-100 hover:bg-marca-800 hover:text-white"
            >
              Suscripción
            </Link>
          )}
          <Link
            href="/cambiar-password"
            className="rounded-md px-2.5 py-1.5 text-sm font-medium text-marca-100 hover:bg-marca-800 hover:text-white"
          >
            Contraseña
          </Link>
          <form action={salir}>
            <button
              type="submit"
              className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-marca-800"
            >
              Salir
            </button>
          </form>
        </div>
      )}
    </>
  );
}
