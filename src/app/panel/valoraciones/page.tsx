import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { and, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { trabajos, usuarios, valoraciones } from "@/db/schema";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { verFecha } from "@/lib/fechas";
import { Estrellas } from "@/components/estrellas";
import { Cargando, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Valoraciones" };

export default function PaginaValoraciones() {
  return (
    <Suspense fallback={<Cargando />}>
      <Valoraciones />
    </Suspense>
  );
}

async function Valoraciones() {
  const usuario = await exigirUsuarioEmpresa();
  const propietario = esPropietario(usuario);

  // El responsable ve todas; un técnico, solo las suyas.
  const filtro = and(
    eq(valoraciones.empresaId, usuario.empresaId),
    isNotNull(valoraciones.respondidaEn),
    propietario ? undefined : eq(valoraciones.tecnicoId, usuario.id),
  );

  const [[resumen], lista] = await Promise.all([
    db
      .select({ media: sql<number | null>`avg(${valoraciones.puntuacion})`.mapWith(Number), total: count() })
      .from(valoraciones)
      .where(filtro),
    db
      .select({
        id: valoraciones.id,
        puntuacion: valoraciones.puntuacion,
        comentario: valoraciones.comentario,
        respondidaEn: valoraciones.respondidaEn,
        trabajoId: trabajos.id,
        numero: trabajos.numero,
        titulo: trabajos.titulo,
        tecnico: usuarios.nombre,
      })
      .from(valoraciones)
      .innerJoin(trabajos, eq(trabajos.id, valoraciones.trabajoId))
      .leftJoin(usuarios, eq(usuarios.id, valoraciones.tecnicoId))
      .where(filtro)
      .orderBy(desc(valoraciones.respondidaEn))
      .limit(200),
  ]);

  return (
    <div className="space-y-6">
      <Encabezado
        volver={propietario ? { href: "/panel/equipo", texto: "Equipo" } : undefined}
        titulo={propietario ? "Valoraciones de clientes" : "Mis valoraciones"}
        subtitulo={
          resumen.total === 0 ? (
            propietario ? (
              "Pide la valoración desde la ficha de un trabajo finalizado."
            ) : (
              "Aún no tienes valoraciones."
            )
          ) : (
            <Estrellas puntuacion={Math.round(resumen.media! * 10) / 10} total={resumen.total} />
          )
        }
      />

      {lista.length > 0 && (
        <ul className="space-y-3">
          {lista.map((v) => (
            <li key={v.id}>
              <Tarjeta className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Estrellas puntuacion={v.puntuacion ?? 0} />
                  <span className="text-xs text-zinc-500">{v.respondidaEn && verFecha(v.respondidaEn)}</span>
                </div>
                {v.comentario && <p className="whitespace-pre-line text-sm text-zinc-800">«{v.comentario}»</p>}
                <p className="text-sm text-zinc-500">
                  <Link href={`/panel/trabajos/${v.trabajoId}`} className="hover:underline">
                    #{v.numero} {v.titulo}
                  </Link>
                  {propietario && v.tecnico && ` · ${v.tecnico}`}
                </p>
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
