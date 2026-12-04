import { IconoVolver } from "@/components/iconos";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirSuperadmin } from "@/lib/dal";
import { Cargando } from "@/components/ui";
import { FormularioNuevaEmpresa } from "./formulario";

export const metadata: Metadata = { title: "Nueva empresa · Administración" };

export default function PaginaNuevaEmpresa() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600 hover:text-marca-700">
          <IconoVolver />
          Empresas
        </Link>
        <h1 className="mt-2 rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">
          Nueva empresa
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Se crea la empresa y el usuario del responsable con una contraseña temporal.
        </p>
      </div>
      <Suspense fallback={<Cargando lineas={2} />}>
        <FormularioProtegido />
      </Suspense>
    </div>
  );
}

async function FormularioProtegido() {
  await exigirSuperadmin();
  return <FormularioNuevaEmpresa />;
}
