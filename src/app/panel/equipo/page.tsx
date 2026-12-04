import type { Metadata } from "next";
import { Suspense } from "react";
import { and, asc, count, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { trabajos, usuarios, valoraciones } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { ESTADOS_ABIERTOS } from "@/lib/etiquetas";
import { verFechaHora } from "@/lib/fechas";
import { Cargando, EnlaceBoton, Encabezado, Insignia, Tarjeta } from "@/components/ui";
import { AccionesEmpleado } from "./acciones-empleado";
import { Estrellas } from "@/components/estrellas";

export const metadata: Metadata = { title: "Equipo · CRM para oficios" };

export default function PaginaEquipo() {
  return (
    <Suspense fallback={<Cargando />}>
      <Equipo />
    </Suspense>
  );
}

async function Equipo() {
  const responsable = await exigirPropietario();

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
    <div className="space-y-6">
      <Encabezado
        titulo="Equipo"
        subtitulo={
          empleados.length === 0
            ? "Da de alta a tus técnicos para asignarles trabajos."
            : `${empleados.filter((e) => e.activo).length} ${empleados.filter((e) => e.activo).length === 1 ? "técnico activo" : "técnicos activos"}`
        }
      >
        <EnlaceBoton href="/panel/equipo/nuevo">+ Nuevo empleado</EnlaceBoton>
      </Encabezado>

      <ul className="space-y-3">
        {miembros.map((m) => (
          <li key={m.id}>
            <Tarjeta className={`flex flex-wrap items-start justify-between gap-4 ${m.activo ? "" : "opacity-70"}`}>
              <div className="min-w-0 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2 font-medium text-zinc-950 dark:text-zinc-50">
                  {m.nombre}
                  {m.rol === "propietario" ? (
                    <span className="text-sm font-normal text-zinc-500">· Responsable (tú)</span>
                  ) : (
                    <Insignia activa={m.activo} si="Activo" no="Desactivado" />
                  )}
                </p>
                <p className="break-all text-sm text-zinc-600 dark:text-zinc-400">
                  {[m.oficio, m.email, m.telefono].filter(Boolean).join(" · ")}
                </p>
                <p className="text-xs text-zinc-500">
                  {m.abiertos} {m.abiertos === 1 ? "trabajo abierto" : "trabajos abiertos"} ·{" "}
                  {m.ultimoAcceso ? `último acceso ${verFechaHora(m.ultimoAcceso)}` : "aún no ha entrado"}
                </p>
                {medias.get(m.id) && <Estrellas puntuacion={Math.round(medias.get(m.id)!.media * 10) / 10} total={medias.get(m.id)!.total} />}
              </div>
              {m.rol === "empleado" && <AccionesEmpleado usuarioId={m.id} activo={m.activo} nombre={m.nombre} />}
            </Tarjeta>
          </li>
        ))}
      </ul>
    </div>
  );
}
