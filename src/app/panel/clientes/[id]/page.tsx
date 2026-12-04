import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { clientes } from "@/db/schema";
import { borrarCliente } from "@/acciones/clientes";
import { exigirPropietario } from "@/lib/dal";
import { listarTrabajos } from "@/lib/consultas";
import { nombreTipoCliente } from "@/lib/etiquetas";
import { BotonBorrar } from "@/components/boton-borrar";
import { ListaTrabajos } from "@/components/lista-trabajos";
import { Cargando, claseBotonSecundario, EnlaceBoton, Encabezado, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Cliente" };

export default function PaginaCliente(props: PageProps<"/panel/clientes/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Ficha params={props.params} />
    </Suspense>
  );
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirPropietario();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [c] = await db
    .select()
    .from(clientes)
    .where(and(eq(clientes.id, id), eq(clientes.empresaId, usuario.empresaId)));
  if (!c) notFound();

  const trabajosCliente = await listarTrabajos(usuario.empresaId, { clienteId: c.id });
  const direccion = [c.direccion, [c.codigoPostal, c.localidad].filter(Boolean).join(" "), c.provincia]
    .filter(Boolean)
    .join(", ");

  const datos: [string, React.ReactNode][] = [
    ["Tipo", nombreTipoCliente[c.tipo]],
    [
      "Teléfono",
      c.telefono ? (
        <a href={`tel:${c.telefono.replace(/\s/g, "")}`} className="text-marca-700 hover:underline">
          {c.telefono}
        </a>
      ) : null,
    ],
    ["Email", c.email],
    ["NIF / CIF", c.nif],
    ["Dirección", direccion || null],
  ];

  return (
    <div className="space-y-6">
      <Encabezado titulo={c.nombre} volver={{ href: "/panel/clientes", texto: "Clientes" }}>
        <Link href={`/panel/clientes/${c.id}/editar`} className={claseBotonSecundario}>
          Editar
        </Link>
        <Link href={`/panel/presupuestos/nuevo?cliente=${c.id}`} className={claseBotonSecundario}>
          Nuevo presupuesto
        </Link>
        <EnlaceBoton nuevo href={`/panel/trabajos/nuevo?cliente=${c.id}`}>Nuevo trabajo</EnlaceBoton>
      </Encabezado>

      <Tarjeta>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {datos.map(([etiqueta, valor]) => (
            <div key={etiqueta}>
              <dt className="text-zinc-500">{etiqueta}</dt>
              <dd className="text-zinc-950">{valor ?? "—"}</dd>
            </div>
          ))}
        </dl>
        {c.notas && (
          <p className="mt-4 whitespace-pre-line border-t border-zinc-200 pt-4 text-sm text-zinc-700">
            {c.notas}
          </p>
        )}
      </Tarjeta>

      <section className="space-y-3">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Trabajos ({trabajosCliente.length})</h2>
        <ListaTrabajos trabajos={trabajosCliente} vacio="Este cliente todavía no tiene trabajos." />
      </section>

      {trabajosCliente.length === 0 && (
        <div className="flex justify-end">
          <BotonBorrar
            accion={borrarCliente.bind(null, c.id)}
            pregunta={`¿Borrar el cliente «${c.nombre}»? No se puede deshacer.`}
            texto="Borrar cliente"
          />
        </div>
      )}
    </div>
  );
}
