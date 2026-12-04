import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { empresas, trabajos, usuarios, valoraciones } from "@/db/schema";
import { hashToken } from "@/lib/valoraciones";
import { FormularioValoracion } from "./formulario";

export const metadata: Metadata = {
  title: "Valora nuestro servicio",
  // El enlace es privado: que no lo indexen buscadores ni se filtre en la cabecera Referer.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PaginaValorar(props: PageProps<"/valorar/[token]">) {
  return (
    <main className="flex flex-1 items-start justify-center bg-zinc-50 px-4 py-10 dark:bg-black">
      <div className="w-full max-w-md">
        <Suspense fallback={<Caja>Cargando…</Caja>}>
          <Contenido params={props.params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenido({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [v] = await db
    .select({
      empresa: empresas.nombre,
      titulo: trabajos.titulo,
      tecnico: usuarios.nombre,
      respondida: valoraciones.respondidaEn,
      vigente: sql<boolean>`${valoraciones.expiraEn} > now()`,
    })
    .from(valoraciones)
    .innerJoin(empresas, eq(empresas.id, valoraciones.empresaId))
    .innerJoin(trabajos, eq(trabajos.id, valoraciones.trabajoId))
    .leftJoin(usuarios, eq(usuarios.id, valoraciones.tecnicoId))
    .where(and(eq(valoraciones.tokenHash, hashToken(token)), eq(empresas.activa, true)));

  if (!v) {
    return (
      <Caja titulo="Enlace no válido">
        Este enlace no existe o ha sido sustituido por uno nuevo. Si quieres valorar el servicio, pide un enlace nuevo a la
        empresa.
      </Caja>
    );
  }
  if (v.respondida) {
    return (
      <Caja titulo="¡Gracias!" empresa={v.empresa}>
        Ya recibimos tu valoración. Nos ayuda mucho a mejorar.
      </Caja>
    );
  }
  if (!v.vigente) {
    return (
      <Caja titulo="Enlace caducado" empresa={v.empresa}>
        Este enlace ya no está activo. Si quieres valorar el servicio, pide uno nuevo a la empresa.
      </Caja>
    );
  }

  const tecnico = v.tecnico?.split(" ")[0];
  return (
    <Caja empresa={v.empresa} titulo={tecnico ? `¿Qué tal te atendió ${tecnico}?` : "¿Qué tal nuestro servicio?"}>
      <p className="mb-5 text-sm text-zinc-600 dark:text-zinc-400">Trabajo: {v.titulo}</p>
      <FormularioValoracion token={token} />
    </Caja>
  );
}

function Caja({ titulo, empresa, children }: { titulo?: string; empresa?: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      {empresa && <p className="mb-1 text-sm font-semibold text-blue-700 dark:text-blue-400">{empresa}</p>}
      {titulo && <h1 className="mb-3 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">{titulo}</h1>}
      <div className="text-zinc-700 dark:text-zinc-300">{children}</div>
    </div>
  );
}
