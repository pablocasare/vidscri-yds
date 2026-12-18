/* socio. — servidor sin dependencias (Node 18+).
   node server.js  →  http://localhost:3000

   Variables de entorno:
     PORT            puerto (3000)
     BASE_URL        URL pública, para los enlaces de los emails (p. ej. https://socio.club)
     RESEND_API_KEY  para enviar emails de verdad (sin ella, modo desarrollo: el enlace sale en pantalla)
     MAIL_FROM       remitente, p. ej. "socio. <hola@tudominio.com>"
     ADMIN_KEY       para descargar los leads en /api/leads.csv?key=...
     DEMO=1          muestra los miembros de ejemplo creados con seed.js */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const store = require("./lib/db");
const mail = require("./lib/mail");
const M = require("./lib/match");

const PORT = +process.env.PORT || 3000;
const BASE = (process.env.BASE_URL || "").replace(/\/$/, "");
const ADMIN_KEY = process.env.ADMIN_KEY || "";
const DEMO = process.env.DEMO === "1";
const ROOT = __dirname;
const DATA = store.DATA;
const LEADS = path.join(DATA, "leads.jsonl");
const PHOTOS = path.join(DATA, "photos");
const EVENTS = path.join(DATA, "events.jsonl");
const DAY = 86400000;
const INTROS_PER_DAY = 5;
fs.mkdirSync(PHOTOS, { recursive: true });

const MIME = { ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const db = () => store.db;

// ---------- utilidades ----------
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function send(res, code, body, type = "application/json", headers = {}) {
  res.writeHead(code, Object.assign({ "content-type": type, "cache-control": "no-store" }, headers));
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
function body(req, max = 20000) {
  return new Promise((ok, fail) => {
    let b = "";
    req.on("data", (c) => { b += c; if (b.length > max) { fail(new Error("grande")); req.destroy(); } });
    req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch (e) { fail(e); } });
  });
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
}
function baseUrl(req) {
  if (BASE) return BASE;
  const proto = req.headers["x-forwarded-proto"] || "http";
  return proto + "://" + req.headers.host;
}
const hits = new Map();
function limited(key, max = 20, win = 60000) {
  const t = Date.now(), h = (hits.get(key) || []).filter((x) => t - x < win);
  h.push(t); hits.set(key, h);
  return h.length > max;
}
const visible = (m) => m && m.verified && m.visible !== false && m.type && (DEMO || !m.demo);

// ---------- estadísticas reales ----------
let started = 0;
if (fs.existsSync(EVENTS)) for (const l of fs.readFileSync(EVENTS, "utf8").split("\n")) { try { if (JSON.parse(l).ev === "start") started++; } catch (e) {} }
function stats(pais) {
  const s = { started, completed: 0, members: 0, cityCount: 0, cities: {}, types: {} };
  for (const m of Object.values(db().members)) {
    if ((pais && m.pais !== pais) || (m.demo && !DEMO)) continue;
    s.members++;
    if (m.type) { s.completed++; s.types[m.type] = (s.types[m.type] || 0) + 1; }
    if (m.city) s.cities[m.city] = (s.cities[m.city] || 0) + 1;
  }
  s.cityCount = Object.keys(s.cities).length;
  return s;
}

// ---------- miembros y sesiones ----------
function upsertMember(email, fields) {
  const D = db();
  let id = D.byEmail[email], m = id && D.members[id];
  if (!m) {
    id = store.id(8);
    m = D.members[id] = { id, email, createdAt: store.now(), verified: false, visible: true, bio: "", lookingFor: [], whatsapp: "", instagram: "", linkedin: "" };
    D.byEmail[email] = id;
  }
  Object.assign(m, fields);
  store.save();
  return m;
}
function me(req) {
  const sid = cookies(req).socio_s, s = sid && db().sessions[sid];
  if (!s || s.exp < store.now()) return null;
  return db().members[s.id] || null;
}
async function sendLoginLink(req, m) {
  const token = store.id(24);
  db().tokens[token] = { id: m.id, exp: store.now() + 2 * DAY };
  store.save();
  const link = baseUrl(req) + "/api/auth?t=" + token;
  const sent = await mail.send(m.email, "tu enlace para entrar en socio.",
    mail.layout("entra en tu red", "toca el botón para ver tus matches. el enlace caduca en 48 horas.", link, "entrar en socio."));
  return sent ? {} : { devLink: link };
}
function connectionsOf(id) {
  return Object.values(db().intros).filter((i) => i.from === id || i.to === id);
}
// qué le gustó: una foto, una respuesta, lo que está construyendo o el perfil en general
function aboutOf(i, target) {
  const a = i.about || { kind: "profile" }, L = M.loc(target.pais);
  if (a.kind === "photo") return { kind: "photo", photo: (target.photos || [])[a.i] ? "/foto/" + target.photos[a.i] : null };
  if (a.kind === "prompt") { const p = (target.prompts || []).filter((x) => L.prompts[x.q] && x.a)[a.i]; return p ? { kind: "prompt", q: L.prompts[p.q], a: p.a } : { kind: "profile" }; }
  if (a.kind === "bio") return { kind: "prompt", q: L.red.building, a: target.bio };
  return { kind: "profile" };
}
function blocked(a, b) { return db().blocks.some(([x, y]) => (x === a && y === b) || (x === b && y === a)); }

// ---------- rutas ----------
const routes = {
  "GET /api/stats": (req, res, url) => send(res, 200, stats(url.searchParams.get("pais"))),

  "POST /api/event": async (req, res) => {
    const e = await body(req), ev = str(e.ev, 30);
    if (ev) {
      if (ev === "start") started++;
      fs.mkdirSync(DATA, { recursive: true });
      fs.appendFile(EVENTS, JSON.stringify({ ev, src: str(e.src, 60), pais: str(e.pais, 2), at: new Date().toISOString() }) + "\n", () => {});
    }
    send(res, 204, "");
  },

  // resultado del quiz: guarda el lead y crea (o actualiza) el miembro
  "POST /api/lead": async (req, res, url, ip) => {
    if (limited("lead:" + ip)) return send(res, 429, { error: "demasiadas peticiones" });
    const b = await body(req), pais = str(b.pais, 2) || "es";
    if (b.website) return send(res, 200, { ok: true, stats: stats(pais) });
    const email = str(b.email, 254).toLowerCase();
    if (!validEmail(email)) return send(res, 400, { error: "email no válido" });
    if (b.consent !== true) return send(res, 400, { error: "falta el consentimiento" });
    const L = M.loc(pais);
    const picks = Array.isArray(b.picks) ? b.picks.slice(0, 30).map((p) => (Number.isInteger(p) ? p : null)) : [];
    const fields = { name: str(b.name, 80), city: L.cities[b.city] ? b.city : "", pais, src: str(b.src, 60), consent: true, consentAt: store.now() };
    if (L.types[b.type]) Object.assign(fields, { type: b.type, picks, deep: !!b.deep }, M.profileFromPicks(pais, picks));
    const m = upsertMember(email, fields);
    fs.appendFileSync(LEADS, JSON.stringify(Object.assign({ at: new Date().toISOString(), email }, fields, { industry: M.label(pais, "industry", m.industry), revenue: M.label(pais, "revenue", m.revenue), years: M.label(pais, "years", m.years) })) + "\n");
    send(res, 200, { ok: true, stats: stats(pais) });
  },

  // "crear mi perfil" / "entrar": manda el enlace mágico
  "POST /api/join": async (req, res, url, ip) => {
    if (limited("join:" + ip, 6)) return send(res, 429, { error: "demasiados intentos. espera un minuto." });
    const b = await body(req), email = str(b.email, 254).toLowerCase();
    if (!validEmail(email)) return send(res, 400, { error: "email no válido" });
    const id = db().byEmail[email];
    const m = id ? db().members[id] : upsertMember(email, { pais: str(b.pais, 2) || "es" });
    if (b.joined) m.joinedAt = m.joinedAt || store.now();
    send(res, 200, Object.assign({ ok: true }, await sendLoginLink(req, m)));
  },

  "GET /api/auth": (req, res, url) => {
    const t = url.searchParams.get("t"), tok = t && db().tokens[t];
    if (!tok || tok.exp < store.now() || !db().members[tok.id]) return send(res, 302, "", "text/plain", { location: "/red.html#entrar-caducado" });
    delete db().tokens[t];
    const m = db().members[tok.id];
    m.verified = true;
    const sid = store.id(24);
    db().sessions[sid] = { id: m.id, exp: store.now() + 60 * DAY };
    store.save();
    const secure = (req.headers["x-forwarded-proto"] || "").includes("https") || BASE.startsWith("https") ? "; Secure" : "";
    send(res, 302, "", "text/plain", { location: "/red.html", "set-cookie": `socio_s=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 86400}${secure}` });
  },

  "POST /api/logout": (req, res) => {
    const sid = cookies(req).socio_s; if (sid) { delete db().sessions[sid]; store.save(); }
    send(res, 200, { ok: true }, "application/json", { "set-cookie": "socio_s=; Path=/; Max-Age=0" });
  },

  "GET /api/me": (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const mine = connectionsOf(m.id);
    send(res, 200, {
      id: m.id, name: m.name || "", email: m.email, city: m.city || "", pais: m.pais, type: m.type || null,
      bio: m.bio, lookingFor: m.lookingFor, whatsapp: m.whatsapp, instagram: m.instagram, linkedin: m.linkedin, visible: m.visible !== false,
      photos: m.photos || [], prompts: m.prompts || [], public: M.publicView(m),
      pendingIn: mine.filter((i) => i.to === m.id && i.status === "pending").length,
      newConns: mine.filter((i) => i.status === "accepted" && (i.from === m.id ? !i.seenByFrom : !i.seenByTo)).length
    });
  },

  "POST /api/me": async (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const b = await body(req), L = M.loc(m.pais);
    const goals = Array.isArray(b.lookingFor) ? b.lookingFor.filter((g) => L.goals.some((x) => x.key === g)).slice(0, 3) : m.lookingFor;
    Object.assign(m, {
      name: str(b.name, 80) || m.name, bio: str(b.bio, 280), lookingFor: goals,
      whatsapp: str(b.whatsapp, 30).replace(/[^\d+ ]/g, ""), instagram: str(b.instagram, 40).replace(/^@/, "").replace(/[^\w.]/g, ""),
      linkedin: str(b.linkedin, 120), visible: b.visible !== false
    });
    if (Array.isArray(b.prompts)) m.prompts = b.prompts.slice(0, 3).map((p) => ({ q: Number.isInteger(p && p.q) && L.prompts[p.q] ? p.q : -1, a: str(p && p.a, 200) })).filter((p) => p.q >= 0 && p.a);
    if (Array.isArray(b.photos)) {
      const keep = b.photos.filter((f) => (m.photos || []).includes(f)).slice(0, 3);
      for (const f of m.photos || []) if (!keep.includes(f)) fs.unlink(path.join(PHOTOS, f), () => {});
      m.photos = keep;
    }
    if (L.cities[b.city]) m.city = b.city;
    store.save();
    send(res, 200, { ok: true });
  },

  "DELETE /api/me": (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const D = db();
    for (const [k, i] of Object.entries(D.intros)) if (i.from === m.id || i.to === m.id) delete D.intros[k];
    for (const [k, s] of Object.entries(D.sessions)) if (s.id === m.id) delete D.sessions[k];
    for (const [k, t] of Object.entries(D.tokens)) if (t.id === m.id) delete D.tokens[k];
    D.blocks = D.blocks.filter(([a, b]) => a !== m.id && b !== m.id);
    for (const f of m.photos || []) fs.unlink(path.join(PHOTOS, f), () => {});
    delete D.passes[m.id];
    delete D.byEmail[m.email]; delete D.members[m.id];
    store.save();
    send(res, 200, { ok: true }, "application/json", { "set-cookie": "socio_s=; Path=/; Max-Age=0" });
  },

  "GET /api/matches": (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    if (!m.type) return send(res, 200, { needQuiz: true, matches: [] });
    const seen = new Set(connectionsOf(m.id).map((i) => (i.from === m.id ? i.to : i.from)));
    const passed = db().passes[m.id] || {};
    for (const [k, t] of Object.entries(passed)) if (store.now() - t < 30 * DAY) seen.add(k);
    const list = Object.values(db().members)
      .filter((o) => o.id !== m.id && visible(o) && o.pais === m.pais && !seen.has(o.id) && !blocked(m.id, o.id))
      .map((o) => Object.assign(M.publicView(o), M.score(m, o)))
      .filter((o) => o.score >= 15)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);
    send(res, 200, { matches: list });
  },

  // la mesa de hoy: hasta 6 personas elegidas para ti, se renueva cada día
  "GET /api/mesa": (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    if (!m.type) return send(res, 200, { needQuiz: true, seats: [] });
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
    const mine = connectionsOf(m.id);
    if (!m.mesa || m.mesa.day !== today) {
      const seen = new Set(mine.map((i) => (i.from === m.id ? i.to : i.from)));
      const passed = db().passes[m.id] || {};
      for (const [k, t] of Object.entries(passed)) if (store.now() - t < 30 * DAY) seen.add(k);
      const ids = Object.values(db().members)
        .filter((o) => o.id !== m.id && visible(o) && o.pais === m.pais && !seen.has(o.id) && !blocked(m.id, o.id))
        .map((o) => ({ id: o.id, s: M.score(m, o).score, real: o.demo ? 0 : 1 }))
        // la gente real se sienta antes que los perfiles de ejemplo
        .filter((o) => o.s >= 15).sort((a, b) => b.real - a.real || b.s - a.s).slice(0, 6).map((o) => o.id);
      m.mesa = { day: today, ids };
      store.save();
    }
    const passed = db().passes[m.id] || {};
    const seats = m.mesa.ids.map((id) => db().members[id]).filter((o) => o && visible(o) && !blocked(m.id, o.id)).map((o) => {
      const i = mine.find((x) => x.from === o.id || x.to === o.id);
      const state = i ? (i.status === "accepted" ? "connected" : i.from === m.id ? "invited" : "invitedYou") : passed[o.id] ? "passed" : "open";
      return Object.assign(M.publicView(o), M.score(m, o), { state });
    });
    send(res, 200, { day: today, seats });
  },

  "POST /api/intro": async (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    if (!m.bio) return send(res, 400, { error: "completa tu perfil antes de pedir presentaciones." });
    const b = await body(req), to = db().members[str(b.to, 40)], msg = str(b.message, 400);
    if (!visible(to) || to.id === m.id || blocked(m.id, to.id)) return send(res, 404, { error: "no disponible" });
    const a = b.about || {}, about = { kind: ["photo", "prompt", "bio", "profile"].includes(a.kind) ? a.kind : "profile", i: Number.isInteger(a.i) ? a.i : 0 };
    const format = ["cafe", "llamada", "comida"].includes(b.format) ? b.format : "cafe";
    const existing = connectionsOf(m.id).find((i) => i.from === to.id || i.to === to.id);
    if (existing && existing.from === to.id && existing.status === "pending") {
      // los dos se han dado "me gusta": conexión directa
      existing.status = "accepted"; existing.respondedAt = store.now(); existing.reply = msg; store.save();
      return send(res, 200, { ok: true, matched: true });
    }
    if (existing) return send(res, 409, { error: "ya existe" });
    const today = Object.values(db().intros).filter((i) => i.from === m.id && store.now() - i.at < DAY).length;
    if (today >= INTROS_PER_DAY) return send(res, 429, { error: "limit" });
    const id = store.id(8);
    db().intros[id] = { id, from: m.id, to: to.id, message: msg, about, format, status: "pending", at: store.now() };
    store.save();
    if (!to.demo) mail.send(to.email, `${(m.name || "alguien").split(" ")[0]} te invita a ${({ cafe: "un café", llamada: "una llamada", comida: "comer" })[format]}`,
      mail.layout(`${esc((m.name || "alguien").split(" ")[0])} te invita a ${({ cafe: "un café", llamada: "una llamada", comida: "comer" })[format]}`, (msg ? `"${esc(msg)}"<br><br>` : "") + "entra para ver su perfil y decidir si conectáis.", baseUrl(req) + "/red.html#invitaciones", "ver invitación"));
    send(res, 200, { ok: true });
  },

  "POST /api/intro/respond": async (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const b = await body(req), i = db().intros[str(b.id, 40)];
    if (!i || i.to !== m.id || i.status !== "pending") return send(res, 404, { error: "no existe" });
    i.status = b.accept ? "accepted" : "declined"; i.respondedAt = store.now();
    store.save();
    const from = db().members[i.from];
    if (b.accept && from && !from.demo) mail.send(from.email, `${(m.name || "").split(" ")[0]} ha aceptado tu invitación`,
      mail.layout("invitación aceptada", `${esc((m.name || "").split(" ")[0])} ha aceptado. su tarjeta ya está en tu tarjetero, con su contacto por detrás.`, baseUrl(req) + "/red.html#tarjetero", "abrir tarjetero"));
    send(res, 200, { ok: true });
  },

  "GET /api/intros": (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const D = db(), out = { incoming: [], outgoing: [], connections: [] };
    for (const i of connectionsOf(m.id).sort((a, b) => b.at - a.at)) {
      const otherId = i.from === m.id ? i.to : i.from, o = D.members[otherId];
      if (!o || blocked(m.id, o.id)) continue;
      const row = { id: i.id, message: i.message, format: i.format || "cafe", reply: i.reply || "", mine: i.from === m.id, about: aboutOf(i, i.from === m.id ? o : m), status: i.status, at: i.at, seen: i.to === m.id ? true : !!i.seenByFrom, person: Object.assign(M.publicView(o), M.score(m, o)) };
      if (i.status === "accepted") out.connections.push(Object.assign(row, { contact: M.contactView(o), isNew: i.from === m.id ? !i.seenByFrom : !i.seenByTo }));
      else if (i.to === m.id && i.status === "pending") out.incoming.push(row);
      else if (i.from === m.id) out.outgoing.push(row);
    }
    send(res, 200, out);
  },

  "POST /api/block": async (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const b = await body(req), o = db().members[str(b.id, 40)];
    if (o && o.id !== m.id && !blocked(m.id, o.id)) { db().blocks.push([m.id, o.id]); store.save(); }
    send(res, 200, { ok: true });
  },

  // subir una foto (data URL jpeg/png ya redimensionada en el navegador)
  "POST /api/photo": async (req, res, url, ip) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    if (limited("photo:" + m.id, 20)) return send(res, 429, { error: "demasiadas fotos" });
    if ((m.photos || []).length >= 3) return send(res, 400, { error: "máximo 3 fotos" });
    const b = await body(req, 3000000);
    const mt = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(str(b.data, 3000000));
    if (!mt) return send(res, 400, { error: "formato no válido" });
    const buf = Buffer.from(mt[2], "base64");
    const ok = (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50) || buf.slice(8, 12).toString() === "WEBP";
    if (!ok || buf.length > 2000000) return send(res, 400, { error: "imagen no válida" });
    const name = m.id + "-" + store.id(6) + "." + (mt[1] === "jpeg" ? "jpg" : mt[1]);
    fs.writeFileSync(path.join(PHOTOS, name), buf);
    m.photos = (m.photos || []).concat(name);
    store.save();
    send(res, 200, { ok: true, photos: m.photos });
  },

  "POST /api/pass": async (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const b = await body(req), o = str(b.to, 40);
    if (db().members[o]) { (db().passes[m.id] = db().passes[m.id] || {})[o] = store.now(); store.save(); }
    send(res, 200, { ok: true });
  },

  "POST /api/pass/reset": (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    delete db().passes[m.id]; store.save();
    send(res, 200, { ok: true });
  },

  "POST /api/seen": async (req, res) => {
    const m = me(req); if (!m) return send(res, 401, { error: "sin sesión" });
    const b = await body(req), i = db().intros[str(b.id, 40)];
    if (i && i.from === m.id) { i.seenByFrom = true; store.save(); }
    if (i && i.to === m.id) { i.seenByTo = true; store.save(); }
    send(res, 200, { ok: true });
  },

  "GET /api/leads.csv": (req, res, url) => {
    if (!ADMIN_KEY || url.searchParams.get("key") !== ADMIN_KEY) return send(res, 403, { error: "no autorizado" });
    const cols = ["createdAt", "name", "email", "city", "pais", "type", "industry", "revenue", "years", "src", "verified", "joinedAt", "bio", "lookingFor"];
    const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const rows = Object.values(db().members).filter((m) => !m.demo).map((m) => cols.map((c) => {
      if (c === "industry" || c === "revenue" || c === "years") return q(M.label(m.pais, c, m[c]));
      if (c === "createdAt" || c === "joinedAt") return q(m[c] ? new Date(m[c]).toISOString() : "");
      return q(Array.isArray(m[c]) ? m[c].join("|") : m[c]);
    }).join(","));
    send(res, 200, [cols.join(",")].concat(rows).join("\n"), "text/csv; charset=utf-8");
  }
};

// ---------- servidor ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  try {
    const route = routes[req.method + " " + url.pathname];
    if (route) {
      // las escrituras solo desde nuestra propia página (protección CSRF básica)
      if (req.method === "POST" && url.pathname !== "/api/event" && !(req.headers["content-type"] || "").includes("application/json")) return send(res, 415, { error: "json" });
      return await route(req, res, url, ip);
    }
    if (url.pathname.startsWith("/api/")) return send(res, 404, { error: "no existe" });

    if (url.pathname.startsWith("/foto/")) {
      const f = path.basename(url.pathname);
      if (!/^[a-f0-9]+-[a-f0-9]+\.(jpg|png|webp)$/.test(f)) return send(res, 404, "", "text/plain");
      return fs.readFile(path.join(PHOTOS, f), (err, data) => {
        if (err) return send(res, 404, "", "text/plain");
        res.writeHead(200, { "content-type": MIME["." + f.split(".").pop()] || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" });
        res.end(data);
      });
    }
    let p = decodeURIComponent(url.pathname);
    if (p === "/" || p === "/tipo") p = "/index.html";
    if (p === "/red") p = "/red.html";
    const file = path.normalize(path.join(ROOT, p));
    const bad = !file.startsWith(ROOT + path.sep) || file.startsWith(DATA) || file.startsWith(path.join(ROOT, "lib")) || /server\.js$|seed\.js$|package\.json$/.test(file);
    if (bad) return send(res, 404, "no encontrado", "text/plain");
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, "no encontrado", "text/plain");
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
      res.end(data);
    });
  } catch (e) {
    send(res, 400, { error: "petición no válida" });
  }
});

server.listen(PORT, () => console.log(`socio. en http://localhost:${PORT}${mail.enabled ? "" : "  (emails en modo desarrollo)"}${DEMO ? "  (DEMO: miembros de ejemplo visibles)" : ""}`));
