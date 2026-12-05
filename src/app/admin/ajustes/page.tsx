import { IconoVolver } from "@/components/iconos";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigirSuperadmin } from "@/lib/dal";
import { ajustesDeFacturacion } from "@/lib/consultas-suscripcion";
import { Cargando } from "@/components/ui";
import { FormularioAjustes } from "./formulario";

export const metadata: Metadata = { title: "Mis datos de facturación · Administración" };

export default function PaginaAjustes() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600 hover:text-marca-700">
          <IconoVolver />
          Empresas
        </Link>
        <h1 className="mt-2 rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">Mis datos de facturación</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Salen en los recibos o facturas que haces. Los datos de pago los ven tus clientes en su panel, en «Suscripción».
        </p>
      </div>
      <Suspense fallback={<Cargando lineas={4} />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  await exigirSuperadmin();
  return <FormularioAjustes ajustes={await ajustesDeFacturacion()} />;
}
