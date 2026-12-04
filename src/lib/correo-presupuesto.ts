/**
 * Correo con el que se envía un presupuesto al cliente. HTML de tablas y estilos en línea:
 * es lo único que se ve igual en Gmail, Outlook y el correo del móvil.
 * La marca es la de la empresa; Plumiks solo aparece discretamente al pie.
 */
import "server-only";
import { html } from "./correo";

export type DatosCorreoPresupuesto = {
  cliente: string;
  empresa: { nombre: string; telefono: string | null; email: string | null; direccion: string | null };
  referencia: string;
  titulo: string;
  total: string;
  validoHasta: string;
  enlace: string;
  remitente: string;
};

const nombrePila = (n: string) => n.trim().split(/\s+/)[0];

export function correoPresupuesto(d: DatosCorreoPresupuesto) {
  const asunto = `Presupuesto ${d.referencia} · ${d.titulo}`;
  const contacto = [d.empresa.telefono, d.empresa.email].filter(Boolean).join(" · ");

  const texto = [
    `Hola ${nombrePila(d.cliente)}:`,
    "",
    `Te enviamos el presupuesto ${d.referencia} de ${d.empresa.nombre} para «${d.titulo}».`,
    `Total: ${d.total} (IVA incluido). Válido hasta el ${d.validoHasta}.`,
    "",
    `Puedes verlo y aceptarlo con tu firma desde aquí: ${d.enlace}`,
    "También lo tienes en PDF adjunto a este correo.",
    "",
    "Si tienes cualquier duda, responde a este correo o llámanos.",
    "",
    `Un saludo,`,
    d.remitente,
    d.empresa.nombre,
    contacto,
  ].join("\n");

  const fila = (etiqueta: string, valor: string, destacado = false) => `
    <tr>
      <td style="padding:6px 0;color:#525e59;font-size:14px;">${html(etiqueta)}</td>
      <td style="padding:6px 0;text-align:right;color:#13201c;font-size:${destacado ? "20px" : "14px"};font-weight:${destacado ? "800" : "600"};">${html(valor)}</td>
    </tr>`;

  const cuerpo = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${html(asunto)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f2;font-family:Arial,Helvetica,sans-serif;">
  <span style="display:none;max-height:0;overflow:hidden;">${html(`${d.titulo} · ${d.total} IVA incluido`)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f2;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #d9ded9;">
        <tr><td style="background:#0e5a4a;padding:22px 28px;border-bottom:6px solid #f2a900;">
          <div style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;">${html(d.empresa.nombre)}</div>
        </td></tr>
        <tr><td style="padding:28px;">
          <p style="margin:0 0 14px;color:#13201c;font-size:16px;">Hola ${html(nombrePila(d.cliente))}:</p>
          <p style="margin:0 0 22px;color:#3e4a46;font-size:15px;line-height:1.55;">
            Te enviamos el presupuesto para <strong style="color:#13201c;">«${html(d.titulo)}»</strong>.
            Puedes revisarlo con calma y, si te parece bien, aceptarlo firmando desde el móvil o el ordenador.
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e8ece8;border-bottom:1px solid #e8ece8;margin:0 0 24px;">
            ${fila("Presupuesto", d.referencia)}
            ${fila("Válido hasta", d.validoHasta)}
            ${fila("Total (IVA incluido)", d.total, true)}
          </table>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 22px;">
            <tr><td style="background:#f2a900;border-radius:6px;">
              <a href="${html(d.enlace)}" style="display:inline-block;padding:14px 26px;color:#13201c;font-size:16px;font-weight:800;text-decoration:none;">Ver y aceptar el presupuesto</a>
            </td></tr>
          </table>
          <p style="margin:0 0 6px;color:#525e59;font-size:13px;line-height:1.5;">Te adjuntamos también el presupuesto en PDF.</p>
          <p style="margin:0 0 22px;color:#525e59;font-size:13px;line-height:1.5;">Si tienes cualquier duda, responde a este correo o llámanos.</p>
          <p style="margin:0;color:#13201c;font-size:15px;line-height:1.5;">Un saludo,<br>${html(d.remitente)}<br><strong>${html(d.empresa.nombre)}</strong></p>
        </td></tr>
        <tr><td style="background:#f3f5f2;padding:16px 28px;color:#646f6a;font-size:12px;line-height:1.5;">
          ${[d.empresa.direccion, contacto].filter(Boolean).map((t) => html(t!)).join("<br>")}
          <div style="margin-top:8px;color:#8f9a95;">Hecho con Plumiks</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { asunto, html: cuerpo, texto };
}
