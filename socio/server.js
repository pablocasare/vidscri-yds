/* socio. — servidor mínimo, sin dependencias.
   node server.js   →  http://localhost:3000
   Guarda los leads en data/leads.jsonl y sirve estadísticas reales al quiz. */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = +process.env.PORT || 3000;
const ROOT = __dirname;
const DATA = path.join(ROOT, "data");
const LEADS = path.join(DATA, "leads.jsonl");
const EVENTS = path.join(DATA, "events.jsonl");
const ADMIN_KEY = process.env.ADMIN_KEY || ""; // para descargar los leads: /api/leads.csv?key=...
fs.mkdirSync(DATA, { recursive: true });

const TYPES = ["sigiloso", "anfitrion", "arquitecto", "pionero", "imparable", "excepcion"];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json", ".webmanifest": "application/manifest+json" };

// ---------- estadísticas en memoria (se reconstruyen al arrancar) ----------
const leads = new Map(); // email -> lead
let started = 0;
function readLines(file, fn) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) { if (line) try { fn(JSON.parse(line)); } catch (e) {} }
}
readLines(LEADS, (l) => leads.set(l.email, l));
readLines(EVENTS, (e) => { if (e.ev === "start") started++; });

function stats(pais) {
  const s = { started, completed: 0, members: 0, cityCount: 0, cities: {}, types: {} };
  for (const l of leads.values()) {
    if (pais && l.pais !== pais) continue;
    s.members++;
    if (l.type) { s.completed++; s.types[l.type] = (s.types[l.type] || 0) + 1; }
    if (l.city) s.cities[l.city] = (s.cities[l.city] || 0) + 1;
  }
  s.cityCount = Object.keys(s.cities).length;
  return s;
}

// ---------- límite simple por IP ----------
const hits = new Map();
function limited(ip, max = 20) {
  const now = Date.now(), h = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  h.push(now); hits.set(ip, h);
  return h.length > max;
}

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
function body(req) {
  return new Promise((ok, fail) => {
    let b = "";
    req.on("data", (c) => { b += c; if (b.length > 20_000) { fail(new Error("demasiado grande")); req.destroy(); } });
    req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch (e) { fail(e); } });
  });
}
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  try {
    if (url.pathname === "/api/stats" && req.method === "GET") return send(res, 200, stats(url.searchParams.get("pais")));

    if (url.pathname === "/api/event" && req.method === "POST") {
      const e = await body(req);
      const ev = str(e.ev, 30);
      if (ev) {
        if (ev === "start") started++;
        fs.mkdirSync(DATA, { recursive: true });
        fs.appendFile(EVENTS, JSON.stringify({ ev, src: str(e.src, 60), pais: str(e.pais, 2), at: new Date().toISOString() }) + "\n", () => {});
      }
      return send(res, 204, "");
    }

    if (url.pathname === "/api/lead" && req.method === "POST") {
      if (limited(ip)) return send(res, 429, { error: "demasiadas peticiones" });
      const b = await body(req);
      if (b.website) return send(res, 200, { ok: true, stats: stats(str(b.pais, 2)) }); // bot (campo trampa)
      const email = str(b.email, 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return send(res, 400, { error: "email no válido" });
      if (b.consent !== true) return send(res, 400, { error: "falta el consentimiento" });
      const lead = {
        at: new Date().toISOString(), email, name: str(b.name, 80), city: str(b.city, 60), pais: str(b.pais, 2) || "es",
        src: str(b.src, 60), type: TYPES.includes(b.type) ? b.type : null, deep: !!b.deep,
        industry: str(b.industry, 80), revenue: str(b.revenue, 40), years: str(b.years, 40),
        picks: Array.isArray(b.picks) ? b.picks.slice(0, 20).map((p) => (Number.isInteger(p) ? p : null)) : [],
        skipped: !!b.skipped, consent: true
      };
      leads.set(email, Object.assign(leads.get(email) || {}, lead));
      fs.mkdirSync(DATA, { recursive: true }); fs.appendFileSync(LEADS, JSON.stringify(lead) + "\n");
      return send(res, 200, { ok: true, stats: stats(lead.pais) });
    }

    if (url.pathname === "/api/join" && req.method === "POST") {
      const b = await body(req);
      const email = str(b.email, 254).toLowerCase();
      const l = leads.get(email);
      if (l) { l.joinedAt = new Date().toISOString(); fs.mkdirSync(DATA, { recursive: true }); fs.appendFileSync(LEADS, JSON.stringify(l) + "\n"); }
      return send(res, 200, { ok: true });
    }

    if (url.pathname === "/api/leads.csv" && req.method === "GET") {
      if (!ADMIN_KEY || url.searchParams.get("key") !== ADMIN_KEY) return send(res, 403, { error: "no autorizado" });
      const cols = ["at", "name", "email", "city", "pais", "type", "industry", "revenue", "years", "src", "deep", "skipped", "joinedAt"];
      const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
      const csv = [cols.join(",")].concat([...leads.values()].map((l) => cols.map((c) => q(l[c])).join(","))).join("\n");
      return send(res, 200, csv, "text/csv; charset=utf-8");
    }

    if (url.pathname.startsWith("/api/")) return send(res, 404, { error: "no existe" });

    // ---------- archivos estáticos ----------
    let p = decodeURIComponent(url.pathname);
    if (p === "/" || p === "/tipo") p = "/index.html";
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT + path.sep) || file.startsWith(DATA) || path.basename(file) === "server.js") return send(res, 404, "no encontrado", "text/plain");
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, "no encontrado", "text/plain");
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "public, max-age=300" });
      res.end(data);
    });
  } catch (e) {
    send(res, 400, { error: "petición no válida" });
  }
});

server.listen(PORT, () => console.log("socio. en http://localhost:" + PORT));
