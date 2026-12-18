// Simula Netlify en local: estáticos de dist/, la función empaquetada en /api/* y /foto/*,
// Netlify Blobs con su servidor local, y Resend sustituido por un registro de emails.
import http from "http"; import fs from "fs"; import path from "path";
import { BlobsServer } from "@netlify/blobs/server";
const PORT = +process.env.PORT || 3300, DIST = process.env.DIST, BLOBS = process.env.BLOBS_DIR, MAILS = process.env.MAILS;
const blobs = new BlobsServer({ directory: BLOBS, token: "tok", port: +(process.env.BLOBS_PORT || 3399) });
await blobs.start();
const ctx = { siteID: "83bc754f-f220-4ab3-94d8-f68a34a53dd8", token: "tok", edgeURL: "http://localhost:" + (process.env.BLOBS_PORT || 3399), uncachedEdgeURL: "http://localhost:" + (process.env.BLOBS_PORT || 3399), apiURL: "http://localhost:" + (process.env.BLOBS_PORT || 3399) };
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify(ctx)).toString("base64");
const realFetch = globalThis.fetch;
// ATOMIC=1: las escrituras condicionales al servidor local de Blobs se hacen de una en una,
// como en producción (el servidor local comprueba la etiqueta y escribe en dos pasos)
let chain = Promise.resolve();
globalThis.fetch = async (u, o) => {
  const method = (o && o.method || (u && u.method) || "GET").toUpperCase();
  // FAILFLAG: mientras exista ese archivo, guardar los datos principales ("socio/db") falla
  if (process.env.FAILFLAG && fs.existsSync(process.env.FAILFLAG) && method === "PUT" && /(:|%3A)socio\/db(\?|$)/i.test(String(u.url || u))) {
    return new Response(null, { status: 412 });
  }
  // FAILDELFLAG: mientras exista ese archivo, borrar en "socio-registros" falla
  if (process.env.FAILDELFLAG && fs.existsSync(process.env.FAILDELFLAG) && method === "DELETE" && /socio-registros/.test(decodeURIComponent(String(u.url || u)))) {
    return new Response("fallo simulado", { status: 500 });
  }
  // FAILFOTOFLAG: mientras exista ese archivo, borrar en "socio-fotos" falla
  if (process.env.FAILFOTOFLAG && fs.existsSync(process.env.FAILFOTOFLAG) && method === "DELETE" && /socio-fotos/.test(decodeURIComponent(String(u.url || u)))) {
    return new Response("fallo simulado", { status: 500 });
  }
  if (process.env.ATOMIC && String(u.url || u).startsWith("http://localhost:" + (process.env.BLOBS_PORT || 3399)) && method === "PUT") {
    const run = chain.then(() => realFetch(u, o)); chain = run.catch(() => {}); return run;
  }
  if (String(u).startsWith("https://api.resend.com")) {
    if (process.env.MAILFAIL) return new Response("fallo", { status: 500 });
    fs.appendFileSync(MAILS, o.body + "\n"); return new Response("{}", { status: 200 });
  }
  return realFetch(u, o);
};
const fn = (await import(process.env.FN)).default;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:" + PORT);
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/foto/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await fn(new Request(url, { method: req.method, headers: req.headers, body: req.method === "GET" ? undefined : Buffer.concat(chunks) }), { ip: (req.headers["x-forwarded-for"] || "203.0.113.9") });
    const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
    res.writeHead(r.status, h); return res.end(Buffer.from(await r.arrayBuffer()));
  }
  let p = url.pathname === "/" ? "/index.html" : url.pathname;
  fs.readFile(path.join(DIST, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); res.end(d); });
}).listen(PORT, () => console.log("harness on " + PORT));
