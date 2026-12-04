import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/dal";
import { Aviso, Cargando } from "@/components/ui";
import { FormularioCambioPassword } from "./formulario";

export const metadata: Metadata = { title: "Cambiar contraseña · CRM para oficios" };

export default function PaginaCambiarPassword() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-black">
      <div className="w-full max-w-sm space-y-6">
        <Suspense fallback={<Cargando lineas={1} />}>
          <Contenido />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenido() {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/login");

  return (
    <>
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Cambiar contraseña
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Hola, {usuario.nombre}.</p>
      </div>
      {usuario.debeCambiarPassword && (
        <Aviso tipo="info">
          Es tu primer acceso. Por seguridad, elige una contraseña nueva que solo conozcas tú.
        </Aviso>
      )}
      <FormularioCambioPassword />
    </>
  );
}
