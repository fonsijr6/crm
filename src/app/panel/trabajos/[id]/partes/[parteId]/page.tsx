import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adjuntos, clientes, empresas, partesTrabajo, trabajos, usuarios } from "@/db/schema";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { ESTADOS_ABIERTOS } from "@/lib/etiquetas";
import { aInputFecha, verFecha, verFechaHora, verDuracion } from "@/lib/fechas";
import { parteAccesible } from "@/lib/pertenencia";
import { GaleriaFotos, SubirFotos, type Foto } from "@/components/fotos";
import { Cargando, claseBoton, Encabezado, Tarjeta } from "@/components/ui";
import { BorrarParte } from "./botones";
import { FormularioParte } from "./formulario-parte";

export const metadata: Metadata = { title: "Parte de trabajo · CRM para oficios" };

export default function PaginaParte(props: PageProps<"/panel/trabajos/[id]/partes/[parteId]">) {
  return (
    <Suspense fallback={<Cargando lineas={4} />}>
      <Parte params={props.params} />
    </Suspense>
  );
}

async function Parte({ params }: { params: Promise<{ id: string; parteId: string }> }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id, parteId } = await params;
  const parte = await parteAccesible(parteId, usuario);
  if (!parte || parte.trabajoId !== id) notFound();

  const [[datos], fotos] = await Promise.all([
    db
      .select({
        empresa: empresas.nombre,
        numero: trabajos.numero,
        titulo: trabajos.titulo,
        direccion: trabajos.direccion,
        codigoPostal: trabajos.codigoPostal,
        localidad: trabajos.localidad,
        numeroSiniestro: trabajos.numeroSiniestro,
        cliente: clientes.nombre,
        tecnico: usuarios.nombre,
        materiales: partesTrabajo.materiales,
        firmadoPor: partesTrabajo.firmadoPor,
      })
      .from(partesTrabajo)
      .innerJoin(trabajos, eq(trabajos.id, partesTrabajo.trabajoId))
      .innerJoin(empresas, eq(empresas.id, trabajos.empresaId))
      .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
      .leftJoin(usuarios, eq(usuarios.id, partesTrabajo.tecnicoId))
      .where(eq(partesTrabajo.id, parte.id)),
    db
      .select({ id: adjuntos.id, tipo: adjuntos.tipo, subidoPor: adjuntos.subidoPor })
      .from(adjuntos)
      .where(and(eq(adjuntos.parteId, parte.id), eq(adjuntos.empresaId, usuario.empresaId)))
      .orderBy(asc(adjuntos.creadoEn)),
  ]);

  const firmado = !!parte.firmadoEn;
  const propietario = esPropietario(usuario);
  const aFoto = (f: (typeof fotos)[number]): Foto => ({
    id: f.id,
    puedeBorrar: !firmado && (propietario || f.subidoPor === usuario.id),
  });
  const antes = fotos.filter((f) => f.tipo === "foto_antes").map(aFoto);
  const despues = fotos.filter((f) => f.tipo !== "foto_antes").map(aFoto);
  const direccion = [datos.direccion, [datos.codigoPostal, datos.localidad].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="print:hidden">
        <Encabezado
          volver={{ href: `/panel/trabajos/${parte.trabajoId}`, texto: `Trabajo #${datos.numero}` }}
          titulo="Parte de trabajo"
          subtitulo={`${verFecha(parte.inicio)} · ${datos.tecnico ?? "Sin técnico"}${firmado ? " · ✓ Firmado" : ""}`}
        >
          {firmado && (
            // Enlace normal (no JavaScript): funciona en cualquier móvil y descarga un PDF real.
            <a href={`/archivos/parte/${parte.id}/pdf`} download className={claseBoton}>
              📄 Descargar PDF
            </a>
          )}
        </Encabezado>
      </div>

      {/* Cabecera solo para la versión impresa / PDF */}
      <div className="hidden print:block">
        <p className="text-lg font-semibold">{datos.empresa}</p>
        <p className="text-sm">Parte de trabajo · {verFecha(parte.inicio)}</p>
      </div>

      <Tarjeta className="grid gap-3 text-sm sm:grid-cols-2">
        <Dato etiqueta="Trabajo">
          #{datos.numero} {datos.titulo}
        </Dato>
        <Dato etiqueta="Cliente">{datos.cliente}</Dato>
        {direccion && <Dato etiqueta="Dirección">{direccion}</Dato>}
        {datos.numeroSiniestro && <Dato etiqueta="Nº de siniestro">{datos.numeroSiniestro}</Dato>}
        <Dato etiqueta="Técnico">{datos.tecnico ?? "—"}</Dato>
        {firmado && (
          <Dato etiqueta="Horario">
            {verFechaHora(parte.inicio)}
            {parte.fin && ` – ${verFechaHora(parte.fin)} (${verDuracion(parte.inicio, parte.fin)})`}
          </Dato>
        )}
      </Tarjeta>

      <Tarjeta className="space-y-5">
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Fotos</h2>
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Antes</h3>
          <GaleriaFotos fotos={antes} vacio={firmado ? "Sin fotos." : undefined} />
          {!firmado && <SubirFotos trabajoId={parte.trabajoId} parteId={parte.id} tipo="foto_antes" texto="Añadir fotos de antes" />}
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Después</h3>
          <GaleriaFotos fotos={despues} vacio={firmado ? "Sin fotos." : undefined} />
          {!firmado && (
            <SubirFotos trabajoId={parte.trabajoId} parteId={parte.id} tipo="foto_despues" texto="Añadir fotos de después" />
          )}
        </section>
      </Tarjeta>

      {firmado ? (
        <>
          <Tarjeta className="space-y-4 text-sm">
            <Dato etiqueta="Trabajo realizado">
              <p className="whitespace-pre-line">{parte.trabajoRealizado}</p>
            </Dato>
            {datos.materiales && (
              <Dato etiqueta="Materiales usados">
                <p className="whitespace-pre-line">{datos.materiales}</p>
              </Dato>
            )}
          </Tarjeta>
          <Tarjeta className="space-y-2 text-sm">
            <p className="text-zinc-500">Conforme del cliente</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por la app */}
            <img
              src={`/archivos/firma/${parte.id}`}
              alt={`Firma de ${datos.firmadoPor}`}
              className="h-32 w-auto rounded border border-zinc-200 bg-white dark:border-zinc-800"
            />
            <p className="font-medium text-zinc-950 dark:text-zinc-50">{datos.firmadoPor}</p>
            <p className="text-zinc-500">Firmado el {verFechaHora(parte.firmadoEn!)}</p>
          </Tarjeta>
        </>
      ) : (
        <>
          <FormularioParte
            datos={{
              parteId: parte.id,
              inicio: aInputFecha(parte.inicio),
              fin: aInputFecha(parte.fin),
              trabajoRealizado: parte.trabajoRealizado ?? "",
              materiales: datos.materiales ?? "",
              cliente: datos.cliente,
              trabajoAbierto: ESTADOS_ABIERTOS.includes(parte.trabajo.estado),
            }}
          />
          {(propietario || parte.tecnicoId === usuario.id) && (
            <div className="flex justify-center print:hidden">
              <BorrarParte parteId={parte.id} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-zinc-500">{etiqueta}</p>
      <div className="text-zinc-950 dark:text-zinc-50">{children}</div>
    </div>
  );
}
