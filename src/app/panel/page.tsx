import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { esPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { AgendaTecnico } from "@/components/agenda";
import { citasDeManana, listarTrabajos, proximasCitas, resumenPanel } from "@/lib/consultas";
import { RecordatoriosManana } from "@/components/recordatorios";
import { verCita } from "@/lib/fechas";
import { totalPorCobrar } from "@/lib/consultas-cobros";
import { verEuros } from "@/lib/importes";
import { ListaTrabajos } from "@/components/lista-trabajos";
import { Cargando, EnlaceBoton, Tarjeta } from "@/components/ui";
import { Fichaje } from "@/components/jornada";
import { datosFichaje, fichadosAhora } from "@/lib/consultas-jornada";
import { verHora } from "@/lib/jornada";

export const metadata: Metadata = { title: "Inicio" };

export default function PaginaPanel() {
  return (
    <Suspense fallback={<Cargando />}>
      <Inicio />
    </Suspense>
  );
}

async function Inicio() {
  const usuario = await exigirUsuarioEmpresa();

  // Un técnico ve su agenda: lo de hoy, lo atrasado, lo próximo y lo que no tiene cita.
  if (!esPropietario(usuario)) {
    const [misTrabajos, manana, fichaje] = await Promise.all([
      listarTrabajos(usuario.empresaId, { filtro: "abiertos", tecnicoId: usuario.id, limite: 200 }),
      citasDeManana(usuario.empresaId, usuario.id),
      datosFichaje(usuario.empresaId, usuario.id),
    ]);
    return (
      <div className="space-y-6">
        <div>
          <h1 className="rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">
            Hola, {usuario.nombre.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            {misTrabajos.length === 0
              ? "No tienes trabajos abiertos asignados."
              : `Tienes ${misTrabajos.length} ${misTrabajos.length === 1 ? "trabajo abierto" : "trabajos abiertos"}.`}
          </p>
        </div>
        {/* Lo primero del día: fichar la entrada. */}
        <Fichaje {...fichaje} />
        <AgendaTecnico trabajos={misTrabajos} empresa={usuario.empresaNombre ?? ""} remitente={usuario.nombre} />
        <RecordatoriosManana citas={manana} empresa={usuario.empresaNombre ?? ""} remitente={usuario.nombre} />
      </div>
    );
  }

  const [resumen, citas, recientes, manana, porCobrar, fichados] = await Promise.all([
    resumenPanel(usuario.empresaId),
    proximasCitas(usuario.empresaId),
    listarTrabajos(usuario.empresaId, { filtro: "abiertos", limite: 5 }),
    citasDeManana(usuario.empresaId),
    totalPorCobrar(usuario.empresaId),
    fichadosAhora(usuario.empresaId),
  ]);

  const cifras = [
    { valor: resumen.abiertos, texto: "Abiertos", href: "/panel/trabajos" },
    { valor: resumen.sinAsignar, texto: "Sin asignar", href: "/panel/trabajos?filtro=abiertos&tecnico=sin" },
    { valor: resumen.citasHoy, texto: "Citas hoy", href: "/panel/trabajos" },
    { valor: verEuros(porCobrar.totalCentimos), texto: "Por cobrar", href: "/panel/cobros" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">
            Hola, {usuario.nombre.split(" ")[0]}
          </h1>
          {resumen.urgentes > 0 && (
            <p className="mt-1 text-sm font-medium text-red-700">
              Tienes {resumen.urgentes} {resumen.urgentes === 1 ? "trabajo urgente" : "trabajos urgentes"} abiertos.
            </p>
          )}
        </div>
        <EnlaceBoton nuevo href="/panel/trabajos/nuevo">Nuevo trabajo</EnlaceBoton>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cifras.map((c) => (
          <Link key={c.texto} href={c.href}>
            <Tarjeta className="transition hover:border-zinc-300">
              <p className="whitespace-nowrap text-[clamp(1.25rem,6vw,1.875rem)] font-semibold tabular-nums text-zinc-950">{c.valor}</p>
              <p className="text-sm text-zinc-600">{c.texto}</p>
            </Tarjeta>
          </Link>
        ))}
      </div>

      <RecordatoriosManana citas={manana} empresa={usuario.empresaNombre ?? ""} remitente={usuario.nombre} />

      {fichados.length > 0 && (
        <Link href="/panel/jornada" className="block">
          <Tarjeta className="flex flex-wrap items-center gap-x-3 gap-y-1 transition hover:border-zinc-300">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-950">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-green-600" />
              Trabajando ahora
            </span>
            <span className="text-sm text-zinc-700">
              {fichados.map((f) => `${f.nombre.split(" ")[0]} (desde las ${verHora(f.desde)})`).join(" · ")}
            </span>
          </Tarjeta>
        </Link>
      )}

      {citas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Próximas citas</h2>
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            {citas.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/panel/trabajos/${c.id}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-zinc-50"
                >
                  <span className="w-28 shrink-0 text-sm font-medium text-marca-700">
                    {c.fechaCita && verCita(c.fechaCita)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-zinc-950">
                      #{c.numero} {c.titulo}
                    </span>
                    <span className="block truncate text-xs text-zinc-500">
                      {c.clienteNombre}
                      {c.localidad && ` · ${c.localidad}`}
                      {c.tecnicoNombre && ` · ${c.tecnicoNombre}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Trabajos abiertos</h2>
          <Link href="/panel/trabajos" className="text-sm font-medium text-marca-700 hover:underline">
            Ver todos
          </Link>
        </div>
        <ListaTrabajos
          trabajos={recientes}
          vacio="No hay trabajos abiertos. Registra el primero con «Nuevo trabajo»."
        />
      </section>
    </div>
  );
}
