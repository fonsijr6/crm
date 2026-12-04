import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import {
  contarPresupuestos,
  FILTROS_PRESUPUESTOS,
  listarPresupuestos,
  type FiltroPresupuestos,
} from "@/lib/consultas-presupuestos";
import { Filtros } from "@/components/filtros";
import { leerPagina, Paginacion, POR_PAGINA, url } from "@/components/paginacion";
import { ListaPresupuestos } from "@/components/presupuesto";
import { Cargando, claseBotonSecundario, claseInput, EnlaceBoton, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Presupuestos" };

const esFiltro = (v: unknown): v is FiltroPresupuestos => typeof v === "string" && v in FILTROS_PRESUPUESTOS;

export default function PaginaPresupuestos(props: PageProps<"/panel/presupuestos">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Listado searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Listado({ searchParams }: { searchParams: PageProps<"/panel/presupuestos">["searchParams"] }) {
  const usuario = await exigirUsuarioEmpresa();
  const parametros = await searchParams;
  const filtro: FiltroPresupuestos = esFiltro(parametros.filtro) ? parametros.filtro : "abiertos";
  const busqueda = typeof parametros.q === "string" ? parametros.q.trim().slice(0, 100) : "";
  const pagina = leerPagina(parametros.p);
  const propietario = esPropietario(usuario);

  // Un técnico ve los presupuestos que ha hecho él.
  const opciones = { filtro, busqueda, creadoPor: propietario ? undefined : usuario.id };
  const [presupuestos, cuentas] = await Promise.all([
    listarPresupuestos(usuario.empresaId, { ...opciones, limite: POR_PAGINA, desde: (pagina - 1) * POR_PAGINA }),
    contarPresupuestos(usuario.empresaId, opciones),
  ]);
  const enlace = (cambios: Record<string, string | number>) =>
    url("/panel/presupuestos", { filtro, q: busqueda, ...cambios });

  return (
    <div className="space-y-4">
      <Encabezado titulo="Presupuestos">
        {propietario && (
          <Link href="/panel/precios" className={claseBotonSecundario}>
            Lista de precios
          </Link>
        )}
        <EnlaceBoton nuevo href="/panel/presupuestos/nuevo">
          Nuevo presupuesto
        </EnlaceBoton>
      </Encabezado>
      <Filtros
        activo={filtro}
        opciones={(Object.keys(FILTROS_PRESUPUESTOS) as FiltroPresupuestos[]).map((clave) => ({
          clave,
          texto: FILTROS_PRESUPUESTOS[clave].texto,
          cuenta: cuentas[clave],
          href: enlace({ filtro: clave, p: 1 }),
        }))}
      />
      <form action="/panel/presupuestos" className="flex gap-2" role="search">
        <input type="hidden" name="filtro" value={filtro} />
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          maxLength={100}
          placeholder="Buscar por número, título o cliente…"
          aria-label="Buscar presupuestos"
          className={claseInput}
        />
        <button type="submit" className={claseBotonSecundario}>
          Buscar
        </button>
      </form>
      <ListaPresupuestos
        presupuestos={presupuestos}
        vacio={
          busqueda
            ? `No hay presupuestos que coincidan con «${busqueda}».`
            : filtro === "abiertos"
              ? "No hay presupuestos pendientes. Crea uno con «Nuevo presupuesto»."
              : "No hay presupuestos en esta lista."
        }
      />
      <Paginacion pagina={pagina} total={cuentas[filtro]} enlace={(p) => enlace({ p })} />
    </div>
  );
}
