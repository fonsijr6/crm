import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { opcionesFormulario } from "@/lib/consultas";
import { listarConceptos, obtenerPresupuesto } from "@/lib/consultas-presupuestos";
import { aTextoEuros, DIAS_VALIDEZ_PRESUPUESTO, esEditable, fechaDentroDe, verNumeroPresupuesto } from "@/lib/importes";
import { presupuestoAccesible } from "@/lib/presupuestos";
import { FormularioPresupuesto } from "@/components/formulario-presupuesto";
import { Cargando, Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Editar presupuesto" };

export default function PaginaEditarPresupuesto(props: PageProps<"/panel/presupuestos/[id]/editar">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<Cargando lineas={4} />}>
        <Formulario params={props.params} />
      </Suspense>
    </div>
  );
}

async function Formulario({ params }: { params: PageProps<"/panel/presupuestos/[id]/editar">["params"] }) {
  const usuario = await exigirUsuarioEmpresa();
  const { id } = await params;
  const acceso = await presupuestoAccesible(id, usuario);
  if (!acceso) notFound();
  if (!esEditable(acceso.estado)) redirect(`/panel/presupuestos/${id}`);

  const [p, opciones, conceptos] = await Promise.all([
    obtenerPresupuesto(acceso.id),
    opcionesFormulario(usuario.empresaId),
    listarConceptos(usuario.empresaId),
  ]);
  if (!p) notFound();
  const ref = verNumeroPresupuesto(p.anio, p.numero);

  return (
    <>
      <Encabezado titulo={`Editar ${ref}`} volver={{ href: `/panel/presupuestos/${p.id}`, texto: ref }} />
      <FormularioPresupuesto
        presupuesto={{
          id: p.id,
          titulo: p.titulo,
          clienteId: p.clienteId,
          validoHasta: p.validoHasta,
          notas: p.notas,
          lineas: p.lineas.map((l) => ({
            concepto: l.concepto,
            unidad: l.unidad,
            cantidad: String(l.cantidad).replace(".", ","),
            precio: aTextoEuros(l.precioCentimos),
            iva: String(l.ivaPorcentaje),
          })),
        }}
        trabajo={
          p.trabajoId && p.trabajoNumero !== null
            ? { id: p.trabajoId, numero: p.trabajoNumero, titulo: p.trabajoTitulo ?? "", clienteNombre: p.clienteNombre }
            : undefined
        }
        clientes={opciones.clientes}
        conceptos={conceptos}
        validoPorDefecto={fechaDentroDe(DIAS_VALIDEZ_PRESUPUESTO)}
        gestionaLista={esPropietario(usuario)}
      />
    </>
  );
}
