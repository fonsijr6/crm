"use server";

import { randomUUID } from "node:crypto";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import * as z from "zod";
import { db, enLote } from "@/db";
import { aseguradoras, clientes, eventosTrabajo, trabajos } from "@/db/schema";
import { esPropietario, exigirPropietario, exigirUsuarioEmpresa } from "@/lib/dal";
import { esDuplicado } from "@/lib/errores";
import { ESTADOS, ESTADOS_TECNICO, nombreEstado, PRIORIDADES, type Estado } from "@/lib/etiquetas";
import { desdeInputFecha, verCita } from "@/lib/fechas";
import { conValores, texto, textoOpcional, type EstadoFormulario } from "@/lib/formularios";
import {
  campos,
  codigoPostalOpcional,
  emailOpcional,
  erroresDe,
  MAX,
  obligatorio,
  opcional,
  telefonoOpcional,
} from "@/lib/validaciones";
import {
  aseguradoraDeEmpresa,
  clienteDeEmpresa,
  tecnicoDeEmpresa,
  trabajoDeEmpresa,
} from "@/lib/pertenencia";

const NUEVO = "nuevo"; // valor del desplegable para "crear uno nuevo"

const CAMPOS_TRABAJO = [
  "titulo",
  "descripcion",
  "origen",
  "prioridad",
  "clienteId",
  "nuevoClienteNombre",
  "nuevoClienteTelefono",
  "nuevoClienteEmail",
  "direccion",
  "codigoPostal",
  "localidad",
  "aseguradoraId",
  "nuevaAseguradoraNombre",
  "numeroSiniestro",
  "numeroPoliza",
  "perito",
  "telefonoPerito",
  "fechaCita",
] as const;

const esquemaTrabajo = z
  .object({
    titulo: obligatorio("Describe brevemente el trabajo (p. ej. «Fuga en baño»).", MAX.titulo, 3),
    descripcion: opcional(MAX.texto),
    origen: z.enum(["aseguradora", "particular"]),
    prioridad: z.enum(PRIORIDADES, { error: "Elige una prioridad." }),
    clienteId: z.string().min(1, { error: "Elige un cliente o crea uno nuevo." }),
    nuevoClienteNombre: z.string().max(MAX.nombre, { error: "El nombre es demasiado largo." }),
    nuevoClienteTelefono: telefonoOpcional,
    nuevoClienteEmail: emailOpcional,
    direccion: opcional(MAX.direccion),
    codigoPostal: codigoPostalOpcional,
    localidad: opcional(MAX.localidad),
    aseguradoraId: z.string(),
    nuevaAseguradoraNombre: z.string().max(MAX.nombre, { error: "El nombre es demasiado largo." }),
    numeroSiniestro: opcional(MAX.corto),
    numeroPoliza: opcional(MAX.corto),
    perito: opcional(MAX.nombre),
    telefonoPerito: telefonoOpcional,
    fechaCita: z.string(),
  })
  .refine((d) => d.clienteId !== NUEVO || d.nuevoClienteNombre.length >= 2, {
    path: ["nuevoClienteNombre"],
    error: "Escribe el nombre del nuevo cliente.",
  })
  .refine((d) => d.origen !== "aseguradora" || d.aseguradoraId !== NUEVO || d.nuevaAseguradoraNombre.length >= 2, {
    path: ["nuevaAseguradoraNombre"],
    error: "Escribe el nombre de la aseguradora.",
  })
  .refine((d) => d.fechaCita === "" || desdeInputFecha(d.fechaCita) !== null, {
    path: ["fechaCita"],
    error: "La fecha de la cita no es válida.",
  });

/** Crea (trabajoId = null) o modifica un trabajo/siniestro. */
export async function guardarTrabajo(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // El id viaja en un campo oculto; guardar() comprueba que el trabajo es de la empresa.
  return conValores(formData, await guardar(textoOpcional(formData.get("id")), formData));
}

async function guardar(trabajoId: string | null, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const { empresaId } = usuario;

  const leidos = campos(formData, CAMPOS_TRABAJO);
  const esSiniestro = leidos.origen === "aseguradora";
  const datos = esquemaTrabajo.safeParse({
    ...leidos,
    origen: leidos.origen || "particular",
    prioridad: leidos.prioridad || "normal",
    // Los datos del siniestro solo cuentan en los siniestros (en un particular ni se validan).
    ...(esSiniestro ? {} : { numeroSiniestro: "", numeroPoliza: "", perito: "", telefonoPerito: "" }),
    // Los datos del cliente nuevo solo cuentan si se crea uno.
    ...(leidos.clienteId === NUEVO ? {} : { nuevoClienteNombre: "", nuevoClienteTelefono: "", nuevoClienteEmail: "" }),
  });
  if (!datos.success) return { errores: erroresDe(datos.error) };
  const d = datos.data;

  // --- Trabajo existente (si es edición) ---------------------------------------
  const actual = trabajoId ? await trabajoDeEmpresa(trabajoId, empresaId) : null;
  if (trabajoId && !actual) return { mensaje: "Trabajo no encontrado." };

  // --- Cliente: existente de esta empresa o uno nuevo ------------------------
  const { direccion, codigoPostal, localidad } = d;

  let clienteId: string;
  let nuevoCliente: typeof clientes.$inferInsert | null = null;
  if (d.clienteId === NUEVO) {
    clienteId = randomUUID();
    nuevoCliente = {
      id: clienteId,
      empresaId,
      nombre: d.nuevoClienteNombre,
      telefono: d.nuevoClienteTelefono,
      email: d.nuevoClienteEmail,
      // La dirección del trabajo suele ser la del cliente: la copiamos.
      direccion,
      codigoPostal,
      localidad,
    };
  } else {
    const cliente = await clienteDeEmpresa(d.clienteId, empresaId);
    if (!cliente) return { errores: { clienteId: ["Elige un cliente de la lista."] } };
    clienteId = cliente.id;
  }

  // --- Aseguradora (solo en siniestros) ---------------------------------------
  let aseguradoraId: string | null = null;
  let nuevaAseguradora: typeof aseguradoras.$inferInsert | null = null;
  if (d.origen === "aseguradora") {
    if (d.aseguradoraId === NUEVO) {
      aseguradoraId = randomUUID();
      nuevaAseguradora = { id: aseguradoraId, empresaId, nombre: d.nuevaAseguradoraNombre };
    } else if (d.aseguradoraId) {
      const aseguradora = await aseguradoraDeEmpresa(d.aseguradoraId, empresaId);
      if (!aseguradora) return { errores: { aseguradoraId: ["Elige una aseguradora de la lista."] } };
      aseguradoraId = aseguradora.id;
    }
  }

  // --- Técnico ----------------------------------------------------------------
  const idTecnico = texto(formData.get("tecnicoId"));
  let tecnicoId: string | null = null;
  if (idTecnico) {
    const tecnico = await tecnicoDeEmpresa(idTecnico, empresaId);
    if (!tecnico) return { errores: { tecnicoId: ["Elige un técnico de la lista."] } };
    tecnicoId = tecnico.id;
  }

  const valores = {
    titulo: d.titulo,
    descripcion: d.descripcion,
    origen: d.origen,
    prioridad: d.prioridad,
    clienteId,
    direccion,
    codigoPostal,
    localidad,
    aseguradoraId,
    numeroSiniestro: d.numeroSiniestro,
    numeroPoliza: d.numeroPoliza,
    perito: d.perito,
    telefonoPerito: d.telefonoPerito,
    tecnicoId,
    fechaCita: desdeInputFecha(d.fechaCita),
  };

  const inserciones = [
    ...(nuevoCliente ? [db.insert(clientes).values(nuevoCliente)] : []),
    ...(nuevaAseguradora ? [db.insert(aseguradoras).values(nuevaAseguradora)] : []),
  ];

  let id: string;
  if (actual) {
    id = actual.id;
    // Si se asigna técnico a un trabajo "nuevo", pasa a "asignado".
    const estado: Estado = actual.estado === "nuevo" && tecnicoId ? "asignado" : actual.estado;
    await enLote([
      ...inserciones,
      db
        .update(trabajos)
        .set({ ...valores, estado })
        .where(and(eq(trabajos.id, id), eq(trabajos.empresaId, empresaId))),
      db.insert(eventosTrabajo).values({
        empresaId,
        trabajoId: id,
        usuarioId: usuario.id,
        estadoAnterior: estado !== actual.estado ? actual.estado : null,
        estadoNuevo: estado !== actual.estado ? estado : null,
        nota: "Datos del expediente modificados",
      }),
    ]);
  } else {
    const estado: Estado = tecnicoId ? "asignado" : "nuevo";
    // El número es correlativo por empresa. Si dos personas crean un trabajo a
    // la vez y chocan, se reintenta (el índice único impide números repetidos).
    for (let intento = 1; ; intento++) {
      id = randomUUID();
      try {
        await enLote([
          ...inserciones,
          db.insert(trabajos).values({
            ...valores,
            id,
            empresaId,
            estado,
            creadoPor: usuario.id,
            numero: sql`(select coalesce(max(${trabajos.numero}), 0) + 1 from ${trabajos} where ${trabajos.empresaId} = ${empresaId})`,
          }),
          db.insert(eventosTrabajo).values({
            empresaId,
            trabajoId: id,
            usuarioId: usuario.id,
            estadoNuevo: estado,
            nota: esSiniestro ? "Siniestro registrado" : "Trabajo registrado",
          }),
        ]);
        break;
      } catch (error) {
        if (esDuplicado(error) && intento < 3) continue;
        throw error;
      }
    }
  }

  revalidatePath("/panel", "layout");
  redirect(`/panel/trabajos/${id}`);
}

// ---------------------------------------------------------------------------
// Cambiar el estado (con nota opcional que queda en el historial)
// ---------------------------------------------------------------------------

export async function cambiarEstado(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuarioEmpresa();
  const trabajoId = texto(formData.get("trabajoId"));
  const actual = await trabajoDeEmpresa(trabajoId, usuario.empresaId);
  // Un técnico solo puede tocar los trabajos que tiene asignados.
  if (!actual || (!esPropietario(usuario) && actual.tecnicoId !== usuario.id)) {
    return { mensaje: "Trabajo no encontrado." };
  }

  const estado = z.enum(ESTADOS).safeParse(texto(formData.get("estado")));
  if (!estado.success) return { errores: { estado: ["Elige un estado."] } };
  const nota = textoOpcional(formData.get("nota"));
  if (nota && nota.length > MAX.nota) return { errores: { nota: [`La nota es demasiado larga (máximo ${MAX.nota} caracteres).`] } };

  if (!esPropietario(usuario) && estado.data !== actual.estado && !ESTADOS_TECNICO.includes(estado.data)) {
    return { errores: { estado: ["Ese estado solo lo puede poner el responsable."] } };
  }

  if (estado.data === actual.estado && !nota) {
    return { errores: { estado: ["Elige un estado distinto o escribe una nota."] } };
  }

  const cambia = estado.data !== actual.estado;
  await enLote([
    db
      .update(trabajos)
      .set({
        estado: estado.data,
        // Guarda cuándo se terminó la primera vez que pasa a "finalizado".
        fechaFinalizacion:
          estado.data === "finalizado" && !actual.fechaFinalizacion ? sql`now()` : actual.fechaFinalizacion,
      })
      .where(and(eq(trabajos.id, trabajoId), eq(trabajos.empresaId, usuario.empresaId))),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId,
      usuarioId: usuario.id,
      estadoAnterior: cambia ? actual.estado : null,
      estadoNuevo: cambia ? estado.data : null,
      nota,
    }),
  ]);

  revalidatePath("/panel", "layout");
  refresh();
  return { ok: true, mensaje: cambia ? `Estado cambiado a «${nombreEstado[estado.data]}».` : "Nota añadida." };
}

// ---------------------------------------------------------------------------
// Asignar técnico y cita
// ---------------------------------------------------------------------------

export async function asignarTrabajo(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirPropietario();
  const trabajoId = texto(formData.get("trabajoId"));
  const actual = await trabajoDeEmpresa(trabajoId, usuario.empresaId);
  if (!actual) return { mensaje: "Trabajo no encontrado." };

  const idTecnico = texto(formData.get("tecnicoId"));
  const tecnico = idTecnico ? await tecnicoDeEmpresa(idTecnico, usuario.empresaId) : null;
  if (idTecnico && !tecnico) return { errores: { tecnicoId: ["Elige un técnico de la lista."] } };

  const valorCita = texto(formData.get("fechaCita"));
  const fechaCita = desdeInputFecha(valorCita);
  if (valorCita && !fechaCita) return { errores: { fechaCita: ["La fecha no es válida."] } };

  const estado: Estado = actual.estado === "nuevo" && tecnico ? "asignado" : actual.estado;
  const partes = [
    tecnico ? `Asignado a ${tecnico.nombre}` : "Sin técnico asignado",
    fechaCita ? `cita el ${verCita(fechaCita)}` : null,
  ].filter(Boolean);

  await enLote([
    db
      .update(trabajos)
      .set({ tecnicoId: tecnico?.id ?? null, fechaCita, estado })
      .where(and(eq(trabajos.id, trabajoId), eq(trabajos.empresaId, usuario.empresaId))),
    db.insert(eventosTrabajo).values({
      empresaId: usuario.empresaId,
      trabajoId,
      usuarioId: usuario.id,
      estadoAnterior: estado !== actual.estado ? actual.estado : null,
      estadoNuevo: estado !== actual.estado ? estado : null,
      nota: partes.join(", "),
    }),
  ]);

  revalidatePath("/panel", "layout");
  refresh();
  return { ok: true, mensaje: "Asignación guardada." };
}
