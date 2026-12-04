import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { clientes } from "@/db/schema";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { FormularioCliente } from "@/components/formulario-cliente";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Editar cliente · CRM para oficios" };

export default function PaginaEditarCliente(props: PageProps<"/panel/clientes/[id]/editar">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<Cargando lineas={2} />}>
        <Edicion params={props.params} />
      </Suspense>
    </div>
  );
}

async function Edicion({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // Solo los campos que necesita el formulario (no se envían al navegador datos internos).
  const [c] = await db
    .select({
      id: clientes.id,
      tipo: clientes.tipo,
      nombre: clientes.nombre,
      nif: clientes.nif,
      email: clientes.email,
      telefono: clientes.telefono,
      direccion: clientes.direccion,
      codigoPostal: clientes.codigoPostal,
      localidad: clientes.localidad,
      provincia: clientes.provincia,
      notas: clientes.notas,
    })
    .from(clientes)
    .where(and(eq(clientes.id, id), eq(clientes.empresaId, usuario.empresaId)));
  if (!c) notFound();

  return (
    <>
      <Encabezado titulo="Editar cliente" volver={{ href: `/panel/clientes/${c.id}`, texto: c.nombre }} />
      <FormularioCliente cliente={c} />
    </>
  );
}
