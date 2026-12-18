/* Envío de emails con Resend (resend.com). Necesita RESEND_API_KEY y MAIL_FROM
   (un remitente de un dominio verificado en Resend).
   Sin ellos no se envía nada: en producción el registro avisa de que el email
   no está configurado; solo en local se enseña el enlace en pantalla. */
"use strict";
const KEY = process.env.RESEND_API_KEY || "";
const FROM = process.env.MAIL_FROM || "";

const enabled = !!(KEY && FROM);

function layout(title, body, link, button) {
  return `<!doctype html><html><body style="margin:0;background:#fbfaf7;font-family:Arial,Helvetica,sans-serif;color:#141d3f">
<div style="max-width:480px;margin:0 auto;padding:32px 24px">
<div style="font-family:Georgia,serif;font-size:32px;font-weight:bold">socio<span style="color:#e0442a">.</span></div>
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;line-height:1.15;margin:28px 0 12px">${title}</h1>
<p style="font-size:16px;line-height:1.55;color:#3c4566;margin:0">${body}</p>
${link ? `<p style="margin:28px 0"><a href="${link}" style="background:#2346c8;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:12px;display:inline-block">${button}</a></p>` : ""}
<p style="font-size:12px;color:#6b7290;margin-top:32px">si no has sido tú, ignora este email.</p>
</div></body></html>`;
}

async function send(to, subject, html) {
  if (!enabled) { console.log(`[email no enviado: falta RESEND_API_KEY o MAIL_FROM]: ${subject}`); return false; }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: "Bearer " + KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, html })
    });
    if (!r.ok) console.error("error enviando email", r.status, await r.text());
    return r.ok;
  } catch (e) { console.error("error enviando email", e.message); return false; }
}

module.exports = { enabled, send, layout };
