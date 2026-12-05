"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { emitirFactura, enviarFactura, marcarEnviada } from "@/acciones/facturas";
import { alargarPrueba, borrarPago, confirmarPago, guardarPlan, registrarPago } from "@/acciones/suscripcion";
import { BotonBorrar } from "@/components/boton-borrar";
import { BotonEnviar } from "@/components/boton-enviar";
import { AreaTexto, Aviso, Campo, claseBotonSecundario, Pastilla, Selector, Tarjeta } from "@/components/ui";
import { METODOS_COBRO, nombreMetodo, type MetodoCobro } from "@/lib/cobros";
import { nombreDocumento, verNumeroDocumento, type TipoDocumento } from "@/lib/facturas";
import type { EstadoFormulario } from "@/lib/formularios";
import { aTextoEuros, hoyMadrid, verEuros, verFechaCorta } from "@/lib/importes";
import {
  colorEstadoSuscripcion,
  DIAS_PRUEBA,
  finDePeriodo,
  nombreEstadoSuscripcion,
  resumenSuscripcion,
  sumarDias,
  type Suscripcion,
} from "@/lib/suscripcion";

export type PagoSuscripcion = {
  id: string;
  importeCentimos: number;
  fecha: string;
  metodo: MetodoCobro;
  cubreDesde: string;
  cubreHasta: string;
  nota: string | null;
  confirmado: boolean;
  facturaId: string | null;
  facturaTipo: TipoDocumento | null;
  facturaAnio: number | null;
  facturaNumero: number | null;
  facturaEnviadaEn: Date | null;
  facturaEnviadaA: string | null;
  /** Asunto y texto para mandar el documento por WhatsApp o desde tu correo (lo prepara el servidor). */
  envio: { asunto: string; texto: string } | null;
};

/** Datos con los que se rellena la factura (se pueden corregir antes de emitirla). */
export type DatosFacturacion = {
  nombre: string;
  nif: string;
  direccion: string;
  /** Email al que se propone enviar la factura. */
  email: string;
  /** Móvil de la empresa en formato de WhatsApp (34600123456), si lo tiene. */
  whatsapp: string | null;
  /** false si aún no has rellenado tus datos fiscales. */
  listos: boolean;
  /** true: haces facturas con IVA. false: recibos de pago (aún no estás dado de alta). */
  emiteFacturas: boolean;
  /** Si la app puede mandar correos ella misma (Resend configurado). */
  correoConfigurado: boolean;
};

/** Cuota, prueba gratis y pagos de una empresa (solo para el superadmin). */
export function PanelSuscripcion({
  empresaId,
  suscripcion,
  cuotaCentimos,
  pruebaHasta,
  nota,
  pagos,
  siguienteDesde,
  usuariosActivos,
  tarifaBase,
  facturacion,
}: {
  empresaId: string;
  suscripcion: Suscripcion;
  cuotaCentimos: number | null;
  pruebaHasta: string | null;
  nota: string | null;
  pagos: PagoSuscripcion[];
  /** Día desde el que propone que cuente el próximo pago. */
  siguienteDesde: string;
  usuariosActivos: number;
  tarifaBase: number;
  facturacion: DatosFacturacion;
}) {
  const [editando, setEditando] = useState(false);
  const totalPagado = pagos.reduce((s, p) => s + p.importeCentimos, 0);

  return (
    <Tarjeta className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Suscripción</h2>
        <Pastilla className={colorEstadoSuscripcion[suscripcion.estado]}>
          {nombreEstadoSuscripcion[suscripcion.estado]}
        </Pastilla>
      </div>

      {editando ? (
        <FormularioPlan
          empresaId={empresaId}
          cuotaCentimos={cuotaCentimos}
          pruebaHasta={pruebaHasta}
          nota={nota}
          alTerminar={() => setEditando(false)}
        />
      ) : (
        <div className="space-y-3">
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <Dato etiqueta="Cuota mensual" valor={cuotaCentimos === null ? "Sin fijar" : cuotaCentimos === 0 ? "Gratis" : verEuros(cuotaCentimos)} />
            <Dato etiqueta="Prueba gratis hasta" valor={pruebaHasta ? verFechaCorta(pruebaHasta) : "Sin prueba"} />
            <Dato
              etiqueta="Situación"
              valor={`${resumenSuscripcion(suscripcion)}${suscripcion.hasta ? ` (${verFechaCorta(suscripcion.hasta)})` : ""}`}
            />
          </dl>
          <p className="text-xs text-zinc-500">
            {usuariosActivos} {usuariosActivos === 1 ? "usuario activo" : "usuarios activos"}
            {usuariosActivos > tarifaBase && ` · más de ${tarifaBase}: le corresponde la tarifa de equipo`}
          </p>
          {nota && <p className="rounded-md bg-zinc-50 px-3 py-2 text-sm whitespace-pre-line text-zinc-700">{nota}</p>}
          <BotonesPrueba empresaId={empresaId} tienePrueba={!!pruebaHasta} />
          <button type="button" onClick={() => setEditando(true)} className="text-sm font-medium text-marca-700 hover:underline">
            Cambiar cuota, prueba o notas
          </button>
        </div>
      )}

      <div className="space-y-3 border-t border-zinc-200 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-zinc-950">Pagos recibidos</h3>
          {pagos.length > 0 && <span className="text-sm text-zinc-500">Total: <span className="cifra text-zinc-950">{verEuros(totalPagado)}</span></span>}
        </div>
        {pagos.length === 0 ? (
          <p className="text-sm text-zinc-500">Todavía no te ha pagado nada.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {pagos.map((p) => (
              <FilaPago key={p.id} pago={p} empresaId={empresaId} facturacion={facturacion} />
            ))}
          </ul>
        )}
        {/* La clave vacía el formulario y recalcula las fechas propuestas tras cada pago. */}
        <FormularioPago
          key={`${pagos.length}-${siguienteDesde}`}
          empresaId={empresaId}
          cuotaCentimos={cuotaCentimos}
          siguienteDesde={siguienteDesde}
        />
      </div>
    </Tarjeta>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-zinc-500">{etiqueta}</dt>
      <dd className="text-zinc-950">{valor}</dd>
    </div>
  );
}

function FormularioPlan({
  empresaId,
  cuotaCentimos,
  pruebaHasta,
  nota,
  alTerminar,
}: {
  empresaId: string;
  cuotaCentimos: number | null;
  pruebaHasta: string | null;
  nota: string | null;
  alTerminar: () => void;
}) {
  const [estado, accion] = useActionState(async (previo: Awaited<ReturnType<typeof guardarPlan>>, datos: FormData) => {
    const resultado = await guardarPlan(previo, datos);
    if (resultado?.ok) alTerminar();
    return resultado;
  }, undefined);
  const v = estado?.valores;
  const [prueba, setPrueba] = useState(v?.pruebaHasta ?? pruebaHasta ?? "");

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="empresaId" value={empresaId} />
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          etiqueta="Cuota mensual (€)"
          name="cuota"
          inputMode="decimal"
          placeholder="Sin fijar"
          defaultValue={v?.cuota ?? (cuotaCentimos !== null ? aTextoEuros(cuotaCentimos) : "")}
          errores={estado?.errores?.cuota}
          ayuda="Vacío: aún sin pactar. 0: gratis (no vence nunca)."
        />
        <div className="space-y-1.5">
          <Campo
            etiqueta="Prueba gratis hasta"
            name="pruebaHasta"
            type="date"
            value={prueba}
            onChange={(e) => setPrueba(e.target.value)}
            errores={estado?.errores?.pruebaHasta}
          />
          <div className="flex flex-wrap gap-3 text-xs">
            <button type="button" className="font-medium text-marca-700 hover:underline" onClick={() => setPrueba(sumarDias(hoyMadrid(), DIAS_PRUEBA))}>
              {DIAS_PRUEBA} días desde hoy
            </button>
            {prueba && (
              <button type="button" className="font-medium text-marca-700 hover:underline" onClick={() => setPrueba(sumarDias(prueba, 15))}>
                Alargar 15 días
              </button>
            )}
            {prueba && (
              <button type="button" className="font-medium text-zinc-600 hover:underline" onClick={() => setPrueba("")}>
                Quitar prueba
              </button>
            )}
          </div>
        </div>
      </div>
      <AreaTexto
        etiqueta="Notas internas (opcional)"
        name="nota"
        placeholder="Tarifa pactada, descuento de lanzamiento, paga por Bizum el día 5…"
        defaultValue={v?.nota ?? nota ?? ""}
      />
      <div className="flex gap-2">
        <BotonEnviar secundario className="flex-1">Guardar</BotonEnviar>
        <button type="button" onClick={alTerminar} className={claseBotonSecundario}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function FormularioPago({
  empresaId,
  cuotaCentimos,
  siguienteDesde,
}: {
  empresaId: string;
  cuotaCentimos: number | null;
  siguienteDesde: string;
}) {
  const [estado, accion] = useActionState(registrarPago, undefined);
  const v = estado?.ok ? undefined : estado?.valores;
  const [desde, setDesde] = useState(v?.cubreDesde ?? siguienteDesde);
  const [meses, setMeses] = useState(Number(v?.meses ?? 1));
  const importePropuesto = cuotaCentimos ? aTextoEuros(cuotaCentimos * meses) : "";
  const [importe, setImporte] = useState<string | null>(v?.importe ?? null);

  return (
    <form action={accion} className="space-y-3">
      <input type="hidden" name="empresaId" value={empresaId} />
      <h3 className="text-sm font-bold text-zinc-950">Anotar un pago</h3>
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Selector
          etiqueta="Meses que paga"
          name="meses"
          value={String(meses)}
          onChange={(e) => setMeses(Number(e.target.value))}
          opciones={[1, 2, 3, 6, 12].map((n) => ({ valor: String(n), texto: n === 1 ? "1 mes" : `${n} meses` }))}
          errores={estado?.errores?.meses}
        />
        <Campo
          etiqueta="Importe"
          name="importe"
          inputMode="decimal"
          placeholder="0,00"
          // Mientras no lo toque, sigue a la cuota × meses.
          value={importe ?? importePropuesto}
          onChange={(e) => setImporte(e.target.value)}
          errores={estado?.errores?.importe}
        />
        <Campo
          etiqueta="Cubre desde"
          name="cubreDesde"
          type="date"
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
          errores={estado?.errores?.cubreDesde}
          ayuda={/^\d{4}-\d{2}-\d{2}$/.test(desde) ? `Pagado hasta el ${verFechaCorta(finDePeriodo(desde, meses))}` : undefined}
        />
        <Campo
          etiqueta="Día del pago"
          name="fecha"
          type="date"
          max={hoyMadrid()}
          defaultValue={v?.fecha ?? hoyMadrid()}
          errores={estado?.errores?.fecha}
        />
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium text-zinc-800">Forma de pago</legend>
        <div className="flex flex-wrap gap-2">
          {METODOS_COBRO.map((m) => (
            <label key={m} className="cursor-pointer">
              <input type="radio" name="metodo" value={m} defaultChecked={v?.metodo === m} className="peer sr-only" />
              <span className="block rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 transition-colors peer-checked:border-zinc-950 peer-checked:bg-zinc-950 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-marca-600 hover:border-marca-600">
                {nombreMetodo[m]}
              </span>
            </label>
          ))}
        </div>
        {estado?.errores?.metodo && <p className="text-sm text-red-600">{estado.errores.metodo[0]}</p>}
      </fieldset>
      <Campo etiqueta="Nota (opcional)" name="nota" placeholder="Pago de enero, descuento…" defaultValue={v?.nota ?? ""} />
      <BotonEnviar className="w-full">Anotar pago</BotonEnviar>
    </form>
  );
}

/** Botones para alargar la prueba gratis sin abrir el formulario. */
function BotonesPrueba({ empresaId, tienePrueba }: { empresaId: string; tienePrueba: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-zinc-600">{tienePrueba ? "Alargar la prueba:" : "Dar prueba gratis:"}</span>
      {[7, 15, 30].map((dias) => (
        <BotonAccion key={dias} accion={alargarPrueba.bind(null, empresaId, dias)} texto={`+${dias} días`} />
      ))}
    </div>
  );
}

/** Botón pequeño que lanza una acción y enseña su mensaje. */
function BotonAccion({
  accion,
  texto,
  principal = false,
  pregunta,
}: {
  accion: () => Promise<EstadoFormulario>;
  texto: string;
  principal?: boolean;
  pregunta?: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, undefined);
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (pregunta && !confirm(pregunta)) e.preventDefault();
      }}
      className="contents"
    >
      <button
        type="submit"
        disabled={pendiente}
        className={`rounded-md px-2.5 py-1 text-sm font-semibold transition-colors disabled:opacity-60 ${
          principal ? "bg-marca-700 text-white hover:bg-marca-800" : "border border-zinc-300 bg-white text-zinc-800 hover:border-marca-600"
        }`}
      >
        {texto}
      </button>
      {estado?.mensaje && (
        <span className={`text-xs ${estado.ok ? "text-green-700" : "text-red-600"}`} role="status">
          {estado.mensaje}
        </span>
      )}
    </form>
  );
}

function FilaPago({ pago: p, empresaId, facturacion }: { pago: PagoSuscripcion; empresaId: string; facturacion: DatosFacturacion }) {
  const [facturando, setFacturando] = useState(false);
  const tieneDocumento = !!(p.facturaId && p.facturaTipo && p.facturaAnio && p.facturaNumero);
  const referencia = tieneDocumento ? verNumeroDocumento(p.facturaTipo!, p.facturaAnio!, p.facturaNumero!) : null;
  const esFactura = p.facturaTipo === "factura";
  const nuevoDocumento = facturacion.emiteFacturas ? "factura" : "recibo";

  return (
    <li className="space-y-2 py-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="cifra text-zinc-950">{verEuros(p.importeCentimos)}</span>
            {!p.confirmado && <Pastilla className="bg-franja-suave text-amber-900">Avisado por el cliente</Pastilla>}
          </span>
          <span className="block text-xs text-zinc-500">
            {verFechaCorta(p.fecha)} · {nombreMetodo[p.metodo]} · cubre del {verFechaCorta(p.cubreDesde)} al {verFechaCorta(p.cubreHasta)}
          </span>
          {p.nota && <span className="block text-xs text-zinc-600">{p.nota}</span>}
        </span>
        {!esFactura && (
          <BotonBorrar
            accion={borrarPago.bind(null, p.id, empresaId)}
            texto={p.confirmado ? "Borrar" : "Rechazar"}
            pregunta={
              !p.confirmado
                ? `¿Rechazar el aviso de pago de ${verEuros(p.importeCentimos)}? Hazlo solo si no te ha llegado.`
                : referencia
                  ? `¿Borrar el pago de ${verEuros(p.importeCentimos)} y su recibo ${referencia}?`
                  : `¿Borrar el pago de ${verEuros(p.importeCentimos)} del ${verFechaCorta(p.fecha)}?`
            }
          />
        )}
      </div>

      {!p.confirmado ? (
        <div className="flex flex-wrap items-center gap-2">
          <BotonAccion principal accion={confirmarPago.bind(null, p.id, empresaId)} texto="Me ha llegado: confirmar" />
        </div>
      ) : referencia ? (
        <div className="space-y-2 rounded-md bg-zinc-50 px-3 py-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-zinc-950">
              {nombreDocumento[p.facturaTipo!]} {referencia}
            </span>
            <a href={`/archivos/factura/${p.facturaId}/pdf`} className="font-medium text-marca-700 hover:underline">
              Descargar PDF
            </a>
          </div>
          {p.facturaEnviadaEn && (
            <p className="text-xs text-zinc-500">
              Enviado el {new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "Europe/Madrid" }).format(p.facturaEnviadaEn)}
              {p.facturaEnviadaA && ` · ${p.facturaEnviadaA}`}
            </p>
          )}
          {p.envio && (
            <Compartir
              facturaId={p.facturaId!}
              nombreArchivo={`${p.facturaTipo}-${referencia}.pdf`}
              envio={p.envio}
              facturacion={facturacion}
            />
          )}
        </div>
      ) : facturando ? (
        <FormularioFactura pago={p} facturacion={facturacion} alCancelar={() => setFacturando(false)} />
      ) : (
        <button type="button" onClick={() => setFacturando(true)} className="text-sm font-medium text-marca-700 hover:underline">
          Hacer {nuevoDocumento}
        </button>
      )}
    </li>
  );
}

function FormularioFactura({
  pago,
  facturacion,
  alCancelar,
}: {
  pago: PagoSuscripcion;
  facturacion: DatosFacturacion;
  alCancelar: () => void;
}) {
  const [estado, accion] = useActionState(emitirFactura, undefined);
  const v = estado?.valores;
  if (!facturacion.listos) {
    return (
      <Aviso tipo="info">
        Antes de hacer facturas o recibos, rellena{" "}
        <Link href="/admin/ajustes" className="font-semibold underline">
          tus datos de facturación
        </Link>
        .
      </Aviso>
    );
  }
  const factura = facturacion.emiteFacturas;
  const concepto = `Suscripción a Plumiks del ${verFechaCorta(pago.cubreDesde)} al ${verFechaCorta(pago.cubreHasta)}`;

  return (
    <form action={accion} className="space-y-3 rounded-md border border-zinc-200 p-3">
      <input type="hidden" name="pagoId" value={pago.id} />
      <p className="text-xs text-zinc-500">
        {factura
          ? "Revisa los datos del cliente: así saldrán en la factura. Una vez hecha, no se puede borrar."
          : "Es un justificante de pago, sin IVA, que dice que no es una factura. El NIF y la dirección son opcionales."}
      </p>
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombre o razón social" name="nombre" defaultValue={v?.nombre ?? facturacion.nombre} required errores={estado?.errores?.nombre} />
        <Campo etiqueta="NIF / CIF" name="nif" defaultValue={v?.nif ?? facturacion.nif} required={factura} errores={estado?.errores?.nif} />
      </div>
      <Campo
        etiqueta="Dirección completa"
        name="direccion"
        defaultValue={v?.direccion ?? facturacion.direccion}
        required={factura}
        errores={estado?.errores?.direccion}
      />
      <Campo etiqueta="Concepto" name="concepto" defaultValue={v?.concepto ?? concepto} required errores={estado?.errores?.concepto} />
      <div className="flex gap-2">
        <BotonEnviar className="flex-1" textoPendiente="Creando…">
          Crear {factura ? "factura" : "recibo"} de {verEuros(pago.importeCentimos)}
        </BotonEnviar>
        <button type="button" onClick={alCancelar} className={claseBotonSecundario}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/**
 * Formas de mandar el PDF sin que la app envíe correos:
 * - en el móvil, «Compartir PDF» abre el menú del sistema (WhatsApp, Gmail…) con el archivo ya adjunto;
 * - WhatsApp y correo abren el mensaje ya escrito (el PDF se adjunta a mano tras descargarlo).
 */
// Solo en el navegador (no en el servidor) se sabe si se pueden compartir archivos; no cambia mientras la página está abierta.
const sinSuscripcion = () => () => {};
let compartirArchivos: boolean | undefined;
function sePuedenCompartirArchivos() {
  compartirArchivos ??= !!navigator.canShare?.({ files: [new File([""], "prueba.pdf", { type: "application/pdf" })] });
  return compartirArchivos;
}

function Compartir({
  facturaId,
  nombreArchivo,
  envio,
  facturacion,
}: {
  facturaId: string;
  nombreArchivo: string;
  envio: { asunto: string; texto: string };
  facturacion: DatosFacturacion;
}) {
  const puedeCompartir = useSyncExternalStore(sinSuscripcion, sePuedenCompartirArchivos, () => false);
  const [compartiendo, setCompartiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conApp, setConApp] = useState(false);


  const anotar = (via: string) => void marcarEnviada(facturaId, via);

  async function compartirPdf() {
    setError(null);
    setCompartiendo(true);
    try {
      const respuesta = await fetch(`/archivos/factura/${facturaId}/pdf`);
      if (!respuesta.ok) throw new Error("pdf");
      const archivo = new File([await respuesta.blob()], nombreArchivo, { type: "application/pdf" });
      await navigator.share({ files: [archivo], title: envio.asunto, text: envio.texto });
      anotar("Compartido desde el móvil");
    } catch (e) {
      // Cerrar el menú de compartir sin elegir nada no es un error.
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("No se ha podido compartir. Descarga el PDF y envíalo tú.");
    } finally {
      setCompartiendo(false);
    }
  }

  const mailto = `mailto:${encodeURIComponent(facturacion.email)}?subject=${encodeURIComponent(envio.asunto)}&body=${encodeURIComponent(envio.texto)}`;
  const whatsapp = `https://wa.me/${facturacion.whatsapp ?? ""}?text=${encodeURIComponent(envio.texto)}`;
  const claseEnlace = "rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-sm font-semibold text-zinc-800 transition-colors hover:border-marca-600";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {puedeCompartir && (
          <button type="button" onClick={compartirPdf} disabled={compartiendo} className={`${claseEnlace} disabled:opacity-60`}>
            {compartiendo ? "Preparando…" : "Compartir PDF"}
          </button>
        )}
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => anotar("WhatsApp")} className={claseEnlace}>
          WhatsApp
        </a>
        <a href={mailto} onClick={() => anotar(facturacion.email ? `Correo a ${facturacion.email}` : "Correo")} className={claseEnlace}>
          Correo
        </a>
        {facturacion.correoConfigurado && (
          <button type="button" onClick={() => setConApp((v) => !v)} className="text-sm font-medium text-marca-700 hover:underline">
            Enviar desde Plumiks
          </button>
        )}
      </div>
      {!puedeCompartir && <p className="text-xs text-zinc-500">Con WhatsApp o Correo se abre el mensaje ya escrito: descarga el PDF y adjúntalo.</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
      {conApp && <FormularioEnvio facturaId={facturaId} email={facturacion.email} />}
    </div>
  );
}

function FormularioEnvio({ facturaId, email }: { facturaId: string; email: string }) {
  const [estado, accion] = useActionState(enviarFactura, undefined);
  return (
    <form action={accion} className="space-y-2">
      <input type="hidden" name="facturaId" value={facturaId} />
      {estado?.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <Campo etiqueta="Enviar a" name="para" type="email" defaultValue={estado?.valores?.para ?? email} required errores={estado?.errores?.para} />
        </div>
        <BotonEnviar secundario textoPendiente="Enviando…">Enviar</BotonEnviar>
      </div>
    </form>
  );
}
