import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { FormularioAseguradora } from "@/components/formulario-aseguradora";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Nueva aseguradora · CRM para oficios" };

export default function PaginaNuevaAseguradora() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado titulo="Nueva aseguradora" volver={{ href: "/panel/aseguradoras", texto: "Aseguradoras" }} />
      <Suspense fallback={<Cargando lineas={2} />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  await exigirUsuarioEmpresa();
  return <FormularioAseguradora />;
}
