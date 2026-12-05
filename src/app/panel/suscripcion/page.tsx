import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirPropietario } from "@/lib/dal";
import { nombreMetodo } from "@/lib/cobros";
import { ajustesDeFacturacion, pagosDe, suscripcionDe } from "@/lib/consultas-suscripcion";
import { nombreDocumento, verNumeroDocumento } from "@/lib/facturas";
import { verEuros, verFechaCorta } from "@/lib/importes";
import {
  colorEstadoSuscripcion,
  estadoSuscripcion,
  nombreEstadoSuscripcion,
  resumenSuscripcion,
} from "@/lib/suscripcion";
import { Cargando, Encabezado, Pastilla, Tarjeta } from "@/components/ui";
import { FormularioAvisoPago } from "./aviso-pago";

export const metadata: Metadata = { title: "Suscripción" };

export default function PaginaSuscripcion() {
  return (
    <Suspense fallback={<Cargando />}>
      <Suscripcion />
    </Suspense>
  );
}

async function Suscripcion() {
  const usuario = await exigirPropietario();
  const [datos, pagos, ajustes] = await Promise.all([
    suscripcionDe(usuario.empresaId),
    pagosDe(usuario.empresaId),
    ajustesDeFacturacion(),
  ]);
  if (!datos) return null;

  const s = estadoSuscripcion(datos);
  const pendiente = pagos.some((p) => !p.confirmado);
  const formasDePago = [
    ajustes?.bizum && { titulo: "Bizum", valor: ajustes.bizum },
    ajustes?.iban && { titulo: "Transferencia (IBAN)", valor: ajustes.iban.replace(/(.{4})/g, "$1 ").trim() },
  ].filter((f): f is { titulo: string; valor: string } => !!f);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado titulo="Suscripción" subtitulo={`Tu plan de Plumiks, cómo pagarlo y tus ${ajustes?.emiteFacturas ? "facturas" : "recibos"}.`} />

      <Tarjeta className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Tu plan</h2>
          <Pastilla className={colorEstadoSuscripcion[s.estado]}>{nombreEstadoSuscripcion[s.estado]}</Pastilla>
        </div>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Cuota</dt>
            <dd className="text-zinc-950">
              {datos.cuotaCentimos === null
                ? "Pendiente de acordar"
                : datos.cuotaCentimos === 0
                  ? "Gratis"
                  : `${verEuros(datos.cuotaCentimos)} al mes${ajustes?.emiteFacturas ? " (IVA incluido)" : ""}`}
            </dd>
          </div>
          {s.estado !== "sin_cuota" && (
            <div>
              <dt className="text-zinc-500">Situación</dt>
              <dd className="text-zinc-950">
                {resumenSuscripcion(s)}
                {s.hasta && ` (${verFechaCorta(s.hasta)})`}
              </dd>
            </div>
          )}
        </dl>
      </Tarjeta>

      {datos.cuotaCentimos !== 0 && (
        <Tarjeta className="space-y-4">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Cómo pagar</h2>
          {formasDePago.length === 0 && !ajustes?.instruccionesPago ? (
            <p className="text-sm text-zinc-600">Ponte en contacto con nosotros y te diremos cómo pagar.</p>
          ) : (
            <>
              {formasDePago.length > 0 && (
                <dl className="grid gap-3 sm:grid-cols-2">
                  {formasDePago.map((f) => (
                    <div key={f.titulo} className="rounded-lg border border-zinc-200 px-4 py-3">
                      <dt className="text-xs font-medium text-zinc-500">{f.titulo}</dt>
                      <dd className="cifra text-base break-words text-zinc-950 select-all sm:text-lg">{f.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {formasDePago.length > 0 && (
                <p className="text-sm text-zinc-600">
                  Concepto: <span className="font-semibold text-zinc-950 select-all">Plumiks {usuario.empresaNombre}</span>
                  {ajustes?.nombre && <> · Titular: {ajustes.nombre}</>}
                </p>
              )}
              {ajustes?.instruccionesPago && <p className="text-sm whitespace-pre-line text-zinc-700">{ajustes.instruccionesPago}</p>}
            </>
          )}

          <div className="border-t border-zinc-200 pt-4">
            {pendiente ? (
              <p className="rounded-md bg-franja-suave px-3 py-2 text-sm text-amber-900">
                Nos has avisado de un pago. En cuanto comprobemos que nos ha llegado, lo verás confirmado aquí.
              </p>
            ) : (
              <FormularioAvisoPago cuotaCentimos={datos.cuotaCentimos} />
            )}
          </div>
        </Tarjeta>
      )}

      {pagos.length > 0 && (
        <Tarjeta className="space-y-3">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">{ajustes?.emiteFacturas ? "Pagos y facturas" : "Pagos y recibos"}</h2>
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {pagos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="cifra text-zinc-950">{verEuros(p.importeCentimos)}</span>
                    {!p.confirmado && <Pastilla className="bg-franja-suave text-amber-900">Por confirmar</Pastilla>}
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {verFechaCorta(p.fecha)} · {nombreMetodo[p.metodo]} · del {verFechaCorta(p.cubreDesde)} al {verFechaCorta(p.cubreHasta)}
                  </span>
                </span>
                {p.facturaId && p.facturaTipo && p.facturaAnio && p.facturaNumero && (
                  <Link
                    href={`/archivos/factura/${p.facturaId}/pdf`}
                    prefetch={false}
                    className="font-medium text-marca-700 hover:underline"
                  >
                    {nombreDocumento[p.facturaTipo]} {verNumeroDocumento(p.facturaTipo, p.facturaAnio, p.facturaNumero)} (PDF)
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  );
}
