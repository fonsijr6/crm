import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { IconoMas, IconoVolver } from "./iconos";
import { MAX } from "@/lib/validaciones";

/** Límites y teclado por defecto según el tipo de campo (se pueden cambiar con props). */
function porDefecto(type: string | undefined, name: string): ComponentProps<"input"> {
  if (type === "tel") return { maxLength: MAX.telefono + 10, inputMode: "tel", autoComplete: "off" };
  if (type === "email") return { maxLength: MAX.email, autoComplete: "off", spellCheck: false };
  if (name === "nif" || name.endsWith("Nif")) return { maxLength: MAX.nif + 4, autoCapitalize: "characters", spellCheck: false };
  if (name === "codigoPostal") return { maxLength: MAX.codigoPostal, inputMode: "numeric", pattern: "[0-9]{5}" };
  if (!type || type === "text" || type === "search") return { maxLength: MAX.direccion };
  return {};
}

export const claseInput =
  "block w-full rounded-md border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 shadow-sm outline-none transition focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20 disabled:bg-zinc-100";

export const claseBoton =
  "inline-flex items-center justify-center gap-2 rounded-md bg-franja px-4 py-2.5 text-sm font-bold text-zinc-950 shadow-[0_1px_2px_rgb(19_32_28/0.18)] transition-colors hover:bg-franja-oscura disabled:cursor-not-allowed disabled:opacity-60";

export const claseBotonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 shadow-[0_1px_2px_rgb(19_32_28/0.08)] transition-colors hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-60";

type CampoProps = ComponentProps<"input"> & {
  etiqueta: string;
  name: string;
  errores?: string[];
  ayuda?: string;
};

/** Campo de formulario con etiqueta, ayuda y errores. */
export function Campo({ etiqueta, errores, ayuda, id, name, ...props }: CampoProps) {
  const idCampo = id ?? name;
  const hayError = errores && errores.length > 0;
  return (
    <div className="space-y-1.5">
      <EtiquetaCampo htmlFor={idCampo} texto={etiqueta} obligatorio={props.required} />
      <input
        id={idCampo}
        name={name}
        className={claseInput}
        aria-invalid={hayError || undefined}
        aria-describedby={hayError ? `${idCampo}-error` : undefined}
        {...porDefecto(props.type, name)}
        {...props}
      />
      {ayuda && !hayError && <p className="text-xs text-zinc-500">{ayuda}</p>}
      {hayError && (
        <p id={`${idCampo}-error`} className="text-sm text-red-600">
          {errores[0]}
        </p>
      )}
    </div>
  );
}

function EtiquetaCampo({ htmlFor, texto, obligatorio }: { htmlFor: string; texto: string; obligatorio?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-zinc-800">
      {texto}
      {obligatorio && <span className="text-red-600"> *</span>}
    </label>
  );
}

function ErrorCampo({ id, errores }: { id: string; errores?: string[] }) {
  if (!errores || errores.length === 0) return null;
  return (
    <p id={`${id}-error`} className="text-sm text-red-600">
      {errores[0]}
    </p>
  );
}

type SelectorProps = ComponentProps<"select"> & {
  etiqueta: string;
  name: string;
  errores?: string[];
  opciones: { valor: string; texto: string }[];
  vacio?: string;
};

/** Desplegable con etiqueta. `vacio` añade una primera opción sin valor. */
export function Selector({ etiqueta, name, errores, opciones, vacio, id, ...props }: SelectorProps) {
  const idCampo = id ?? name;
  const hayError = !!errores?.length;
  return (
    <div className="space-y-1.5">
      <EtiquetaCampo htmlFor={idCampo} texto={etiqueta} obligatorio={props.required} />
      <select
        id={idCampo}
        name={name}
        className={claseInput}
        aria-invalid={hayError || undefined}
        aria-describedby={hayError ? `${idCampo}-error` : undefined}
        {...props}
      >
        {vacio !== undefined && <option value="">{vacio}</option>}
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      <ErrorCampo id={idCampo} errores={errores} />
    </div>
  );
}

type AreaTextoProps = ComponentProps<"textarea"> & { etiqueta: string; name: string; errores?: string[] };

export function AreaTexto({ etiqueta, name, errores, id, ...props }: AreaTextoProps) {
  const idCampo = id ?? name;
  return (
    <div className="space-y-1.5">
      <EtiquetaCampo htmlFor={idCampo} texto={etiqueta} obligatorio={props.required} />
      <textarea
        id={idCampo}
        name={name}
        rows={3}
        maxLength={name === "notas" || name === "nota" ? MAX.nota : MAX.texto}
        className={claseInput}
        aria-invalid={errores?.length ? true : undefined}
        {...props}
      />
      <ErrorCampo id={idCampo} errores={errores} />
    </div>
  );
}

/** Título de página con enlace de vuelta opcional y acciones a la derecha. */
export function Encabezado({
  titulo,
  subtitulo,
  volver,
  children,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  volver?: { href: string; texto: string };
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      {volver && (
        <Link href={volver.href} className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600 hover:text-marca-700">
          <IconoVolver />
          {volver.texto}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="rotulo text-[1.75rem] text-zinc-950 [text-wrap:balance] sm:text-4xl">{titulo}</h1>
          {subtitulo && <div className="mt-1 text-sm text-zinc-600">{subtitulo}</div>}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

export function Pastilla({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded px-2 py-0.5 text-[0.6875rem] font-bold tracking-wide uppercase ${className}`}>
      {children}
    </span>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl border border-zinc-200 bg-white p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function Aviso({
  tipo = "error",
  children,
}: {
  tipo?: "error" | "exito" | "info";
  children: ReactNode;
}) {
  const estilos = {
    error: "border-red-200 bg-red-50 text-red-800",
    exito:
      "border-green-200 bg-green-50 text-green-800",
    info: "border-marca-200 bg-marca-50 text-marca-800",
  }[tipo];
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${estilos}`}>
      {children}
    </div>
  );
}

export function Insignia({ activa, si, no }: { activa: boolean; si: string; no: string }) {
  return (
    <span
      className={`inline-flex rounded px-2 py-0.5 text-[0.6875rem] font-bold tracking-wide uppercase ${
        activa
          ? "bg-green-100 text-green-800"
          : "bg-zinc-200 text-zinc-700"
      }`}
    >
      {activa ? si : no}
    </span>
  );
}

/** Marcador de carga mientras llegan los datos del servidor. */
export function Cargando({ lineas = 3 }: { lineas?: number }) {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="Cargando">
      <div className="h-7 w-48 rounded bg-zinc-200" />
      {Array.from({ length: lineas }, (_, i) => (
        <div key={i} className="h-16 rounded-xl bg-zinc-200" />
      ))}
    </div>
  );
}

/** Botón-enlace principal. `nuevo` le pone delante el icono de crear. */
export function EnlaceBoton({ href, nuevo = false, children }: { href: string; nuevo?: boolean; children: ReactNode }) {
  return (
    <Link href={href} className={claseBoton}>
      {nuevo && <IconoMas />}
      {children}
    </Link>
  );
}
