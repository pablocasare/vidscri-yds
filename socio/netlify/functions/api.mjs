/* socio. en Netlify: /api/* y /foto/* pasan por esta función.
   Los datos (miembros, registros, sesiones, invitaciones) viven en Netlify Blobs,
   en el almacén "socio" (clave "db") y las fotos en "socio-fotos".
   "socio-registros" solo guarda una copia de un registro del test cuando NO se pudo
   guardar en "db" tras todos los reintentos (para no perderlo). La clave empieza por
   el sha256 del email, así se borran todas las copias de esa persona cuando:
     - borra su cuenta, o
     - su registro se guarda bien más tarde (la copia ya sobra).
   Las copias pendientes salen en /api/leads.csv con verified = "pendiente".
   Los almacenes de getStore() son del sitio, no de cada despliegue: sobreviven a
   todos los despliegues nuevos.

   Cada petición lee los datos, ejecuta la ruta y, si ha cambiado algo, guarda con
   onlyIfMatch (la etiqueta de la versión leída). Si otra petición guardó antes,
   se repite con los datos nuevos, así no se pierde ningún registro. Los emails
   salen solo después de guardar. */
import { getStore } from "@netlify/blobs";
import { createHash } from "crypto";
import "./locales.gen.cjs";
import appModule from "../../lib/app.js";

const { createApp, finish, empty } = appModule;

const handle = createApp({
  demo: false, // en producción nunca hay perfiles de ejemplo
  baseUrl: process.env.BASE_URL || process.env.URL,
  adminKey: process.env.ADMIN_KEY,
  devLogin: false // en Netlify el enlace de acceso nunca se devuelve al navegador
});

const MAX_BODY = { "/api/photo": 3100000 };

export default async (request, context) => {
  const url = new URL(request.url);
  const data = getStore({ name: "socio", consistency: "strong" });
  const fotos = getStore({ name: "socio-fotos", consistency: "strong" });
  const registros = getStore({ name: "socio-registros", consistency: "strong" });
  const photos = {
    put: (name, buf, type) => fotos.set(name, new Blob([buf], { type }), { metadata: { type } }),
    get: async (name) => { const b = await fotos.get(name, { type: "arrayBuffer" }); return b ? Buffer.from(b) : null; },
    del: (name) => fotos.delete(name)
  };

  let body = "";
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.text();
    if (body.length > (MAX_BODY[url.pathname] || 20000)) return Response.json({ error: "demasiado grande" }, { status: 413 });
  }
  const headers = Object.fromEntries(request.headers);
  headers.host = url.host;
  if (!headers["x-forwarded-proto"]) headers["x-forwarded-proto"] = url.protocol.replace(":", "");
  const req = { method: request.method, path: url.pathname, query: url.searchParams, headers, body, ip: context.ip || "", loopback: false };

  // copia de seguridad: SOLO si el registro no se pudo guardar en los datos principales
  const prefix = (email) => createHash("sha256").update(String(email).toLowerCase()).digest("hex") + "/";
  let leadRow = null;
  const backup = async () => {
    if (!leadRow) return;
    await registros.setJSON(prefix(leadRow.email) + leadRow.at + "-" + Math.random().toString(36).slice(2, 10), leadRow).catch((e) => console.error(e));
  };
  const forgetAll = async (emails) => {
    for (const email of emails) {
      for (let i = 0; i < 2; i++) {
        try {
          const { blobs } = await registros.list({ prefix: prefix(email) });
          await Promise.all(blobs.map((b) => registros.delete(b.key)));
          break;
        } catch (e) { console.error("no se pudieron borrar las copias de seguridad", e); }
      }
    }
  };
  const pendingLeads = async () => {
    const { blobs } = await registros.list();
    const rows = await Promise.all(blobs.map((b) => registros.get(b.key, { type: "json" })));
    return rows.filter(Boolean);
  };

  for (let attempt = 0; attempt < 10; attempt++) {
    let got;
    try { got = await data.getWithMetadata("db", { type: "json" }); }
    catch (e) { console.error("no se pudieron leer los datos", e); await new Promise((r) => setTimeout(r, 100 * (attempt + 1))); continue; }
    const db = Object.assign(empty(), got ? got.data : {});
    let dirty = false;
    const after = [], forget = new Set();
    let out = await handle(req, { db, dirty: () => { dirty = true; }, after: (fn, must) => after.push([fn, must]), photos,
      lead: (row) => { leadRow = row; }, forget: (email) => forget.add(email), pendingLeads });
    if (dirty) {
      let res;
      try {
        res = got && got.etag
          ? await data.setJSON("db", db, { onlyIfMatch: got.etag })
          : await data.setJSON("db", db, { onlyIfNew: true });
      } catch (e) { console.error("no se pudieron guardar los datos", e); res = { modified: false }; }
      if (!res.modified) { await new Promise((r) => setTimeout(r, 30 + Math.random() * 80 * (attempt + 1))); continue; }
    }
    // guardado: las copias de seguridad de quien se ha borrado o ya está guardado sobran
    await forgetAll(forget);
    // emails: después de guardar; si el enlace de acceso no sale, la página lo dice
    out = await finish(out, after);
    const h = new Headers();
    for (const [k, v] of Object.entries(out.headers || {})) h.set(k, v);
    return new Response(out.status === 204 || out.status === 302 ? null : out.body, { status: out.status, headers: h });
  }
  await backup();
  console.error("no se pudo guardar tras 10 intentos:", request.method, url.pathname);
  return Response.json({ error: "mucho tráfico ahora mismo. inténtalo de nuevo." }, { status: 503 });
};

export const config = { path: ["/api/*", "/foto/*"] };
