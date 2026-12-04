import type { Metadata } from "next";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clientes, trabajos } from "@/db/schema";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { opcionesFormulario } from "@/lib/consultas";
import { listarConceptos } from "@/lib/consultas-presupuestos";
import { DIAS_VALIDEZ_PRESUPUESTO, fechaDentroDe } from "@/lib/importes";
import { trabajoAccesible } from "@/lib/pertenencia";
import { FormularioPresupuesto } from "@/components/formulario-presupuesto";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Nuevo presupuesto" };

export default function PaginaNuevoPresupuesto(props: PageProps<"/panel/presupuestos/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado titulo="Nuevo presupuesto" volver={{ href: "/panel/presupuestos", texto: "Presupuestos" }} />
      <Suspense fallback={<Cargando lineas={4} />}>
        <Formulario searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: PageProps<"/panel/presupuestos/nuevo">["searchParams"] }) {
  const usuario = await exigirUsuarioEmpresa();
  const [opciones, conceptos, parametros] = await Promise.all([
    opcionesFormulario(usuario.empresaId),
    listarConceptos(usuario.empresaId),
    searchParams,
  ]);

  // ?trabajo=<id>: presupuesto de un trabajo (el cliente es el del trabajo).
  let trabajo: { id: string; numero: number; titulo: string; clienteNombre: string } | undefined;
  if (typeof parametros.trabajo === "string") {
    const accesible = await trabajoAccesible(parametros.trabajo, usuario);
    if (accesible) {
      const [t] = await db
        .select({ id: trabajos.id, numero: trabajos.numero, titulo: trabajos.titulo, clienteNombre: clientes.nombre })
        .from(trabajos)
        .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
        .where(eq(trabajos.id, accesible.id));
      trabajo = t;
    }
  }
  // ?cliente=<id> preselecciona el cliente (desde su ficha), si es de esta empresa.
  const clienteInicialId = opciones.clientes.find((c) => c.id === parametros.cliente)?.id;

  return (
    <FormularioPresupuesto
      clientes={opciones.clientes}
      conceptos={conceptos}
      trabajo={trabajo}
      clienteInicialId={clienteInicialId}
      validoPorDefecto={fechaDentroDe(DIAS_VALIDEZ_PRESUPUESTO)}
      gestionaLista={esPropietario(usuario)}
    />
  );
}
