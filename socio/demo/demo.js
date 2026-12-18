/* socio. — demo sin servidor.
   Sustituye /api/* por un servidor de mentira que vive en el navegador, con
   40 perfiles de EJEMPLO (marcados como "ejemplo"). No se envía nada a ningún sitio.
   Para que la demo tenga vida:
     - al entrar, dos perfiles de ejemplo te invitan
     - si invitas a un perfil de ejemplo, acepta a los pocos segundos
   Se carga después de locales/*.js y lib/match.js, y antes de app.js / red.js. */
(function () {
  "use strict";
  var L = window.SOCIO_LOCALE, M = window.SocioMatch, DAY = 86400000, KEY = "socio-demo-v1";

  // textos propios de la demo (aquí no hay emails)
  L.ui.ctaSent = "demo: aquí no se envía ningún email.";
  L.ui.ctaDev = "entrar en la red →";
  L.red.loginSent = "demo: aquí no se envía ningún email.";
  L.red.devLink = "entrar en la red →";
  window.SOCIO_CONFIG = Object.assign(window.SOCIO_CONFIG || {}, { api: "/api", signinUrl: "red.html" });

  // ---------- almacenamiento: localStorage, o window.name si no lo hay ----------
  function load() {
    try { var s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) {}
    try { if (window.name.indexOf(KEY) === 0) return JSON.parse(window.name.slice(KEY.length)); } catch (e) {}
    return null;
  }
  function save() {
    var s = JSON.stringify(D);
    try { localStorage.setItem(KEY, s); return; } catch (e) {}
    try { window.name = KEY + s; } catch (e) {}
  }

  // ---------- miembros de ejemplo, siempre los mismos ----------
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6d2b79f5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function seed() {
    var r = rng(7), rnd = function (a) { return a[Math.floor(r() * a.length)]; }, pick = function (n) { return Math.floor(r() * n); };
    var names = ["Lucía", "Javier", "Marta", "Álvaro", "Carmen", "Diego", "Paula", "Sergio", "Elena", "Pablo", "Nerea", "Hugo", "Irene", "Marcos", "Alba", "Raúl", "Claudia", "Iker", "Sara", "Adrián"];
    var cities = ["Madrid", "Madrid", "Madrid", "Barcelona", "Barcelona", "Valencia", "Málaga", "Marbella", "Sevilla", "Bilbao", "Palma", "Alicante", "Zaragoza", "Las Palmas de Gran Canaria", "San Sebastián"];
    var bios = [
      "tengo una tienda de cosmética en shopify y quiero abrir mercado en latam",
      "agencia de vídeo para marcas de moda. buscando alguien técnico para montar un saas",
      "invierto en pisos para alquiler de media estancia y quiero escalar con socios",
      "desarrollo una app de reservas para pádel. ya tenemos 40 clubes",
      "consultoría de automatización con ia para despachos de abogados",
      "creador de contenido de finanzas personales en instagram",
      "dos restaurantes en el centro y preparando el tercero",
      "trading de opciones a tiempo completo desde hace 5 años",
      "agencia de captación de clientes para clínicas dentales",
      "saliendo de una consultora para lanzar mi primer producto"
    ];
    var answers = [
      [1, "cobra por adelantado. siempre."], [2, "a no contratar a amigos sin un contrato claro"], [3, "traes una idea y no solo preguntas"],
      [4, "los sistemas que hacen que un negocio funcione sin mí"], [5, "una app para gestionar alquileres de media estancia"],
      [6, "las ventas. sigo cerrando yo todos los tratos"], [7, "sepa de producto y no tenga miedo a vender"],
      [8, "un buen café vale más que diez eventos de networking"], [9, "simplificar lo complicado"],
      [10, "contratar a un buen comercial y comprar tiempo"], [11, "un podcast de negocios y mi primer jefe"]
    ];
    var types = Object.keys(L.types).filter(function (t) { return t !== "excepcion"; }), goals = L.goals.map(function (g) { return g.key; });
    var members = {};
    for (var i = 0; i < 40; i++) {
      var id = "ej" + i, g = {}, n = 1 + pick(3);
      while (Object.keys(g).length < n) g[rnd(goals)] = 1;
      var name = rnd(names), ps = answers.slice().sort(function () { return r() - 0.5; }).slice(0, 2 + pick(2));
      members[id] = {
        id: id, demo: true, verified: true, visible: true, pais: L.country,
        email: name.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase() + i + "@example.invalid",
        name: name, city: rnd(cities), type: i === 0 ? "excepcion" : rnd(types),
        industry: pick(9), revenue: pick(6), years: pick(4),
        traits: { mind: r() * 2 - 1, craft: r() * 2 - 1, pace: r() * 2 - 1, social: r() * 2 - 1 },
        bio: rnd(bios), lookingFor: Object.keys(g), whatsapp: "", instagram: "", linkedin: "",
        prompts: ps.map(function (p) { return { q: p[0], a: p[1] }; })
      };
    }
    return { members: members, intros: {}, passes: {}, blocks: [], me: null, n: 0 };
  }

  var D = load() || seed();
  function now() { return Date.now(); }
  function nid() { return "x" + (++D.n) + Math.random().toString(36).slice(2, 6); }
  function str(v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; }
  function me() { return D.me && D.members[D.me] || null; }
  function visible(m) { return m && m.verified && m.visible !== false && m.type; }
  function blocked(a, b) { return D.blocks.some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }); }
  function connectionsOf(id) { return Object.values(D.intros).filter(function (i) { return i.from === id || i.to === id; }); }
  function today() { return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }); }

  var replies = {
    cafe: ["¡hecho! ¿el jueves a primera hora?", "me apunto. te escribo y cerramos sitio."],
    llamada: ["perfecto, ¿mañana a las 9:30?", "claro. mándame un par de huecos y lo vemos."],
    comida: ["me encanta. conozco un sitio buenísimo.", "vamos. ¿la semana que viene?"]
  };
  var openers = [
    ["cafe", "he visto lo que estás construyendo y creo que podemos ayudarnos. ¿café esta semana?"],
    ["llamada", "estamos en una etapa muy parecida. ¿20 minutos para comparar notas?"],
    ["comida", "te invito a comer y me cuentas cómo consigues clientes. yo te cuento lo mío."]
  ];

  // lo que hacen los perfiles de ejemplo
  function tick(m) {
    var changed = false;
    // aceptan tus invitaciones a los pocos segundos
    Object.values(D.intros).forEach(function (i) {
      if (i.status === "pending" && i.from === m.id && i.acceptAt && now() >= i.acceptAt && D.members[i.to] && D.members[i.to].demo) {
        var opts = replies[i.format] || replies.cafe;
        i.status = "accepted"; i.respondedAt = now(); i.reply = opts[Math.floor(Math.random() * opts.length)]; changed = true;
      }
    });
    // al entrar por primera vez, dos invitaciones
    if (m.type && !m.welcomed) {
      m.welcomed = true; changed = true;
      var ranked = Object.values(D.members).filter(function (o) { return o.demo && o.id !== m.id && o.type !== "excepcion"; })
        .map(function (o) { return { o: o, s: M.score(m, o).score }; }).sort(function (a, b) { return b.s - a.s; });
      [ranked[0], ranked[7]].forEach(function (x, k) {
        if (!x) return;
        var id = nid(), op = openers[k % openers.length];
        D.intros[id] = { id: id, from: x.o.id, to: m.id, message: op[1], format: op[0], about: { kind: "profile" }, status: "pending", at: now() - (k + 1) * 3600000 };
      });
    }
    if (changed) save();
  }

  // ---------- rutas: mismas respuestas que server.js ----------
  var routes = {
    "GET /api/stats": function () { return [200, { started: 0, completed: 0, members: 0, cityCount: 0, cities: {}, types: {} }]; },
    "POST /api/event": function () { return [204, null]; },

    "POST /api/lead": function (b) {
      var email = str(b.email, 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return [400, { error: "email no válido" }];
      var picks = Array.isArray(b.picks) ? b.picks.slice(0, 30).map(function (p) { return Number.isInteger(p) ? p : null; }) : [];
      var m = upsert(email, { name: str(b.name, 80), city: L.cities[b.city] ? b.city : "", pais: L.country });
      if (L.types[b.type]) Object.assign(m, { type: b.type, picks: picks }, M.profileFromPicks(L.country, picks));
      save();
      return [200, { ok: true, stats: routes["GET /api/stats"]()[1] }];
    },
    "POST /api/join": function (b) {
      var email = str(b.email, 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return [400, { error: "email no válido" }];
      var m = upsert(email, {}); m.verified = true; D.me = m.id; save();
      return [200, { ok: true, devLink: "red.html" }];
    },
    "POST /api/logout": function () { D.me = null; save(); return [200, { ok: true }]; },

    "GET /api/me": function (b, m) {
      var mine = connectionsOf(m.id);
      return [200, {
        id: m.id, name: m.name || "", email: m.email, city: m.city || "", pais: m.pais, type: m.type || null,
        bio: m.bio, lookingFor: m.lookingFor, whatsapp: m.whatsapp, instagram: m.instagram, linkedin: m.linkedin, visible: m.visible !== false,
        photos: m.photos || [], prompts: m.prompts || [], public: M.publicView(m),
        pendingIn: mine.filter(function (i) { return i.to === m.id && i.status === "pending"; }).length,
        newConns: mine.filter(function (i) { return i.status === "accepted" && (i.from === m.id ? !i.seenByFrom : !i.seenByTo); }).length
      }];
    },
    "POST /api/me": function (b, m) {
      var goals = Array.isArray(b.lookingFor) ? b.lookingFor.filter(function (g) { return L.goals.some(function (x) { return x.key === g; }); }).slice(0, 3) : m.lookingFor;
      Object.assign(m, {
        name: str(b.name, 80) || m.name, bio: str(b.bio, 280), lookingFor: goals,
        whatsapp: str(b.whatsapp, 30).replace(/[^\d+ ]/g, ""), instagram: str(b.instagram, 40).replace(/^@/, "").replace(/[^\w.]/g, ""),
        linkedin: str(b.linkedin, 120), visible: b.visible !== false
      });
      if (Array.isArray(b.prompts)) m.prompts = b.prompts.slice(0, 3).map(function (p) { return { q: Number.isInteger(p && p.q) && L.prompts[p.q] ? p.q : -1, a: str(p && p.a, 200) }; }).filter(function (p) { return p.q >= 0 && p.a; });
      if (Array.isArray(b.photos)) m.photos = b.photos.filter(function (f) { return (m.photos || []).indexOf(f) >= 0; }).slice(0, 3);
      if (L.cities[b.city]) m.city = b.city;
      save(); return [200, { ok: true }];
    },
    "DELETE /api/me": function (b, m) {
      Object.keys(D.intros).forEach(function (k) { var i = D.intros[k]; if (i.from === m.id || i.to === m.id) delete D.intros[k]; });
      D.blocks = D.blocks.filter(function (p) { return p[0] !== m.id && p[1] !== m.id; });
      delete D.passes[m.id]; delete D.members[m.id]; D.me = null; save();
      return [200, { ok: true }];
    },

    "GET /api/mesa": function (b, m) {
      if (!m.type) return [200, { needQuiz: true, seats: [] }];
      var mine = connectionsOf(m.id), passed = D.passes[m.id] || {};
      if (!m.mesa || m.mesa.day !== today()) {
        var seen = {};
        mine.forEach(function (i) { seen[i.from === m.id ? i.to : i.from] = 1; });
        Object.keys(passed).forEach(function (k) { if (now() - passed[k] < 30 * DAY) seen[k] = 1; });
        m.mesa = { day: today(), ids: Object.values(D.members)
          .filter(function (o) { return o.id !== m.id && visible(o) && !seen[o.id] && !blocked(m.id, o.id); })
          .map(function (o) { return { id: o.id, s: M.score(m, o).score }; })
          .filter(function (o) { return o.s >= 15; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 6).map(function (o) { return o.id; }) };
        save();
      }
      var seats = m.mesa.ids.map(function (id) { return D.members[id]; }).filter(function (o) { return o && visible(o) && !blocked(m.id, o.id); }).map(function (o) {
        var i = mine.find(function (x) { return x.from === o.id || x.to === o.id; });
        var state = i ? (i.status === "accepted" ? "connected" : i.from === m.id ? "invited" : "invitedYou") : passed[o.id] ? "passed" : "open";
        return Object.assign(M.publicView(o), M.score(m, o), { state: state });
      });
      return [200, { day: today(), seats: seats }];
    },

    "POST /api/intro": function (b, m) {
      if (!m.bio) return [400, { error: "completa tu perfil antes de pedir presentaciones." }];
      var to = D.members[str(b.to, 40)], msg = str(b.message, 400);
      if (!visible(to) || to.id === m.id || blocked(m.id, to.id)) return [404, { error: "no disponible" }];
      var format = ["cafe", "llamada", "comida"].indexOf(b.format) >= 0 ? b.format : "cafe";
      var ex = connectionsOf(m.id).find(function (i) { return i.from === to.id || i.to === to.id; });
      if (ex && ex.from === to.id && ex.status === "pending") { ex.status = "accepted"; ex.respondedAt = now(); ex.reply = msg; save(); return [200, { ok: true, matched: true }]; }
      if (ex) return [409, { error: "ya existe" }];
      var n = Object.values(D.intros).filter(function (i) { return i.from === m.id && now() - i.at < DAY; }).length;
      if (n >= 5) return [429, { error: "limit" }];
      var id = nid();
      D.intros[id] = { id: id, from: m.id, to: to.id, message: msg, about: { kind: "profile" }, format: format, status: "pending", at: now(), acceptAt: to.demo ? now() + 6000 + Math.random() * 6000 : 0 };
      save(); return [200, { ok: true }];
    },
    "POST /api/intro/respond": function (b, m) {
      var i = D.intros[str(b.id, 40)];
      if (!i || i.to !== m.id || i.status !== "pending") return [404, { error: "no existe" }];
      i.status = b.accept ? "accepted" : "declined"; i.respondedAt = now(); save();
      return [200, { ok: true }];
    },
    "GET /api/intros": function (b, m) {
      var out = { incoming: [], outgoing: [], connections: [] };
      connectionsOf(m.id).sort(function (a, b) { return b.at - a.at; }).forEach(function (i) {
        var o = D.members[i.from === m.id ? i.to : i.from];
        if (!o || blocked(m.id, o.id)) return;
        var row = { id: i.id, message: i.message, format: i.format || "cafe", reply: i.reply || "", mine: i.from === m.id, about: { kind: "profile" }, status: i.status, at: i.at, seen: i.to === m.id ? true : !!i.seenByFrom, person: Object.assign(M.publicView(o), M.score(m, o)) };
        if (i.status === "accepted") out.connections.push(Object.assign(row, { contact: M.contactView(o), isNew: i.from === m.id ? !i.seenByFrom : !i.seenByTo }));
        else if (i.to === m.id && i.status === "pending") out.incoming.push(row);
        else if (i.from === m.id) out.outgoing.push(row);
      });
      return [200, out];
    },
    "POST /api/block": function (b, m) { var o = D.members[str(b.id, 40)]; if (o && o.id !== m.id && !blocked(m.id, o.id)) { D.blocks.push([m.id, o.id]); save(); } return [200, { ok: true }]; },
    "POST /api/photo": function (b, m) {
      if ((m.photos || []).length >= 3) return [400, { error: "máximo 3 fotos" }];
      var data = str(b.data, 3000000);
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(data)) return [400, { error: "formato no válido" }];
      m.photos = (m.photos || []).concat(data); save();
      return [200, { ok: true, photos: m.photos }];
    },
    "POST /api/pass": function (b, m) { var o = str(b.to, 40); if (D.members[o]) { (D.passes[m.id] = D.passes[m.id] || {})[o] = now(); save(); } return [200, { ok: true }]; },
    "POST /api/pass/reset": function (b, m) { delete D.passes[m.id]; save(); return [200, { ok: true }]; },
    "POST /api/seen": function (b, m) {
      var i = D.intros[str(b.id, 40)];
      if (i && i.from === m.id) i.seenByFrom = true;
      if (i && i.to === m.id) i.seenByTo = true;
      save(); return [200, { ok: true }];
    }
  };
  var open = { "GET /api/stats": 1, "POST /api/event": 1, "POST /api/lead": 1, "POST /api/join": 1, "POST /api/logout": 1 };

  function upsert(email, fields) {
    var m = Object.values(D.members).find(function (x) { return x.email === email; });
    if (!m) { var id = nid(); m = D.members[id] = { id: id, email: email, visible: true, verified: false, pais: L.country, bio: "", lookingFor: [], whatsapp: "", instagram: "", linkedin: "" }; }
    Object.assign(m, fields);
    return m;
  }

  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = new URL(typeof input === "string" ? input : input.url, location.href), at = url.pathname.indexOf("/api/");
    if (at < 0) return realFetch(input, init);
    var key = ((init && init.method) || "GET").toUpperCase() + " " + url.pathname.slice(at), route = routes[key], m = me();
    var body = {}; try { body = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    var out;
    if (!route) out = [404, { error: "no existe" }];
    else if (!open[key] && !m) out = [401, { error: "sin sesión" }];
    else { if (m) tick(m); out = route(body, m); }
    var res = new Response(out[1] == null ? null : JSON.stringify(out[1]), { status: out[0], headers: { "content-type": "application/json" } });
    return new Promise(function (ok) { setTimeout(function () { ok(res); }, 120); });
  };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}

  // aviso fijo: es una demo
  function ribbon() {
    if (document.getElementById("demo-ribbon")) return;
    var d = document.createElement("div");
    d.id = "demo-ribbon";
    d.textContent = "demo · perfiles de ejemplo · nada sale de tu navegador";
    d.style.cssText = "position:relative;z-index:30;background:#141d3f;color:#fff;font:600 12px/1 'Hanken Grotesk',system-ui,sans-serif;text-align:center;padding:7px 12px;letter-spacing:.01em";
    document.body.insertBefore(d, document.body.firstChild);
  }
  if (document.body) ribbon(); else document.addEventListener("DOMContentLoaded", ribbon);
})();
