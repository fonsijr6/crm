import { colorEstado, nombreEstado, type Estado } from "@/lib/etiquetas";
import { Pastilla } from "./ui";

export function EtiquetaEstado({ estado }: { estado: Estado }) {
  return <Pastilla className={colorEstado[estado]}>{nombreEstado[estado]}</Pastilla>;
}

export function EtiquetaPrioridad({ prioridad }: { prioridad: "baja" | "normal" | "alta" | "urgente" }) {
  if (prioridad === "normal" || prioridad === "baja") return null;
  return (
    <Pastilla
      className={
        prioridad === "urgente"
          ? "bg-red-600 text-white"
          : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
      }
    >
      {prioridad === "urgente" ? "Urgente" : "Alta"}
    </Pastilla>
  );
}
