import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { aseguradoras, trabajos } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { ESTADOS_ABIERTOS } from "@/lib/etiquetas";
import { Cargando, EnlaceBoton, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Aseguradoras" };

export default function PaginaAseguradoras() {
  return (
    <div className="space-y-5">
      <Encabezado titulo="Aseguradoras" subtitulo="Compañías que te envían siniestros.">
        <EnlaceBoton nuevo href="/panel/aseguradoras/nueva">Nueva aseguradora</EnlaceBoton>
      </Encabezado>
      <Suspense fallback={<Cargando />}>
        <Listado />
      </Suspense>
    </div>
  );
}

async function Listado() {
  const usuario = await exigirPropietario();

  const lista = await db
    .select({
      id: aseguradoras.id,
      nombre: aseguradoras.nombre,
      telefono: aseguradoras.telefono,
      personaContacto: aseguradoras.personaContacto,
      total: sql<number>`count(${trabajos.id})`.mapWith(Number),
      abiertos: sql<number>`count(${trabajos.id}) filter (where ${inArray(trabajos.estado, ESTADOS_ABIERTOS)})`.mapWith(Number),
      // Terminados y aún sin cobrar (los mismos que salen en «Cobros»).
      pendientesCobro: sql<number>`count(${trabajos.id}) filter (where ${trabajos.estado} in ('finalizado', 'facturado'))`.mapWith(Number),
    })
    .from(aseguradoras)
    .leftJoin(trabajos, eq(trabajos.aseguradoraId, aseguradoras.id))
    .where(eq(aseguradoras.empresaId, usuario.empresaId))
    .groupBy(aseguradoras.id)
    .orderBy(asc(aseguradoras.nombre));

  if (lista.length === 0) {
    return (
      <Tarjeta className="py-10 text-center text-sm text-zinc-600">
        Todavía no tienes aseguradoras. También puedes crearlas al registrar un siniestro.
      </Tarjeta>
    );
  }

  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {lista.map((a) => (
        <li key={a.id}>
          <Link
            href={`/panel/aseguradoras/${a.id}`}
            className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-zinc-50"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-zinc-950">{a.nombre}</p>
              <p className="truncate text-sm text-zinc-500">
                {[a.personaContacto, a.telefono].filter(Boolean).join(" · ") || "Sin datos de contacto"}
              </p>
            </div>
            <div className="shrink-0 text-right text-sm">
              <p className="text-zinc-950">
                {a.abiertos} {a.abiertos === 1 ? "abierto" : "abiertos"}
                <span className="text-zinc-500"> / {a.total}</span>
              </p>
              {a.pendientesCobro > 0 && (
                <p className="text-xs font-medium text-amber-700">
                  {a.pendientesCobro} pendiente{a.pendientesCobro === 1 ? "" : "s"} de cobro
                </p>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
