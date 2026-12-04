import { Suspense } from "react";
import { Cabecera } from "@/components/cabecera";
import { BarraNavegacion, NavegacionPanel } from "@/components/navegacion-panel";
import { esPropietario, usuarioActual } from "@/lib/dal";
import { ENLACES_PROPIETARIO, ENLACES_TECNICO } from "@/lib/navegacion";

// La protección de acceso la hace cada página (exigirUsuarioEmpresa / exigirPropietario).
// Sin título fijo: la cabecera muestra el nombre de la empresa del usuario.
export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b-8 border-franja print:border-0">
        <Cabecera inicio="/panel">
          <Suspense fallback={<BarraNavegacion ruta={null} enlaces={[]} />}>
            <NavegacionSegunRol />
          </Suspense>
        </Cabecera>
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10">{children}</main>
    </div>
  );
}

/** El responsable ve todas las secciones; un técnico, solo su día y sus trabajos. */
async function NavegacionSegunRol() {
  const usuario = await usuarioActual();
  const enlaces = usuario && esPropietario(usuario) ? ENLACES_PROPIETARIO : ENLACES_TECNICO;
  return <NavegacionPanel enlaces={enlaces} />;
}
