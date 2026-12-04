import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { borrarPresupuesto } from "@/acciones/presupuestos";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { obtenerPresupuesto } from "@/lib/consultas-presupuestos";
import { verFechaHora } from "@/lib/fechas";
import { esEditable, estadoVisible, verFechaCorta, verNumeroPresupuesto } from "@/lib/importes";
import { presupuestoAccesible } from "@/lib/presupuestos";
import { correoConfigurado } from "@/lib/correo";
import { BotonBorrar } from "@/components/boton-borrar";
import { IconoDocumento } from "@/components/iconos";
import { DetalleLineas, EtiquetaPresupuesto } from "@/components/presupuesto";
import { Aviso, Cargando, claseBotonSecundario, Encabezado, Tarjeta } from "@/components/ui";
import { EnviarPresupuesto, MarcarRespuesta } from "./paneles";

export const metadata: Metadata = { title: "Presupuesto" };

export default function PaginaPresupuesto(props: PageProps<"/panel/presupuestos/[id]">) {
  return (
    <Suspense fallback={<Cargando lineas={4} />}>
      <Detalle params={props.params} />
    </Suspense>
  );
}

async function Detalle({ params }: { params: PageProps<"/panel/presupuestos/[id]">["params"] }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id } = await params;
  const acceso = await presupuestoAccesible(id, usuario);
  if (!acceso) notFound();
  const p = await obtenerPresupuesto(acceso.id);
  if (!p) notFound();

  const ref = verNumeroPresupuesto(p.anio, p.numero);
  const editable = esEditable(p.estado);
  const visible = estadoVisible(p.estado, p.validoHasta);
  const direccion = [p.clienteDireccion, [p.clienteCodigoPostal, p.clienteLocalidad].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <Encabezado
        titulo={ref}
        volver={{ href: "/panel/presupuestos", texto: "Presupuestos" }}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <EtiquetaPresupuesto estado={p.estado} validoHasta={p.validoHasta} />
            <span>{p.titulo}</span>
          </span>
        }
      >
        <a href={`/archivos/presupuesto/${p.id}/pdf`} download className={claseBotonSecundario}>
          <IconoDocumento />
          PDF
        </a>
        {editable && (
          <Link href={`/panel/presupuestos/${p.id}/editar`} className={claseBotonSecundario}>
            Editar
          </Link>
        )}
      </Encabezado>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-6">
          <Tarjeta>
            <DetalleLineas lineas={p.lineas} />
          </Tarjeta>
          {p.notas && (
            <Tarjeta className="space-y-2">
              <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Condiciones y notas</h2>
              <p className="whitespace-pre-line text-sm text-zinc-700">{p.notas}</p>
            </Tarjeta>
          )}
        </div>

        <div className="space-y-6">
          {/* Respuesta del cliente */}
          {p.estado === "aceptado" && (
            <Tarjeta className="space-y-3">
              <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Aceptado</h2>
              <p className="text-sm text-zinc-700">
                {p.aceptadoPor ? `Por ${p.aceptadoPor}` : "Marcado como aceptado"}
                {p.respondidoEn && ` el ${verFechaHora(p.respondidoEn)}`}.
              </p>
              {p.firmaUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- archivo privado servido por la app
                <img
                  src={`/archivos/presupuesto/${p.id}/firma`}
                  alt={`Firma de ${p.aceptadoPor ?? "el cliente"}`}
                  className="h-24 w-full rounded-md border border-zinc-200 bg-white object-contain"
                />
              )}
              {p.trabajoId && (
                <Link href={`/panel/trabajos/${p.trabajoId}`} className={`${claseBotonSecundario} w-full`}>
                  Ir al trabajo #{p.trabajoNumero}
                </Link>
              )}
            </Tarjeta>
          )}
          {p.estado === "rechazado" && (
            <Aviso>
              Rechazado{p.respondidoEn && ` el ${verFechaHora(p.respondidoEn)}`}
              {p.motivoRechazo ? `: «${p.motivoRechazo}»` : "."}
            </Aviso>
          )}

          {editable && (
            <Tarjeta className="space-y-3">
              <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Enviar al cliente</h2>
              {visible === "caducado" ? (
                <p className="text-sm text-zinc-700">
                  Caducó el {verFechaCorta(p.validoHasta)}. Edítalo y pon una fecha de validez nueva para volver a
                  enviarlo.
                </p>
              ) : (
                <>
                  {p.enviadoEn && (
                    <p className="text-sm text-zinc-600">Enviado el {verFechaHora(p.enviadoEn)}.</p>
                  )}
                  <EnviarPresupuesto
                    presupuestoId={p.id}
                    enviado={p.estado === "enviado"}
                    emailCliente={p.clienteEmail}
                    correoAutomatico={correoConfigurado()}
                  />
                </>
              )}
            </Tarjeta>
          )}
          {editable && <MarcarRespuesta presupuestoId={p.id} />}

          <Tarjeta className="space-y-3">
            <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Cliente</h2>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-zinc-500">Nombre</dt>
                <dd>
                  <Link href={`/panel/clientes/${p.clienteId}`} className="font-semibold text-marca-700 hover:underline">
                    {p.clienteNombre}
                  </Link>
                </dd>
              </div>
              {p.clienteTelefono && (
                <div>
                  <dt className="text-zinc-500">Teléfono</dt>
                  <dd className="cifra text-zinc-950">{p.clienteTelefono}</dd>
                </div>
              )}
              {direccion && (
                <div>
                  <dt className="text-zinc-500">Dirección</dt>
                  <dd className="text-zinc-950">{direccion}</dd>
                </div>
              )}
              <div>
                <dt className="text-zinc-500">Válido hasta</dt>
                <dd className="text-zinc-950">{verFechaCorta(p.validoHasta)}</dd>
              </div>
              {p.trabajoId && p.estado !== "aceptado" && (
                <div>
                  <dt className="text-zinc-500">Trabajo</dt>
                  <dd>
                    <Link href={`/panel/trabajos/${p.trabajoId}`} className="font-semibold text-marca-700 hover:underline">
                      #{p.trabajoNumero} {p.trabajoTitulo}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </Tarjeta>

          {p.estado !== "aceptado" && (
            <BotonBorrar
              accion={borrarPresupuesto.bind(null, p.id)}
              pregunta={`¿Borrar el presupuesto ${ref}? No se puede deshacer.`}
              texto="Borrar presupuesto"
            />
          )}
        </div>
      </div>
    </div>
  );
}
