import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { empresas, usuarios } from "@/db/schema";
import { exigirSuperadmin } from "@/lib/dal";
import { Cargando, EnlaceBoton, Insignia, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Empresas · Administración" };

export default function PaginaAdmin() {
  return (
    <Suspense fallback={<Cargando />}>
      <ListadoEmpresas />
    </Suspense>
  );
}

async function ListadoEmpresas() {
  await exigirSuperadmin();

  const lista = await db
    .select({
      id: empresas.id,
      nombre: empresas.nombre,
      gremio: empresas.gremio,
      localidad: empresas.localidad,
      activa: empresas.activa,
      creadoEn: empresas.creadoEn,
      numUsuarios: count(usuarios.id),
    })
    .from(empresas)
    .leftJoin(usuarios, eq(usuarios.empresaId, empresas.id))
    .groupBy(empresas.id)
    .orderBy(desc(empresas.creadoEn));

  const activas = lista.filter((e) => e.activa).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Empresas
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {lista.length === 0
              ? "Todavía no has dado de alta ninguna empresa."
              : `${lista.length} en total · ${activas} activas`}
          </p>
        </div>
        <EnlaceBoton href="/admin/empresas/nueva">+ Nueva empresa</EnlaceBoton>
      </div>

      {lista.length === 0 ? (
        <Tarjeta className="py-12 text-center">
          <p className="text-zinc-600 dark:text-zinc-400">
            Da de alta tu primera empresa para que pueda empezar a usar el CRM.
          </p>
        </Tarjeta>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
          {lista.map((empresa) => (
            <li key={empresa.id}>
              <Link
                href={`/admin/empresas/${empresa.id}`}
                className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-zinc-950 dark:text-zinc-50">{empresa.nombre}</p>
                  <p className="truncate text-sm text-zinc-500">
                    {[empresa.gremio, empresa.localidad].filter(Boolean).join(" · ") || "Sin datos"}
                    {" · "}
                    {empresa.numUsuarios} {empresa.numUsuarios === 1 ? "usuario" : "usuarios"}
                  </p>
                </div>
                <Insignia activa={empresa.activa} si="Activa" no="Suspendida" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
