/**
 * Correos de la suscripción: la factura al cliente y el aviso de «ya he pagado» para ti.
 * HTML de tablas y estilos en línea, como el del presupuesto.
 */
import "server-only";
import { html } from "./correo";

const plantilla = (titulo: string, parrafos: string[], pie: string) => `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${html(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f2;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f2;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #d9ded9;">
        <tr><td style="background:#0e5a4a;padding:22px 28px;border-bottom:6px solid #f2a900;">
          <div style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;">Plumiks</div>
        </td></tr>
        <tr><td style="padding:28px;">
          ${parrafos.map((p) => `<p style="margin:0 0 14px;color:#3e4a46;font-size:15px;line-height:1.55;">${p}</p>`).join("\n")}
        </td></tr>
        <tr><td style="background:#f3f5f2;padding:16px 28px;color:#646f6a;font-size:12px;line-height:1.5;">${pie}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

/** Texto del mensaje con que se manda una factura o un recibo (también para WhatsApp o tu correo). */
export function textoEnvioDocumento(d: { tipo: "factura" | "recibo"; empresa: string; referencia: string; total: string; concepto: string; emisor: string }) {
  const doc = d.tipo === "factura" ? `la factura ${d.referencia}` : `el recibo ${d.referencia}`;
  return {
    asunto: `${d.tipo === "factura" ? "Factura" : "Recibo de pago"} ${d.referencia} · Plumiks`,
    texto: [
      "Hola:",
      "",
      `Te envío ${doc} de tu suscripción a Plumiks (${d.empresa}).`,
      d.concepto,
      `Total: ${d.total}${d.tipo === "factura" ? " (IVA incluido)" : ""}.`,
      "",
      "Te adjunto el PDF. También lo tienes en tu panel, en «Suscripción».",
      "",
      "Gracias por confiar en Plumiks.",
      d.emisor,
    ].join("\n"),
  };
}

export function correoFactura(d: { tipo: "factura" | "recibo"; empresa: string; referencia: string; total: string; concepto: string; emisor: string }) {
  const { asunto } = textoEnvioDocumento(d);
  const nombreDoc = d.tipo === "factura" ? "la factura" : "el recibo de pago";
  const texto = [
    "Hola:",
    "",
    `Te enviamos ${nombreDoc} ${d.referencia} de tu suscripción a Plumiks (${d.empresa}).`,
    `${d.concepto}`,
    `Total: ${d.total}${d.tipo === "factura" ? " (IVA incluido)" : ""}.`,
    "",
    "La tienes en PDF adjunta a este correo y también en tu panel, en «Suscripción».",
    "",
    "Gracias por confiar en nosotros.",
    d.emisor,
  ].join("\n");
  const cuerpo = plantilla(
    asunto,
    [
      "Hola:",
      `Te enviamos ${nombreDoc} <strong style="color:#13201c;">${html(d.referencia)}</strong> de tu suscripción a Plumiks (${html(d.empresa)}).`,
      `${html(d.concepto)}<br><strong style="color:#13201c;font-size:18px;">${html(d.total)}</strong>${d.tipo === "factura" ? ' <span style="font-size:13px;">IVA incluido</span>' : ""}`,
      "La tienes en PDF adjunta a este correo y también en tu panel, en «Suscripción».",
      `Gracias por confiar en nosotros.<br>${html(d.emisor)}`,
    ],
    html(d.emisor),
  );
  return { asunto, html: cuerpo, texto };
}

export function correoAvisoPago(d: { empresa: string; persona: string; importe: string; metodo: string; meses: number; nota: string | null }) {
  const asunto = `${d.empresa} dice que ha pagado ${d.importe}`;
  const lineas = [
    `${d.persona} (${d.empresa}) avisa de que ha pagado ${d.importe} por ${d.metodo}, ${d.meses === 1 ? "1 mes" : `${d.meses} meses`}.`,
    d.nota ? `Nota: «${d.nota}»` : null,
    "Comprueba que te ha llegado y confírmalo en la ficha de la empresa, en tu panel de administración.",
  ].filter((l): l is string => !!l);
  return {
    asunto,
    texto: lineas.join("\n\n"),
    html: plantilla(asunto, lineas.map(html), "Aviso automático de Plumiks"),
  };
}
