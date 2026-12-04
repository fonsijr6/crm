import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirPropietario } from "@/lib/dal";
import { Cargando, Encabezado } from "@/components/ui";
import { FormularioEmpleado } from "./formulario";

export const metadata: Metadata = { title: "Nuevo empleado · CRM para oficios" };

export default function PaginaNuevoEmpleado() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado volver={{ href: "/panel/equipo", texto: "Equipo" }} titulo="Nuevo empleado" />
      <Suspense fallback={<Cargando lineas={2} />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  await exigirPropietario();
  return <FormularioEmpleado />;
}
