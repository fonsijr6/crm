"use client";

import { useId, useMemo, useRef, useState } from "react";
import { IconoMas } from "./iconos";
import { claseInput } from "./ui";

export const NUEVO_CLIENTE = "nuevo";

type Cliente = { id: string; nombre: string; telefono: string | null };

/** Minúsculas y sin tildes, para buscar «jose» y encontrar «José». */
const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const MAX_RESULTADOS = 8;

/**
 * Buscador de clientes: se escribe parte del nombre o del teléfono y se elige de la lista.
 * Sirve igual con 5 clientes que con 5.000. Envía el id elegido en un campo oculto `clienteId`
 * (o "nuevo" para crear uno; en ese caso `alCambiar` recibe el texto escrito como nombre).
 */
export function SelectorCliente({
  clientes,
  valor,
  alCambiar,
  errores,
}: {
  clientes: Cliente[];
  valor: string;
  alCambiar: (id: string, nombreNuevo?: string) => void;
  errores?: string[];
}) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);
  const id = useId();

  const elegido = clientes.find((c) => c.id === valor);
  const resultados = useMemo(() => {
    const q = normalizar(texto.trim());
    const digitos = texto.replace(/\D/g, "");
    if (!q) return clientes.slice(0, MAX_RESULTADOS);
    return clientes
      .filter(
        (c) =>
          normalizar(c.nombre).includes(q) ||
          (digitos.length >= 3 && (c.telefono ?? "").replace(/\D/g, "").includes(digitos)),
      )
      .slice(0, MAX_RESULTADOS);
  }, [clientes, texto]);

  // Opciones: los clientes encontrados y, al final, «crear uno nuevo».
  const opciones = [...resultados.map((c) => c.id), NUEVO_CLIENTE];

  function elegir(idCliente: string) {
    alCambiar(idCliente, idCliente === NUEVO_CLIENTE ? texto.trim() : undefined);
    setAbierto(false);
    setTexto("");
  }

  const hayError = !!errores?.length;

  // Ya hay uno elegido (o se va a crear uno): se muestra con la opción de cambiarlo.
  if (valor) {
    return (
      <div className="space-y-1.5">
        <input type="hidden" name="clienteId" value={valor} />
        <p className="block text-sm font-medium text-zinc-800">Cliente</p>
        <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-300 bg-zinc-50 px-3 py-2.5">
          <span className="min-w-0 truncate text-base text-zinc-950">
            {valor === NUEVO_CLIENTE ? (
              <span className="font-semibold text-marca-700">Cliente nuevo</span>
            ) : elegido ? (
              <>
                <span className="font-semibold">{elegido.nombre}</span>
                {elegido.telefono && <span className="text-zinc-500"> · {elegido.telefono}</span>}
              </>
            ) : (
              "Cliente elegido"
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              alCambiar("");
              setTimeout(() => entrada.current?.focus(), 0);
            }}
            className="shrink-0 text-sm font-semibold text-marca-700 hover:underline"
          >
            Cambiar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-1.5">
      <input type="hidden" name="clienteId" value="" />
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        Cliente<span className="text-red-600"> *</span>
      </label>
      <input
        ref={entrada}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        aria-activedescendant={abierto ? `${id}-op-${activo}` : undefined}
        aria-autocomplete="list"
        aria-invalid={hayError || undefined}
        autoComplete="off"
        maxLength={100}
        placeholder={clientes.length ? "Busca por nombre o teléfono…" : "Escribe el nombre del cliente nuevo…"}
        value={texto}
        className={claseInput}
        onChange={(e) => {
          setTexto(e.target.value);
          setAbierto(true);
          setActivo(0);
        }}
        onFocus={() => setAbierto(true)}
        // Se cierra un poco después para que dé tiempo a pulsar una opción.
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAbierto(true);
            setActivo((a) => Math.min(a + 1, opciones.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActivo((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && abierto) {
            e.preventDefault();
            elegir(opciones[activo]);
          } else if (e.key === "Escape") {
            setAbierto(false);
          }
        }}
      />
      {abierto && (
        <ul
          id={`${id}-lista`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-md border border-zinc-300 bg-white py-1 shadow-lg"
        >
          {resultados.map((c, i) => (
            <li
              key={c.id}
              id={`${id}-op-${i}`}
              role="option"
              aria-selected={activo === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(c.id)}
              onMouseEnter={() => setActivo(i)}
              className={`cursor-pointer px-3 py-2.5 text-sm ${activo === i ? "bg-marca-50" : ""}`}
            >
              <span className="font-semibold text-zinc-950">{c.nombre}</span>
              {c.telefono && <span className="text-zinc-500"> · {c.telefono}</span>}
            </li>
          ))}
          {texto.trim() && resultados.length === 0 && (
            <li className="px-3 py-2 text-sm text-zinc-500">Ningún cliente coincide.</li>
          )}
          <li
            id={`${id}-op-${resultados.length}`}
            role="option"
            aria-selected={activo === resultados.length}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => elegir(NUEVO_CLIENTE)}
            onMouseEnter={() => setActivo(resultados.length)}
            className={`flex cursor-pointer items-center gap-1.5 border-t border-zinc-200 px-3 py-2.5 text-sm font-semibold text-marca-700 ${
              activo === resultados.length ? "bg-marca-50" : ""
            }`}
          >
            <IconoMas />
            {texto.trim() ? `Crear cliente nuevo «${texto.trim()}»` : "Crear cliente nuevo"}
          </li>
        </ul>
      )}
      {hayError && <p className="text-sm text-red-600">{errores[0]}</p>}
    </div>
  );
}
