/* socio. — la red: matches, presentaciones y perfil. */
(function () {
  "use strict";
  var L = window.SOCIO_LOCALE, R = L.red, API = (window.SOCIO_CONFIG || {}).api || "/api";
  var app = document.getElementById("app");
  var ME = null, view = "matches";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, root) { return (root || app).querySelector(s); }
  function api(path, method, body) {
    var o = { method: method || "GET", credentials: "same-origin", headers: {} };
    if (body) { o.headers["content-type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(API + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "error"); e.status = r.status; throw e; } return j; });
    });
  }
  var TYPE_COLOR = { sigiloso: "#8a7cc9", anfitrion: "#d65f3a", arquitecto: "#6f9fb4", pionero: "#e8a93b", imparable: "#7fb36a", excepcion: "#f3eadc" };
  function avatar(p) { return '<span class="avatar" style="background:' + (TYPE_COLOR[p.type] || "#555") + '">' + esc((p.name || "?").charAt(0).toUpperCase()) + "</span>"; }
  function chip(t) { return '<span class="tag">' + esc(t) + "</span>"; }

  // ---------- estructura ----------
  function shell(inner) {
    var tabs = [["matches", R.nav.matches], ["presentaciones", R.nav.intros], ["perfil", R.nav.perfil]];
    app.innerHTML =
      '<header class="nav"><a class="navlogo" href="./">socio<i>.</i></a><nav class="tabs">' +
      tabs.map(function (t) {
        var badge = t[0] === "presentaciones" && ME.pendingIn ? '<b class="badge">' + ME.pendingIn + "</b>" : "";
        return '<a href="#' + t[0] + '" aria-current="' + (view === t[0]) + '">' + t[1] + badge + "</a>";
      }).join("") + "</nav></header>" +
      '<main class="screen wide fade" id="main">' + inner + "</main>";
  }

  function route() {
    var h = location.hash.slice(1);
    view = ["matches", "presentaciones", "perfil"].indexOf(h) >= 0 ? h : "matches";
    return api("/me").then(function (me) {
      ME = me;
      if (!ME.bio || !ME.lookingFor.length) view = "perfil";
      ({ matches: matches, presentaciones: intros, perfil: perfil })[view]();
    }).catch(function (e) { if (e.status === 401) login(h === "entrar-caducado"); else fail(e); });
  }
  addEventListener("hashchange", route);
  function fail(e) { app.innerHTML = '<main class="screen"><p class="err">' + esc(e.message) + "</p></main>"; }

  // ---------- entrar ----------
  function login(expired) {
    app.innerHTML =
      '<main class="screen fade" style="justify-content:center"><div class="logo">socio<i>.</i></div>' +
      "<h2>" + R.loginTitle + '</h2><p class="sub">' + R.loginBody + "</p>" +
      (expired ? '<p class="err">el enlace ha caducado o ya se usó. pide otro.</p>' : "") +
      '<form id="f" novalidate><label for="e">email</label><input type="email" id="e" autocomplete="email" inputmode="email">' +
      '<p class="err" id="err" role="alert"></p><button class="btn" style="margin-top:14px">' + R.loginCta + "</button></form>" +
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

  // ---------- matches ----------
  function card(p, actions) {
    return '<article class="mcard" data-id="' + esc(p.id) + '">' +
      '<div class="mtop">' + avatar(p) + '<div class="mwho"><b>' + esc(p.name) + "</b>" + (p.demo ? ' <span class="tag demo">' + R.demo + "</span>" : "") +
      "<span>" + esc([p.city, p.industry].filter(Boolean).join(" · ")) + "</span>" +
      '<span class="ttype" style="color:' + (TYPE_COLOR[p.type] || "inherit") + '">' + esc(p.typeName) + "</span></div>" +
      (p.score != null ? '<div class="score"><b>' + p.score + '%</b><span>' + R.compat + "</span></div>" : "") + "</div>" +
      (p.why && p.why.length ? '<ul class="why">' + p.why.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul>" : "") +
      (p.bio ? '<p class="bio">“' + esc(p.bio) + '”</p>' : "") +
      (p.lookingFor.length ? '<div class="tags">' + p.lookingFor.map(chip).join("") + "</div>" : "") +
      (actions || "") + "</article>";
  }
  function matches() {
    shell('<p class="note">cargando…</p>');
    api("/matches").then(function (j) {
      var main = $("#main");
      if (j.needQuiz) { main.innerHTML = "<h2>" + R.matchesTitle + '</h2><p class="sub">' + R.noQuiz + '</p><a class="btn" href="./">' + R.doQuiz + "</a>"; return; }
      main.innerHTML = "<h2>" + R.matchesTitle + '</h2><p class="note">' + R.matchesSub + "</p>" +
        (j.matches.length ? j.matches.map(function (p) { return card(p, '<button class="btn sm ask">' + R.ask + "</button>"); }).join("") : '<div class="card"><p>' + R.matchesEmpty + "</p></div>");
      main.querySelectorAll(".ask").forEach(function (b) {
        b.onclick = function () {
          var el = b.closest(".mcard"), p = j.matches.find(function (x) { return x.id === el.dataset.id; });
          askIntro(p, el);
        };
      });
    }).catch(fail);
  }
  function askIntro(p, el) {
    var m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = '<div style="width:100%"><h2>' + esc(R.askTitle(p.name)) + '</h2><p class="note">' + R.askBody + "</p>" +
      '<textarea id="msg" maxlength="400" rows="4" placeholder="' + esc(R.askPh) + '"></textarea><p class="err" id="merr"></p>' +
      '<div class="bar"><button class="chip" id="mc">' + R.cancel + '</button><button class="btn sm" id="ms">' + R.send + "</button></div></div>";
    document.body.appendChild(m);
    $("#msg", m).focus();
    $("#mc", m).onclick = function () { m.remove(); };
    $("#ms", m).onclick = function () {
      var msg = $("#msg", m).value.trim();
      if (msg.length < 20) return ($("#merr", m).textContent = R.errMsg);
      $("#ms", m).disabled = true;
      api("/intro", "POST", { to: p.id, message: msg }).then(function () {
        m.remove();
        var btn = $(".ask", el); btn.outerHTML = '<p class="sentok">' + R.sent + " ✓</p>";
      }).catch(function (e) { $("#ms", m).disabled = false; $("#merr", m).textContent = e.message === "limit" ? R.limit : e.message; });
    };
  }

  // ---------- presentaciones ----------
  function intros() {
    shell('<p class="note">cargando…</p>');
    api("/intros").then(function (j) {
      function section(title, rows, fn) {
        return "<h3 class='sec'>" + title + "</h3>" + (rows.length ? rows.map(fn).join("") : '<p class="note">' + R.none + "</p>");
      }
      $("#main").innerHTML =
        section(R.incoming, j.incoming, function (r) {
          return card(r.person, '<p class="msg">“' + esc(r.message) + '”</p><div class="bar"><button class="chip dec" data-i="' + esc(r.id) + '">' + R.decline + '</button><button class="btn sm acc" data-i="' + esc(r.id) + '">' + R.accept + "</button></div>");
        }) +
        section(R.connections, j.connections, function (r) {
          var c = r.contact, links = [];
          links.push("<li>email: <b>" + esc(c.email) + '</b> <a href="mailto:' + esc(c.email) + '">escribir</a></li>');
          if (c.whatsapp) links.push("<li>whatsapp: <b>" + esc(c.whatsapp) + '</b> <a href="https://wa.me/' + esc(c.whatsapp.replace(/[^\d]/g, "")) + '">abrir</a></li>');
          if (c.instagram) links.push('<li>instagram: <a href="https://instagram.com/' + esc(c.instagram) + '">@' + esc(c.instagram) + "</a></li>");
          if (c.linkedin) links.push('<li>linkedin: <a href="' + esc(/^https?:\/\//.test(c.linkedin) ? c.linkedin : "https://" + c.linkedin) + '">perfil</a></li>');
          return card(r.person, '<p class="msg">“' + esc(r.message) + '”</p><h3 class="sec">' + R.contact + '</h3><ul class="contact">' + links.join("") + '</ul><button class="link blk" data-p="' + esc(r.person.id) + '">' + R.block + "</button>");
        }) +
        section(R.outgoing, j.outgoing, function (r) {
          return card(r.person, '<p class="msg">“' + esc(r.message) + '”</p><p class="status">' + (r.status === "pending" ? R.pending : R.declined) + "</p>");
        });
      app.querySelectorAll(".acc,.dec").forEach(function (b) {
        b.onclick = function () { b.disabled = true; api("/intro/respond", "POST", { id: b.dataset.i, accept: b.classList.contains("acc") }).then(route).catch(fail); };
      });
      app.querySelectorAll(".blk").forEach(function (b) {
        b.onclick = function () { confirmBox(R.blockConfirm, function () { api("/block", "POST", { id: b.dataset.p }).then(route); }); };
      });
    }).catch(fail);
  }
  function confirmBox(text, yes) {
    var m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = '<div><p class="sub">' + esc(text) + '</p><div class="bar"><button class="chip" id="n">' + R.cancel + '</button><button class="btn sm" id="y">ok</button></div></div>';
    document.body.appendChild(m);
    $("#n", m).onclick = function () { m.remove(); };
    $("#y", m).onclick = function () { m.remove(); yes(); };
  }

  // ---------- perfil ----------
  function perfil() {
    var first = !ME.bio || !ME.lookingFor.length;
    var cities = Object.keys(L.cities).sort(function (a, b) { return a.localeCompare(b, "es"); });
    var tname = ME.type && L.types[ME.type] ? L.types[ME.type].name : null;
    shell(
      "<h2>" + (first ? R.completeTitle : R.nav.perfil) + '</h2><p class="note">' + R.completeBody + "</p>" +
      (tname ? '<p class="note">tu tipo: <b style="color:' + TYPE_COLOR[ME.type] + '">' + esc(tname) + "</b></p>" : '<p class="note">' + R.noQuiz + ' <a href="./">' + R.doQuiz + "</a></p>") +
      '<form id="pf" novalidate>' +
      '<label for="nm">' + L.ui.name + '</label><input type="text" id="nm" maxlength="80" value="' + esc(ME.name) + '">' +
      '<label for="ct">' + L.ui.cityTitle + '</label><select id="ct"><option value=""></option>' + cities.map(function (c) { return "<option" + (c === ME.city ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select>" +
      '<label for="bio">' + R.bio + '</label><textarea id="bio" maxlength="280" rows="3" placeholder="' + esc(R.bioPh) + '">' + esc(ME.bio) + "</textarea>" +
      "<label>" + R.goals + '</label><div class="tags" id="goals">' + L.goals.map(function (g) {
        return '<button type="button" class="chip" data-g="' + g.key + '" aria-pressed="' + (ME.lookingFor.indexOf(g.key) >= 0) + '">' + esc(g.label) + "</button>";
      }).join("") + "</div>" +
      '<h3 class="sec">' + R.contactTitle + "</h3>" +
      '<label for="wa">' + R.whatsapp + '</label><input type="text" id="wa" inputmode="tel" maxlength="30" placeholder="+34 600 000 000" value="' + esc(ME.whatsapp) + '">' +
      '<label for="ig">' + R.instagram + '</label><input type="text" id="ig" maxlength="40" placeholder="@tuusuario" value="' + esc(ME.instagram) + '">' +
      '<label for="li">' + R.linkedin + '</label><input type="text" id="li" maxlength="120" placeholder="linkedin.com/in/…" value="' + esc(ME.linkedin) + '">' +
      '<label class="check"><input type="checkbox" id="vis"' + (ME.visible ? " checked" : "") + '><span>' + R.visible + "</span></label>" +
      '<p class="err" id="perr" role="alert"></p><button class="btn" style="margin-top:12px">' + R.saveProfile + "</button></form>" +
      '<div class="bar" style="margin-top:30px"><button class="link" id="out">' + R.logout + '</button><button class="link" id="del">' + R.del + "</button></div>"
    );
    var goals = ME.lookingFor.slice();
    app.querySelectorAll("[data-g]").forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.g, i = goals.indexOf(k);
        if (i >= 0) goals.splice(i, 1); else if (goals.length < 3) goals.push(k);
        app.querySelectorAll("[data-g]").forEach(function (x) { x.setAttribute("aria-pressed", goals.indexOf(x.dataset.g) >= 0); });
      };
    });
    $("#pf").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = $("#perr"), bio = $("#bio").value.trim();
      if (bio.length < 10) return (err.textContent = R.errBio);
      if (!goals.length) return (err.textContent = R.errGoals);
      api("/me", "POST", { name: $("#nm").value, city: $("#ct").value, bio: bio, lookingFor: goals, whatsapp: $("#wa").value, instagram: $("#ig").value, linkedin: $("#li").value, visible: $("#vis").checked })
        .then(function () { if (!first) return (err.textContent = R.saved); if (location.hash === "#matches") route(); else location.hash = "#matches"; })
        .catch(function (e) { err.textContent = e.message; });
    });
    $("#out").onclick = function () { api("/logout", "POST", {}).then(function () { location.href = "./"; }); };
    $("#del").onclick = function () { confirmBox(R.delConfirm, function () { api("/me", "DELETE").then(function () { location.href = "./"; }); }); };
  }

  route();
})();
