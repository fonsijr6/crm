import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { obtenerPresupuesto } from "@/lib/consultas-presupuestos";
import { verFechaHora } from "@/lib/fechas";
import { estadoVisible, verEuros, verFechaCorta, verNumeroPresupuesto } from "@/lib/importes";
import { presupuestoPorToken } from "@/lib/presupuesto-publico";
import { IconoDocumento, IconoHecho } from "@/components/iconos";
import { Emblema } from "@/components/marca";
import { DetalleLineas } from "@/components/presupuesto";
import { claseBotonSecundario } from "@/components/ui";
import { FormularioRespuesta } from "./formulario";

export const metadata: Metadata = {
  title: { absolute: "Presupuesto" },
  // El enlace es privado: que no lo indexen buscadores ni se filtre en la cabecera Referer.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PaginaPresupuestoCliente(props: PageProps<"/presupuesto/[token]">) {
  return (
    <main className="flex flex-1 justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-3xl">
        <Suspense fallback={<p className="text-center text-sm text-zinc-600">Cargando…</p>}>
          <Contenido params={props.params} />
        </Suspense>
        <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <Emblema className="size-4" />
          Hecho con Plumiks
        </p>
      </div>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/presupuesto/[token]">["params"] }) {
  const { token } = await params;
  const acceso = await presupuestoPorToken(token);
  const p = acceso ? await obtenerPresupuesto(acceso.id) : null;
  if (!acceso || !p) {
    return (
      <Hoja>
        <div className="space-y-2 p-6">
          <h1 className="text-2xl font-extrabold text-zinc-950">Enlace no válido</h1>
          <p className="text-zinc-700">
            Este enlace no existe o se ha sustituido por uno nuevo. Pide a la empresa que te envíe el presupuesto otra vez.
          </p>
        </div>
      </Hoja>
    );
  }

  const ref = verNumeroPresupuesto(p.anio, p.numero);
  const visible = estadoVisible(p.estado, p.validoHasta);

  return (
    <Hoja empresa={acceso.empresa}>
      <div className="space-y-6 p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-zinc-600">Presupuesto {ref}</p>
            <h1 className="text-2xl font-extrabold text-zinc-950 [text-wrap:balance] sm:text-3xl">{p.titulo}</h1>
            <p className="mt-1 text-sm text-zinc-600">
              Para {p.clienteNombre} · válido hasta el {verFechaCorta(p.validoHasta)}
            </p>
          </div>
          <a href={`/presupuesto/${token}/pdf`} download className={claseBotonSecundario}>
            <IconoDocumento />
            Descargar PDF
          </a>
        </div>

        <DetalleLineas lineas={p.lineas} />

        {p.notas && (
          <div className="space-y-1 rounded-lg bg-zinc-50 p-4">
            <h2 className="text-sm font-bold text-zinc-950">Condiciones</h2>
            <p className="whitespace-pre-line text-sm text-zinc-700">{p.notas}</p>
          </div>
        )}

        <section className="border-t border-zinc-200 pt-6">
          {visible === "enviado" && (
            <div className="mx-auto max-w-md space-y-4">
              <h2 className="text-lg font-extrabold text-zinc-950">¿Te parece bien?</h2>
              <p className="text-sm text-zinc-700">
                Para aceptarlo, escribe tu nombre y firma con el dedo. {acceso.empresa} recibirá tu aceptación al momento.
              </p>
              <FormularioRespuesta token={token} total={verEuros(p.totalCentimos)} />
            </div>
          )}
          {visible === "aceptado" && (
            <div className="space-y-2 text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-marca-700 text-white">
                <IconoHecho className="size-7" />
              </span>
              <p className="text-lg font-extrabold text-zinc-950">Presupuesto aceptado</p>
              <p className="text-sm text-zinc-700">
                {p.aceptadoPor ? `Por ${p.aceptadoPor}` : "Aceptado"}
                {p.respondidoEn && ` el ${verFechaHora(p.respondidoEn)}`}. Gracias: {acceso.empresa} se pondrá en contacto
                contigo para organizar el trabajo.
              </p>
            </div>
          )}
          {visible === "rechazado" && (
            <p className="text-center text-zinc-700">Este presupuesto se rechazó. Si quieres retomarlo, contacta con {acceso.empresa}.</p>
          )}
          {visible === "caducado" && (
            <p className="text-center text-zinc-700">
              Este presupuesto caducó el {verFechaCorta(p.validoHasta)}. Pide a {acceso.empresa} que te lo actualice.
            </p>
          )}
          {visible === "borrador" && (
            <p className="text-center text-zinc-700">Este presupuesto se está revisando. Te avisaremos cuando esté listo.</p>
          )}
        </section>
      </div>
    </Hoja>
  );
}

/** La hoja del presupuesto: delante, el nombre del negocio rotulado. */
function Hoja({ empresa, children }: { empresa?: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_2px_8px_rgb(19_32_28/0.06)]">
      {empresa && (
        <p className="rotulo border-b-8 border-franja bg-marca-700 px-5 py-4 text-xl text-white sm:px-8 sm:text-2xl">
          {empresa}
        </p>
      )}
      {children}
    </div>
  );
}
