import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { conceptos } from "@/db/schema";
import { borrarConcepto } from "@/acciones/conceptos";
import { exigirPropietario } from "@/lib/dal";
import { BotonBorrar } from "@/components/boton-borrar";
import { FormularioConcepto } from "@/components/formulario-concepto";
import { Cargando, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Editar precio" };

export default function PaginaConcepto(props: PageProps<"/panel/precios/[id]">) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Encabezado titulo="Editar precio" volver={{ href: "/panel/precios", texto: "Lista de precios" }} />
      <Suspense fallback={<Cargando lineas={2} />}>
        <Contenido params={props.params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/panel/precios/[id]">["params"] }) {
  const usuario = await exigirPropietario();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [c] = await db
    .select()
    .from(conceptos)
    .where(and(eq(conceptos.id, id), eq(conceptos.empresaId, usuario.empresaId)));
  if (!c) notFound();

  return (
    <>
      <Tarjeta>
        <FormularioConcepto concepto={c} />
      </Tarjeta>
      <BotonBorrar
        accion={borrarConcepto.bind(null, c.id)}
        pregunta={`¿Quitar «${c.nombre}» de tu lista de precios? Los presupuestos ya hechos no cambian.`}
        texto="Quitar de la lista"
      />
    </>
  );
}
