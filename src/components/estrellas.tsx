import { IconoEstrella } from "./iconos";
/** Puntuación en estrellas (1 a 5). Con `total`, muestra también cuántas valoraciones hay. */
export function Estrellas({ puntuacion, total }: { puntuacion: number; total?: number }) {
  const llenas = Math.round(puntuacion);
  return (
    <span className="inline-flex items-center gap-1.5" title={`${puntuacion} de 5`}>
      <span className="inline-flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <IconoEstrella key={n} className={`size-4 ${n <= llenas ? "text-franja" : "text-zinc-300"}`} />
        ))}
      </span>
      <span className="text-sm font-medium text-zinc-700">
        {puntuacion.toLocaleString("es-ES", { maximumFractionDigits: 1 })}
        {total !== undefined && <span className="font-normal text-zinc-500"> ({total})</span>}
      </span>
    </span>
  );
}
