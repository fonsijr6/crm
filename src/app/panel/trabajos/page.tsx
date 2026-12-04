import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { esFiltro, FILTROS_TRABAJOS, listarTrabajos, type FiltroTrabajos } from "@/lib/consultas";
import { ListaTrabajos } from "@/components/lista-trabajos";
import { Cargando, claseBotonSecundario, claseInput, EnlaceBoton, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Trabajos · CRM para oficios" };

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaTrabajos(props: PageProps<"/panel/trabajos">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Listado searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Listado({ searchParams }: { searchParams: Busqueda }) {
  const usuario = await exigirUsuarioEmpresa();
  const parametros = await searchParams;
  const filtro: FiltroTrabajos = esFiltro(parametros.filtro) ? parametros.filtro : "abiertos";
  const busqueda = typeof parametros.q === "string" ? parametros.q.slice(0, 100) : "";

  const propietario = esPropietario(usuario);
  // Un técnico solo ve los trabajos que tiene asignados.
  const trabajos = await listarTrabajos(usuario.empresaId, {
    filtro,
    busqueda,
    tecnicoId: propietario ? undefined : usuario.id,
  });

  return (
    <div className="space-y-4">
      <Encabezado titulo={propietario ? "Trabajos y siniestros" : "Mis trabajos"}>
        {propietario && <EnlaceBoton href="/panel/trabajos/nuevo">+ Nuevo</EnlaceBoton>}
      </Encabezado>
      <div className="flex gap-1 overflow-x-auto rounded-lg bg-zinc-200/60 p-1 dark:bg-zinc-900">
        {(Object.keys(FILTROS_TRABAJOS) as FiltroTrabajos[]).map((clave) => {
          const params = new URLSearchParams({ filtro: clave, ...(busqueda ? { q: busqueda } : {}) });
          return (
            <Link
              key={clave}
              href={`/panel/trabajos?${params}`}
              aria-current={clave === filtro ? "page" : undefined}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${
                clave === filtro
                  ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400"
              }`}
            >
              {FILTROS_TRABAJOS[clave].texto}
            </Link>
          );
        })}
      </div>

      <form action="/panel/trabajos" className="flex gap-2" role="search">
        <input type="hidden" name="filtro" value={filtro} />
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          placeholder="Buscar por nº, título, cliente, teléfono, nº de siniestro…"
          aria-label="Buscar trabajos"
          className={claseInput}
        />
        <button type="submit" className={claseBotonSecundario}>
          Buscar
        </button>
      </form>

      <ListaTrabajos
        trabajos={trabajos}
        vacio={busqueda ? `No hay resultados para «${busqueda}».` : "No hay trabajos en esta lista."}
      />
      {trabajos.length === 100 && (
        <p className="text-center text-xs text-zinc-500">Se muestran los 100 primeros. Usa el buscador para afinar.</p>
      )}
    </div>
  );
}
