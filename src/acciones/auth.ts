"use server";

import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { empresas, usuarios } from "@/db/schema";
import { cifrarPassword, comprobarPassword, HASH_FALSO, validarPassword } from "@/lib/password";
import { cerrarSesion, cerrarTodasLasSesiones, crearSesion } from "@/lib/sesion";
import { inicioSegunRol, usuarioActual } from "@/lib/dal";
import { conValores, limpiarEmail, type EstadoFormulario } from "@/lib/formularios";

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;

// ---------------------------------------------------------------------------
// Iniciar sesión
// ---------------------------------------------------------------------------

const esquemaLogin = z.object({
  email: z.email({ error: "Escribe un email válido." }),
  // El máximo evita que alguien envíe textos enormes para forzar cálculos de cifrado costosos.
  password: z.string().min(1, { error: "Escribe tu contraseña." }).max(200, { error: "Email o contraseña incorrectos." }),
});

export async function iniciarSesion(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // Si falla, se devuelve el email escrito (nunca la contraseña) para no tener que repetirlo.
  return conValores(formData, await entrar(formData));
}

async function entrar(formData: FormData): Promise<EstadoFormulario> {
  const datos = esquemaLogin.safeParse({
    email: limpiarEmail(formData.get("email")),
    password: formData.get("password"),
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };

  const { email, password } = datos.data;
  const errorGenerico = { mensaje: "Email o contraseña incorrectos." };

  const [usuario] = await db
    .select({
      id: usuarios.id,
      rol: usuarios.rol,
      passwordHash: usuarios.passwordHash,
      activo: usuarios.activo,
      debeCambiarPassword: usuarios.debeCambiarPassword,
      bloqueadoHasta: usuarios.bloqueadoHasta,
      empresaActiva: empresas.activa,
    })
    .from(usuarios)
    .leftJoin(empresas, eq(empresas.id, usuarios.empresaId))
    .where(eq(sql`lower(${usuarios.email})`, email))
    .limit(1);

  if (!usuario) {
    // Comprobamos igualmente un hash falso para tardar lo mismo y no revelar qué emails existen.
    await comprobarPassword(password, HASH_FALSO);
    return errorGenerico;
  }

  if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > new Date()) {
    const minutos = Math.ceil((usuario.bloqueadoHasta.getTime() - Date.now()) / 60000);
    return {
      mensaje: `Demasiados intentos fallidos. Vuelve a intentarlo dentro de ${minutos} min.`,
    };
  }

  if (!(await comprobarPassword(password, usuario.passwordHash))) {
    // Suma un intento; al llegar al máximo, bloquea la cuenta un rato y reinicia el contador.
    await db
      .update(usuarios)
      .set({
        intentosFallidos: sql`case when ${usuarios.intentosFallidos} + 1 >= ${MAX_INTENTOS} then 0 else ${usuarios.intentosFallidos} + 1 end`,
        bloqueadoHasta: sql`case when ${usuarios.intentosFallidos} + 1 >= ${MAX_INTENTOS} then now() + make_interval(mins => ${MINUTOS_BLOQUEO}) else ${usuarios.bloqueadoHasta} end`,
      })
      .where(eq(usuarios.id, usuario.id));
    return errorGenerico;
  }

  if (!usuario.activo) {
    return { mensaje: "Tu usuario está desactivado. Habla con el responsable de tu empresa." };
  }
  if (usuario.rol !== "superadmin" && !usuario.empresaActiva) {
    return { mensaje: "El acceso de tu empresa está suspendido. Contacta con soporte." };
  }

  await db
    .update(usuarios)
    .set({ intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: new Date() })
    .where(eq(usuarios.id, usuario.id));

  await crearSesion(usuario.id);
  redirect(inicioSegunRol(usuario));
}

// ---------------------------------------------------------------------------
// Cerrar sesión
// ---------------------------------------------------------------------------

export async function salir() {
  await cerrarSesion();
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Cambiar contraseña
// ---------------------------------------------------------------------------

const esquemaCambio = z
  .object({
    actual: z.string().min(1, { error: "Escribe tu contraseña actual." }).max(200),
    nueva: z.string().superRefine((valor, ctx) => {
      const error = validarPassword(valor);
      if (error) ctx.addIssue({ code: "custom", message: error });
    }),
    repetir: z.string(),
  })
  .refine((d) => d.nueva === d.repetir, {
    path: ["repetir"],
    error: "Las contraseñas no coinciden.",
  })
  .refine((d) => d.nueva !== d.actual, {
    path: ["nueva"],
    error: "La nueva contraseña debe ser distinta de la actual.",
  });

export async function cambiarPassword(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/login");

  const datos = esquemaCambio.safeParse({
    actual: formData.get("actual"),
    nueva: formData.get("nueva"),
    repetir: formData.get("repetir"),
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors };

  const [fila] = await db
    .select({ passwordHash: usuarios.passwordHash })
    .from(usuarios)
    .where(eq(usuarios.id, usuario.id));
  if (!fila || !(await comprobarPassword(datos.data.actual, fila.passwordHash))) {
    return { errores: { actual: ["La contraseña actual no es correcta."] } };
  }

  await db
    .update(usuarios)
    .set({ passwordHash: await cifrarPassword(datos.data.nueva), debeCambiarPassword: false })
    .where(eq(usuarios.id, usuario.id));

  // Cierra la sesión en todos los dispositivos y abre una nueva en este.
  await cerrarTodasLasSesiones(usuario.id);
  await crearSesion(usuario.id);

  redirect(inicioSegunRol({ rol: usuario.rol, debeCambiarPassword: false }));
}
