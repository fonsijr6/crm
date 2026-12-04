import Link from "next/link";
import { Emblema } from "@/components/marca";
import { claseBoton } from "@/components/ui";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 border-b-8 border-franja bg-marca-700 px-6 py-24 text-center text-white">
        <Emblema className="size-24 drop-shadow-md" />
        <h1 className="rotulo text-5xl sm:text-7xl">Plumiks</h1>
        <p className="max-w-md text-lg leading-8 text-marca-100">
          Siniestros, trabajos, partes firmados y valoraciones de tu negocio en un solo lugar, desde el ordenador o el
          móvil.
        </p>
        <Link href="/login" className={`${claseBoton} px-6 py-3 text-base`}>
          Entrar
        </Link>
      </div>
    </main>
  );
}
