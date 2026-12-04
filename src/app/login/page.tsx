import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { inicioSegunRol, usuarioActual } from "@/lib/dal";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar · CRM para oficios" };

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-black">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Entrar
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Accede con el email y la contraseña que te hemos facilitado.
          </p>
        </div>
        <FormularioLogin />
        <Suspense>
          <RedirigirSiYaHaEntrado />
        </Suspense>
      </div>
    </main>
  );
}

/** Si ya tiene sesión, le mandamos directamente a su panel. */
async function RedirigirSiYaHaEntrado() {
  const usuario = await usuarioActual();
  if (usuario) redirect(inicioSegunRol(usuario));
  return null;
}
