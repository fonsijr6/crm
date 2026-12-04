import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirPropietario } from "@/lib/dal";
import { telefonoWhatsApp } from "@/lib/avisos";
import { DIAS_ATRASO, nombreMetodo } from "@/lib/cobros";
import {
  cobradoEsteMes,
  FILTROS_COBROS,
  listarCobrosRecibidos,
  listarPorCobrar,
  totalesPorCobrar,
  type FiltroCobros,
  type FilaPorCobrar,
} from "@/lib/consultas-cobros";
import { verFecha } from "@/lib/fechas";
import { verEuros, verFechaCorta } from "@/lib/importes";
import { AvisoRapido } from "@/components/avisos";
import { EtiquetaEstado } from "@/components/estado";
import { Filtros } from "@/components/filtros";
import { IconoAseguradora } from "@/components/iconos";
import { Cargando, Encabezado, Pastilla, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Cobros" };

const esFiltro = (v: unknown): v is FiltroCobros => typeof v === "string" && v in FILTROS_COBROS;

export default function PaginaCobros(props: PageProps<"/panel/cobros">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Cobros searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Cobros({ searchParams }: { searchParams: PageProps<"/panel/cobros">["searchParams"] }) {
  const usuario = await exigirPropietario();
  const parametros = await searchParams;
  const filtro: FiltroCobros = esFiltro(parametros.filtro) ? parametros.filtro : "todos";

  const [pendientes, esteMes] = await Promise.all([
    listarPorCobrar(usuario.empresaId),
    cobradoEsteMes(usuario.empresaId),
  ]);
  const totales = totalesPorCobrar(pendientes);

  const cifras = [
    { texto: "Por cobrar", valor: totales.totalCentimos, href: "/panel/cobros" },
    { texto: "De clientes", valor: totales.clientesCentimos, href: "/panel/cobros?filtro=particulares" },
    { texto: "De aseguradoras", valor: totales.aseguradorasCentimos, href: "/panel/cobros?filtro=aseguradoras" },
    { texto: "Cobrado este mes", valor: esteMes, href: "/panel/cobros?filtro=recibidos" },
  ];

  const lista = pendientes.filter((f) =>
    filtro === "particulares" ? f.origen === "particular" : filtro === "aseguradoras" ? f.origen === "aseguradora" : true,
  );

  return (
    <div className="space-y-5">
      <Encabezado
        titulo="Cobros"
        subtitulo="Trabajos terminados que aún no te han pagado, del más antiguo al más reciente."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cifras.map((c) => (
          <Link key={c.texto} href={c.href}>
            <Tarjeta className="transition hover:border-zinc-300">
              <p className="cifra text-2xl text-zinc-950 sm:text-3xl">{verEuros(c.valor)}</p>
              <p className="text-sm text-zinc-600">{c.texto}</p>
            </Tarjeta>
          </Link>
        ))}
      </div>

      <Filtros
        activo={filtro}
        opciones={(Object.keys(FILTROS_COBROS) as FiltroCobros[]).map((clave) => ({
          clave,
          texto: FILTROS_COBROS[clave].texto,
          href: clave === "todos" ? "/panel/cobros" : `/panel/cobros?filtro=${clave}`,
        }))}
      />

      {filtro === "recibidos" ? (
        <Suspense fallback={<Cargando />}>
          <CobrosRecibidos empresaId={usuario.empresaId} />
        </Suspense>
      ) : (
        <>
          {totales.sinImporte > 0 && filtro === "todos" && (
            <p className="text-sm text-zinc-600">
              {totales.sinImporte === 1
                ? "Hay 1 trabajo terminado sin importe: ábrelo y pon cuánto vas a cobrar."
                : `Hay ${totales.sinImporte} trabajos terminados sin importe: ábrelos y pon cuánto vas a cobrar.`}
            </p>
          )}
          <ListaPorCobrar
            filas={lista}
            empresa={usuario.empresaNombre ?? ""}
            remitente={usuario.nombre}
            vacio={
              filtro === "todos"
                ? "No tienes nada pendiente de cobro. Cuando termines un trabajo, aparecerá aquí hasta que lo cobres."
                : "No hay nada pendiente en esta lista."
            }
          />
        </>
      )}
    </div>
  );
}

function ListaPorCobrar({
  filas,
  empresa,
  remitente,
  vacio,
}: {
  filas: FilaPorCobrar[];
  empresa: string;
  remitente: string;
  vacio: string;
}) {
  if (filas.length === 0) {
    return <Tarjeta className="py-10 text-center text-sm text-zinc-600">{vacio}</Tarjeta>;
  }
  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {filas.map((f) => {
        const atrasado = f.dias >= DIAS_ATRASO;
        const direccion = [f.direccion, [f.codigoPostal, f.localidad].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        return (
          <li key={f.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
            <Link href={`/panel/trabajos/${f.id}#cobro`} className="flex min-w-0 flex-1 gap-3 hover:text-marca-700">
              <span
                className={`cifra w-14 shrink-0 pt-px text-center text-sm leading-6 ${atrasado ? "font-bold text-red-700" : "text-zinc-500"}`}
                title={`Terminado hace ${f.dias} días`}
              >
                {f.dias === 0 ? "hoy" : `${f.dias} d`}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-6 text-zinc-950">
                  <span className="cifra text-marca-700">#{f.numero}</span> {f.titulo}
                </span>
                <span className="block truncate text-sm text-zinc-600">
                  {f.origen === "aseguradora" ? (
                    <span className="inline-flex items-center gap-1">
                      <IconoAseguradora />
                      {f.aseguradoraNombre ?? "Aseguradora"}
                      {f.numeroSiniestro && <span className="cifra text-zinc-700">{f.numeroSiniestro}</span>}
                      <span className="text-zinc-400">· {f.clienteNombre}</span>
                    </span>
                  ) : (
                    f.clienteNombre
                  )}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                  <EtiquetaEstado estado={f.estado} />
                  {f.cobradoCentimos > 0 && <span>Cobrado a cuenta {verEuros(f.cobradoCentimos)}</span>}
                  {f.ultimoRecordatorio && <span>Recordado el {verFecha(f.ultimoRecordatorio)}</span>}
                </span>
              </span>
              <span className="shrink-0 text-right">
                {f.pendienteCentimos === null ? (
                  <Pastilla className="bg-zinc-200 text-zinc-800">Sin importe</Pastilla>
                ) : (
                  <span className="cifra text-lg text-zinc-950">{verEuros(f.pendienteCentimos)}</span>
                )}
              </span>
            </Link>
            {f.origen === "particular" && f.pendienteCentimos !== null && (
              <div className="sm:w-40 sm:shrink-0">
                <AvisoRapido
                  trabajoId={f.id}
                  tipo="cobro"
                  telefono={telefonoWhatsApp(f.clienteTelefono)}
                  hecho={f.recordadoHacePoco}
                  textoHecho="Recordado"
                  bloque
                  datos={{
                    cliente: f.clienteNombre,
                    empresa,
                    remitente,
                    titulo: f.titulo,
                    fechaCita: f.fechaCita?.toISOString() ?? null,
                    direccion: direccion || null,
                    tecnico: null,
                    pendienteCentimos: f.pendienteCentimos,
                  }}
                >
                  Recordar pago
                </AvisoRapido>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

async function CobrosRecibidos({ empresaId }: { empresaId: string }) {
  const lista = await listarCobrosRecibidos(empresaId);
  if (lista.length === 0) {
    return (
      <Tarjeta className="py-10 text-center text-sm text-zinc-600">
        Aún no has anotado ningún cobro. Se anotan desde la ficha de cada trabajo.
      </Tarjeta>
    );
  }
  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {lista.map((c) => (
        <li key={c.id}>
          <Link
            href={`/panel/trabajos/${c.trabajoId}#cobro`}
            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-marca-50 sm:gap-4 sm:px-5"
          >
            <span className="w-24 shrink-0 text-sm text-zinc-600">{verFechaCorta(c.fecha)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-zinc-950">
                <span className="cifra text-marca-700">#{c.numero}</span> {c.titulo}
              </span>
              <span className="block truncate text-sm text-zinc-600">
                {c.origen === "aseguradora" ? (c.aseguradoraNombre ?? "Aseguradora") : c.clienteNombre} ·{" "}
                {nombreMetodo[c.metodo]}
                {c.nota && ` · ${c.nota}`}
              </span>
            </span>
            <span className="cifra shrink-0 text-lg text-zinc-950">{verEuros(c.importeCentimos)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
