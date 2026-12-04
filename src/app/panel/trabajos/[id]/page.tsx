import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import { db } from "@/db";
import { aseguradoras, clientes, eventosTrabajo, trabajos, usuarios } from "@/db/schema";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { ESTADOS, ESTADOS_TECNICO, nombreEstado } from "@/lib/etiquetas";
import { aInputFecha, verCita, verFechaHora } from "@/lib/fechas";
import { EtiquetaEstado, EtiquetaPrioridad } from "@/components/estado";
import { Cargando, claseBotonSecundario, Encabezado, Tarjeta } from "@/components/ui";
import { PanelAsignacion, PanelEstado } from "./paneles";

export const metadata: Metadata = { title: "Trabajo · CRM para oficios" };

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

  const [historial, tecnicos] = await Promise.all([
    db
      .select({
        id: eventosTrabajo.id,
        estadoAnterior: eventosTrabajo.estadoAnterior,
        estadoNuevo: eventosTrabajo.estadoNuevo,
        nota: eventosTrabajo.nota,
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
  ]);

  const direccionCompleta = [t.direccion, [t.codigoPostal, t.localidad].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");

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
          <span className="flex flex-wrap items-center gap-2">
            <EtiquetaEstado estado={t.estado} />
            <EtiquetaPrioridad prioridad={t.prioridad} />
            <span>{t.origen === "aseguradora" ? "Siniestro" : "Trabajo particular"}</span>
            <span>· Alta {verFechaHora(t.creadoEn)}</span>
          </span>
        }
      >
        {propietario && (
          <Link href={`/panel/trabajos/${t.id}/editar`} className={claseBotonSecundario}>
            Editar
          </Link>
        )}
      </Encabezado>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {t.descripcion && (
            <Tarjeta>
              <h2 className="mb-2 font-semibold text-zinc-950 dark:text-zinc-50">Descripción</h2>
              <p className="whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">{t.descripcion}</p>
            </Tarjeta>
          )}

          <Tarjeta className="space-y-3">
            <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Cliente</h2>
            <Dato etiqueta="Nombre">
              {propietario ? (
                <Link href={`/panel/clientes/${cliente.id}`} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
                  {cliente.nombre}
                </Link>
              ) : (
                <span className="font-medium">{cliente.nombre}</span>
              )}
            </Dato>
            {cliente.telefono && (
              <Dato etiqueta="Teléfono">
                <a href={`tel:${cliente.telefono.replace(/\s/g, "")}`} className="text-blue-700 hover:underline dark:text-blue-400">
                  {cliente.telefono}
                </a>
              </Dato>
            )}
            {cliente.email && <Dato etiqueta="Email">{cliente.email}</Dato>}
            {direccionCompleta && (
              <Dato etiqueta="Dirección del trabajo">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccionCompleta)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 hover:underline dark:text-blue-400"
                >
                  {direccionCompleta} ↗
                </a>
              </Dato>
            )}
          </Tarjeta>

          {t.origen === "aseguradora" && (
            <Tarjeta className="space-y-3">
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Siniestro</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Dato etiqueta="Aseguradora">{aseguradora?.nombre ?? "—"}</Dato>
                <Dato etiqueta="Nº de siniestro">{t.numeroSiniestro ?? "—"}</Dato>
                <Dato etiqueta="Nº de póliza">{t.numeroPoliza ?? "—"}</Dato>
                <Dato etiqueta="Perito">
                  {t.perito ?? "—"}
                  {t.telefonoPerito && (
                    <>
                      {" · "}
                      <a href={`tel:${t.telefonoPerito.replace(/\s/g, "")}`} className="text-blue-700 hover:underline dark:text-blue-400">
                        {t.telefonoPerito}
                      </a>
                    </>
                  )}
                </Dato>
              </div>
            </Tarjeta>
          )}

          <Tarjeta>
            <h2 className="mb-3 font-semibold text-zinc-950 dark:text-zinc-50">Historial</h2>
            <ol className="space-y-4 border-l-2 border-zinc-200 pl-4 dark:border-zinc-800">
              {historial.map((ev) => (
                <li key={ev.id} className="relative">
                  <span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <p className="text-sm text-zinc-950 dark:text-zinc-50">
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
          </Tarjeta>
        </div>

        <div className="space-y-6">
          <PanelEstado
            trabajoId={t.id}
            estadoActual={t.estado}
            permitidos={propietario ? [...ESTADOS] : ESTADOS_TECNICO}
          />
          {propietario && (
            <PanelAsignacion
              trabajoId={t.id}
              tecnicoId={t.tecnicoId}
              fechaCita={aInputFecha(t.fechaCita)}
              tecnicos={tecnicos}
            />
          )}
          {(fila.tecnicoNombre || t.fechaCita) && (
            <p className="px-1 text-sm text-zinc-600 dark:text-zinc-400">
              {fila.tecnicoNombre ? `👷 ${fila.tecnicoNombre}` : "Sin técnico"}
              {t.fechaCita && ` · 📅 ${verCita(t.fechaCita)}`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="text-sm">
      <p className="text-zinc-500">{etiqueta}</p>
      <div className="text-zinc-950 dark:text-zinc-50">{children}</div>
    </div>
  );
}
