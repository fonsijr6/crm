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
        <Link href="/admin" className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          ← Empresas
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Nueva empresa
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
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
