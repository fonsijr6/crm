import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { opcionesFormulario } from "@/lib/consultas";
import { FormularioTrabajo } from "@/components/formulario-trabajo";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Nuevo trabajo · CRM para oficios" };

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaNuevoTrabajo(props: PageProps<"/panel/trabajos/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado titulo="Nuevo trabajo" volver={{ href: "/panel/trabajos", texto: "Trabajos" }} />
      <Suspense fallback={<Cargando lineas={4} />}>
        <Formulario searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: Busqueda }) {
  const usuario = await exigirUsuarioEmpresa();
  const [opciones, parametros] = await Promise.all([opcionesFormulario(usuario.empresaId), searchParams]);

  // ?cliente=<id> preselecciona el cliente (desde la ficha del cliente), si es de esta empresa.
  const clienteInicialId = opciones.clientes.find((c) => c.id === parametros.cliente)?.id;

  return <FormularioTrabajo opciones={opciones} clienteInicialId={clienteInicialId} />;
}
