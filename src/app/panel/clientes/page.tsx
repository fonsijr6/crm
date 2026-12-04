import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { clientes, trabajos } from "@/db/schema";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { nombreTipoCliente } from "@/lib/etiquetas";
import { patronBusqueda } from "@/lib/formularios";
import { Cargando, claseBotonSecundario, claseInput, EnlaceBoton, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Clientes · CRM para oficios" };

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaClientes(props: PageProps<"/panel/clientes">) {
  return (
    <div className="space-y-5">
      <Encabezado titulo="Clientes">
        <EnlaceBoton href="/panel/clientes/nuevo">+ Nuevo cliente</EnlaceBoton>
      </Encabezado>
      <Suspense fallback={<Cargando />}>
        <Listado searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Listado({ searchParams }: { searchParams: Busqueda }) {
  const usuario = await exigirUsuarioEmpresa();
  const parametros = await searchParams;
  const busqueda = typeof parametros.q === "string" ? parametros.q.trim().slice(0, 100) : "";
  const patron = patronBusqueda(busqueda);

  const lista = await db
    .select({
      id: clientes.id,
      nombre: clientes.nombre,
      tipo: clientes.tipo,
      telefono: clientes.telefono,
      localidad: clientes.localidad,
      numTrabajos: count(trabajos.id),
    })
    .from(clientes)
    .leftJoin(trabajos, eq(trabajos.clienteId, clientes.id))
    .where(
      and(
        eq(clientes.empresaId, usuario.empresaId),
        busqueda
          ? or(
              ilike(clientes.nombre, patron),
              ilike(clientes.telefono, patron),
              ilike(clientes.email, patron),
              ilike(clientes.nif, patron),
              ilike(clientes.localidad, patron),
            )
          : undefined,
      ),
    )
    .groupBy(clientes.id)
    .orderBy(asc(clientes.nombre))
    .limit(200);

  return (
    <div className="space-y-4">
      <form action="/panel/clientes" className="flex gap-2" role="search">
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          placeholder="Buscar por nombre, teléfono, email, NIF o localidad…"
          aria-label="Buscar clientes"
          className={claseInput}
        />
        <button type="submit" className={claseBotonSecundario}>
          Buscar
        </button>
      </form>

      {lista.length === 0 ? (
        <Tarjeta className="py-10 text-center text-sm text-zinc-600 dark:text-zinc-400">
          {busqueda ? `No hay clientes que coincidan con «${busqueda}».` : "Todavía no tienes clientes."}
        </Tarjeta>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
          {lista.map((c) => (
            <li key={c.id}>
              <Link
                href={`/panel/clientes/${c.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-zinc-950 dark:text-zinc-50">{c.nombre}</p>
                  <p className="truncate text-sm text-zinc-500">
                    {[c.telefono, c.localidad, c.tipo !== "particular" ? nombreTipoCliente[c.tipo] : null]
                      .filter(Boolean)
                      .join(" · ") || "Sin datos de contacto"}
                  </p>
                </div>
                <span className="shrink-0 text-sm text-zinc-500">
                  {c.numTrabajos} {c.numTrabajos === 1 ? "trabajo" : "trabajos"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
