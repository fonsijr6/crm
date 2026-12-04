import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { empresas, trabajos, usuarios, valoraciones } from "@/db/schema";
import { hashToken } from "@/lib/valoraciones";
import { Emblema } from "@/components/marca";
import { FormularioValoracion } from "./formulario";

export const metadata: Metadata = {
  title: { absolute: "Valora nuestro servicio" },
  // El enlace es privado: que no lo indexen buscadores ni se filtre en la cabecera Referer.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PaginaValorar(props: PageProps<"/valorar/[token]">) {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Suspense fallback={<Caja>Cargando…</Caja>}>
          <Contenido params={props.params} />
        </Suspense>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <Emblema className="size-4" />
          Hecho con Plumiks
        </p>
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
      <p className="mb-5 text-sm text-zinc-600">Trabajo: {v.titulo}</p>
      <FormularioValoracion token={token} />
    </Caja>
  );
}

function Caja({ titulo, empresa, children }: { titulo?: string; empresa?: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_2px_8px_rgb(19_32_28/0.06)]">
      {empresa && (
        <p className="rotulo border-b-[5px] border-franja bg-marca-700 px-6 py-4 text-xl text-white">{empresa}</p>
      )}
      <div className="p-6">
      {titulo && <h1 className="mb-3 text-2xl font-extrabold text-zinc-950 [text-wrap:balance]">{titulo}</h1>}
        <div className="text-zinc-700">{children}</div>
      </div>
    </div>
  );
}
