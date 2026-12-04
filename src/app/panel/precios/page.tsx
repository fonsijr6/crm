import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirPropietario } from "@/lib/dal";
import { listarConceptos } from "@/lib/consultas-presupuestos";
import { verEuros, verUnidad } from "@/lib/importes";
import { FormularioConcepto } from "@/components/formulario-concepto";
import { Cargando, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Lista de precios" };

export default function PaginaPrecios() {
  return (
    <div className="space-y-6">
      <Encabezado
        titulo="Lista de precios"
        subtitulo="Tus servicios y materiales con su precio. Al hacer un presupuesto, se eligen de aquí."
        volver={{ href: "/panel/presupuestos", texto: "Presupuestos" }}
      />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const usuario = await exigirPropietario();
  const conceptos = await listarConceptos(usuario.empresaId);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-label="Servicios y materiales">
        {conceptos.length === 0 ? (
          <Tarjeta className="space-y-2 py-10 text-center">
            <p className="font-semibold text-zinc-950">Tu lista está vacía</p>
            <p className="mx-auto max-w-md text-sm text-zinc-600">
              Añade lo que cobras más a menudo: la hora de trabajo, el desplazamiento, los materiales que más usas… También
              puedes guardar en la lista cualquier línea nueva mientras haces un presupuesto.
            </p>
          </Tarjeta>
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            {conceptos.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/panel/precios/${c.id}`}
                  className="flex items-baseline justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-marca-50 sm:px-5"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-zinc-950">{c.nombre}</span>
                    <span className="block text-xs text-zinc-500">IVA {c.ivaPorcentaje} %</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="cifra text-zinc-950">{verEuros(c.precioCentimos)}</span>
                    <span className="text-sm text-zinc-600"> / {verUnidad(c.unidad)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Añadir a la lista</h2>
        <FormularioConcepto />
      </Tarjeta>
    </div>
  );
}
