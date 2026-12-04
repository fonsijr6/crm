"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { refresh, revalidatePath } from "next/cache";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { clientes, empresas, eventosTrabajo, trabajos, usuarios, valoraciones } from "@/db/schema";
import { exigirPropietario } from "@/lib/dal";
import { texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import { trabajoDeEmpresa } from "@/lib/pertenencia";
import { DIAS_VALIDEZ_VALORACION, ESTADOS_VALORABLES, hashToken, telefonoWhatsApp } from "@/lib/valoraciones";

export type EstadoPedirValoracion =
  | (NonNullable<EstadoFormulario> & { enlace?: string; whatsapp?: string })
  | undefined;

/** Dirección pública de la web (la del dominio por el que ha entrado el responsable). */
async function origen() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

// ---------------------------------------------------------------------------
// Pedir valoración (responsable): genera un enlace de un solo uso
// ---------------------------------------------------------------------------

export async function pedirValoracion(_: EstadoPedirValoracion, formData: FormData): Promise<EstadoPedirValoracion> {
  const usuario = await exigirPropietario();
  const trabajo = await trabajoDeEmpresa(texto(formData.get("trabajoId")), usuario.empresaId);
  if (!trabajo) return { mensaje: "Trabajo no encontrado." };
  if (!ESTADOS_VALORABLES.includes(trabajo.estado)) {
    return { mensaje: "Solo se puede pedir valoración de trabajos finalizados." };
  }

  // Cada vez que se pide se genera un enlace nuevo y el anterior deja de valer
  // (solo guardamos el hash, así que el enlace no se puede volver a mostrar).
  const token = randomBytes(24).toString("base64url");
  const [fila] = await db
    .insert(valoraciones)
    .values({
      empresaId: usuario.empresaId,
      trabajoId: trabajo.id,
      tecnicoId: trabajo.tecnicoId,
      tokenHash: hashToken(token),
      expiraEn: sql`now() + make_interval(days => ${DIAS_VALIDEZ_VALORACION})`,
    })
    .onConflictDoUpdate({
      target: valoraciones.trabajoId,
      set: {
        tokenHash: hashToken(token),
        tecnicoId: trabajo.tecnicoId,
        expiraEn: sql`now() + make_interval(days => ${DIAS_VALIDEZ_VALORACION})`,
      },
      // Si el cliente ya respondió, no se toca.
      setWhere: isNull(valoraciones.respondidaEn),
    })
    .returning({ id: valoraciones.id });
  if (!fila) return { mensaje: "El cliente ya ha valorado este trabajo." };

  const [datos] = await db
    .select({ empresa: empresas.nombre, cliente: clientes.nombre, telefono: clientes.telefono, tecnico: usuarios.nombre })
    .from(trabajos)
    .innerJoin(empresas, eq(empresas.id, trabajos.empresaId))
    .innerJoin(clientes, eq(clientes.id, trabajos.clienteId))
    .leftJoin(usuarios, eq(usuarios.id, trabajos.tecnicoId))
    .where(eq(trabajos.id, trabajo.id));

  const enlace = `${await origen()}/valorar/${token}`;
  const nombreCliente = datos.cliente.split(" ")[0];
  const quien = datos.tecnico ? `te atendió ${datos.tecnico.split(" ")[0]}` : "fue nuestro trabajo";
  const mensaje =
    `Hola ${nombreCliente}, gracias por confiar en ${datos.empresa}. ` +
    `¿Nos dices qué tal ${quien}? Solo lleva 10 segundos: ${enlace}`;
  const telefono = telefonoWhatsApp(datos.telefono);
  const whatsapp = `https://wa.me/${telefono ?? ""}?text=${encodeURIComponent(mensaje)}`;

  refresh();
  return { ok: true, enlace, whatsapp };
}

// ---------------------------------------------------------------------------
// Enviar valoración (cliente, sin registro, desde el enlace)
// ---------------------------------------------------------------------------

const esquemaRespuesta = z.object({
  puntuacion: z.coerce.number({ error: "Elige de 1 a 5 estrellas." }).int().min(1, { error: "Elige de 1 a 5 estrellas." }).max(5),
  comentario: z.string().max(1000, { error: "El comentario es demasiado largo (máximo 1000 caracteres)." }).nullable(),
});

export async function enviarValoracion(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const token = texto(formData.get("token"));
  const datos = esquemaRespuesta.safeParse({
    puntuacion: texto(formData.get("puntuacion")) || undefined,
    comentario: textoOpcional(formData.get("comentario")),
  });
  if (!datos.success) {
    return { errores: z.flattenError(datos.error).fieldErrors, valores: { comentario: texto(formData.get("comentario")) } };
  }

  // Un solo uso: solo se guarda si no se había respondido y no ha caducado.
  const [respondida] = await db
    .update(valoraciones)
    .set({ puntuacion: datos.data.puntuacion, comentario: datos.data.comentario, respondidaEn: sql`now()` })
    .where(
      and(
        eq(valoraciones.tokenHash, hashToken(token)),
        isNull(valoraciones.respondidaEn),
        gt(valoraciones.expiraEn, sql`now()`),
      ),
    )
    .returning({ empresaId: valoraciones.empresaId, trabajoId: valoraciones.trabajoId });
  if (!respondida) return { mensaje: "Este enlace ya se ha usado o ha caducado." };

  const estrellas = "★".repeat(datos.data.puntuacion) + "☆".repeat(5 - datos.data.puntuacion);
  await db.insert(eventosTrabajo).values({
    empresaId: respondida.empresaId,
    trabajoId: respondida.trabajoId,
    usuarioId: null,
    nota: `Valoración del cliente: ${estrellas} (${datos.data.puntuacion}/5)${datos.data.comentario ? ` — «${datos.data.comentario}»` : ""}`,
  });

  revalidatePath("/panel", "layout");
  return { ok: true };
}
