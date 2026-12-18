/* socio. — la red, al estilo de una app de citas:
   descubrir (un perfil cada vez), te quieren conocer, conexiones y perfil. */
(function () {
  "use strict";
  var L = window.SOCIO_LOCALE, R = L.red, API = (window.SOCIO_CONFIG || {}).api || "/api";
  var app = document.getElementById("app");
  var ME = null, view = "descubrir", queue = null, sub = null;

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
  function toast(t) {
    var el = document.createElement("div"); el.className = "toast"; el.textContent = t;
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2200);
  }
  function sheet(html, onOpen) {
    var m = document.createElement("div"); m.className = "modal";
    m.innerHTML = "<div>" + html + "</div>";
    m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
    document.body.appendChild(m);
    if (onOpen) onOpen(m.firstChild, function () { m.remove(); });
    return m;
  }
  function confirmSheet(text, yes) {
    sheet('<p class="sub" style="margin:4px 0 18px">' + esc(text) + '</p><div class="bar"><button class="chip" data-n>' + R.cancel + '</button><button class="btn sm" data-y>' + R.ok + "</button></div>",
      function (box, close) { $("[data-n]", box).onclick = close; $("[data-y]", box).onclick = function () { close(); yes(); }; });
  }

  var COLOR = { sigiloso: "#5b5f97", anfitrion: "#c8552f", arquitecto: "#3f6e7d", pionero: "#b8862a", imparable: "#4f7d4a", excepcion: "#161514" };
  var I = {
    discover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M2 6v12M22 6v12"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7.5-4.4-9.2-9.1C1.7 7.6 4 4.5 7.3 4.5c2 0 3.6 1.1 4.7 2.7 1.1-1.6 2.7-2.7 4.7-2.7 3.3 0 5.6 3.1 4.5 6.4C19.5 15.6 12 20 12 20z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7.5-4.4-9.2-9.1C1.7 7.6 4 4.5 7.3 4.5c2 0 3.6 1.1 4.7 2.7 1.1-1.6 2.7-2.7 4.7-2.7 3.3 0 5.6 3.1 4.5 6.4C19.5 15.6 12 20 12 20z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5h8v2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>'
  };

  // ---------- estructura ----------
  function shell(top, inner) {
    $$("body > .skip, .modal").forEach(function (el) { el.remove(); });
    var tabs = [["descubrir", R.nav.descubrir, I.discover, 0], ["gustas", R.nav.gustas, I.heart, ME.pendingIn], ["conexiones", R.nav.conexiones, I.chat, ME.newConns], ["perfil", R.nav.perfil, I.user, 0]];
    app.innerHTML = '<div class="app"><header class="top">' + top + '</header><div id="main">' + inner + "</div></div>" +
      '<div class="tabbar"><nav>' + tabs.map(function (t) {
        return '<a href="#' + t[0] + '" aria-current="' + (view === t[0]) + '">' + t[2] + "<span>" + t[1] + "</span>" + (t[3] ? '<b class="badge">' + t[3] + "</b>" : "") + "</a>";
      }).join("") + "</nav></div>";
  }
  var logo = '<a class="navlogo" href="./">socio<i>.</i></a>';
  function title(t, right) { return '<h1 class="ttl">' + esc(t) + "</h1>" + (right || "<span></span>"); }

  function route() {
    var h = location.hash.slice(1);
    view = ["descubrir", "gustas", "conexiones", "perfil"].indexOf(h) >= 0 ? h : "descubrir";
    sub = null;
    return api("/me").then(function (me) {
      ME = me;
      if (!ME.bio || !ME.lookingFor.length) view = "perfil";
      ({ descubrir: discover, gustas: likes, conexiones: conns, perfil: profile })[view]();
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

  // ---------- perfil (como lo ven los demás) ----------
  function photoBlock(p, i, likeable) {
    var src = p.photos[i];
    var inner = src ? '<div class="photo" style="background-image:url(\'' + esc(src) + '\')" role="img" aria-label="' + esc(p.name) + '"></div>'
      : '<div class="ph" style="background:' + (COLOR[p.type] || "#777") + '">' + esc((p.name || "?").charAt(0).toUpperCase()) + "</div>";
    return '<section class="blk">' + inner + (likeable ? heart(src ? "photo" : "profile", i) : "") + "</section>";
  }
  function heart(kind, i) { return '<button class="heart" data-kind="' + kind + '" data-i="' + i + '" aria-label="conectar">' + I.heart + "</button>"; }
  function promptBlock(q, a, kind, i, likeable) {
    return '<section class="blk prompt"><p class="pq">' + esc(q) + '</p><p class="pa">' + esc(a) + "</p>" + (likeable ? heart(kind, i) : "") + "</section>";
  }
  function profileView(p, likeable) {
    var out = [];
    out.push('<h2 class="prof-name">' + esc(p.name) + "</h2>");
    out.push('<p class="prof-sub">' + (p.score != null ? '<span class="compat">' + I.spark.replace("<svg", '<svg width="14" height="14"') + esc(R.compat(p.score)) + "</span>" : "") +
      (p.demo ? '<span class="demo">' + R.demo + "</span>" : "") + "</p>");
    out.push(photoBlock(p, 0, likeable));
    var vit = [[I.spark, p.typeName], [I.pin, p.city], [I.bag, p.industry], [I.clock, p.years]].filter(function (v) { return v[1]; });
    out.push('<section class="blk vitals"><div class="row">' + vit.map(function (v) { return '<span class="v">' + v[0] + esc(v[1]) + "</span>"; }).join("") + "</div>" +
      (p.lookingFor.length ? '<div class="line">' + I.search + "<span>" + R.lookingFor + ": " + esc(p.lookingFor.join(" · ")) + "</span></div>" : "") + "</section>");
    if (p.bio) out.push(promptBlock(R.building, p.bio, "bio", 0, likeable));
    if (p.photos[1]) out.push(photoBlock(p, 1, likeable));
    if (p.prompts[0]) out.push(promptBlock(p.prompts[0].q, p.prompts[0].a, "prompt", 0, likeable));
    if (p.why && p.why.length) out.push('<section class="blk whys"><p class="pq">' + R.whyTitle + "</p><ul>" + p.why.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></section>");
    if (p.photos[2]) out.push(photoBlock(p, 2, likeable));
    if (p.prompts[1]) out.push(promptBlock(p.prompts[1].q, p.prompts[1].a, "prompt", 1, likeable));
    if (p.prompts[2]) out.push(promptBlock(p.prompts[2].q, p.prompts[2].a, "prompt", 2, likeable));
    return '<article class="prof fade">' + out.join("") + "</article>";
  }
  // lo que se muestra en la hoja de "me gusta"
  function likedItem(p, kind, i) {
    if (kind === "photo") return '<div class="photo" style="background-image:url(\'' + esc(p.photos[i]) + '\')"></div>';
    if (kind === "prompt") return '<div class="prompt"><p class="pq">' + esc(p.prompts[i].q) + '</p><p class="pa">' + esc(p.prompts[i].a) + "</p></div>";
    if (kind === "bio") return '<div class="prompt"><p class="pq">' + R.building + '</p><p class="pa">' + esc(p.bio) + "</p></div>";
    return '<div class="ph" style="aspect-ratio:auto;height:200px;font-size:96px;background:' + (COLOR[p.type] || "#777") + '">' + esc(p.name.charAt(0).toUpperCase()) + "</div>";
  }

  // ---------- descubrir ----------
  function discover() {
    shell(logo + '<span></span>', '<p class="note" style="text-align:center;padding:40px">…</p>');
    (queue ? Promise.resolve({ matches: queue }) : api("/matches")).then(function (j) {
      if (j.needQuiz) {
        $("#main").innerHTML = '<div class="empty"><h2>' + R.welcomeTitle + '</h2><p class="sub">' + R.noQuiz + '</p><a class="btn" href="./">' + R.doQuiz + "</a></div>";
        return;
      }
      queue = j.matches;
      showNext();
    }).catch(fail);
  }
  function showNext() {
    var main = $("#main"), old = $(".skip"); if (old) old.remove();
    if (!queue.length) {
      main.innerHTML = '<div class="empty fade"><h2>' + R.emptyTitle + '</h2><p class="sub">' + R.emptyBody + '</p><button class="link" id="rs">' + R.reset + "</button></div>";
      $("#rs").onclick = function () { api("/pass/reset", "POST", {}).then(function () { queue = null; discover(); }); };
      return;
    }
    var p = queue[0];
    window.scrollTo(0, 0);
    main.innerHTML = profileView(p, true);
    var skip = document.createElement("button");
    skip.className = "skip"; skip.setAttribute("aria-label", "saltar"); skip.innerHTML = I.x;
    document.body.appendChild(skip);
    skip.onclick = function () {
      skip.disabled = true;
      api("/pass", "POST", { to: p.id }).catch(function () {});
      leave("out-left");
    };
    $$(".heart", main).forEach(function (b) { b.onclick = function () { likeSheet(p, b.dataset.kind, +b.dataset.i); }; });
  }
  function leave(cls) {
    var a = $(".prof"); if (a) a.classList.add(cls);
    setTimeout(function () { queue.shift(); showNext(); }, 300);
  }
  function likeSheet(p, kind, i) {
    if (!ME.bio) return toast(R.needProfile);
    sheet('<p class="sheet-name">' + esc(p.name) + '</p><div class="likebox">' + likedItem(p, kind, i) + "</div>" +
      '<div class="comment"><textarea id="cm" rows="1" maxlength="400" placeholder="' + esc(R.commentPh) + '"></textarea></div>' +
      '<p class="note">' + R.commentHint + '</p><p class="err" id="lerr"></p><button class="btn" id="snd" style="margin-top:10px">' + R.sendLike + "</button>",
      function (box, close) {
        var ta = $("#cm", box);
        ta.oninput = function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; };
        $("#snd", box).onclick = function () {
          $("#snd", box).disabled = true;
          api("/intro", "POST", { to: p.id, message: ta.value.trim(), about: { kind: kind, i: i } }).then(function (j) {
            close();
            toast(j.matched ? "¡conectados! mira en conexiones" : R.likeSent);
            if (j.matched) ME.newConns = (ME.newConns || 0) + 1;
            leave("out-up");
          }).catch(function (e) {
            $("#snd", box).disabled = false;
            $("#lerr", box).textContent = e.message === "limit" ? R.limit : e.message;
          });
        };
      });
  }

  // ---------- te quieren conocer ----------
  var INTROS = null;
  function loadIntros() { return api("/intros").then(function (j) { INTROS = j; return j; }); }
  function likes() {
    shell(title(R.likesTitle), "");
    loadIntros().then(function (j) {
      var main = $("#main");
      if (!j.incoming.length) { main.innerHTML = '<div class="empty fade"><p class="sub">' + R.likesEmpty + "</p></div>"; return; }
      main.innerHTML = '<div class="likes fade">' + j.incoming.map(function (r, k) {
        var p = r.person, pic = p.photos[0] ? '<div class="photo" style="background-image:url(\'' + esc(p.photos[0]) + '\')"></div>' : '<div class="ph" style="background:' + (COLOR[p.type] || "#777") + '">' + esc(p.name.charAt(0).toUpperCase()) + "</div>";
        return '<button class="lk" data-k="' + k + '">' + pic + '<span class="meta"><b>' + esc(p.name) + '</b><span class="said">' + esc(r.message || aboutLabel(r.about)) + "</span></span></button>";
      }).join("") + "</div>";
      $$(".lk", main).forEach(function (b) { b.onclick = function () { openLike(j.incoming[+b.dataset.k]); }; });
    }).catch(fail);
  }
  function aboutLabel(a) {
    return "le ha gustado " + (!a || a.kind === "profile" ? R.yourProfile : a.kind === "photo" ? R.yourPhoto : "tu respuesta");
  }
  function openLike(r) {
    var p = r.person, a = r.about || {};
    var what = a.kind === "photo" ? R.yourPhoto : a.kind === "prompt" ? "tu respuesta" : R.yourProfile;
    shell('<button class="iconbtn" id="bk" aria-label="atrás">' + I.back + "</button><span></span>",
      '<div class="likenote fade" style="margin:6px 20px 14px"><p class="who">' + esc(R.likedYour(p.name, what)) + "</p>" +
      (a.kind === "prompt" ? '<p class="q">' + esc(a.q) + ": " + esc(a.a) + "</p>" : "") +
      (a.kind === "photo" && a.photo ? '<div class="photo" style="height:120px;width:96px;border-radius:12px;aspect-ratio:auto;margin-bottom:10px;background-image:url(\'' + esc(a.photo) + '\')"></div>' : "") +
      (r.message ? '<span class="c">' + esc(r.message) + "</span>" : "") + "</div>" + profileView(p, false) +
      '<div class="actions"><button class="skip" id="no" aria-label="ahora no">' + I.x + '</button><button class="btn" id="yes">' + R.connect + "</button></div>");
    window.scrollTo(0, 0);
    $("#bk").onclick = likes;
    function respond(accept) {
      api("/intro/respond", "POST", { id: r.id, accept: accept }).then(function () {
        ME.pendingIn = Math.max(0, ME.pendingIn - 1);
        if (accept) { toast("¡conectados!"); location.hash = "#conexiones"; } else likes();
      }).catch(fail);
    }
    $("#no").onclick = function () { respond(false); };
    $("#yes").onclick = function () { respond(true); };
  }

  // ---------- conexiones ----------
  function avatar(p) {
    return p.photos[0] ? '<span class="av" style="background-image:url(\'' + esc(p.photos[0]) + '\')"></span>' : '<span class="av" style="background:' + (COLOR[p.type] || "#777") + '">' + esc(p.name.charAt(0).toUpperCase()) + "</span>";
  }
  function conns() {
    shell(title(R.connTitle), "");
    loadIntros().then(function (j) {
      var main = $("#main");
      var html = j.connections.length ? '<ul class="conns fade">' + j.connections.map(function (r, k) {
        return '<li><button class="conn" data-k="' + k + '">' + avatar(r.person) + '<span style="flex:1;min-width:0"><b>' + esc(r.person.name) + "</b><span>" + esc(r.isNew ? R.newConn : (r.person.typeName + " · " + r.person.city)) + "</span></span>" + (r.isNew ? '<i class="new"></i>' : "") + "</button></li>";
      }).join("") + "</ul>" : '<div class="empty fade"><p class="sub">' + R.connEmpty + "</p></div>";
      if (j.outgoing.length) html += '<p class="sec">' + R.sentTitle + '</p><ul class="conns">' + j.outgoing.map(function (r) {
        return '<li><div class="conn">' + avatar(r.person) + '<span style="flex:1;min-width:0"><b>' + esc(r.person.name) + "</b><span>" + (r.status === "pending" ? R.pending : R.declined) + "</span></span></div></li>";
      }).join("") + "</ul>";
      main.innerHTML = html;
      $$(".conn[data-k]", main).forEach(function (b) { b.onclick = function () { openConn(j.connections[+b.dataset.k]); }; });
    }).catch(fail);
  }
  function openConn(r) {
    var p = r.person, c = r.contact, rows = [];
    rows.push('<li><a href="mailto:' + esc(c.email) + '"><span><small>email</small>' + esc(c.email) + "</span><b>" + R.write + "</b></a></li>");
    if (c.whatsapp) rows.push('<li><a href="https://wa.me/' + esc(c.whatsapp.replace(/[^\d]/g, "")) + '"><span><small>whatsapp</small>' + esc(c.whatsapp) + "</span><b>" + R.write + "</b></a></li>");
    if (c.instagram) rows.push('<li><a href="https://instagram.com/' + esc(c.instagram) + '"><span><small>instagram</small>@' + esc(c.instagram) + "</span><b>→</b></a></li>");
    if (c.linkedin) rows.push('<li><a href="' + esc(/^https?:\/\//.test(c.linkedin) ? c.linkedin : "https://" + c.linkedin) + '"><span><small>linkedin</small>' + esc(c.linkedin) + "</span><b>→</b></a></li>");
    shell('<button class="iconbtn" id="bk" aria-label="atrás">' + I.back + '</button><button class="link" id="blk">' + R.block + "</button>",
      '<div style="padding:0 14px"><section class="blk vitals fade"><p class="sec" style="margin:14px 18px 4px">' + R.contact + '</p><ul class="contact">' + rows.join("") + "</ul></section>" +
      (r.message ? '<div class="likenote" style="margin:0 0 12px"><p class="who">' + esc(r.person.name) + '</p><span class="c">' + esc(r.message) + "</span></div>" : "") +
      "</div>" + profileView(p, false));
    window.scrollTo(0, 0);
    if (r.isNew) { api("/seen", "POST", { id: r.id }).catch(function () {}); ME.newConns = Math.max(0, (ME.newConns || 1) - 1); r.isNew = false; }
    $("#bk").onclick = conns;
    $("#blk").onclick = function () { confirmSheet(R.blockConfirm, function () { api("/block", "POST", { id: p.id }).then(conns); }); };
  }

  // ---------- mi perfil ----------
  var draft = null, mode = "edit";
  function profile() {
    var first = !ME.bio || !ME.lookingFor.length;
    draft = draft || { name: ME.name, city: ME.city, bio: ME.bio, lookingFor: ME.lookingFor.slice(), prompts: ME.prompts.slice(), whatsapp: ME.whatsapp, instagram: ME.instagram, linkedin: ME.linkedin, visible: ME.visible, photos: ME.photos.slice() };
    if (first) mode = "edit";
    shell(title(first ? R.welcomeTitle : R.nav.perfil, ""),
      (first ? '<p class="note" style="margin:0 20px 10px">' + R.welcomeBody + "</p>" :
        '<div class="seg"><button data-m="edit" aria-pressed="' + (mode === "edit") + '">' + R.edit + '</button><button data-m="view" aria-pressed="' + (mode === "view") + '">' + R.view + "</button></div>") +
      '<div id="pbody"></div>');
    $$("[data-m]").forEach(function (b) { b.onclick = function () { mode = b.dataset.m; profile(); }; });
    if (mode === "view") {
      api("/me").then(function (me) { ME = me; $("#pbody").innerHTML = profileView(ME.public, false); });
      return;
    }
    renderEdit(first);
  }
  function renderEdit(first) {
    var cities = Object.keys(L.cities).sort(function (a, b) { return a.localeCompare(b, "es"); });
    var tname = ME.type && L.types[ME.type] ? L.types[ME.type].name : null;
    var slots = [0, 1, 2].map(function (i) {
      var f = draft.photos[i];
      return f ? '<div class="slot has" style="background-image:url(\'/foto/' + esc(f) + '\')"><button class="x" data-del="' + i + '" aria-label="quitar">×</button></div>'
        : '<label class="slot" style="margin:0"><span class="plus">+</span><input type="file" accept="image/*" aria-label="añadir foto"></label>';
    }).join("");
    var pslots = [0, 1, 2].map(function (i) {
      var p = draft.prompts[i];
      return p ? '<button type="button" class="pslot has" data-p="' + i + '"><b>' + esc(L.prompts[p.q]) + "</b><span>" + esc(p.a) + "</span></button>"
        : '<button type="button" class="pslot" data-p="' + i + '"><b><em>' + R.addPrompt + "</em></b></button>";
    }).join("");
    $("#pbody").innerHTML =
      '<form class="edit fade" id="pf" novalidate>' +
      '<p class="sec" style="margin-left:0">' + R.photos + '</p><div class="slots">' + slots + '</div><p class="note">' + R.photosHint + "</p>" +
      '<p class="sec" style="margin-left:0">' + R.building + '</p><textarea id="bio" maxlength="280" rows="3" placeholder="' + esc(R.buildingPh) + '">' + esc(draft.bio) + "</textarea>" +
      '<p class="sec" style="margin-left:0">' + R.prompts + "</p>" + pslots + '<p class="note">' + R.promptsHint + "</p>" +
      '<p class="sec" style="margin-left:0">' + R.goals + '</p><div class="goals" id="goals">' + L.goals.map(function (g) {
        return '<button type="button" class="chip" data-g="' + g.key + '" aria-pressed="' + (draft.lookingFor.indexOf(g.key) >= 0) + '">' + esc(g.label) + "</button>";
      }).join("") + "</div>" +
      '<p class="sec" style="margin-left:0">' + R.basics + "</p>" +
      (tname ? '<p class="note">tu tipo: <b style="color:var(--ink)">' + esc(tname) + '</b> · <a href="./">repetir el test</a></p>' : '<p class="note">' + R.noQuiz + ' <a href="./">' + R.doQuiz + "</a></p>") +
      '<label for="nm">' + L.ui.name + '</label><input type="text" id="nm" maxlength="80" value="' + esc(draft.name) + '">' +
      '<label for="ct">' + L.ui.cityTitle + '</label><select id="ct"><option value=""></option>' + cities.map(function (c) { return "<option" + (c === draft.city ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select>" +
      '<p class="sec" style="margin-left:0">' + R.contactTitle + '</p><p class="note" style="margin-top:0">' + R.contactHint + "</p>" +
      '<label for="wa">' + R.whatsapp + '</label><input type="text" id="wa" inputmode="tel" maxlength="30" placeholder="+34 600 000 000" value="' + esc(draft.whatsapp) + '">' +
      '<label for="ig">' + R.instagram + '</label><input type="text" id="ig" maxlength="40" placeholder="@tuusuario" value="' + esc(draft.instagram) + '">' +
      '<label for="li">' + R.linkedin + '</label><input type="text" id="li" maxlength="120" placeholder="linkedin.com/in/…" value="' + esc(draft.linkedin) + '">' +
      '<label class="check"><input type="checkbox" id="vis"' + (draft.visible ? " checked" : "") + "><span>" + R.visible + "</span></label>" +
      '<p class="err" id="perr" role="alert"></p>' +
      '<div class="sticky"><button class="btn">' + (first ? "listo" : R.save) + "</button></div>" +
      '<div class="bar"><button type="button" class="link" id="out">' + R.logout + '</button><button type="button" class="link" id="del">' + R.del + "</button></div></form>";

    function grab() {
      draft.bio = $("#bio").value; draft.name = $("#nm").value; draft.city = $("#ct").value;
      draft.whatsapp = $("#wa").value; draft.instagram = $("#ig").value; draft.linkedin = $("#li").value; draft.visible = $("#vis").checked;
    }
    function persist() { grab(); return api("/me", "POST", draft); }

    $$(".slot input").forEach(function (inp) {
      inp.onchange = function () {
        var f = inp.files[0]; if (!f) return;
        inp.closest(".slot").innerHTML = '<span class="note">…</span>';
        resize(f).then(function (data) { return api("/photo", "POST", { data: data }); })
          .then(function (j) { grab(); draft.photos = j.photos; renderEdit(first); })
          .catch(function () { toast(R.photoErr); grab(); renderEdit(first); });
      };
    });
    $$("[data-del]").forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); draft.photos.splice(+b.dataset.del, 1); persist().then(function () { renderEdit(first); }); };
    });
    $$("[data-p]").forEach(function (b) { b.onclick = function () { grab(); editPrompt(+b.dataset.p, function () { persist().then(function () { renderEdit(first); }); }); }; });
    $$("[data-g]").forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.g, i = draft.lookingFor.indexOf(k);
        if (i >= 0) draft.lookingFor.splice(i, 1); else if (draft.lookingFor.length < 3) draft.lookingFor.push(k);
        $$("[data-g]").forEach(function (x) { x.setAttribute("aria-pressed", draft.lookingFor.indexOf(x.dataset.g) >= 0); });
      };
    });
    $("#pf").addEventListener("submit", function (ev) {
      ev.preventDefault(); grab();
      var err = $("#perr");
      if (draft.bio.trim().length < 10) return (err.textContent = R.errBio);
      if (!draft.lookingFor.length) return (err.textContent = R.errGoals);
      persist().then(function () {
        ME.bio = draft.bio; ME.lookingFor = draft.lookingFor.slice();
        toast(R.saved);
        if (first) { draft = null; queue = null; location.hash = "#descubrir"; if (view === "descubrir") route(); }
      }).catch(function (e) { err.textContent = e.message; });
    });
    $("#out").onclick = function () { api("/logout", "POST", {}).then(function () { location.href = "./"; }); };
    $("#del").onclick = function () { confirmSheet(R.delConfirm, function () { api("/me", "DELETE").then(function () { location.href = "./"; }); }); };
  }
  function editPrompt(i, done) {
    var cur = draft.prompts[i];
    function pickQ() {
      var used = draft.prompts.map(function (p, k) { return k === i ? -1 : p.q; });
      sheet('<p class="sheet-name">' + R.pickPrompt + '</p><ul class="qlist">' + L.prompts.map(function (q, k) {
        return used.indexOf(k) >= 0 ? "" : '<li><button data-q="' + k + '">' + esc(q) + "</button></li>";
      }).join("") + "</ul>" + (cur ? '<button class="link" id="rm">' + R.remove + "</button>" : ""), function (box, close) {
        $$("[data-q]", box).forEach(function (b) { b.onclick = function () { close(); answer(+b.dataset.q); }; });
        var rm = $("#rm", box); if (rm) rm.onclick = function () { close(); draft.prompts.splice(i, 1); done(); };
      });
    }
    function answer(q) {
      sheet('<p class="note" style="margin-top:0">' + esc(L.prompts[q]) + '</p><textarea id="pa" rows="4" maxlength="200" placeholder="' + esc(R.answerPh) + '">' + esc(cur && cur.q === q ? cur.a : "") + '</textarea><div class="bar"><button class="chip" id="cq">cambiar pregunta</button><button class="btn sm" id="ok">' + R.save + "</button></div>",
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
  // reduce la foto en el navegador antes de subirla
  function resize(file) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1080, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = bad;
      img.src = url;
    });
  }

  route();
})();
