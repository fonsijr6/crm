import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { aseguradoras } from "@/db/schema";
import { borrarAseguradora } from "@/acciones/aseguradoras";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { listarTrabajos } from "@/lib/consultas";
import { BotonBorrar } from "@/components/boton-borrar";
import { FormularioAseguradora } from "@/components/formulario-aseguradora";
import { ListaTrabajos } from "@/components/lista-trabajos";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Aseguradora · CRM para oficios" };

export default function PaginaAseguradora(props: PageProps<"/panel/aseguradoras/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<Cargando lineas={3} />}>
        <Ficha params={props.params} />
      </Suspense>
    </div>
  );
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [a] = await db
    .select({
      id: aseguradoras.id,
      nombre: aseguradoras.nombre,
      nif: aseguradoras.nif,
      personaContacto: aseguradoras.personaContacto,
      email: aseguradoras.email,
      telefono: aseguradoras.telefono,
      notas: aseguradoras.notas,
    })
    .from(aseguradoras)
    .where(and(eq(aseguradoras.id, id), eq(aseguradoras.empresaId, usuario.empresaId)));
  if (!a) notFound();

  const siniestros = await listarTrabajos(usuario.empresaId, { aseguradoraId: a.id });

  return (
    <>
      <Encabezado titulo={a.nombre} volver={{ href: "/panel/aseguradoras", texto: "Aseguradoras" }} />
      <FormularioAseguradora aseguradora={a} />

      <section className="space-y-3">
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Siniestros ({siniestros.length})</h2>
        <ListaTrabajos trabajos={siniestros} vacio="Ningún siniestro de esta aseguradora todavía." />
      </section>

      {siniestros.length === 0 && (
        <div className="flex justify-end">
          <BotonBorrar
            accion={borrarAseguradora.bind(null, a.id)}
            pregunta={`¿Borrar la aseguradora «${a.nombre}»?`}
            texto="Borrar aseguradora"
          />
        </div>
      )}
    </>
  );
}
