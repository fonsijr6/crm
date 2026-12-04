import Link from "next/link";
import type { FilaPresupuesto } from "@/lib/consultas-presupuestos";
import {
  calcularTotales,
  colorEstadoPresupuesto,
  estadoVisible,
  importeLinea,
  nombreEstadoPresupuesto,
  verCantidad,
  verEuros,
  verFechaCorta,
  verNumeroPresupuesto,
  verUnidad,
  type EstadoPresupuesto,
} from "@/lib/importes";
import { Pastilla, Tarjeta } from "./ui";

export function EtiquetaPresupuesto({ estado, validoHasta }: { estado: EstadoPresupuesto; validoHasta: string }) {
  const visible = estadoVisible(estado, validoHasta);
  return <Pastilla className={colorEstadoPresupuesto[visible]}>{nombreEstadoPresupuesto[visible]}</Pastilla>;
}

/** Lista de presupuestos: número, título, cliente, importe y estado. */
export function ListaPresupuestos({ presupuestos, vacio }: { presupuestos: FilaPresupuesto[]; vacio: string }) {
  if (presupuestos.length === 0) {
    return <Tarjeta className="py-10 text-center text-sm text-zinc-600">{vacio}</Tarjeta>;
  }
  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {presupuestos.map((p) => (
        <li key={p.id}>
          <Link
            href={`/panel/presupuestos/${p.id}`}
            className="grid gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-marca-50 sm:grid-cols-[8.5rem_1fr_auto] sm:items-start sm:px-5"
          >
            <span className="cifra leading-6 text-marca-700">{verNumeroPresupuesto(p.anio, p.numero)}</span>
            <span className="min-w-0">
              <span className="block font-semibold leading-6 text-zinc-950">{p.titulo}</span>
              <span className="block truncate text-sm text-zinc-600">
                {p.clienteNombre}
                {p.trabajoNumero !== null && ` · trabajo #${p.trabajoNumero}`}
                {" · "}válido hasta {verFechaCorta(p.validoHasta)}
              </span>
            </span>
            <span className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
              <span className="cifra text-lg text-zinc-950">{verEuros(p.totalCentimos)}</span>
              <EtiquetaPresupuesto estado={p.estado} validoHasta={p.validoHasta} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

type Linea = { concepto: string; unidad: string; cantidad: number; precioCentimos: number; ivaPorcentaje: number };

/** Tabla de conceptos con el desglose de IVA y el total (la ven el autónomo y el cliente). */
export function DetalleLineas({ lineas }: { lineas: Linea[] }) {
  const totales = calcularTotales(lineas);
  const variosIva = new Set(lineas.map((l) => l.ivaPorcentaje)).size > 1;

  return (
    <div className="space-y-4">
      {/* Escritorio: tabla */}
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b border-zinc-200 text-left text-xs tracking-wide text-zinc-500 uppercase">
            <th scope="col" className="py-2 pr-3 font-semibold">Concepto</th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">Cantidad</th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">Precio</th>
            {variosIva && <th scope="col" className="px-3 py-2 text-right font-semibold">IVA</th>}
            <th scope="col" className="py-2 pl-3 text-right font-semibold">Importe</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {lineas.map((l, i) => (
            <tr key={i}>
              <td className="py-3 pr-3 text-zinc-950">{l.concepto}</td>
              <td className="px-3 py-3 text-right whitespace-nowrap text-zinc-700">
                {verCantidad(l.cantidad)} {verUnidad(l.unidad)}
              </td>
              <td className="px-3 py-3 text-right whitespace-nowrap text-zinc-700">{verEuros(l.precioCentimos)}</td>
              {variosIva && <td className="px-3 py-3 text-right text-zinc-700">{l.ivaPorcentaje} %</td>}
              <td className="cifra py-3 pl-3 text-right whitespace-nowrap text-zinc-950">{verEuros(importeLinea(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Móvil: una ficha por concepto */}
      <ul className="divide-y divide-zinc-100 sm:hidden">
        {lineas.map((l, i) => (
          <li key={i} className="flex items-start justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block text-zinc-950">{l.concepto}</span>
              <span className="block text-sm text-zinc-600">
                {verCantidad(l.cantidad)} {verUnidad(l.unidad)} × {verEuros(l.precioCentimos)}
                {variosIva && ` · IVA ${l.ivaPorcentaje} %`}
              </span>
            </span>
            <span className="cifra shrink-0 text-zinc-950">{verEuros(importeLinea(l))}</span>
          </li>
        ))}
      </ul>

      <dl className="ml-auto max-w-xs space-y-1.5 border-t border-zinc-200 pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-zinc-600">Base imponible</dt>
          <dd className="cifra text-zinc-950">{verEuros(totales.baseCentimos)}</dd>
        </div>
        {totales.porTipo.map((t) => (
          <div key={t.porcentaje} className="flex justify-between gap-4">
            <dt className="text-zinc-600">{t.porcentaje === 0 ? "Exento de IVA" : `IVA ${t.porcentaje} %`}</dt>
            <dd className="cifra text-zinc-950">{verEuros(t.cuotaCentimos)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 border-t border-zinc-200 pt-2">
          <dt className="font-bold text-zinc-950">Total</dt>
          <dd className="rotulo text-2xl text-zinc-950 sm:text-3xl">{verEuros(totales.totalCentimos)}</dd>
        </div>
      </dl>
    </div>
  );
}
