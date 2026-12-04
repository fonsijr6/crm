import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuarioEmpresa } from "@/lib/dal";
import { Cargando, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Inicio · CRM para oficios" };

const modulos = [
  { titulo: "Siniestros y trabajos", texto: "Expedientes, estados, citas y técnico asignado." },
  { titulo: "Clientes", texto: "Asegurados, particulares y comunidades." },
  { titulo: "Aseguradoras", texto: "Compañías, peritos y cobros pendientes." },
  { titulo: "Equipo", texto: "Tus técnicos y sus valoraciones." },
];

export default function PaginaPanel() {
  return (
    <Suspense fallback={<Cargando lineas={2} />}>
      <Inicio />
    </Suspense>
  );
}

async function Inicio() {
  const usuario = await exigirUsuarioEmpresa();
  const nombre = usuario.nombre.split(" ")[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Hola, {nombre}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Bienvenido al panel de {usuario.empresaNombre}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {modulos.map((m) => (
          <Tarjeta key={m.titulo} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">{m.titulo}</h2>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                Próximamente
              </span>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{m.texto}</p>
          </Tarjeta>
        ))}
      </div>
    </div>
  );
}
