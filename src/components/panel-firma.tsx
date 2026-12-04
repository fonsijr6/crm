"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Recuadro para firmar con el dedo (o el ratón). La firma se guarda como PNG
 * en un campo oculto `name` del formulario; vacío si no se ha firmado.
 */
export function PanelFirma({ name, error }: { name: string; error?: string[] }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const [valor, setValor] = useState("");

  // Ajusta la resolución del lienzo a la pantalla para que el trazo salga nítido.
  useEffect(() => {
    const c = lienzo.current!;
    const escala = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * escala;
    c.height = c.offsetHeight * escala;
    const ctx = c.getContext("2d")!;
    ctx.scale(escala, escala);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
  }, []);

  function punto(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function empezar(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dibujando.current = true;
    ultimo.current = punto(e);
    // Un toque sin mover también deja marca.
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(ultimo.current.x, ultimo.current.y, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();
  }

  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dibujando.current || !ultimo.current) return;
    const p = punto(e);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(ultimo.current.x, ultimo.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ultimo.current = p;
  }

  function terminar() {
    if (!dibujando.current) return;
    dibujando.current = false;
    ultimo.current = null;
    setValor(lienzo.current!.toDataURL("image/png"));
  }

  function borrar() {
    const c = lienzo.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setValor("");
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Firma del cliente</span>
        <button type="button" onClick={borrar} className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
          Borrar firma
        </button>
      </div>
      <canvas
        ref={lienzo}
        onPointerDown={empezar}
        onPointerMove={mover}
        onPointerUp={terminar}
        onPointerCancel={terminar}
        aria-label="Recuadro para firmar"
        className={`h-44 w-full touch-none rounded-lg border-2 bg-white ${
          error?.length ? "border-red-400" : "border-zinc-300 dark:border-zinc-700"
        }`}
      />
      <input type="hidden" name={name} value={valor} />
      <p className="text-xs text-zinc-500">{valor ? "✓ Firmado" : "Firma con el dedo dentro del recuadro."}</p>
      {error?.map((m) => (
        <p key={m} className="text-sm text-red-600 dark:text-red-400">
          {m}
        </p>
      ))}
    </div>
  );
}
