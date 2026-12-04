"use client";

import { useActionState, useId, useMemo, useState } from "react";
import { guardarPresupuesto } from "@/acciones/presupuestos";
import {
  aTextoEuros,
  calcularTotales,
  importeLinea,
  leerEuros,
  leerNumero,
  nombreUnidad,
  TIPOS_IVA,
  UNIDADES,
  verEuros,
} from "@/lib/importes";
import { BotonEnviar } from "./boton-enviar";
import { IconoCerrar, IconoMas } from "./iconos";
import { AreaTexto, Aviso, Campo, claseBotonSecundario, claseInput, Selector, Tarjeta } from "./ui";

const NUEVO = "nuevo";

export type LineaFormulario = {
  concepto: string;
  unidad: string;
  cantidad: string;
  precio: string;
  iva: string;
  guardar?: boolean;
};

export type DatosPresupuesto = {
  id: string;
  titulo: string;
  clienteId: string;
  validoHasta: string;
  notas: string | null;
  lineas: LineaFormulario[];
};

type ConceptoLista = { nombre: string; unidad: string; precioCentimos: number; ivaPorcentaje: number };

const lineaVacia = (): LineaFormulario => ({ concepto: "", unidad: "ud", cantidad: "1", precio: "", iva: "21" });

export function FormularioPresupuesto({
  presupuesto,
  clientes,
  conceptos,
  trabajo,
  clienteInicialId,
  validoPorDefecto,
  gestionaLista,
}: {
  presupuesto?: DatosPresupuesto;
  clientes: { id: string; nombre: string; telefono: string | null }[];
  conceptos: ConceptoLista[];
  /** Si el presupuesto se hace desde un trabajo: el cliente es el del trabajo. */
  trabajo?: { id: string; numero: number; titulo: string; clienteNombre: string };
  clienteInicialId?: string;
  validoPorDefecto: string;
  /** El responsable puede guardar líneas nuevas en la lista de precios. */
  gestionaLista: boolean;
}) {
  const [estado, accion] = useActionState(guardarPresupuesto, undefined);
  const e = estado?.errores;
  const v = (campo: string, guardado?: string | null) => estado?.valores?.[campo] ?? guardado ?? "";
  const idLista = useId();

  const [clienteId, setClienteId] = useState(
    presupuesto?.clienteId ?? clienteInicialId ?? (clientes.length === 0 ? NUEVO : ""),
  );
  // Las líneas viven en el estado (no en campos sueltos), así que no se pierden si el servidor devuelve un error.
  const [lineas, setLineas] = useState<LineaFormulario[]>(() => presupuesto?.lineas ?? [lineaVacia()]);

  const porNombre = useMemo(
    () => new Map(conceptos.map((c) => [c.nombre.toLocaleLowerCase("es"), c])),
    [conceptos],
  );

  const cambiar = (i: number, cambios: Partial<LineaFormulario>) =>
    setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...cambios } : l)));

  /** Al escribir un concepto que está en la lista, se rellenan unidad, precio e IVA. */
  function cambiarConcepto(i: number, valor: string) {
    const c = porNombre.get(valor.trim().toLocaleLowerCase("es"));
    if (c) {
      cambiar(i, {
        concepto: c.nombre,
        unidad: c.unidad,
        precio: aTextoEuros(c.precioCentimos),
        iva: String(c.ivaPorcentaje),
        guardar: false,
      });
    } else cambiar(i, { concepto: valor });
  }

  // Totales en vivo con las mismas reglas que el servidor (las líneas incompletas cuentan como 0).
  const totales = calcularTotales(
    lineas.map((l) => ({
      cantidad: leerNumero(l.cantidad) ?? 0,
      precioCentimos: leerEuros(l.precio) ?? 0,
      ivaPorcentaje: Number(l.iva),
    })),
  );

  return (
    <form action={accion} className="space-y-6">
      {presupuesto && <input type="hidden" name="id" value={presupuesto.id} />}
      {trabajo && <input type="hidden" name="trabajoId" value={trabajo.id} />}
      <input type="hidden" name="lineas" value={JSON.stringify(lineas)} />
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}
      {e && <Aviso>Revisa los campos marcados en rojo.</Aviso>}

      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Presupuesto</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Campo
            etiqueta="Título"
            name="titulo"
            placeholder="Reforma de baño, instalación de aire acondicionado…"
            defaultValue={v("titulo", presupuesto?.titulo ?? trabajo?.titulo)}
            required
            errores={e?.titulo}
          />
          <Campo
            etiqueta="Válido hasta"
            name="validoHasta"
            type="date"
            defaultValue={v("validoHasta", presupuesto?.validoHasta ?? validoPorDefecto)}
            required
            errores={e?.validoHasta}
          />
        </div>

        {trabajo ? (
          <p className="text-sm text-zinc-600">
            Para el trabajo <span className="cifra text-marca-700">#{trabajo.numero}</span> {trabajo.titulo} ·{" "}
            {trabajo.clienteNombre}
          </p>
        ) : (
          <>
            <Selector
              etiqueta="Cliente"
              name="clienteId"
              value={clienteId}
              onChange={(ev) => setClienteId(ev.target.value)}
              required
              vacio="Elige un cliente…"
              errores={e?.clienteId}
              opciones={[
                { valor: NUEVO, texto: "+ Nuevo cliente" },
                ...clientes.map((c) => ({ valor: c.id, texto: c.telefono ? `${c.nombre} · ${c.telefono}` : c.nombre })),
              ]}
            />
            {clienteId === NUEVO && (
              <div className="grid gap-4 rounded-lg bg-zinc-50 p-4 sm:grid-cols-2">
                <Campo
                  etiqueta="Nombre del cliente"
                  name="nuevoClienteNombre"
                  defaultValue={v("nuevoClienteNombre")}
                  required
                  errores={e?.nuevoClienteNombre}
                />
                <Campo
                  etiqueta="Teléfono"
                  name="nuevoClienteTelefono"
                  type="tel"
                  inputMode="tel"
                  defaultValue={v("nuevoClienteTelefono")}
                  ayuda="Para enviarle el presupuesto por WhatsApp."
                />
              </div>
            )}
          </>
        )}
      </Tarjeta>

      {/* Líneas */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Conceptos</h2>
          {conceptos.length > 0 && (
            <p className="text-xs text-zinc-500">Escribe y elige de tu lista de precios, o pon uno nuevo.</p>
          )}
        </div>
        <datalist id={idLista}>
          {conceptos.map((c) => (
            <option key={c.nombre} value={c.nombre} />
          ))}
        </datalist>

        {e?.lineas && (
          <Aviso>
            {e.lineas.map((m) => (
              <span key={m} className="block">
                {m}
              </span>
            ))}
          </Aviso>
        )}

        <ol className="space-y-3">
          {lineas.map((l, i) => {
            const enLista = porNombre.has(l.concepto.trim().toLocaleLowerCase("es"));
            const importe = importeLinea({ cantidad: leerNumero(l.cantidad) ?? 0, precioCentimos: leerEuros(l.precio) ?? 0 });
            return (
              <li key={i} className="space-y-3 rounded-lg border border-zinc-200 p-3 sm:p-4">
                <div className="flex items-start gap-2">
                  <span className="cifra w-6 shrink-0 pt-2.5 text-sm text-zinc-500">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`concepto-${i}`} className="sr-only">
                      Concepto de la línea {i + 1}
                    </label>
                    <input
                      id={`concepto-${i}`}
                      list={idLista}
                      value={l.concepto}
                      onChange={(ev) => cambiarConcepto(i, ev.target.value)}
                      placeholder="Concepto (p. ej. «Hora de mano de obra»)"
                      className={claseInput}
                      autoComplete="off"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setLineas((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [lineaVacia()]))}
                    aria-label={`Quitar la línea ${i + 1}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-md text-zinc-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <IconoCerrar />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:ml-8 sm:grid-cols-[6rem_7rem_8rem_9rem_1fr] sm:items-start">
                  <CampoLinea etiqueta="Cantidad">
                    <input
                      inputMode="decimal"
                      value={l.cantidad}
                      onChange={(ev) => cambiar(i, { cantidad: ev.target.value })}
                      className={claseInput}
                    />
                  </CampoLinea>
                  <CampoLinea etiqueta="Unidad">
                    <select
                      value={l.unidad}
                      onChange={(ev) => cambiar(i, { unidad: ev.target.value })}
                      className={claseInput}
                    >
                      {UNIDADES.map((u) => (
                        <option key={u} value={u}>
                          {nombreUnidad[u]}
                        </option>
                      ))}
                    </select>
                  </CampoLinea>
                  <CampoLinea etiqueta="Precio (€, sin IVA)">
                    <input
                      inputMode="decimal"
                      value={l.precio}
                      onChange={(ev) => cambiar(i, { precio: ev.target.value })}
                      placeholder="0,00"
                      className={claseInput}
                    />
                  </CampoLinea>
                  <CampoLinea etiqueta="IVA">
                    <select value={l.iva} onChange={(ev) => cambiar(i, { iva: ev.target.value })} className={claseInput}>
                      {TIPOS_IVA.map((t) => (
                        <option key={t} value={t}>
                          {t} %
                        </option>
                      ))}
                    </select>
                  </CampoLinea>
                  <p className="col-span-2 flex items-baseline justify-between gap-2 sm:col-span-1 sm:block sm:pt-8 sm:text-right">
                    <span className="text-xs text-zinc-500 sm:hidden">Importe</span>
                    <span className="cifra text-zinc-950">{verEuros(importe)}</span>
                  </p>
                </div>

                {gestionaLista && l.concepto.trim().length >= 2 && !enLista && (
                  <label className="flex items-center gap-2 text-sm text-zinc-700 sm:ml-8">
                    <input
                      type="checkbox"
                      checked={!!l.guardar}
                      onChange={(ev) => cambiar(i, { guardar: ev.target.checked })}
                      className="size-4"
                    />
                    Guardar en mi lista de precios
                  </label>
                )}
              </li>
            );
          })}
        </ol>

        <button type="button" onClick={() => setLineas((ls) => [...ls, lineaVacia()])} className={claseBotonSecundario}>
          <IconoMas />
          Añadir línea
        </button>

        <dl className="ml-auto max-w-xs space-y-1.5 border-t border-zinc-200 pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600">Base imponible</dt>
            <dd className="cifra text-zinc-950">{verEuros(totales.baseCentimos)}</dd>
          </div>
          {totales.porTipo
            .filter((t) => t.porcentaje > 0)
            .map((t) => (
              <div key={t.porcentaje} className="flex justify-between gap-4">
                <dt className="text-zinc-600">IVA {t.porcentaje} %</dt>
                <dd className="cifra text-zinc-950">{verEuros(t.cuotaCentimos)}</dd>
              </div>
            ))}
          <div className="flex items-baseline justify-between gap-4 border-t border-zinc-200 pt-2">
            <dt className="font-bold text-zinc-950">Total</dt>
            <dd className="rotulo text-2xl text-zinc-950">{verEuros(totales.totalCentimos)}</dd>
          </div>
        </dl>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <AreaTexto
          etiqueta="Condiciones y notas para el cliente"
          name="notas"
          rows={4}
          placeholder="Plazo de ejecución, forma de pago, qué no incluye…"
          defaultValue={v("notas", presupuesto?.notas)}
        />
      </Tarjeta>

      <div className="flex justify-end">
        <BotonEnviar className="w-full sm:w-auto">{presupuesto ? "Guardar cambios" : "Guardar presupuesto"}</BotonEnviar>
      </div>
    </form>
  );
}

function CampoLinea({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-medium text-zinc-600">{etiqueta}</span>
      {children}
    </label>
  );
}
