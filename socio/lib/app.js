/* socio. — la lógica de la API, sin depender de dónde se ejecuta.
   La usan server.js (Node, datos en un archivo JSON) y netlify/functions/api.mjs
   (Netlify Functions, datos en Netlify Blobs).

   handle(req, tx) recibe:
     req = { method, path, query (URLSearchParams), headers (en minúsculas), ip, loopback (la petición viene de esta máquina), body (texto) }
     tx  = { db, dirty(), after(fn, imprescindible), photos: { put(name, buf, type), get(name), del(name) },
             lead?(obj), forget?(email, "guardado" | "borrado"): borrar sus copias, pendingLeads?(): copias sin guardar }
   y devuelve { status, headers, body }.
   Nada sale fuera (emails) hasta que los datos están guardados: van en tx.after. */
"use strict";
const crypto = require("crypto");
const M = require("./match");
const mail = require("./mail");

const DAY = 86400000;
const INTROS_PER_DAY = 5;
const id = (n = 12) => crypto.randomBytes(n).toString("hex");
const now = () => Date.now();
const empty = () => ({ members: {}, byEmail: {}, tokens: {}, sessions: {}, intros: {}, blocks: [], passes: {}, photoTrash: [], started: 0 });

// ---------- utilidades ----------
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const json = (status, obj, headers) => ({ status, headers: Object.assign({ "content-type": "application/json", "cache-control": "no-store" }, headers || {}), body: obj == null ? "" : JSON.stringify(obj) });
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
}
const hits = new Map();
function limited(key, max = 20, win = 60000) {
  const t = Date.now(), h = (hits.get(key) || []).filter((x) => t - x < win);
  h.push(t); hits.set(key, h);
  return h.length > max;
}
const MAIL_FAIL = "no se pudo enviar el email. inténtalo de nuevo en unos minutos.";
const isLocal = (req) => req.loopback === true && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || "");

/* opts:
     demo       muestra los miembros de ejemplo (solo para probar en local)
     baseUrl    URL pública para los enlaces de los emails
     adminKey   para /api/leads.csv
     devLogin   si no hay email configurado, devolver el enlace de acceso al navegador.
                SOLO en local: así cualquiera podría entrar en la cuenta de otro. */
function createApp(opts) {
  const DEMO = !!opts.demo, BASE = (opts.baseUrl || "").replace(/\/$/, ""), ADMIN_KEY = opts.adminKey || "";

  const visible = (m) => m && m.verified && m.visible !== false && m.type && (DEMO || !m.demo);
  const baseUrl = (req) => BASE || ((req.headers["x-forwarded-proto"] || "http").split(",")[0] + "://" + req.headers.host);
  const secure = (req) => (req.headers["x-forwarded-proto"] || "").includes("https") || BASE.startsWith("https") ? "; Secure" : "";
  const parse = (req) => { try { return JSON.parse(req.body || "{}"); } catch (e) { throw new HttpError(400, "petición no válida"); } };

  return async function handle(req, tx) {
    const D = tx.db;
    const save = () => tx.dirty();
    if (!Array.isArray(D.photoTrash)) D.photoTrash = [];

    function stats(pais) {
      const s = { started: D.started || 0, completed: 0, members: 0, cityCount: 0, cities: {}, types: {} };
      for (const m of Object.values(D.members)) {
        if ((pais && m.pais !== pais) || (m.demo && !DEMO)) continue;
        s.members++;
        if (m.type) { s.completed++; s.types[m.type] = (s.types[m.type] || 0) + 1; }
        if (m.city) s.cities[m.city] = (s.cities[m.city] || 0) + 1;
      }
      s.cityCount = Object.keys(s.cities).length;
      return s;
    }
    function upsertMember(email, fields) {
      let mid = D.byEmail[email], m = mid && D.members[mid];
      if (!m) {
        mid = id(8);
        m = D.members[mid] = { id: mid, email, createdAt: now(), verified: false, visible: true, bio: "", lookingFor: [], whatsapp: "", instagram: "", linkedin: "" };
        D.byEmail[email] = mid;
      }
      Object.assign(m, fields);
      save();
      return m;
    }
    function me() {
      const sid = cookies(req).socio_s, s = sid && D.sessions[sid];
      if (!s || s.exp < now()) return null;
      return D.members[s.id] || null;
    }
    // Borrar una foto. Se apunta en D.photoTrash dentro del mismo cambio (se guarda junto con el borrado
    // de la cuenta o la edición del perfil) y se borra del almacén solo después de guardar (con lo pendiente,
    // en finish). Si el cambio no se guarda, la foto sigue ahí. Si el borrado falla, queda apuntada: /foto/
    // ya no la sirve y cleanPhotos() lo reintenta en las peticiones siguientes hasta que lo consigue.
    function dropPhoto(f) {
      if (!D.photoTrash.includes(f)) D.photoTrash.push(f);
      save();
      tx.after(async () => {
        try { await tx.photos.del(f); }
        catch (e) { console.error("no se pudo borrar la foto " + f + "; se reintentará", e); }
      });
    }
    async function cleanPhotos() {
      for (const f of D.photoTrash.slice(0, 10)) {
        try { await tx.photos.del(f); D.photoTrash = D.photoTrash.filter((x) => x !== f); save(); }
        catch (e) { console.error("sigue sin poder borrarse la foto " + f, e); }
      }
    }
    // una foto se sirve solo si es de una cuenta que existe y no está pendiente de borrar
    function photoLive(f) {
      if (D.photoTrash.includes(f)) return false;
      const o = D.members[f.split("-")[0]];
      return !!(o && (o.photos || []).includes(f));
    }
    function need() { const m = me(); if (!m) throw new HttpError(401, "sin sesión"); return m; }
    const connectionsOf = (mid) => Object.values(D.intros).filter((i) => i.from === mid || i.to === mid);
    const blocked = (a, b) => D.blocks.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    function aboutOf(i, target) {
      const a = i.about || { kind: "profile" }, L = M.loc(target.pais);
      if (a.kind === "photo") return { kind: "photo", photo: (target.photos || [])[a.i] ? M.fotoUrl(target.photos[a.i]) : null };
      if (a.kind === "prompt") { const p = (target.prompts || []).filter((x) => L.prompts[x.q] && x.a)[a.i]; return p ? { kind: "prompt", q: L.prompts[p.q], a: p.a } : { kind: "profile" }; }
      if (a.kind === "bio") return { kind: "prompt", q: L.red.building, a: target.bio };
      return { kind: "profile" };
    }
    // limpieza: tokens y sesiones caducados
    function sweep() {
      const t = now();
      for (const [k, v] of Object.entries(D.tokens)) if (v.exp < t) { delete D.tokens[k]; save(); }
      for (const [k, v] of Object.entries(D.sessions)) if (v.exp < t) { delete D.sessions[k]; save(); }
    }

    // el enlace de acceso: por email. En local y sin email configurado, se devuelve para probar.
    function loginLink(m) {
      const token = id(24);
      D.tokens[token] = { id: m.id, exp: now() + 2 * DAY };
      save();
      const link = baseUrl(req) + "/api/auth?t=" + token;
      if (!mail.enabled) {
        if (opts.devLogin && isLocal(req)) return { devLink: link };
        console.error("falta RESEND_API_KEY o MAIL_FROM: no se puede enviar el enlace de acceso");
        throw new HttpError(503, MAIL_FAIL);
      }
      // se envía después de guardar; si falla, la respuesta pasa a ser un error (ver finish)
      tx.after(() => mail.send(m.email, "tu enlace para entrar en socio.",
        mail.layout("entra en tu mesa", "toca el botón para entrar. el enlace caduca en 48 horas.", link, "entrar en socio.")), true);
      return {};
    }
    const fmtName = { cafe: "un café", llamada: "una llamada", comida: "comer" };
    const first = (m) => (m.name || "alguien").split(" ")[0];

    const routes = {
      "GET /api/stats": () => json(200, stats(req.query.get("pais"))),

      "POST /api/event": () => {
        const e = parse(req);
        if (str(e.ev, 30) === "start") { D.started = (D.started || 0) + 1; save(); }
        return json(204, null);
      },

      // resultado del quiz: crea (o actualiza) el miembro
      "POST /api/lead": () => {
        if (limited("lead:" + req.ip)) return json(429, { error: "demasiadas peticiones" });
        const b = parse(req), pais = str(b.pais, 2) || "es";
        if (b.website) return json(200, { ok: true, stats: stats(pais) }); // trampa para bots
        const email = str(b.email, 254).toLowerCase();
        if (!validEmail(email)) return json(400, { error: "email no válido" });
        if (b.consent !== true) return json(400, { error: "falta el consentimiento" });
        const L = M.loc(pais);
        const picks = Array.isArray(b.picks) ? b.picks.slice(0, 30).map((p) => (Number.isInteger(p) ? p : null)) : [];
        const fields = { name: str(b.name, 80), city: L.cities[b.city] ? b.city : "", pais, src: str(b.src, 60), consent: true, consentAt: now() };
        if (L.types[b.type]) Object.assign(fields, { type: b.type, picks, deep: !!b.deep }, M.profileFromPicks(pais, picks));
        const m = upsertMember(email, fields);
        if (tx.lead) tx.lead(Object.assign({ at: new Date().toISOString(), email }, fields, { industry: M.label(pais, "industry", m.industry), revenue: M.label(pais, "revenue", m.revenue), years: M.label(pais, "years", m.years) }));
        // ya está guardado en los datos principales: sus copias de seguridad sobran
        if (tx.forget) tx.forget(email, "guardado");
        return json(200, { ok: true, stats: stats(pais) });
      },

      // "crear mi perfil" / "entrar": manda el enlace por email
      "POST /api/join": () => {
        if (limited("join:" + req.ip, 6)) return json(429, { error: "demasiados intentos. espera un minuto." });
        const b = parse(req), email = str(b.email, 254).toLowerCase();
        if (!validEmail(email)) return json(400, { error: "email no válido" });
        if (limited("joinmail:" + email, 3, 10 * 60000)) return json(429, { error: "ya te hemos enviado el enlace. revisa tu email (y la carpeta de spam)." });
        const mid = D.byEmail[email];
        const m = mid ? D.members[mid] : upsertMember(email, { pais: str(b.pais, 2) || "es" });
        if (b.joined && !m.joinedAt) { m.joinedAt = now(); save(); }
        sweep();
        return json(200, Object.assign({ ok: true }, loginLink(m)));
      },

      "GET /api/auth": () => {
        const t = req.query.get("t"), tok = t && D.tokens[t];
        if (!tok || tok.exp < now() || !D.members[tok.id]) return { status: 302, headers: { location: "/red.html#entrar-caducado" }, body: "" };
        delete D.tokens[t];
        const m = D.members[tok.id];
        m.verified = true;
        const sid = id(24);
        D.sessions[sid] = { id: m.id, exp: now() + 60 * DAY };
        save();
        return { status: 302, headers: { location: "/red.html", "set-cookie": `socio_s=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 86400}${secure(req)}` }, body: "" };
      },

      "POST /api/logout": () => {
        const sid = cookies(req).socio_s; if (sid && D.sessions[sid]) { delete D.sessions[sid]; save(); }
        return json(200, { ok: true }, { "set-cookie": "socio_s=; Path=/; Max-Age=0" });
      },

      "GET /api/me": () => {
        const m = need(), mine = connectionsOf(m.id);
        return json(200, {
          id: m.id, name: m.name || "", email: m.email, city: m.city || "", pais: m.pais, type: m.type || null,
          bio: m.bio, lookingFor: m.lookingFor, interests: m.interests || [], whatsapp: m.whatsapp, instagram: m.instagram, linkedin: m.linkedin, visible: m.visible !== false,
          photos: m.photos || [], prompts: m.prompts || [], public: M.publicView(m),
          pendingIn: mine.filter((i) => i.to === m.id && i.status === "pending").length,
          newConns: mine.filter((i) => i.status === "accepted" && (i.from === m.id ? !i.seenByFrom : !i.seenByTo)).length
        });
      },

      "POST /api/me": async () => {
        const m = need(), b = parse(req), L = M.loc(m.pais);
        const goals = Array.isArray(b.lookingFor) ? b.lookingFor.filter((g) => L.goals.some((x) => x.key === g)).slice(0, 3) : m.lookingFor;
        Object.assign(m, {
          name: str(b.name, 80) || m.name, bio: str(b.bio, 280), lookingFor: goals,
          whatsapp: str(b.whatsapp, 30).replace(/[^\d+ ]/g, ""), instagram: str(b.instagram, 40).replace(/^@/, "").replace(/[^\w.]/g, ""),
          linkedin: str(b.linkedin, 120), visible: b.visible !== false
        });
        if (Array.isArray(b.interests)) {
          const ok = M.interestKeys(L);
          m.interests = [...new Set(b.interests.filter((k) => ok.includes(k)))].slice(0, 12);
        }
        if (Array.isArray(b.prompts)) m.prompts = b.prompts.slice(0, 3).map((p) => ({ q: Number.isInteger(p && p.q) && L.prompts[p.q] ? p.q : -1, a: str(p && p.a, 200) })).filter((p) => p.q >= 0 && p.a);
        if (Array.isArray(b.photos)) {
          const keep = b.photos.filter((f) => (m.photos || []).includes(f)).slice(0, 3);
          for (const f of m.photos || []) if (!keep.includes(f)) dropPhoto(f);
          m.photos = keep;
        }
        if (L.cities[b.city]) m.city = b.city;
        save();
        return json(200, { ok: true });
      },

      "DELETE /api/me": async () => {
        const m = need();
        for (const [k, i] of Object.entries(D.intros)) if (i.from === m.id || i.to === m.id) delete D.intros[k];
        for (const [k, s] of Object.entries(D.sessions)) if (s.id === m.id) delete D.sessions[k];
        for (const [k, t] of Object.entries(D.tokens)) if (t.id === m.id) delete D.tokens[k];
        D.blocks = D.blocks.filter(([a, b]) => a !== m.id && b !== m.id);
        // las fotos se borran después de guardar el borrado (ver dropPhoto): si algo falla antes, siguen ahí
        for (const f of m.photos || []) dropPhoto(f);
        delete D.passes[m.id];
        // ni rastro de su id en las mesas y los "otro día" de los demás
        for (const o of Object.values(D.members)) if (o.mesa && o.mesa.ids.includes(m.id)) o.mesa.ids = o.mesa.ids.filter((x) => x !== m.id);
        for (const p of Object.values(D.passes)) delete p[m.id];
        delete D.byEmail[m.email]; delete D.members[m.id];
        save();
        // y cualquier copia de seguridad de sus registros (Netlify: almacén socio-registros)
        if (tx.forget) tx.forget(m.email, "borrado");
        return json(200, { ok: true }, { "set-cookie": "socio_s=; Path=/; Max-Age=0" });
      },

      // la mesa de hoy: hasta 6 personas elegidas para ti, se renueva cada día
      "GET /api/mesa": () => {
        const m = need();
        if (!m.type) return json(200, { needQuiz: true, seats: [] });
        const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
        const mine = connectionsOf(m.id), passed = D.passes[m.id] || {};
        // cada día una mesa nueva; si quedan sitios vacíos, se llenan con quien se vaya registrando
        if (!m.mesa || m.mesa.day !== today) m.mesa = { day: today, ids: [] };
        if (m.mesa.ids.length < 6) {
          const seen = new Set(mine.map((i) => (i.from === m.id ? i.to : i.from)).concat(m.mesa.ids));
          for (const [k, t] of Object.entries(passed)) if (now() - t < 30 * DAY) seen.add(k);
          const add = Object.values(D.members)
            .filter((o) => o.id !== m.id && visible(o) && o.pais === m.pais && !seen.has(o.id) && !blocked(m.id, o.id))
            .map((o) => ({ id: o.id, s: M.score(m, o).score, real: o.demo ? 0 : 1 }))
            // la gente real se sienta antes que los perfiles de ejemplo
            .filter((o) => o.s >= 15).sort((a, b) => b.real - a.real || b.s - a.s).slice(0, 6 - m.mesa.ids.length).map((o) => o.id);
          if (add.length) { m.mesa.ids = m.mesa.ids.concat(add); save(); }
        }
        const seats = m.mesa.ids.map((x) => D.members[x]).filter((o) => o && visible(o) && !blocked(m.id, o.id)).map((o) => {
          const i = mine.find((x) => x.from === o.id || x.to === o.id);
          const state = i ? (i.status === "accepted" ? "connected" : i.from === m.id ? "invited" : "invitedYou") : passed[o.id] ? "passed" : "open";
          return Object.assign(M.publicView(o), M.score(m, o), { state });
        });
        return json(200, { day: today, seats });
      },

      "POST /api/intro": () => {
        const m = need();
        if (!m.bio) return json(400, { error: "completa tu perfil antes de pedir presentaciones." });
        const b = parse(req), to = D.members[str(b.to, 40)], msg = str(b.message, 400);
        if (!visible(to) || to.id === m.id || blocked(m.id, to.id)) return json(404, { error: "no disponible" });
        const a = b.about || {}, about = { kind: ["photo", "prompt", "bio", "profile"].includes(a.kind) ? a.kind : "profile", i: Number.isInteger(a.i) ? a.i : 0 };
        const format = ["cafe", "llamada", "comida"].includes(b.format) ? b.format : "cafe";
        const existing = connectionsOf(m.id).find((i) => i.from === to.id || i.to === to.id);
        if (existing && existing.from === to.id && existing.status === "pending") {
          // los dos se han invitado: conexión directa
          existing.status = "accepted"; existing.respondedAt = now(); existing.reply = msg; save();
          return json(200, { ok: true, matched: true });
        }
        if (existing) return json(409, { error: "ya existe" });
        const today = Object.values(D.intros).filter((i) => i.from === m.id && now() - i.at < DAY).length;
        if (today >= INTROS_PER_DAY) return json(429, { error: "limit" });
        const iid = id(8);
        D.intros[iid] = { id: iid, from: m.id, to: to.id, message: msg, about, format, status: "pending", at: now() };
        save();
        if (!to.demo) {
          const link = baseUrl(req) + "/red.html#invitaciones", title = `${first(m)} te invita a ${fmtName[format]}`;
          tx.after(() => mail.send(to.email, title, mail.layout(esc(title), (msg ? `"${esc(msg)}"<br><br>` : "") + "entra para ver su tarjeta y decidir si aceptas.", link, "ver invitación")));
        }
        return json(200, { ok: true });
      },

      "POST /api/intro/respond": () => {
        const m = need(), b = parse(req), i = D.intros[str(b.id, 40)];
        if (!i || i.to !== m.id || i.status !== "pending") return json(404, { error: "no existe" });
        i.status = b.accept ? "accepted" : "declined"; i.respondedAt = now();
        save();
        const from = D.members[i.from];
        if (b.accept && from && !from.demo) {
          const link = baseUrl(req) + "/red.html#tarjetero";
          tx.after(() => mail.send(from.email, `${first(m)} ha aceptado tu invitación`,
            mail.layout("invitación aceptada", `${esc(first(m))} ha aceptado. su tarjeta ya está en tu tarjetero, con su contacto por detrás.`, link, "abrir tarjetero")));
        }
        return json(200, { ok: true });
      },

      "GET /api/intros": () => {
        const m = need(), out = { incoming: [], outgoing: [], connections: [] };
        for (const i of connectionsOf(m.id).sort((a, b) => b.at - a.at)) {
          const o = D.members[i.from === m.id ? i.to : i.from];
          if (!o || blocked(m.id, o.id)) continue;
          const row = { id: i.id, message: i.message, format: i.format || "cafe", reply: i.reply || "", mine: i.from === m.id, about: aboutOf(i, i.from === m.id ? o : m), status: i.status, at: i.at, seen: i.to === m.id ? true : !!i.seenByFrom, person: Object.assign(M.publicView(o), M.score(m, o)) };
          if (i.status === "accepted") out.connections.push(Object.assign(row, { contact: M.contactView(o), isNew: i.from === m.id ? !i.seenByFrom : !i.seenByTo }));
          else if (i.to === m.id && i.status === "pending") out.incoming.push(row);
          else if (i.from === m.id) out.outgoing.push(row);
        }
        return json(200, out);
      },

      "POST /api/block": () => {
        const m = need(), b = parse(req), o = D.members[str(b.id, 40)];
        if (o && o.id !== m.id && !blocked(m.id, o.id)) { D.blocks.push([m.id, o.id]); save(); }
        return json(200, { ok: true });
      },

      // subir una foto (data URL jpeg/png/webp ya redimensionada en el navegador)
      "POST /api/photo": async () => {
        const m = need();
        if (limited("photo:" + m.id, 20)) return json(429, { error: "demasiadas fotos" });
        if ((m.photos || []).length >= 3) return json(400, { error: "máximo 3 fotos" });
        const b = parse(req);
        const mt = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(str(b.data, 3000000));
        if (!mt) return json(400, { error: "formato no válido" });
        const buf = Buffer.from(mt[2], "base64");
        const ok = (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50) || buf.slice(8, 12).toString() === "WEBP";
        if (!ok || buf.length > 2000000) return json(400, { error: "imagen no válida" });
        const ext = mt[1] === "jpeg" ? "jpg" : mt[1], name = m.id + "-" + id(6) + "." + ext;
        await tx.photos.put(name, buf, "image/" + mt[1]);
        m.photos = (m.photos || []).concat(name);
        save();
        return json(200, { ok: true, photos: m.photos });
      },

      "POST /api/pass": () => {
        const m = need(), o = str(parse(req).to, 40);
        if (D.members[o]) { (D.passes[m.id] = D.passes[m.id] || {})[o] = now(); save(); }
        return json(200, { ok: true });
      },

      "POST /api/pass/reset": () => { const m = need(); delete D.passes[m.id]; save(); return json(200, { ok: true }); },

      "POST /api/seen": () => {
        const m = need(), i = D.intros[str(parse(req).id, 40)];
        if (i && i.from === m.id && !i.seenByFrom) { i.seenByFrom = true; save(); }
        if (i && i.to === m.id && !i.seenByTo) { i.seenByTo = true; save(); }
        return json(200, { ok: true });
      },

      "GET /api/leads.csv": async () => {
        if (!ADMIN_KEY || !safeEqual(req.query.get("key") || "", ADMIN_KEY)) return json(403, { error: "no autorizado" });
        const cols = ["createdAt", "name", "email", "city", "pais", "type", "industry", "revenue", "years", "src", "verified", "joinedAt", "bio", "lookingFor"];
        const q = (v) => { let s = String(v == null ? "" : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
        const rows = Object.values(D.members).filter((m) => !m.demo).map((m) => cols.map((c) => {
          if (c === "industry" || c === "revenue" || c === "years") return q(M.label(m.pais, c, m[c]));
          if (c === "createdAt" || c === "joinedAt") return q(m[c] ? new Date(m[c]).toISOString() : "");
          return q(Array.isArray(m[c]) ? m[c].join("|") : m[c]);
        }).join(","));
        // registros que no se pudieron guardar en los datos principales (copias de seguridad):
        // salen al final con verified = "pendiente", para no perder ninguno
        for (const r of tx.pendingLeads ? await tx.pendingLeads() : []) {
          rows.push(cols.map((c) => q(c === "createdAt" ? r.at : c === "verified" ? "pendiente" : c === "consentAt" ? "" : ["joinedAt", "bio", "lookingFor"].includes(c) ? "" : r[c])).join(","));
        }
        return { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="socio-registros.csv"', "cache-control": "no-store" }, body: "\ufeff" + [cols.join(",")].concat(rows).join("\n") };
      }
    };

    try {
      if (req.path.startsWith("/foto/")) {
        const f = req.path.slice(6);
        if (!/^[a-f0-9]+-[a-f0-9]+\.(jpg|png|webp)$/.test(f) || !photoLive(f)) return { status: 404, headers: { "cache-control": "no-store" }, body: "" };
        const data = await tx.photos.get(f);
        if (!data) return { status: 404, headers: {}, body: "" };
        return { status: 200, headers: { "content-type": f.endsWith(".png") ? "image/png" : f.endsWith(".webp") ? "image/webp" : "image/jpeg", "cache-control": "private, max-age=3600" }, body: data };
      }
      // fotos pendientes de borrar: se reintenta en cualquier petición a la API
      if (D.photoTrash.length) await cleanPhotos();
      const route = routes[req.method + " " + req.path];
      if (!route) return json(404, { error: "no existe" });
      // escrituras solo desde nuestra propia página (protección CSRF básica)
      if (req.method === "POST" && req.path !== "/api/event" && !(req.headers["content-type"] || "").includes("application/json")) return json(415, { error: "json" });
      return await route();
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message });
      console.error(e);
      return json(500, { error: "algo ha fallado. inténtalo de nuevo." });
    }
  };
}
/* Después de guardar: ejecuta lo pendiente (emails). Si falla un envío marcado como
   imprescindible (el enlace de acceso), devuelve un error en vez de la respuesta. */
async function finish(out, after) {
  const results = await Promise.all(after.map(([fn, must]) => Promise.resolve().then(fn).then((ok) => ok !== false || !must, (e) => { console.error(e); return !must; })));
  return results.every(Boolean) ? out : { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify({ error: MAIL_FAIL }) };
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = { createApp, finish, empty, id };
