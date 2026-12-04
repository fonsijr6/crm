import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { FILTROS_PRESUPUESTOS, listarPresupuestos, type FiltroPresupuestos } from "@/lib/consultas-presupuestos";
import { Filtros } from "@/components/filtros";
import { ListaPresupuestos } from "@/components/presupuesto";
import { Cargando, claseBotonSecundario, EnlaceBoton, Encabezado } from "@/components/ui";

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
  const propietario = esPropietario(usuario);

  // Un técnico ve los presupuestos que ha hecho él.
  const presupuestos = await listarPresupuestos(usuario.empresaId, {
    filtro,
    creadoPor: propietario ? undefined : usuario.id,
  });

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
          href: `/panel/presupuestos?filtro=${clave}`,
        }))}
      />
      <ListaPresupuestos
        presupuestos={presupuestos}
        vacio={
          filtro === "abiertos"
            ? "No hay presupuestos pendientes. Crea uno con «Nuevo presupuesto»."
            : "No hay presupuestos en esta lista."
        }
      />
    </div>
  );
}
