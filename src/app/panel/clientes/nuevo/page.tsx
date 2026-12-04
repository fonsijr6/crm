import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { FormularioCliente } from "@/components/formulario-cliente";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Nuevo cliente · CRM para oficios" };

export default function PaginaNuevoCliente() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado titulo="Nuevo cliente" volver={{ href: "/panel/clientes", texto: "Clientes" }} />
      <Suspense fallback={<Cargando lineas={2} />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  await exigirUsuarioEmpresa();
  return <FormularioCliente />;
}
