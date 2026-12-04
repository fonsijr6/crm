import { Cabecera } from "@/components/cabecera";

// La protección de acceso la hace cada página con exigirSuperadmin().
export default function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <Cabecera titulo="Administración" inicio="/admin" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
