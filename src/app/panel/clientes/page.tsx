import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { clientes, trabajos } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { nombreTipoCliente } from "@/lib/etiquetas";
import { patronBusqueda } from "@/lib/formularios";
import { leerPagina, Paginacion, POR_PAGINA, url } from "@/components/paginacion";
import { Cargando, claseBotonSecundario, claseInput, EnlaceBoton, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Clientes" };

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaClientes(props: PageProps<"/panel/clientes">) {
  return (
    <div className="space-y-5">
      <Encabezado titulo="Clientes">
        <EnlaceBoton nuevo href="/panel/clientes/nuevo">Nuevo cliente</EnlaceBoton>
      </Encabezado>
      <Suspense fallback={<Cargando />}>
        <Listado searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Listado({ searchParams }: { searchParams: Busqueda }) {
  const usuario = await exigirPropietario();
  const parametros = await searchParams;
  const busqueda = typeof parametros.q === "string" ? parametros.q.trim().slice(0, 100) : "";
  const patron = patronBusqueda(busqueda);
  const pagina = leerPagina(parametros.p);
  const filtro = and(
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
  );

  const [lista, [{ total }]] = await Promise.all([
    db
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
    .where(filtro)
    .groupBy(clientes.id)
    .orderBy(asc(clientes.nombre), asc(clientes.id))
    .limit(POR_PAGINA)
    .offset((pagina - 1) * POR_PAGINA),
    db.select({ total: count() }).from(clientes).where(filtro),
  ]);

  return (
    <div className="space-y-4">
      <form action="/panel/clientes" className="flex gap-2" role="search">
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          maxLength={100}
          placeholder="Buscar por nombre, teléfono, email, NIF o localidad…"
          aria-label="Buscar clientes"
          className={claseInput}
        />
        <button type="submit" className={claseBotonSecundario}>
          Buscar
        </button>
      </form>

      {lista.length === 0 ? (
        <Tarjeta className="py-10 text-center text-sm text-zinc-600">
          {busqueda ? `No hay clientes que coincidan con «${busqueda}».` : "Todavía no tienes clientes."}
        </Tarjeta>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {lista.map((c) => (
            <li key={c.id}>
              <Link
                href={`/panel/clientes/${c.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-zinc-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-zinc-950">{c.nombre}</p>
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
      <Paginacion pagina={pagina} total={total} enlace={(p) => url("/panel/clientes", { q: busqueda, p })} />
    </div>
  );
}
