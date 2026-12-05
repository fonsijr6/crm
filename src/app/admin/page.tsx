import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { empresas, pagosSuscripcion, usuarios } from "@/db/schema";
import { exigirSuperadmin } from "@/lib/dal";
import { pagadoHastaSql } from "@/lib/consultas-suscripcion";
import { hoyMadrid, verEuros } from "@/lib/importes";
import {
  colorEstadoSuscripcion,
  estadoSuscripcion,
  nombreEstadoSuscripcion,
  resumenSuscripcion,
} from "@/lib/suscripcion";
import { Aviso, Cargando, EnlaceBoton, Insignia, Pastilla, Tarjeta } from "@/components/ui";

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
      cuotaCentimos: empresas.cuotaCentimos,
      pruebaHasta: empresas.pruebaHasta,
      pagadoHasta: pagadoHastaSql,
      creadoEn: empresas.creadoEn,
      numUsuarios: count(usuarios.id),
    })
    .from(empresas)
    .leftJoin(usuarios, eq(usuarios.empresaId, empresas.id))
    .groupBy(empresas.id)
    .orderBy(desc(empresas.creadoEn));

  const hoy = hoyMadrid();
  const [delMes] = await db
    .select({ total: sql<number>`coalesce(sum(${pagosSuscripcion.importeCentimos}), 0)`.mapWith(Number) })
    .from(pagosSuscripcion)
    .where(and(gte(pagosSuscripcion.fecha, `${hoy.slice(0, 8)}01`), eq(pagosSuscripcion.confirmado, true)));
  const porConfirmar = await db
    .selectDistinct({ id: empresas.id, nombre: empresas.nombre })
    .from(pagosSuscripcion)
    .innerJoin(empresas, eq(empresas.id, pagosSuscripcion.empresaId))
    .where(eq(pagosSuscripcion.confirmado, false));

  const filas = lista.map((e) => ({ ...e, suscripcion: estadoSuscripcion(e, hoy) }));
  const activas = filas.filter((e) => e.activa);
  const pagando = activas.filter((e) => ["al_dia", "vence_pronto"].includes(e.suscripcion.estado));
  const cuotasAlMes = pagando.reduce((s, e) => s + (e.cuotaCentimos ?? 0), 0);
  const enPrueba = activas.filter((e) => e.suscripcion.estado === "prueba").length;
  const pendientes = activas.filter((e) => e.suscripcion.estado === "vencida").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">
            Empresas
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            {lista.length === 0
              ? "Todavía no has dado de alta ninguna empresa."
              : `${lista.length} en total · ${activas.length} activas`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/admin/ajustes" className="text-sm font-medium text-marca-700 hover:underline">
            Mis datos de facturación
          </Link>
          <EnlaceBoton nuevo href="/admin/empresas/nueva">Nueva empresa</EnlaceBoton>
        </div>
      </div>

      {porConfirmar.length > 0 && (
        <Aviso tipo="info">
          Te han avisado de un pago y falta que lo confirmes:{" "}
          {porConfirmar.map((e, i) => (
            <span key={e.id}>
              {i > 0 && ", "}
              <Link href={`/admin/empresas/${e.id}`} className="font-semibold underline">
                {e.nombre}
              </Link>
            </span>
          ))}
          .
        </Aviso>
      )}

      {lista.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Cifra etiqueta="Cobrado este mes" valor={verEuros(delMes?.total ?? 0)} />
          <Cifra etiqueta="Cuotas al mes" valor={verEuros(cuotasAlMes)} ayuda={`${pagando.length} al día`} />
          <Cifra etiqueta="En prueba" valor={String(enPrueba)} />
          <Cifra etiqueta="Pago pendiente" valor={String(pendientes)} alerta={pendientes > 0} />
        </dl>
      )}

      {lista.length === 0 ? (
        <Tarjeta className="py-12 text-center">
          <p className="text-zinc-600">
            Da de alta tu primera empresa para que pueda empezar a usar el CRM.
          </p>
        </Tarjeta>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {filas.map((empresa) => (
            <li key={empresa.id}>
              <Link
                href={`/admin/empresas/${empresa.id}`}
                className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-zinc-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-zinc-950">{empresa.nombre}</p>
                  <p className="truncate text-sm text-zinc-500">
                    {[empresa.gremio, empresa.localidad].filter(Boolean).join(" · ") || "Sin datos"}
                    {" · "}
                    {empresa.numUsuarios} {empresa.numUsuarios === 1 ? "usuario" : "usuarios"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {empresa.activa ? (
                    <Pastilla className={colorEstadoSuscripcion[empresa.suscripcion.estado]}>
                      {nombreEstadoSuscripcion[empresa.suscripcion.estado]}
                    </Pastilla>
                  ) : (
                    <Insignia activa={false} si="Activa" no="Suspendida" />
                  )}
                  {empresa.activa && empresa.suscripcion.estado !== "sin_cuota" && (
                    <span className="text-xs text-zinc-500">{resumenSuscripcion(empresa.suscripcion)}</span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Cifra({ etiqueta, valor, ayuda, alerta = false }: { etiqueta: string; valor: string; ayuda?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-xl border bg-white px-4 py-3 ${alerta ? "border-red-200" : "border-zinc-200"}`}>
      <dt className="text-xs font-medium text-zinc-500">{etiqueta}</dt>
      <dd className={`cifra text-xl ${alerta ? "text-red-700" : "text-zinc-950"}`}>{valor}</dd>
      {ayuda && <dd className="text-xs text-zinc-500">{ayuda}</dd>}
    </div>
  );
}
