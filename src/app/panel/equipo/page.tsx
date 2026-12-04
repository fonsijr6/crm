import type { Metadata } from "next";
import { Suspense } from "react";
import { and, asc, count, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { trabajos, usuarios, valoraciones } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { ESTADOS_ABIERTOS } from "@/lib/etiquetas";
import { verFechaHora } from "@/lib/fechas";
import Link from "next/link";
import { Cargando, claseBotonSecundario, EnlaceBoton, Encabezado, Insignia } from "@/components/ui";
import { Filtros } from "@/components/filtros";
import { IconoEstrella } from "@/components/iconos";
import { url } from "@/components/paginacion";
import { AccionesEmpleado } from "./acciones-empleado";
import { Estrellas } from "@/components/estrellas";

export const metadata: Metadata = { title: "Equipo" };

export default function PaginaEquipo(props: PageProps<"/panel/equipo">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Equipo searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Equipo({ searchParams }: { searchParams: PageProps<"/panel/equipo">["searchParams"] }) {
  const responsable = await exigirPropietario();
  const parametros = await searchParams;
  const verDesactivados = parametros.ver === "desactivados";

  const miembros = await db
    .select({
      id: usuarios.id,
      nombre: usuarios.nombre,
      email: usuarios.email,
      telefono: usuarios.telefono,
      oficio: usuarios.oficio,
      rol: usuarios.rol,
      activo: usuarios.activo,
      ultimoAcceso: usuarios.ultimoAcceso,
      abiertos: count(trabajos.id),
    })
    .from(usuarios)
    // Solo se unen sus trabajos abiertos, para contarlos.
    .leftJoin(trabajos, and(eq(trabajos.tecnicoId, usuarios.id), inArray(trabajos.estado, ESTADOS_ABIERTOS)))
    .where(eq(usuarios.empresaId, responsable.empresaId))
    .groupBy(usuarios.id)
    // Responsable primero, luego activos y por nombre.
    .orderBy(asc(usuarios.rol), sql`${usuarios.activo} desc`, asc(usuarios.nombre));

  const empleados = miembros.filter((m) => m.rol === "empleado");
  const activos = empleados.filter((e) => e.activo).length;
  const desactivados = empleados.length - activos;
  const visibles = miembros.filter((m) => (verDesactivados ? !m.activo : m.activo));

  // Valoración media de cada técnico (consulta aparte para no mezclar recuentos).
  const medias = new Map(
    (
      await db
        .select({
          tecnicoId: valoraciones.tecnicoId,
          media: sql<number>`avg(${valoraciones.puntuacion})`.mapWith(Number),
          total: count(valoraciones.puntuacion),
        })
        .from(valoraciones)
        .where(and(eq(valoraciones.empresaId, responsable.empresaId), isNotNull(valoraciones.respondidaEn)))
        .groupBy(valoraciones.tecnicoId)
    ).map((v) => [v.tecnicoId, v]),
  );

  return (
    <div className="space-y-5">
      <Encabezado
        titulo="Equipo"
        subtitulo={
          empleados.length === 0
            ? "Da de alta a tus técnicos para asignarles trabajos."
            : `${activos} ${activos === 1 ? "técnico activo" : "técnicos activos"}`
        }
      >
        <Link href="/panel/valoraciones" className={claseBotonSecundario}>
          <IconoEstrella />
          Valoraciones
        </Link>
        <EnlaceBoton nuevo href="/panel/equipo/nuevo">Nuevo empleado</EnlaceBoton>
      </Encabezado>

      {desactivados > 0 && (
        <Filtros
          activo={verDesactivados ? "desactivados" : "activos"}
          opciones={[
            { clave: "activos", texto: "Activos", cuenta: activos + 1, href: "/panel/equipo" },
            { clave: "desactivados", texto: "Desactivados", cuenta: desactivados, href: "/panel/equipo?ver=desactivados" },
          ]}
        />
      )}

      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {visibles.map((m) => {
          const media = medias.get(m.id);
          return (
            <li key={m.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-zinc-950">
                  {m.nombre}
                  {m.rol === "propietario" ? (
                    <span className="text-sm font-normal text-zinc-500">· Responsable (tú)</span>
                  ) : (
                    !m.activo && <Insignia activa={false} si="Activo" no="Desactivado" />
                  )}
                </p>
                <p className="truncate text-sm text-zinc-600">{[m.oficio, m.telefono, m.email].filter(Boolean).join(" · ")}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                  <Link
                    href={url("/panel/trabajos", { filtro: "abiertos", tecnico: m.id })}
                    className="font-semibold text-marca-700 hover:underline"
                  >
                    {m.abiertos} {m.abiertos === 1 ? "trabajo abierto" : "trabajos abiertos"}
                  </Link>
                  <span>{m.ultimoAcceso ? `Último acceso ${verFechaHora(m.ultimoAcceso)}` : "Aún no ha entrado"}</span>
                  {media && <Estrellas puntuacion={Math.round(media.media * 10) / 10} total={media.total} />}
                </p>
              </div>
              {m.rol === "empleado" && <AccionesEmpleado usuarioId={m.id} activo={m.activo} nombre={m.nombre} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
