import type { Metadata } from "next";
import { Suspense } from "react";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { contarTrabajos, esFiltro, FILTROS_TRABAJOS, listarTecnicos, listarTrabajos, type FiltroTrabajos } from "@/lib/consultas";
import { Filtros } from "@/components/filtros";
import { ListaTrabajos } from "@/components/lista-trabajos";
import { leerPagina, Paginacion, POR_PAGINA, url } from "@/components/paginacion";
import { SelectorAuto } from "@/components/selector-auto";
import { Cargando, claseBotonSecundario, claseInput, EnlaceBoton, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Trabajos" };

export default function PaginaTrabajos(props: PageProps<"/panel/trabajos">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Listado searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Listado({ searchParams }: { searchParams: PageProps<"/panel/trabajos">["searchParams"] }) {
  const usuario = await exigirUsuarioEmpresa();
  const parametros = await searchParams;
  const filtro: FiltroTrabajos = esFiltro(parametros.filtro) ? parametros.filtro : "abiertos";
  const busqueda = typeof parametros.q === "string" ? parametros.q.trim().slice(0, 100) : "";
  const pagina = leerPagina(parametros.p);
  const propietario = esPropietario(usuario);

  // Un técnico solo ve los trabajos que tiene asignados; el responsable puede filtrar por técnico.
  const tecnicos = propietario ? await listarTecnicos(usuario.empresaId) : [];
  const elegido = typeof parametros.tecnico === "string" ? parametros.tecnico : "";
  const tecnico = propietario
    ? elegido === "sin" || tecnicos.some((t) => t.id === elegido)
      ? elegido
      : ""
    : usuario.id;

  const opciones = { filtro, busqueda, tecnicoId: tecnico || undefined };
  const [trabajos, cuentas] = await Promise.all([
    listarTrabajos(usuario.empresaId, { ...opciones, limite: POR_PAGINA, desde: (pagina - 1) * POR_PAGINA }),
    contarTrabajos(usuario.empresaId, opciones),
  ]);
  const enlace = (cambios: Record<string, string | number>) =>
    url("/panel/trabajos", { filtro, q: busqueda, tecnico: propietario ? tecnico : "", ...cambios });

  return (
    <div className="space-y-4">
      <Encabezado titulo={propietario ? "Trabajos y siniestros" : "Mis trabajos"}>
        {propietario && <EnlaceBoton nuevo href="/panel/trabajos/nuevo">Nuevo</EnlaceBoton>}
      </Encabezado>
      <Filtros
        activo={filtro}
        opciones={(Object.keys(FILTROS_TRABAJOS) as FiltroTrabajos[]).map((clave) => ({
          clave,
          texto: FILTROS_TRABAJOS[clave].texto,
          cuenta: cuentas[clave],
          href: enlace({ filtro: clave, p: 1 }),
        }))}
      />

      <form action="/panel/trabajos" className="flex flex-col gap-2 sm:flex-row" role="search">
        <input type="hidden" name="filtro" value={filtro} />
        <div className="flex flex-1 gap-2">
          <input
            type="search"
            name="q"
            defaultValue={busqueda}
            maxLength={100}
            placeholder="Buscar por nº, título, cliente, teléfono, nº de siniestro…"
            aria-label="Buscar trabajos"
            className={claseInput}
          />
          <button type="submit" className={claseBotonSecundario}>
            Buscar
          </button>
        </div>
        {propietario && tecnicos.length > 0 && (
          <SelectorAuto name="tecnico" defaultValue={tecnico} aria-label="Técnico" className="sm:w-56">
            <option value="">Todos los técnicos</option>
            <option value="sin">Sin asignar</option>
            {tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </SelectorAuto>
        )}
      </form>

      <ListaTrabajos
        trabajos={trabajos}
        vacio={busqueda ? `No hay resultados para «${busqueda}».` : "No hay trabajos en esta lista."}
      />
      <Paginacion pagina={pagina} total={cuentas[filtro]} enlace={(p) => enlace({ p })} />
    </div>
  );
}
