/**
 * Envío de correos con Resend (https://resend.com), llamando a su API directamente.
 *
 * Variables de entorno:
 * - RESEND_API_KEY: clave de la API.
 * - CORREO_REMITENTE: dirección del dominio verificado en Resend, p. ej. «avisos@tudominio.es».
 *
 * Sin ellas, la app sigue funcionando: el presupuesto se envía desde el correo del propio autónomo.
 */
import "server-only";

export const correoConfigurado = () => !!process.env.RESEND_API_KEY && !!process.env.CORREO_REMITENTE;

type Correo = {
  para: string;
  asunto: string;
  html: string;
  texto: string;
  /** Nombre que ve el cliente como remitente (el de la empresa). */
  nombreRemitente: string;
  /** Las respuestas del cliente le llegan a la empresa, no a Plumiks. */
  responderA?: string | null;
  adjuntos?: { nombre: string; contenido: Uint8Array }[];
};

/** Quita del nombre lo que rompería la cabecera «From». */
const nombreSeguro = (n: string) => n.replace(/["<>\r\n]/g, "").slice(0, 80);

export async function enviarCorreo(c: Correo): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!correoConfigurado()) return { ok: false, error: "El envío de correos no está configurado." };

  const respuesta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `"${nombreSeguro(c.nombreRemitente)}" <${process.env.CORREO_REMITENTE}>`,
      to: [c.para],
      subject: c.asunto,
      html: c.html,
      text: c.texto,
      ...(c.responderA ? { reply_to: c.responderA } : {}),
      attachments: c.adjuntos?.map((a) => ({
        filename: a.nombre,
        content: Buffer.from(a.contenido).toString("base64"),
      })),
    }),
    signal: AbortSignal.timeout(15_000),
  }).catch((error: unknown) => {
    console.error("No se pudo contactar con Resend", error);
    return null;
  });

  if (!respuesta?.ok) {
    if (respuesta) console.error("Resend rechazó el correo", respuesta.status, await respuesta.text().catch(() => ""));
    return { ok: false, error: "No se ha podido enviar el correo. Inténtalo de nuevo en unos minutos." };
  }
  return { ok: true };
}

/** Escapa texto para meterlo en HTML. */
export const html = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
