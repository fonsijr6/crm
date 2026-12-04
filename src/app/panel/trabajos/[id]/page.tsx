import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import { db } from "@/db";
import { adjuntos, aseguradoras, clientes, eventosTrabajo, partesTrabajo, trabajos, usuarios, valoraciones } from "@/db/schema";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { ESTADOS, ESTADOS_ABIERTOS, ESTADOS_TECNICO, nombreEstado, type Estado } from "@/lib/etiquetas";
import { aInputFecha, verCita, verDuracion, verFecha, verFechaHora } from "@/lib/fechas";
import { ESTADOS_VALORABLES } from "@/lib/valoraciones";
import { Estrellas } from "@/components/estrellas";
import { GaleriaFotos, SubirFotos } from "@/components/fotos";
import { EtiquetaEstado, EtiquetaPrioridad } from "@/components/estado";
import { Cargando, claseBotonSecundario, Encabezado, Tarjeta } from "@/components/ui";
import { EmpezarParte, PanelAsignacion, PanelEstado, PedirValoracion } from "./paneles";
import { IconoCita, IconoHecho, IconoMas, IconoRuta, IconoTecnico, IconoTelefono } from "@/components/iconos";
import { EtiquetaPresupuesto } from "@/components/presupuesto";
import { AvisarCliente } from "@/components/avisos";
import { avisosDisponibles, nombreAviso, telefonoWhatsApp } from "@/lib/avisos";
import { listarPresupuestos } from "@/lib/consultas-presupuestos";
import { verEuros, verNumeroPresupuesto } from "@/lib/importes";
import { cobrosDelTrabajo, totalPresupuestosAceptados } from "@/lib/consultas-cobros";
import { ESTADOS_POR_COBRAR, pendienteDe } from "@/lib/cobros";
import { PanelCobro } from "@/components/cobro";

export const metadata: Metadata = { title: "Trabajo" };

const tecnico = alias(usuarios, "tecnico");

export default function PaginaTrabajo(props: PageProps<"/panel/trabajos/[id]">) {
  return (
    <Suspense fallback={<Cargando lineas={4} />}>
      <Ficha params={props.params} />
    </Suspense>
  );
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [fila] = await db
    .select({
      trabajo: trabajos,
      cliente: {
        id: clientes.id,
        nombre: clientes.nombre,
        telefono: clientes.telefono,
        email: clientes.email,
      },
      aseguradora: { id: aseguradoras.id, nombre: aseguradoras.nombre, telefono: aseguradoras.telefono },
      tecnicoNombre: tecnico.nombre,
    })
    .from(trabajos)
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(aseguradoras, eq(aseguradoras.id, trabajos.aseguradoraId))
    .leftJoin(tecnico, eq(tecnico.id, trabajos.tecnicoId))
    // El filtro por empresa impide abrir trabajos de otras empresas aunque se conozca el id.
    .where(and(eq(trabajos.id, id), eq(trabajos.empresaId, usuario.empresaId)));
  if (!fila) notFound();

  const { trabajo: t, cliente, aseguradora } = fila;
  // Un técnico solo puede abrir los trabajos que tiene asignados.
  const propietario = esPropietario(usuario);
  if (!propietario && t.tecnicoId !== usuario.id) notFound();

  const [historial, tecnicos, partes, fotos, [valoracion], cobros, sugerido] = await Promise.all([
    db
      .select({
        id: eventosTrabajo.id,
        estadoAnterior: eventosTrabajo.estadoAnterior,
        estadoNuevo: eventosTrabajo.estadoNuevo,
        nota: eventosTrabajo.nota,
        aviso: eventosTrabajo.aviso,
        creadoEn: eventosTrabajo.creadoEn,
        autor: usuarios.nombre,
      })
      .from(eventosTrabajo)
      .leftJoin(usuarios, eq(usuarios.id, eventosTrabajo.usuarioId))
      .where(eq(eventosTrabajo.trabajoId, t.id))
      .orderBy(desc(eventosTrabajo.creadoEn)),
    db
      .select({ id: usuarios.id, nombre: usuarios.nombre })
      .from(usuarios)
      .where(and(eq(usuarios.empresaId, usuario.empresaId), eq(usuarios.activo, true)))
      .orderBy(asc(usuarios.nombre)),
    db
      .select({
        id: partesTrabajo.id,
        inicio: partesTrabajo.inicio,
        fin: partesTrabajo.fin,
        firmadoEn: partesTrabajo.firmadoEn,
        tecnico: usuarios.nombre,
      })
      .from(partesTrabajo)
      .leftJoin(usuarios, eq(usuarios.id, partesTrabajo.tecnicoId))
      .where(eq(partesTrabajo.trabajoId, t.id))
      .orderBy(desc(partesTrabajo.inicio)),
    db
      .select({
        id: adjuntos.id,
        subidoPor: adjuntos.subidoPor,
        parteFirmado: partesTrabajo.firmadoEn,
      })
      .from(adjuntos)
      .leftJoin(partesTrabajo, eq(partesTrabajo.id, adjuntos.parteId))
      .where(eq(adjuntos.trabajoId, t.id))
      .orderBy(asc(adjuntos.creadoEn)),
    db
      .select({
        puntuacion: valoraciones.puntuacion,
        comentario: valoraciones.comentario,
        respondidaEn: valoraciones.respondidaEn,
        creadoEn: valoraciones.creadoEn,
        expiraEn: valoraciones.expiraEn,
        caducada: sql<boolean>`${valoraciones.expiraEn} <= now()`,
      })
      .from(valoraciones)
      .where(eq(valoraciones.trabajoId, t.id)),
    // Los cobros solo los lleva el responsable.
    propietario ? cobrosDelTrabajo(t.id, usuario.empresaId) : Promise.resolve([]),
    propietario ? totalPresupuestosAceptados(t.id, usuario.empresaId) : Promise.resolve(null),
  ]);
  const pendiente = pendienteDe(
    t.importeCentimos,
    cobros.reduce((s, c) => s + c.importeCentimos, 0),
  );
  const abierto = ESTADOS_ABIERTOS.includes(t.estado);

  const direccionCompleta = [t.direccion, [t.codigoPostal, t.localidad].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  const ultimoAviso = historial.find((ev) => ev.aviso);
  const avisos = (
    <AvisarCliente
      trabajoId={t.id}
      clienteId={cliente.id}
      telefono={telefonoWhatsApp(cliente.telefono)}
      disponibles={avisosDisponibles(
        t.estado,
        t.fechaCita?.toISOString() ?? null,
        propietario && t.origen === "particular" && ESTADOS_POR_COBRAR.includes(t.estado) && !!pendiente,
      )}
      datos={{
        cliente: cliente.nombre,
        empresa: usuario.empresaNombre ?? "",
        remitente: usuario.nombre,
        titulo: t.titulo,
        fechaCita: t.fechaCita?.toISOString() ?? null,
        direccion: direccionCompleta || null,
        tecnico: fila.tecnicoNombre,
        pendienteCentimos: pendiente,
      }}
      ultimo={
        ultimoAviso?.aviso
          ? `${nombreAviso[ultimoAviso.aviso]} · ${verFechaHora(ultimoAviso.creadoEn)}${ultimoAviso.autor ? ` · ${ultimoAviso.autor}` : ""}`
          : null
      }
    />
  );

  return (
    <div className="space-y-6">
      <Encabezado
        volver={{ href: "/panel/trabajos", texto: "Trabajos" }}
        titulo={
          <>
            <span className="text-zinc-400">#{t.numero}</span> {t.titulo}
          </>
        }
        subtitulo={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <EtiquetaEstado estado={t.estado} />
            <EtiquetaPrioridad prioridad={t.prioridad} />
            <span>{t.origen === "aseguradora" ? "Siniestro" : "Trabajo particular"}</span>
            <span>· Alta {verFechaHora(t.creadoEn)}</span>
            {(fila.tecnicoNombre || t.fechaCita) && (
              <span className="flex basis-full flex-wrap gap-x-4 gap-y-1 text-zinc-700">
                <span className="inline-flex items-center gap-1">
                  <IconoTecnico />
                  {fila.tecnicoNombre ?? "Sin técnico"}
                </span>
                {t.fechaCita && (
                  <span className="inline-flex items-center gap-1">
                    <IconoCita />
                    {verCita(t.fechaCita)}
                  </span>
                )}
              </span>
            )}
          </span>
        }
      >
        {propietario && (
          <Link href={`/panel/trabajos/${t.id}/editar`} className={claseBotonSecundario}>
            Editar
          </Link>
        )}
      </Encabezado>

      {/*
        Dos columnas en el ordenador. En el móvil las columnas se «deshacen» (display: contents)
        y las tarjetas van en una sola, ordenadas por lo que más se usa en la obra:
        el siguiente paso, qué hay que hacer, el cliente y el aviso; el historial, al final.
      */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="contents lg:block lg:space-y-6">
          {t.descripcion && (
            <Tarjeta className="order-2 lg:order-none">
              <h2 className="mb-2 text-[1.0625rem] font-extrabold text-zinc-950">Descripción</h2>
              <p className="whitespace-pre-line text-sm text-zinc-700">{t.descripcion}</p>
            </Tarjeta>
          )}

          <Tarjeta className="order-3 space-y-3 lg:order-none">
            <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Cliente</h2>
            <Dato etiqueta="Nombre">
              {propietario ? (
                <Link href={`/panel/clientes/${cliente.id}`} className="font-medium text-marca-700 hover:underline">
                  {cliente.nombre}
                </Link>
              ) : (
                <span className="font-medium">{cliente.nombre}</span>
              )}
            </Dato>
            {cliente.telefono && <Dato etiqueta="Teléfono">{cliente.telefono}</Dato>}
            {cliente.email && <Dato etiqueta="Email">{cliente.email}</Dato>}
            {direccionCompleta && <Dato etiqueta="Dirección del trabajo">{direccionCompleta}</Dato>}
            {(cliente.telefono || direccionCompleta) && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {cliente.telefono && (
                  <a href={`tel:${cliente.telefono.replace(/\s/g, "")}`} className={`${claseBotonSecundario} py-3`}>
                    <IconoTelefono />
                    Llamar
                  </a>
                )}
                {direccionCompleta && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccionCompleta)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${claseBotonSecundario} py-3 ${cliente.telefono ? "" : "col-span-2"}`}
                  >
                    <IconoRuta />
                    Cómo llegar
                  </a>
                )}
              </div>
            )}
          </Tarjeta>

          {t.origen === "aseguradora" && (
            <Tarjeta className="order-4 space-y-3 lg:order-none">
              <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Siniestro</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Dato etiqueta="Aseguradora">{aseguradora?.nombre ?? "—"}</Dato>
                <Dato etiqueta="Nº de siniestro">{t.numeroSiniestro ?? "—"}</Dato>
                <Dato etiqueta="Nº de póliza">{t.numeroPoliza ?? "—"}</Dato>
                <Dato etiqueta="Perito">
                  {t.perito ?? "—"}
                  {t.telefonoPerito && (
                    <>
                      {" · "}
                      <a href={`tel:${t.telefonoPerito.replace(/\s/g, "")}`} className="text-marca-700 hover:underline">
                        {t.telefonoPerito}
                      </a>
                    </>
                  )}
                </Dato>
              </div>
            </Tarjeta>
          )}

          <Tarjeta className="order-6 space-y-3 lg:order-none">
            <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Partes de trabajo</h2>
            {partes.length === 0 ? (
              <p className="text-sm text-zinc-500">
                {abierto ? "Aún no hay partes. Empieza uno al llegar a la obra." : "Este trabajo no tiene partes."}
              </p>
            ) : (
              <ul className="divide-y divide-zinc-200">
                {partes.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/panel/trabajos/${t.id}/partes/${p.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-marca-700"
                    >
                      <span>
                        <span className="font-medium">{verCita(p.inicio)}</span>
                        <span className="text-zinc-500">
                          {p.fin && ` · ${verDuracion(p.inicio, p.fin)}`}
                          {p.tecnico && ` · ${p.tecnico}`}
                        </span>
                      </span>
                      {p.firmadoEn ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-green-700"><IconoHecho />Firmado</span>
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-amber-700">Sin firmar</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {abierto && <EmpezarParte trabajoId={t.id} />}
          </Tarjeta>

          <Tarjeta className="order-7 space-y-3 lg:order-none">
            <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">
              Fotos {fotos.length > 0 && <span className="text-zinc-400">({fotos.length})</span>}
            </h2>
            <GaleriaFotos
              fotos={fotos.map((f) => ({
                id: f.id,
                puedeBorrar: !f.parteFirmado && (propietario || f.subidoPor === usuario.id),
              }))}
              vacio="Sin fotos todavía."
            />
            <SubirFotos trabajoId={t.id} tipo="foto" texto="Añadir fotos" />
          </Tarjeta>

          <div className="order-8 lg:order-none">
            <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-zinc-200" />}>
              <PresupuestosDelTrabajo
                trabajoId={t.id}
                empresaId={usuario.empresaId}
                creadoPor={propietario ? undefined : usuario.id}
              />
            </Suspense>
          </div>

          <Tarjeta className="order-12 lg:order-none">
            <h2 className="mb-3 text-[1.0625rem] font-extrabold text-zinc-950">Historial</h2>
            <ListaHistorial eventos={historial.slice(0, HISTORIAL_VISIBLE)} />
            {historial.length > HISTORIAL_VISIBLE && (
              <details className="group mt-4">
                <summary className="cursor-pointer list-none text-sm font-semibold text-marca-700 hover:underline [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Ver todo el historial ({historial.length})</span>
                  <span className="hidden group-open:inline">Ocultar lo anterior</span>
                </summary>
                <div className="mt-4">
                  <ListaHistorial eventos={historial.slice(HISTORIAL_VISIBLE)} />
                </div>
              </details>
            )}
          </Tarjeta>
        </div>

        <div className="contents lg:block lg:space-y-6">
          <div className="order-1 lg:order-none">
            <PanelEstado
              trabajoId={t.id}
              estadoActual={t.estado}
              permitidos={propietario ? [...ESTADOS] : ESTADOS_TECNICO}
            />
          </div>
          {propietario && (
            <div className="order-9 lg:order-none">
              <PanelCobro
                trabajoId={t.id}
                importeCentimos={t.importeCentimos}
                cobros={cobros}
                sugerido={sugerido}
                cancelado={t.estado === "cancelado"}
              />
            </div>
          )}
          <div className="order-5 lg:order-none">{avisos}</div>
          {propietario && (
            <div className="order-10 lg:order-none">
              <PanelAsignacion
                trabajoId={t.id}
                tecnicoId={t.tecnicoId}
                fechaCita={aInputFecha(t.fechaCita)}
                tecnicos={tecnicos}
              />
            </div>
          )}
          {(valoracion?.respondidaEn || (propietario && ESTADOS_VALORABLES.includes(t.estado))) && (
            <Tarjeta className="order-11 space-y-3 lg:order-none">
              <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Valoración del cliente</h2>
              {valoracion?.respondidaEn && valoracion.puntuacion ? (
                <div className="space-y-1">
                  <Estrellas puntuacion={valoracion.puntuacion} />
                  {valoracion.comentario && (
                    <p className="whitespace-pre-line text-sm text-zinc-700">«{valoracion.comentario}»</p>
                  )}
                  <p className="text-xs text-zinc-500">{verFechaHora(valoracion.respondidaEn)}</p>
                </div>
              ) : (
                <PedirValoracion
                  trabajoId={t.id}
                  pendiente={
                    valoracion
                      ? valoracion.caducada
                        ? "El último enlace ha caducado sin respuesta."
                        : `Enlace enviado, pendiente de respuesta (caduca el ${verFecha(valoracion.expiraEn)}).`
                      : null
                  }
                />
              )}
            </Tarjeta>
          )}
        </div>
      </div>
    </div>
  );
}

/** Eventos que se ven sin desplegar; el resto, bajo «Ver todo el historial». */
const HISTORIAL_VISIBLE = 4;

type Evento = {
  id: string;
  estadoAnterior: Estado | null;
  estadoNuevo: Estado | null;
  nota: string | null;
  aviso: string | null;
  creadoEn: Date;
  autor: string | null;
};

function ListaHistorial({ eventos }: { eventos: Evento[] }) {
  return (
    <ol className="space-y-4 border-l-2 border-zinc-200 pl-4">
      {eventos.map((ev) => (
        <li key={ev.id} className="relative">
          <span
            className={`absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full ${ev.aviso ? "bg-green-700" : "bg-zinc-300"}`}
          />
          <p className="text-sm text-zinc-950">
            {ev.estadoNuevo && (
              <span className="font-medium">
                {ev.estadoAnterior
                  ? `${nombreEstado[ev.estadoAnterior]} → ${nombreEstado[ev.estadoNuevo]}`
                  : nombreEstado[ev.estadoNuevo]}
                {ev.nota && ". "}
              </span>
            )}
            {ev.nota && <span className="whitespace-pre-line">{ev.nota}</span>}
          </p>
          <p className="text-xs text-zinc-500">
            {verFechaHora(ev.creadoEn)}
            {ev.autor && ` · ${ev.autor}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="text-sm">
      <p className="text-zinc-500">{etiqueta}</p>
      <div className="text-zinc-950">{children}</div>
    </div>
  );
}

/** Presupuestos del trabajo (un técnico ve los suyos) y el botón para hacer uno nuevo. */
async function PresupuestosDelTrabajo({
  trabajoId,
  empresaId,
  creadoPor,
}: {
  trabajoId: string;
  empresaId: string;
  creadoPor?: string;
}) {
  const lista = await listarPresupuestos(empresaId, { trabajoId, creadoPor });
  return (
    <Tarjeta className="space-y-3">
      <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Presupuestos</h2>
      {lista.length === 0 ? (
        <p className="text-sm text-zinc-500">Sin presupuestos.</p>
      ) : (
        <ul className="divide-y divide-zinc-200">
          {lista.map((p) => (
            <li key={p.id}>
              <Link
                href={`/panel/presupuestos/${p.id}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-marca-700"
              >
                <span className="min-w-0">
                  <span className="cifra text-marca-700">{verNumeroPresupuesto(p.anio, p.numero)}</span>{" "}
                  <span className="cifra text-zinc-950">{verEuros(p.totalCentimos)}</span>
                </span>
                <EtiquetaPresupuesto estado={p.estado} validoHasta={p.validoHasta} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/panel/presupuestos/nuevo?trabajo=${trabajoId}`} className={`${claseBotonSecundario} w-full`}>
        <IconoMas />
        Nuevo presupuesto
      </Link>
    </Tarjeta>
  );
}
