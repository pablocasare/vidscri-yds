/* socio. — servidor sin dependencias (Node 18+).
   node server.js  →  http://localhost:3000

   Variables de entorno:
     PORT            puerto (3000)
     BASE_URL        URL pública, para los enlaces de los emails (p. ej. https://socio.club)
     RESEND_API_KEY  para enviar los emails (resend.com)
     MAIL_FROM       remitente de un dominio verificado en Resend, p. ej. "socio. <hola@tudominio.com>"
                     sin los dos, el enlace de acceso solo se enseña en pantalla si abres la web en localhost
     SOCIO_DATA      carpeta de datos (por defecto ./data)
     ADMIN_KEY       para descargar los leads en /api/leads.csv?key=...
     DEMO=1          muestra los miembros de ejemplo creados con seed.js */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const store = require("./lib/db");
const mail = require("./lib/mail");
const { createApp, finish } = require("./lib/app");

const PORT = +process.env.PORT || 3000;
const DEMO = process.env.DEMO === "1";
const ROOT = __dirname;
const DATA = store.DATA;
const PHOTOS = path.join(DATA, "photos");
const LEADS = path.join(DATA, "leads.jsonl");
fs.mkdirSync(PHOTOS, { recursive: true });

const MIME = { ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json", ".webmanifest": "application/manifest+json" };

// el enlace de acceso solo se enseña en pantalla para probar en tu ordenador:
// sin email configurado, sin BASE_URL (en producción siempre se pone) y con la petición desde esta misma máquina
const handle = createApp({ demo: DEMO, baseUrl: process.env.BASE_URL, adminKey: process.env.ADMIN_KEY, devLogin: !process.env.BASE_URL && process.env.NODE_ENV !== "production" });
const photos = {
  put: async (name, buf) => { fs.mkdirSync(PHOTOS, { recursive: true }); fs.writeFileSync(path.join(PHOTOS, name), buf); },
  get: async (name) => { try { return fs.readFileSync(path.join(PHOTOS, name)); } catch (e) { return null; } },
  del: async (name) => { try { await fs.promises.unlink(path.join(PHOTOS, name)); } catch (e) { if (e.code !== "ENOENT") throw e; } }
};

function readBody(req, max) {
  return new Promise((ok, fail) => {
    const chunks = []; let n = 0;
    req.on("data", (c) => { n += c.length; if (n > max) { fail(new Error("grande")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
    req.on("error", fail);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/foto/")) {
      const body = req.method === "GET" ? "" : await readBody(req, url.pathname === "/api/photo" ? 3100000 : 20000);
      const after = [], forgetLeads = []; let dirty = false;
      let out = await handle({
        method: req.method, path: url.pathname, query: url.searchParams, headers: req.headers, body,
        ip: (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(),
        loopback: /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || "") && !req.headers["x-forwarded-for"]
      }, {
        db: store.db, dirty: () => { dirty = true; }, after: (fn, must) => after.push([fn, must]), photos,
        lead: (row) => fs.appendFileSync(LEADS, JSON.stringify(row) + "\n"),
        // al borrar la cuenta, también sus líneas del registro de leads
        forget: (email, why) => { if (why === "borrado") forgetLeads.push(email); }
      });
      if (dirty) store.save();
      for (const email of forgetLeads) {
        try {
          const keep = fs.readFileSync(LEADS, "utf8").split("\n").filter((l) => { try { return l && JSON.parse(l).email !== email; } catch (e) { return !!l; } });
          fs.writeFileSync(LEADS, keep.length ? keep.join("\n") + "\n" : "");
        } catch (e) { if (e.code !== "ENOENT") console.error(e); }
      }
      out = await finish(out, after);
      res.writeHead(out.status, out.headers);
      return res.end(out.body);
    }
    let p = decodeURIComponent(url.pathname);
    if (p === "/" || p === "/tipo") p = "/index.html";
    if (p === "/red") p = "/red.html";
    const file = path.normalize(path.join(ROOT, p));
    const bad = !file.startsWith(ROOT + path.sep) || file.startsWith(DATA) || /[\\/](lib|netlify|demo|data|node_modules)[\\/]|server\.js$|seed\.js$|package(-lock)?\.json$|netlify\.toml$|\.md$/.test(file);
    if (bad) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("no encontrado"); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("no encontrado"); }
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
      res.end(data);
    });
  } catch (e) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "petición no válida" }));
  }
});

server.listen(PORT, () => console.log(`socio. en http://localhost:${PORT}${mail.enabled ? "" : "  (sin email: el enlace de acceso solo se enseña en local)"}${DEMO ? "  (DEMO: miembros de ejemplo visibles)" : ""}`));
