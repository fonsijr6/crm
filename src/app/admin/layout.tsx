import { Cabecera } from "@/components/cabecera";

// La protección de acceso la hace cada página con exigirSuperadmin().
export default function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b-8 border-franja print:border-0">
        <Cabecera titulo="Administración" inicio="/admin" />
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">{children}</main>
    </div>
  );
}
