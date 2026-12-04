/** Puntuación en estrellas (1 a 5). Con `total`, muestra también cuántas valoraciones hay. */
export function Estrellas({ puntuacion, total }: { puntuacion: number; total?: number }) {
  const llenas = Math.round(puntuacion);
  return (
    <span className="inline-flex items-center gap-1.5" title={`${puntuacion} de 5`}>
      <span className="text-lg leading-none tracking-tight text-amber-400" aria-hidden>
        {"★".repeat(llenas)}
        <span className="text-zinc-300 dark:text-zinc-700">{"★".repeat(5 - llenas)}</span>
      </span>
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
        {puntuacion.toLocaleString("es-ES", { maximumFractionDigits: 1 })}
        {total !== undefined && <span className="font-normal text-zinc-500"> ({total})</span>}
      </span>
    </span>
  );
}
