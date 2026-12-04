import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { inicioSegunRol, usuarioActual } from "@/lib/dal";
import { Marca } from "@/components/marca";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <Marca className="mb-8" />
          <h1 className="rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">
            Entrar
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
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
