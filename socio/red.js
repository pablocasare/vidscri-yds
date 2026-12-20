/* socio. — la red.
   la mesa: cada día, hasta 6 personas sentadas a tu mesa.
   invitaciones: te invitan a un café, una llamada o a comer.
   tarjetero: las tarjetas de tus conexiones, con su contacto por detrás.
   mi tarjeta: tu tarjeta de visita. */
(function () {
  "use strict";
  var L = window.SOCIO_LOCALE, R = L.red, API = (window.SOCIO_CONFIG || {}).api || "/api", ART = window.SocioArt;
  var app = document.getElementById("app");
  var ME = null, view = "mesa", stops = [];

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, root) { return (root || document).querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function api(path, method, body) {
    var o = { method: method || "GET", credentials: "same-origin", headers: {} };
    if (body) { o.headers["content-type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(API + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "error"); e.status = r.status; throw e; } return j; });
    });
  }
  function toast(t) { var el = document.createElement("div"); el.className = "toast"; el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2600); }
  function sheet(html, onOpen) {
    var m = document.createElement("div"); m.className = "modal";
    m.innerHTML = "<div>" + html + "</div>";
    m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
    document.body.appendChild(m);
    if (onOpen) onOpen(m.firstChild, function () { m.remove(); });
  }
  function confirmSheet(text, yes) {
    sheet('<p class="sub" style="margin:4px 0 18px">' + esc(text) + '</p><div class="bar"><button class="btn ghost sm" data-n>' + R.cancel + '</button><button class="btn sm" data-y>' + R.ok + "</button></div>",
      function (box, close) { $("[data-n]", box).onclick = close; $("[data-y]", box).onclick = function () { close(); yes(); }; });
  }
  var ink = function (type) { return ART.INKS[type] || ART.INKS.brand; };
  var initial = function (n) { return esc((n || "?").charAt(0).toUpperCase()); };

  var I = {
    mesa: '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="13" cy="13" r="5.5"/><circle cx="13" cy="3.5" r="1.6" fill="currentColor"/><circle cx="13" cy="22.5" r="1.6" fill="currentColor"/><circle cx="3.8" cy="8.5" r="1.6" fill="currentColor"/><circle cx="22.2" cy="8.5" r="1.6" fill="currentColor"/><circle cx="3.8" cy="17.5" r="1.6" fill="currentColor"/><circle cx="22.2" cy="17.5" r="1.6" fill="currentColor"/></svg>',
    sobre: '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3" y="6" width="20" height="14" rx="2"/><path d="M3.5 7l9.5 7 9.5-7"/></svg>',
    tarjetero: '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3" y="10" width="20" height="12" rx="2"/><path d="M5 10V7.5h16V10M7 7.5V5h12v2.5"/></svg>',
    tarjeta: '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2.5" y="6" width="21" height="14" rx="2"/><circle cx="9" cy="12" r="2.3"/><path d="M5.5 17c.8-1.6 2-2.4 3.5-2.4s2.7.8 3.5 2.4M15 11h5.5M15 14.5h4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    flip: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><path d="M4 12a8 8 0 0114-5.3M20 12a8 8 0 01-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>',
    cafe: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 11h15v6a6 6 0 01-6 6h-3a6 6 0 01-6-6z"/><path d="M20 13h1.5a3 3 0 010 6H19.5M10 4c-1 1.5 1 2.5 0 4M14.5 4c-1 1.5 1 2.5 0 4"/></svg>',
    llamada: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 4.5h4l2 5-2.5 1.5a11 11 0 006.5 6.5L18.5 15l5 2v4a2 2 0 01-2 2C12 23 5 16 5 6.5a2 2 0 012-2z"/></svg>',
    comida: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="14" cy="15" r="6.5"/><path d="M4 4v6a2 2 0 002 2v12M6 4v6M8 4v6M24 4c-2 1-3 4-3 7h3v13"/></svg>'
  };

  // ---------- estructura ----------
  function shell(top, inner) {
    stops.forEach(function (s) { s(); }); stops = [];
    $$(".modal, .toast").forEach(function (el) { el.remove(); });
    var tabs = [["mesa", R.nav.mesa, I.mesa, 0], ["invitaciones", R.nav.invitaciones, I.sobre, ME.pendingIn], ["tarjetero", R.nav.tarjetero, I.tarjetero, ME.newConns], ["tarjeta", R.nav.tarjeta, I.tarjeta, 0]];
    app.innerHTML = '<div class="app"><header class="top">' + top + '</header><div id="main" class="fade">' + inner + "</div></div>" +
      '<div class="tabbar"><nav>' + tabs.map(function (t) {
        return '<a href="#' + t[0] + '" aria-current="' + (view === t[0]) + '">' + t[2] + "<span>" + t[1] + "</span>" + (t[3] ? '<b class="badge">' + t[3] + "</b>" : "") + "</a>";
      }).join("") + "</nav></div>";
    window.scrollTo(0, 0);
  }
  var logo = '<a class="navlogo" href="./">socio<i>.</i></a>';
  function backBtn(id) { return '<button class="iconbtn" id="' + (id || "bk") + '" aria-label="' + R.back + '">' + I.back + "</button>"; }
  function paintArt(root, animate) {
    $$("canvas[data-emb]", root).forEach(function (cv) { stops.push(ART.draw(cv, cv.dataset.emb, { still: !animate })); });
  }

  function route() {
    var h = location.hash.slice(1);
    view = ["mesa", "invitaciones", "tarjetero", "tarjeta"].indexOf(h) >= 0 ? h : "mesa";
    return api("/me").then(function (me) {
      ME = me;
      if (!ME.bio || !ME.lookingFor.length) view = "tarjeta";
      ({ mesa: mesa, invitaciones: invitaciones, tarjetero: tarjetero, tarjeta: miTarjeta })[view]();
    }).catch(function (e) { if (e.status === 401) login(h === "entrar-caducado"); else fail(e); });
  }
  addEventListener("hashchange", route);
  function fail(e) { app.innerHTML = '<main class="screen"><p class="err">' + esc(e.message) + "</p></main>"; }

  // ---------- entrar ----------
  function login(expired) {
    app.innerHTML =
      '<main class="screen fade" style="justify-content:center"><div class="logo">socio<i>.</i></div>' +
      "<h2>" + R.loginTitle + '</h2><p class="sub">' + R.loginBody + "</p>" +
      (expired ? '<p class="err">' + R.loginExpired + "</p>" : "") +
      '<form id="f" novalidate><label for="e">email</label><input type="email" id="e" autocomplete="email" inputmode="email">' +
      '<p class="err" id="err" role="alert"></p><button class="btn" style="margin-top:16px">' + R.loginCta + "</button></form>" +
      '<p class="note" id="out"></p></main>';
    $("#f").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = $("#e").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return ($("#err").textContent = L.ui.errEmail);
      api("/join", "POST", { email: email, pais: L.country }).then(function (j) {
        $("#f").remove();
        $("#out").innerHTML = R.loginSent + (j.devLink ? '<br><br><a href="' + esc(j.devLink) + '">' + R.devLink + "</a>" : "");
      }).catch(function (e) { $("#err").textContent = e.message; });
    });
  }

  // ---------- la tarjeta de visita ----------
  function bcard(p, opts) {
    opts = opts || {};
    var c = ink(p.type), photo = p.photos && p.photos[0];
    if (opts.small) {
      return '<div class="bcard small" style="--c:' + c + '">' +
        (photo ? '<span class="dotc" style="--c:' + c + ';background-image:url(\'' + esc(photo) + '\')"></span>' : '<span class="dotc" style="--c:' + c + '">' + initial(p.name) + "</span>") +
        '<div class="who"><p class="nm">' + esc(p.name) + '</p><p class="ty">' + esc(p.typeName) + "</p></div>" + (opts.right || "") + "</div>";
    }
    return '<div class="bcard" style="--c:' + c + '">' +
      (photo ? '<div class="pic" style="background-image:url(\'' + esc(photo) + '\')"></div>' : '<canvas class="emb" data-emb="' + esc(p.type) + '" aria-hidden="true"></canvas>') +
      '<div class="who"><p class="nm">' + esc(p.name || "tu nombre") + '</p><p class="ty">' + esc(p.typeName) + '</p><p class="wh">' + esc([p.city, p.industry].filter(Boolean).join(" · ")) + "</p></div>" +
      '<span class="mark">socio.</span>' + (opts.extra || "") + "</div>";
  }
  function details(p) {
    var out = "";
    if (p.why && p.why.length) out += '<div class="placecard"><h3>' + R.seatedBecause + "</h3><ul>" + p.why.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></div>";
    if (p.bio) out += '<div class="block"><h4>' + R.building + "</h4><p>" + esc(p.bio) + "</p></div>";
    (p.prompts || []).forEach(function (q) { out += '<div class="block"><h4>' + esc(q.q) + "</h4><p>" + esc(q.a) + "</p></div>"; });
    if (p.interests && p.interests.length) {
      // lo que tenéis en común va primero y resaltado
      var com = (p.common || []).filter(function (x) { return p.interests.indexOf(x) >= 0; });
      var rest = p.interests.filter(function (x) { return com.indexOf(x) < 0; });
      out += '<div class="block"><h4>' + R.interestsLabel + (com.length ? ' · <em class="common">' + esc(R.inCommon(com.length)) + "</em>" : "") + '</h4><div class="goalrow likes">' +
        com.map(function (x) { return '<span class="on">' + esc(x) + "</span>"; }).join("") + rest.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div></div>";
    }
    if (p.lookingFor && p.lookingFor.length) out += '<div class="block"><h4>' + R.lookingFor + '</h4><div class="goalrow">' + p.lookingFor.map(function (g) { return "<span>" + esc(g) + "</span>"; }).join("") + "</div></div>";
    return out;
  }

  // ---------- la mesa ----------
  var MESA = null;
  function mesa() {
    shell(logo + "<span></span>", '<p class="hint" style="padding:60px 0">…</p>');
    api("/mesa").then(function (j) {
      MESA = j;
      var main = $("#main");
      if (j.needQuiz) { main.innerHTML = '<div class="empty"><h2>' + R.tableTitle + '</h2><p class="sub">' + R.noQuiz + '</p><a class="btn" href="./">' + R.doQuiz + "</a></div>"; return; }
      var d = new Date(), n = j.seats.length;
      var open = j.seats.filter(function (s) { return s.state === "open" || s.state === "invitedYou"; }).length;
      var seats = j.seats.map(function (p, i) {
        var a = (-90 + i * 360 / Math.max(n, 1)) * Math.PI / 180, r = 38, up = Math.sin(a) < -0.3;
        var done = p.state === "passed";
        var photo = p.photos[0] ? "background-image:url('" + esc(p.photos[0]) + "');" : "";
        return '<button class="seat ' + p.state + (done ? " done" : "") + (up ? " north" : "") + '" data-i="' + i + '" style="left:' + (50 + r * Math.cos(a)) + "%;top:" + (50 + r * Math.sin(a)) + '%">' +
          '<span class="disc" style="--c:' + ink(p.type) + ";" + photo + '">' + (photo ? "" : initial(p.name)) + "</span>" +
          '<span class="nm">' + esc(p.name) + '</span><span class="st8">' + esc(R.seatState[p.state] || p.typeName) + "</span></button>";
      }).join("");
      main.innerHTML =
        '<div class="when"><p class="day">' + R.days[d.getDay()] + "</p><p>" + d.getDate() + " de " + R.months[d.getMonth()] + " · " + (n ? R.tableSub(n) : R.tableTitle) + "</p></div>" +
        '<div class="table"><div class="cloth"></div><div class="centre"><div><b>' + open + "</b><span>" + (open === 1 ? "sitio libre" : "sitios libres") + "</span></div></div>" + seats + "</div>" +
        '<p class="hint">' + (!n ? R.tableEmpty : open ? R.tableHint : R.tableDone) + "</p>";
      $$(".seat", main).forEach(function (b) { b.onclick = function () { dossier(j.seats[+b.dataset.i]); }; });
    }).catch(fail);
  }

  // ficha de una persona de la mesa
  function dossier(p, from) {
    var actions = "";
    if (p.state === "open") actions = '<div class="actions"><button class="btn ghost" id="pass">' + R.pass + '</button><button class="btn" id="inv">' + R.invite + "</button></div>";
    else if (p.state === "invitedYou") actions = '<div class="actions" style="grid-template-columns:1fr"><a class="btn" href="#invitaciones">' + R.seatState.invitedYou + " →</a></div>";
    shell(backBtn() + (p.score != null ? '<span class="fit">' + esc(R.compat(p.score)) + "</span>" : "") + (p.demo ? '<span class="small">' + R.demo + "</span>" : ""),
      '<div class="dossier">' + bcard(p) + details(p) + (p.state === "invited" ? '<p class="note">' + R.sent + " ✓</p>" : "") + "</div>" + actions);
    paintArt($("#main"), true);
    $("#bk").onclick = from || mesa;
    var pass = $("#pass"), inv = $("#inv");
    if (pass) pass.onclick = function () { pass.disabled = true; api("/pass", "POST", { to: p.id }).then(mesa).catch(fail); };
    if (inv) inv.onclick = function () { inviteSheet(p); };
  }
  function inviteSheet(p) {
    if (!ME.bio) return toast(R.needProfile);
    var fmt = "cafe";
    sheet('<p class="sheet-ttl">' + esc(R.inviteTitle(p.name)) + '</p><div class="formats">' +
      ["cafe", "llamada", "comida"].map(function (f) { return '<button class="fmt" data-f="' + f + '" aria-pressed="' + (f === fmt) + '">' + I[f] + R.formats[f] + "</button>"; }).join("") +
      '</div><textarea id="nt" rows="3" maxlength="400" placeholder="' + esc(R.notePh) + '"></textarea><p class="note">' + R.noteHint + '</p><p class="err" id="ie"></p><button class="btn" id="go" style="margin-top:8px">' + R.send + "</button>",
      function (box, close) {
        $$("[data-f]", box).forEach(function (b) { b.onclick = function () { fmt = b.dataset.f; $$("[data-f]", box).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); }; });
        $("#go", box).onclick = function () {
          $("#go", box).disabled = true;
          api("/intro", "POST", { to: p.id, message: $("#nt", box).value.trim(), format: fmt }).then(function (j) {
            close();
            if (j.matched) { ME.newConns = (ME.newConns || 0) + 1; toast(R.matched); } else toast(R.sent);
            mesa();
          }).catch(function (e) { $("#go", box).disabled = false; $("#ie", box).textContent = e.message === "limit" ? R.limit : e.message; });
        };
      });
  }

  // ---------- invitaciones ----------
  function invitaciones() {
    shell('<h1 class="ttl">' + R.invTitle + "</h1><span></span>", "");
    api("/intros").then(function (j) {
      var main = $("#main");
      var html = j.incoming.length ? j.incoming.map(function (r, k) {
        var p = r.person, f = r.format || "cafe";
        return '<article class="ticket" style="--c:' + ink(p.type) + '"><div class="stub">' + I[f] + "<b>" + R.formatShort[f] + '</b></div><div class="tbody">' +
          "<h3>" + esc(R.invitesYou(p.name, R.formats[f])) + '</h3><p class="meta">' + esc([p.typeName, p.city, p.industry].filter(Boolean).join(" · ")) + "</p>" +
          (r.message ? "<q>" + esc(r.message) + "</q>" : "") +
          '<div class="row"><button class="btn ghost" data-see="' + k + '">ver tarjeta</button><button class="btn ghost" data-no="' + k + '">' + R.decline + '</button><button class="btn" data-yes="' + k + '">' + R.accept + "</button></div></div></article>";
      }).join("") : '<div class="empty"><p class="sub">' + R.invEmpty + "</p></div>";
      if (j.outgoing.length) html += '<p class="sec">' + R.sentTitle + "</p>" + j.outgoing.map(function (r) {
        var p = r.person, photo = p.photos[0] ? "background-image:url('" + esc(p.photos[0]) + "')" : "";
        return '<div class="sentrow"><span class="dotc" style="--c:' + ink(p.type) + ";" + photo + '">' + (photo ? "" : initial(p.name)) + '</span><div style="flex:1"><b>' + esc(p.name) + "</b><span>" + R.formats[r.format || "cafe"] + " · " + (r.status === "pending" ? R.pending : R.declined) + "</span></div></div>";
      }).join("");
      main.innerHTML = html;
      function respond(r, ok) {
        api("/intro/respond", "POST", { id: r.id, accept: ok }).then(function () {
          ME.pendingIn = Math.max(0, ME.pendingIn - 1);
          if (ok) { ME.newConns = (ME.newConns || 0) + 1; toast("su tarjeta ya está en tu tarjetero"); location.hash = "#tarjetero"; } else invitaciones();
        }).catch(fail);
      }
      $$("[data-yes]", main).forEach(function (b) { b.onclick = function () { b.disabled = true; respond(j.incoming[+b.dataset.yes], true); }; });
      $$("[data-no]", main).forEach(function (b) { b.onclick = function () { b.disabled = true; respond(j.incoming[+b.dataset.no], false); }; });
      $$("[data-see]", main).forEach(function (b) { b.onclick = function () { var p = j.incoming[+b.dataset.see].person; dossier(Object.assign({}, p, { state: "seen" }), invitaciones); }; });
    }).catch(fail);
  }

  // ---------- tarjetero ----------
  function tarjetero() {
    shell('<h1 class="ttl">' + R.holderTitle + '</h1><span class="count" id="cnt"></span>', "");
    api("/intros").then(function (j) {
      var main = $("#main"), list = j.connections;
      $("#cnt").textContent = list.length ? R.holderSub(list.length) : "";
      if (!list.length) { main.innerHTML = '<div class="empty"><p class="sub">' + R.holderEmpty + "</p></div>"; return; }
      main.innerHTML = '<div class="holder">' + list.map(function (r, k) {
        return '<button class="slotc" data-k="' + k + '" style="position:relative">' + bcard(r.person) + (r.isNew ? '<span class="newtag">' + R.newCard + "</span>" : "") + "</button>";
      }).join("") + "</div>";
      paintArt(main, false);
      $$(".slotc", main).forEach(function (b) { b.onclick = function () { openCard(list[+b.dataset.k]); }; });
    }).catch(fail);
  }
  function openCard(r) {
    var p = r.person, c = r.contact, rows = [];
    rows.push('<li><a href="mailto:' + esc(c.email) + '"><span><small>email</small>' + esc(c.email) + "</span><b>" + R.write + "</b></a></li>");
    if (c.whatsapp) rows.push('<li><a href="https://wa.me/' + esc(c.whatsapp.replace(/[^\d]/g, "")) + '"><span><small>whatsapp</small>' + esc(c.whatsapp) + "</span><b>" + R.write + "</b></a></li>");
    if (c.instagram) rows.push('<li><a href="https://instagram.com/' + esc(c.instagram) + '"><span><small>instagram</small>@' + esc(c.instagram) + "</span><b>→</b></a></li>");
    if (c.linkedin) rows.push('<li><a href="' + esc(/^https?:\/\//.test(c.linkedin) ? c.linkedin : "https://" + c.linkedin) + '"><span><small>linkedin</small>' + esc(c.linkedin) + "</span><b>→</b></a></li>");
    var back = '<div class="bcard" style="--c:' + ink(p.type) + '"><ul class="contact">' + rows.join("") + "</ul></div>";
    shell(backBtn() + '<button class="link" id="blk">' + R.block + "</button>",
      '<div class="dossier" style="padding-bottom:40px"><div class="flipwrap"><div class="flipper on" id="fl"><div class="face">' + bcard(p) + '</div><div class="face backface">' + back + "</div></div></div>" +
      '<button class="btn ghost" id="flip" style="margin-bottom:18px">' + I.flip + R.flip + "</button>" +
      (r.message ? '<div class="placecard"><h3>' + esc(r.mine ? "tu nota" : p.name) + " · " + R.formats[r.format || "cafe"] + '</h3><p class="sub" style="margin:0">“' + esc(r.message) + "”</p></div>" : "") +
      details(p) + "</div>");
    paintArt($("#main"), true);
    if (r.isNew) { api("/seen", "POST", { id: r.id }).catch(function () {}); ME.newConns = Math.max(0, (ME.newConns || 1) - 1); r.isNew = false; }
    $("#flip").onclick = function () { $("#fl").classList.toggle("on"); };
    $("#bk").onclick = tarjetero;
    $("#blk").onclick = function () { confirmSheet(R.blockConfirm, function () { api("/block", "POST", { id: p.id }).then(tarjetero); }); };
  }

  // ---------- mi tarjeta ----------
  var draft = null;
  function miTarjeta() {
    var first = !ME.bio || !ME.lookingFor.length;
    draft = draft || { name: ME.name, city: ME.city, bio: ME.bio, lookingFor: ME.lookingFor.slice(), interests: (ME.interests || []).slice(), prompts: ME.prompts.slice(), whatsapp: ME.whatsapp, instagram: ME.instagram, linkedin: ME.linkedin, visible: ME.visible, photos: ME.photos.slice() };
    shell('<h1 class="ttl">' + (first ? R.welcomeTitle : R.nav.tarjeta) + "</h1><span></span>", '<div id="pbody"></div>');
    renderEdit(first);
  }
  function previewCard() {
    var pub = Object.assign({}, ME.public, { name: (draft.name || "").split(" ")[0], city: draft.city, photos: draft.photos.map(function (f) { return /^data:image\//.test(f) ? f : "/foto/" + f; }) });
    var box = $("#pv"); if (!box) return;
    stops.forEach(function (s) { s(); }); stops = [];
    box.innerHTML = bcard(pub);
    paintArt(box, true);
  }
  function renderEdit(first) {
    var cities = Object.keys(L.cities).sort(function (a, b) { return a.localeCompare(b, "es"); });
    var tname = ME.type && L.types[ME.type] ? L.types[ME.type].name : null;
    var photo = draft.photos[0];
    var pslots = [0, 1, 2].map(function (i) {
      var p = draft.prompts[i];
      return p ? '<button type="button" class="pslot has" data-p="' + i + '"><b>' + esc(L.prompts[p.q]) + "</b><span>" + esc(p.a) + "</span></button>"
        : '<button type="button" class="pslot" data-p="' + i + '"><b><em>+ ' + R.addPrompt + "</em></b></button>";
    }).join("");
    $("#pbody").innerHTML =
      '<form class="edit" id="pf" novalidate>' +
      (first ? '<p class="note" style="margin-top:0">' + R.welcomeBody + "</p>" : "") +
      '<div class="preview" id="pv"></div>' +
      '<div class="photoedit"><label class="ph" style="margin:0;' + (photo ? "background-image:url('/foto/" + esc(photo) + "');border-style:solid" : "") + '">' + (photo ? "" : "+") + '<input type="file" accept="image/*" aria-label="' + R.photo + '"></label>' +
      '<div><b>' + R.photo + '</b><p class="note" style="margin:2px 0 0">' + R.photoHint + "</p>" + (photo ? '<button type="button" class="link" id="rmph" style="padding:4px 0">' + R.remove + "</button>" : "") + "</div></div>" +
      '<label for="nm">' + L.ui.name + '</label><input type="text" id="nm" maxlength="80" value="' + esc(draft.name) + '">' +
      '<label for="ct">' + L.ui.cityTitle + '</label><select id="ct"><option value=""></option>' + cities.map(function (c) { return "<option" + (c === draft.city ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select>" +
      (tname ? '<p class="note">tu tipo: <b style="color:' + ink(ME.type) + '">' + esc(tname) + '</b> · <a href="./">' + R.retake + "</a></p>" : '<p class="note">' + R.noQuiz + ' <a href="./">' + R.doQuiz + "</a></p>") +
      '<p class="sec2">' + R.buildingLabel + '</p><textarea id="bio" maxlength="280" rows="3" placeholder="' + esc(R.buildingPh) + '">' + esc(draft.bio) + "</textarea>" +
      '<p class="sec2">' + R.goals + '</p><div class="goals">' + L.goals.map(function (g) {
        return '<button type="button" class="chip" data-g="' + g.key + '" aria-pressed="' + (draft.lookingFor.indexOf(g.key) >= 0) + '">' + esc(g.label) + "</button>";
      }).join("") + "</div>" +
      '<p class="sec2">' + R.interestsTitle + ' <span class="count" id="icount">' + esc(R.interestsCount(draft.interests.length)) + '</span></p><p class="note" style="margin-top:-4px">' + R.interestsHint + "</p>" +
      (L.interests || []).map(function (g) {
        return '<p class="grp">' + esc(g.title) + '</p><div class="goals pick">' + g.items.map(function (it) {
          return '<button type="button" class="chip" data-it="' + it[0] + '" aria-pressed="' + (draft.interests.indexOf(it[0]) >= 0) + '">' + esc(it[1]) + "</button>";
        }).join("") + "</div>";
      }).join("") +
      '<p class="sec2">' + R.prompts + '</p><p class="note" style="margin-top:-4px">' + R.promptsHint + "</p>" + pslots +
      '<p class="sec2">' + R.contactTitle + '</p><p class="note" style="margin-top:-4px">' + R.contactHint + "</p>" +
      '<label for="wa">' + R.whatsapp + '</label><input type="text" id="wa" inputmode="tel" maxlength="30" placeholder="+34 600 000 000" value="' + esc(draft.whatsapp) + '">' +
      '<label for="ig">' + R.instagram + '</label><input type="text" id="ig" maxlength="40" placeholder="@tuusuario" value="' + esc(draft.instagram) + '">' +
      '<label for="li">' + R.linkedin + '</label><input type="text" id="li" maxlength="120" placeholder="linkedin.com/in/…" value="' + esc(draft.linkedin) + '">' +
      '<label class="check"><input type="checkbox" id="vis"' + (draft.visible ? " checked" : "") + "><span>" + R.visible + "</span></label>" +
      '<p class="err" id="perr" role="alert"></p>' +
      '<div class="sticky"><button class="btn">' + (first ? R.done : R.save) + "</button></div>" +
      '<div class="bar"><button type="button" class="link" id="out">' + R.logout + '</button><button type="button" class="link" id="del">' + R.del + "</button></div></form>";
    previewCard();

    function grab() {
      draft.bio = $("#bio").value; draft.name = $("#nm").value; draft.city = $("#ct").value;
      draft.whatsapp = $("#wa").value; draft.instagram = $("#ig").value; draft.linkedin = $("#li").value; draft.visible = $("#vis").checked;
    }
    function persist() { grab(); return api("/me", "POST", draft); }
    $("#nm").oninput = $("#ct").onchange = function () { grab(); previewCard(); };

    $(".photoedit input").onchange = function () {
      var f = this.files[0]; if (!f) return;
      grab();
      var old = draft.photos.slice();
      (old.length ? api("/me", "POST", Object.assign({}, draft, { photos: [] })) : Promise.resolve()).then(function () { return resize(f); })
        .then(function (data) { return api("/photo", "POST", { data: data }); })
        .then(function (j) { draft.photos = j.photos.slice(-1); renderEdit(first); })
        .catch(function () { toast(R.photoErr); draft.photos = []; renderEdit(first); });
    };
    var rm = $("#rmph"); if (rm) rm.onclick = function () { draft.photos = []; persist().then(function () { renderEdit(first); }); };
    $$("[data-p]").forEach(function (b) { b.onclick = function () { grab(); editPrompt(+b.dataset.p, function () { persist().then(function () { renderEdit(first); }); }); }; });
    $$("[data-g]").forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.g, i = draft.lookingFor.indexOf(k);
        if (i >= 0) draft.lookingFor.splice(i, 1); else if (draft.lookingFor.length < 3) draft.lookingFor.push(k);
        $$("[data-g]").forEach(function (x) { x.setAttribute("aria-pressed", draft.lookingFor.indexOf(x.dataset.g) >= 0); });
      };
    });
    $$("[data-it]").forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.it, i = draft.interests.indexOf(k);
        if (i >= 0) draft.interests.splice(i, 1); else if (draft.interests.length < 12) draft.interests.push(k);
        b.setAttribute("aria-pressed", draft.interests.indexOf(k) >= 0);
        $("#icount").textContent = R.interestsCount(draft.interests.length);
      };
    });
    $("#pf").addEventListener("submit", function (ev) {
      ev.preventDefault(); grab();
      var err = $("#perr");
      if (draft.bio.trim().length < 10) return (err.textContent = R.errBio);
      if (!draft.lookingFor.length) return (err.textContent = R.errGoals);
      if (L.interests && draft.interests.length < 3) return (err.textContent = R.errInterests);
      persist().then(function () {
        ME.bio = draft.bio; ME.lookingFor = draft.lookingFor.slice(); ME.interests = draft.interests.slice();
        toast(R.saved);
        if (first) { draft = null; location.hash = "#mesa"; if (view === "mesa") route(); }
      }).catch(function (e) { err.textContent = e.message; });
    });
    $("#out").onclick = function () { api("/logout", "POST", {}).then(function () { location.href = "./"; }); };
    $("#del").onclick = function () { confirmSheet(R.delConfirm, function () { api("/me", "DELETE").then(function () { location.href = "./"; }).catch(function (e) { toast(e.message); }); }); };
  }
  function editPrompt(i, done) {
    var cur = draft.prompts[i];
    function pickQ() {
      var used = draft.prompts.map(function (p, k) { return k === i ? -1 : p.q; });
      sheet('<p class="sheet-ttl">' + R.pickPrompt + '</p><ul class="qlist">' + L.prompts.map(function (q, k) {
        return used.indexOf(k) >= 0 ? "" : '<li><button data-q="' + k + '">' + esc(q) + "</button></li>";
      }).join("") + "</ul>" + (cur ? '<button class="link" id="rm">' + R.remove + "</button>" : ""), function (box, close) {
        $$("[data-q]", box).forEach(function (b) { b.onclick = function () { close(); answer(+b.dataset.q); }; });
        var rm = $("#rm", box); if (rm) rm.onclick = function () { close(); draft.prompts.splice(i, 1); done(); };
      });
    }
    function answer(q) {
      sheet('<p class="sheet-ttl" style="font-size:24px">' + esc(L.prompts[q]) + '</p><textarea id="pa" rows="4" maxlength="200" placeholder="' + esc(R.answerPh) + '">' + esc(cur && cur.q === q ? cur.a : "") + '</textarea><div class="bar"><button class="btn ghost sm" id="cq">' + R.changeQ + '</button><button class="btn sm" id="ok">' + R.save + "</button></div>",
        function (box, close) {
          var ta = $("#pa", box); ta.focus();
          $("#cq", box).onclick = function () { close(); pickQ(); };
          $("#ok", box).onclick = function () {
            var a = ta.value.trim(); if (!a) return;
            var item = { q: q, a: a };
            if (draft.prompts[i]) draft.prompts[i] = item; else draft.prompts.push(item);
            close(); done();
          };
        });
    }
    if (cur) answer(cur.q); else pickQ();
  }
  function resize(file) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, 1080 / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = bad; img.src = url;
    });
  }

  route();
})();
