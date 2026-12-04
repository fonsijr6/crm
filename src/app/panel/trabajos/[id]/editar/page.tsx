import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { trabajos } from "@/db/schema";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { opcionesFormulario } from "@/lib/consultas";
import { aInputFecha } from "@/lib/fechas";
import { FormularioTrabajo } from "@/components/formulario-trabajo";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Editar trabajo · CRM para oficios" };

export default function PaginaEditarTrabajo(props: PageProps<"/panel/trabajos/[id]/editar">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<Cargando lineas={4} />}>
        <Edicion params={props.params} />
      </Suspense>
    </div>
  );
}

async function Edicion({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [[t], opciones] = await Promise.all([
    db
      .select()
      .from(trabajos)
      .where(and(eq(trabajos.id, id), eq(trabajos.empresaId, usuario.empresaId))),
    opcionesFormulario(usuario.empresaId),
  ]);
  if (!t) notFound();

  return (
    <>
      <Encabezado
        titulo={`Editar #${t.numero}`}
        volver={{ href: `/panel/trabajos/${t.id}`, texto: t.titulo }}
      />
      <FormularioTrabajo
        opciones={opciones}
        trabajo={{
          id: t.id,
          titulo: t.titulo,
          descripcion: t.descripcion,
          origen: t.origen,
          prioridad: t.prioridad,
          clienteId: t.clienteId,
          direccion: t.direccion,
          codigoPostal: t.codigoPostal,
          localidad: t.localidad,
          aseguradoraId: t.aseguradoraId,
          numeroSiniestro: t.numeroSiniestro,
          numeroPoliza: t.numeroPoliza,
          perito: t.perito,
          telefonoPerito: t.telefonoPerito,
          tecnicoId: t.tecnicoId,
          fechaCita: aInputFecha(t.fechaCita),
        }}
      />
    </>
  );
}
