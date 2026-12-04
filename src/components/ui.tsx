import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const claseInput =
  "block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 shadow-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export const claseBoton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

export const claseBotonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";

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
    <label htmlFor={htmlFor} className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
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
      <textarea id={idCampo} name={name} rows={3} className={claseInput} {...props} />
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
        <Link href={volver.href} className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          ← {volver.texto}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">{titulo}</h1>
          {subtitulo && <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{subtitulo}</div>}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

export function Pastilla({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
      {children}
    </span>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 ${className}`}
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
    error: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
    exito:
      "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200",
    info: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200",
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
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
        activa
          ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
          : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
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
      <div className="h-7 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
      {Array.from({ length: lineas }, (_, i) => (
        <div key={i} className="h-16 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      ))}
    </div>
  );
}

export function EnlaceBoton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={claseBoton}>
      {children}
    </Link>
  );
}
