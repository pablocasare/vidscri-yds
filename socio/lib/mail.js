/* Envío de emails. Con RESEND_API_KEY usa Resend (resend.com).
   Sin clave, modo desarrollo: no envía nada, escribe el enlace en la consola
   y lo devuelve para que la página pueda mostrarlo. */
"use strict";
const KEY = process.env.RESEND_API_KEY || "";
const FROM = process.env.MAIL_FROM || "socio. <hola@example.com>";

const enabled = !!KEY;

function layout(title, body, link, button) {
  return `<!doctype html><html><body style="margin:0;background:#140f0d;font-family:Arial,sans-serif;color:#f3eadc">
<div style="max-width:480px;margin:0 auto;padding:32px 24px">
<div style="font-family:Georgia,serif;font-size:32px;font-weight:bold">socio<span style="color:#d65f3a">.</span></div>
<h1 style="font-family:Georgia,serif;font-size:26px;line-height:1.2">${title}</h1>
<p style="font-size:16px;line-height:1.55;color:#e3d7c5">${body}</p>
${link ? `<p style="margin:28px 0"><a href="${link}" style="background:#e8a93b;color:#1a120c;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:99px;display:inline-block">${button}</a></p>` : ""}
<p style="font-size:12px;color:#a8998a">si no has sido tú, ignora este email.</p>
</div></body></html>`;
}

async function send(to, subject, html) {
  if (!enabled) { console.log(`[email no enviado: modo desarrollo] a ${to}: ${subject}`); return false; }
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
