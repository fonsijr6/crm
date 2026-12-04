import { Suspense } from "react";
import { Cabecera } from "@/components/cabecera";
import { BarraNavegacion, NavegacionPanel } from "@/components/navegacion-panel";

// La protección de acceso la hace cada página con exigirUsuarioEmpresa().
// Sin título fijo: la cabecera muestra el nombre de la empresa del usuario.
export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <Cabecera inicio="/panel" />
      <Suspense fallback={<BarraNavegacion ruta={null} />}>
        <NavegacionPanel />
      </Suspense>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
