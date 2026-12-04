import { Cabecera } from "@/components/cabecera";

// La protección de acceso la hace cada página con exigirUsuarioEmpresa().
// Sin título fijo: la cabecera muestra el nombre de la empresa del usuario.
export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <Cabecera inicio="/panel" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
