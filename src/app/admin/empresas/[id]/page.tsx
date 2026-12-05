import { IconoVolver } from "@/components/iconos";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, getTableColumns } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { empresas, usuarios } from "@/db/schema";
import { cambiarEstadoEmpresa } from "@/acciones/admin";
import { exigirSuperadmin } from "@/lib/dal";
import { Cargando, Insignia, Tarjeta } from "@/components/ui";
import { BotonEnviar } from "@/components/boton-enviar";
import { BotonRestablecer } from "./boton-restablecer";
import { PanelSuscripcion } from "./suscripcion";
import { ajustesDeFacturacion, pagadoHastaSql, pagosDe } from "@/lib/consultas-suscripcion";
import { unirDireccion, verNumeroDocumento } from "@/lib/facturas";
import { telefonoWhatsApp } from "@/lib/avisos";
import { correoConfigurado } from "@/lib/correo";
import { textoEnvioDocumento } from "@/lib/correo-factura";
import { verEuros } from "@/lib/importes";
import { estadoSuscripcion, inicioSiguientePago, USUARIOS_TARIFA_BASE } from "@/lib/suscripcion";

export const metadata: Metadata = { title: "Empresa · Administración" };

const nombreRol = { superadmin: "Administrador", propietario: "Responsable", empleado: "Empleado" };

const formatoFecha = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

export default function PaginaEmpresa(props: PageProps<"/admin/empresas/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <DetalleEmpresa params={props.params} />
    </Suspense>
  );
}

async function DetalleEmpresa({ params }: { params: Promise<{ id: string }> }) {
  await exigirSuperadmin();

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [empresa] = await db
    .select({ ...getTableColumns(empresas), pagadoHasta: pagadoHastaSql })
    .from(empresas)
    .where(eq(empresas.id, id));
  if (!empresa) notFound();
  const [pagos, ajustes] = await Promise.all([pagosDe(id), ajustesDeFacturacion()]);

  const equipo = await db
    .select({
      id: usuarios.id,
      nombre: usuarios.nombre,
      email: usuarios.email,
      telefono: usuarios.telefono,
      rol: usuarios.rol,
      activo: usuarios.activo,
      ultimoAcceso: usuarios.ultimoAcceso,
    })
    .from(usuarios)
    .where(eq(usuarios.empresaId, id))
    .orderBy(asc(usuarios.rol), asc(usuarios.nombre));

  const datos: [string, string | null][] = [
    ["NIF / CIF", empresa.nif],
    ["Gremio", empresa.gremio],
    ["Email", empresa.email],
    ["Teléfono", empresa.telefono],
    [
      "Dirección",
      [empresa.direccion, [empresa.codigoPostal, empresa.localidad].filter(Boolean).join(" "), empresa.provincia]
        .filter(Boolean)
        .join(", ") || null,
    ],
    ["Alta", formatoFecha.format(empresa.creadoEn)],
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600 hover:text-marca-700">
          <IconoVolver />
          Empresas
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">
            {empresa.nombre}
          </h1>
          <Insignia activa={empresa.activa} si="Activa" no="Suspendida" />
        </div>
      </div>

      <Tarjeta>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {datos.map(([etiqueta, valor]) => (
            <div key={etiqueta}>
              <dt className="text-zinc-500">{etiqueta}</dt>
              <dd className="text-zinc-950">{valor ?? "—"}</dd>
            </div>
          ))}
        </dl>
      </Tarjeta>

      <PanelSuscripcion
        empresaId={empresa.id}
        suscripcion={estadoSuscripcion(empresa)}
        cuotaCentimos={empresa.cuotaCentimos}
        pruebaHasta={empresa.pruebaHasta}
        nota={empresa.notaSuscripcion}
        pagos={pagos.map((p) => ({
          ...p,
          envio:
            p.facturaTipo && p.facturaAnio && p.facturaNumero && p.facturaConcepto
              ? textoEnvioDocumento({
                  tipo: p.facturaTipo,
                  empresa: empresa.nombre,
                  referencia: verNumeroDocumento(p.facturaTipo, p.facturaAnio, p.facturaNumero),
                  total: verEuros(p.importeCentimos),
                  concepto: p.facturaConcepto,
                  emisor: ajustes?.nombre ?? "",
                })
              : null,
        }))}
        siguienteDesde={inicioSiguientePago(empresa.pagadoHasta, empresa.pruebaHasta)}
        usuariosActivos={equipo.filter((u) => u.activo).length}
        tarifaBase={USUARIOS_TARIFA_BASE}
        facturacion={{
          nombre: empresa.nombre,
          nif: empresa.nif ?? "",
          direccion: unirDireccion(empresa.direccion, empresa.codigoPostal, empresa.localidad, empresa.provincia) ?? "",
          email: empresa.email ?? equipo.find((u) => u.rol === "propietario")?.email ?? "",
          whatsapp: telefonoWhatsApp(empresa.telefono ?? equipo.find((u) => u.rol === "propietario")?.telefono),
          listos: !!ajustes,
          emiteFacturas: !!ajustes?.emiteFacturas,
          correoConfigurado: correoConfigurado(),
        }}
      />

      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Usuarios</h2>
        <ul className="divide-y divide-zinc-200">
          {equipo.map((u) => (
            <li key={u.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-medium text-zinc-950">
                  {u.nombre}{" "}
                  <span className="text-sm font-normal text-zinc-500">· {nombreRol[u.rol]}</span>
                  {!u.activo && <span className="text-sm font-normal text-red-600"> · Desactivado</span>}
                </p>
                <p className="break-all text-sm text-zinc-500">{u.email}</p>
                <p className="text-xs text-zinc-400">
                  {u.ultimoAcceso ? `Último acceso: ${formatoFecha.format(u.ultimoAcceso)}` : "Aún no ha entrado"}
                </p>
              </div>
              <BotonRestablecer usuarioId={u.id} />
            </li>
          ))}
        </ul>
      </Tarjeta>

      <Tarjeta className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">
            {empresa.activa ? "Suspender acceso" : "Reactivar acceso"}
          </h2>
          <p className="text-sm text-zinc-500">
            {empresa.activa
              ? "Nadie de esta empresa podrá entrar. Sus datos se conservan."
              : "Sus usuarios podrán volver a entrar con sus contraseñas."}
          </p>
        </div>
        <form action={cambiarEstadoEmpresa.bind(null, empresa.id, !empresa.activa)}>
          <BotonEnviar secundario textoPendiente="Aplicando…">
            {empresa.activa ? "Suspender" : "Reactivar"}
          </BotonEnviar>
        </form>
      </Tarjeta>
    </div>
  );
}
