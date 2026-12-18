/* socio. — quiz "¿qué tipo de emprendedor eres?"
   Sin dependencias. Todo el texto vive en locales/<pais>.js */
(function () {
  "use strict";
  var L = window.SOCIO_LOCALE, U = L.ui, CFG = window.SOCIO_CONFIG || {};
  var Q = L.questions, TYPES = L.types;
  var PART1 = Q.filter(function (q) { return !q.part; }).length;
  var app = document.getElementById("app");
  var SITE = CFG.siteUrl || location.host;
  var src = new URLSearchParams(location.search).get("src") || "directo";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------- estado ----------------
  var S = load() || { step: "intro", i: 0, picks: [], deep: false, city: "", name: "", email: "", type: null, joined: false };
  var stats = null;           // datos reales del servidor (o null si no hay)
  var anims = [];             // bucles de animación activos

  function save() { try { sessionStorage.setItem("socio", JSON.stringify(S)); } catch (e) {} }
  function load() { try { return JSON.parse(sessionStorage.getItem("socio")); } catch (e) { return null; } }

  // ---------------- utilidades ----------------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(sel) { return app.querySelector(sel); }
  function on(sel, ev, fn) { var el = typeof sel === "string" ? $(sel) : sel; if (el) el.addEventListener(ev, fn); }
  function fmt(n) { return Number(n).toLocaleString(L.lang); }
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
  function buzz() { try { navigator.vibrate && navigator.vibrate(10); } catch (e) {} }

  function track(ev, data) {
    data = Object.assign({ src: src, pais: L.country }, data || {});
    try { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: "socio_" + ev }, data)); } catch (e) {}
    try { if (window.fbq) { if (ev === "lead") fbq("track", "Lead", data); else if (ev === "join") fbq("track", "CompleteRegistration", data); else fbq("trackCustom", "socio_" + ev, data); } } catch (e) {}
    try { if (window.ttq) { if (ev === "lead") ttq.track("SubmitForm", data); else if (ev === "join") ttq.track("CompleteRegistration", data); } } catch (e) {}
    if (CFG.api) { try { navigator.sendBeacon && navigator.sendBeacon(CFG.api + "/event", JSON.stringify({ ev: ev, src: src, pais: L.country })); } catch (e) {} }
  }

  function api(path, body) {
    if (!CFG.api) return Promise.reject(new Error("sin servidor"));
    return fetch(CFG.api + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {})
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "error"); return j; }); });
  }
  function loadStats() {
    return api("/stats?pais=" + L.country).then(function (j) { stats = j; return j; }).catch(function () { stats = null; });
  }

  // ---------------- puntuación ----------------
  function scoreType(picks, deep) {
    var votes = {}, last = {}, typed = 0;
    picks.forEach(function (p, qi) {
      if (p == null || Q[qi].part) return;
      var t = Q[qi].options[p][0];
      if (!t) return;
      typed++; votes[t] = (votes[t] || 0) + 1; last[t] = qi;
    });
    var best = null;
    Object.keys(votes).forEach(function (t) {
      if (!best || votes[t] > votes[best] || (votes[t] === votes[best] && last[t] > last[best])) best = t;
    });
    var tr = traits(picks);
    var top = votes[best] || 0;
    if (top >= 7 || (deep && top >= 6 && tr && tr.pace >= 0.5)) return "excepcion";
    return best || "imparable";
  }
  function traits(picks) {
    var sum = {}, max = {}, any = false;
    picks.forEach(function (p, qi) {
      var w = p != null && Q[qi].options[p] && Q[qi].options[p][2];
      if (!w) return;
      any = true; sum[w[0]] = (sum[w[0]] || 0) + w[1]; max[w[0]] = (max[w[0]] || 0) + 2;
    });
    if (!any) return null;
    var out = {};
    ["mind", "craft", "pace", "social"].forEach(function (k) { out[k] = max[k] ? Math.max(-1, Math.min(1, sum[k] / max[k])) : 0; });
    return out;
  }
  function traitSummary(t) {
    var list = [];
    ["mind", "craft", "pace", "social"].forEach(function (k) { if (Math.abs(t[k]) >= 0.3) list.push(L.traits[k][t[k] > 0 ? 1 : 0]); });
    return list.length ? L.traits.join(list) : L.traits.balanced;
  }
  function answerOf(key) {
    var qi = Q.findIndex(function (q) { return q.key === key; });
    var p = S.picks[qi];
    return qi >= 0 && p != null ? Q[qi].options[p][1] : null;
  }

  // ---------------- arte en puntos (semitono) ----------------
  var W = 320, H = 240;
  function circ(cx, cy, r) { return function (x, y) { return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r; }; }
  function rect(x0, y0, w, h) { return function (x, y) { return x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + h; }; }
  function poly(pts) {
    return function (x, y) {
      var inside = false;
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
  }
  var GOLD = [232, 169, 59], INK = [243, 234, 220], TERRA = [214, 95, 58];
  function dot(ctx, x, y, r, c, a) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; ctx.fill(); }
  function halftone(ctx, shapes, t) {
    for (var y = 3; y < H; y += 5) {
      var off = (Math.round(y / 5) % 2) ? 2.5 : 0;
      for (var x = 3 + off; x < W; x += 5) {
        var hit = null;
        for (var k = 0; k < shapes.length; k++) if (shapes[k].f(x, y)) hit = shapes[k];
        if (!hit) continue;
        var tone = hit.tone * (0.88 + 0.12 * Math.sin(2 * t + 0.15 * x + 0.11 * y));
        dot(ctx, x, y, 0.7 + 1.5 * tone, hit.c || INK, 0.18 + 0.82 * tone);
      }
    }
  }
  function ground(ctx) { for (var x = 14; x < 310; x += 7) dot(ctx, x, 222, 1, INK, 0.2); }
  function stars(ctx, t, n) { for (var i = 0; i < n; i++) dot(ctx, 20 + (i * 53) % 280, 14 + (i * 31) % 80, 1.2, GOLD, 0.25 + 0.3 * Math.sin(1.5 * t + i * 2)); }

  var EMBLEMS = {
    moon: function (ctx, t) {
      var a = circ(150, 112, 70), b = circ(182 + 3 * Math.sin(t * 0.6), 96, 60);
      halftone(ctx, [
        { f: circ(150, 112, 86), tone: 0.1 + 0.04 * Math.sin(t * 1.5) },
        { f: function (x, y) { return a(x, y) && !b(x, y); }, tone: 1, c: GOLD },
        { f: rect(232, 150, 30, 72), tone: 0.45 }, { f: rect(238, 160, 6, 8), tone: 0.95, c: GOLD }
      ], t);
      stars(ctx, t, 9); ground(ctx);
    },
    table: function (ctx, t) {
      var sh = [{ f: function (x, y) { return ((x - 160) * (x - 160)) / (110 * 110) + ((y - 128) * (y - 128)) / (34 * 34) <= 1; }, tone: 0.55 }];
      var n = 8, act = (t * 1.3) % n;
      for (var i = 0; i < n; i++) {
        var ang = i / n * 6.283 + 0.2;
        var px = 160 + 136 * Math.cos(ang), py = 128 + 64 * Math.sin(ang);
        var glow = Math.max(0, 1 - Math.min(Math.abs(i - act), n - Math.abs(i - act)) / 1.5);
        sh.push({ f: circ(px, py, 13 + 4 * glow), tone: 0.45 + 0.55 * glow, c: glow > 0.4 ? GOLD : INK });
      }
      sh.push({ f: circ(160, 128, 9), tone: 1, c: TERRA });
      halftone(ctx, sh, t);
      for (var j = 0; j < 6; j++) dot(ctx, 108 + j * 21, 126 + 3 * Math.sin(t * 2 + j), 2.2, GOLD, 0.7);
      ground(ctx);
    },
    columns: function (ctx, t) {
      var sh = [{ f: poly([[72, 78], [160, 30], [248, 78]]), tone: 0.75 }, { f: rect(68, 78, 184, 10), tone: 0.6 }, { f: rect(60, 206, 200, 12), tone: 0.6 }];
      for (var i = 0; i < 4; i++) {
        var grow = reduce ? 1 : Math.min(1, Math.max(0, ((t * 0.5) % 4) - i * 0.4 + 0.6));
        var h = 116 * grow;
        sh.push({ f: rect(86 + i * 42, 206 - h, 22, h), tone: 0.5 + 0.1 * i });
      }
      sh.push({ f: circ(160, 60, 8), tone: 1, c: GOLD });
      halftone(ctx, sh, t); ground(ctx);
    },
    sun: function (ctx, t) {
      var sh = [
        { f: function (x, y) { var d = Math.hypot(x - 160, y - 190); return y < 190 && d > 74 && d < 140 && Math.cos(10 * (Math.atan2(y - 190, x - 160) + 0.25 * t)) > 0.72; }, tone: 0.7, c: GOLD },
        { f: function (x, y) { return y < 190 && Math.hypot(x - 160, y - 190) < 62 + 2 * Math.sin(t * 2); }, tone: 1, c: GOLD },
        { f: rect(10, 190, 300, 34), tone: 0.32 },
        { f: rect(40, 200, 240, 4), tone: 0.6, c: TERRA }
      ];
      halftone(ctx, sh, t); stars(ctx, t, 5);
    },
    peak: function (ctx, t) {
      var sh = [
        { f: poly([[20, 218], [160, 52], [300, 218]]), tone: 0.35 },
        { f: poly([[160, 52], [214, 218], [116, 218]]), tone: 0.22 },
        { f: poly([[160, 52], [184, 82], [168, 78], [160, 92], [148, 80], [136, 84]]), tone: 0.95 },
        { f: rect(159, 22, 3, 32), tone: 0.8 },
        { f: poly([[162, 22], [190, 28 + 4 * Math.sin(4 * t)], [162, 36]]), tone: 1, c: TERRA }
      ];
      var p = reduce ? 0.7 : (t * 0.12) % 1, cx = 40 + 118 * p, cy = 210 - 150 * p;
      sh.push({ f: circ(cx, cy, 7), tone: 1, c: GOLD });
      halftone(ctx, sh, t); stars(ctx, t, 6); ground(ctx);
    },
    diamond: function (ctx, t) {
      var s = 0.8 + 0.2 * Math.cos(t * 0.8), cx = 160, cy = 118;
      var top = [[cx - 70 * s, cy - 30], [cx - 40 * s, cy - 58], [cx + 40 * s, cy - 58], [cx + 70 * s, cy - 30]];
      var sh = [
        { f: circ(cx, cy, 104), tone: 0.08 },
        { f: function (x, y) { var d = Math.hypot(x - cx, y - cy); return d > 92 && d < 100 && Math.cos(7 * (Math.atan2(y - cy, x - cx) - 0.6 * t)) > 0.3; }, tone: 0.9, c: GOLD },
        { f: poly(top), tone: 0.85, c: GOLD },
        { f: poly([[cx - 70 * s, cy - 30], [cx + 70 * s, cy - 30], [cx, cy + 74]]), tone: 1, c: GOLD },
        { f: poly([[cx - 14 * s, cy - 30], [cx + 14 * s, cy - 30], [cx, cy + 74]]), tone: 0.45 }
      ];
      halftone(ctx, sh, t); stars(ctx, t, 12);
    }
  };

  function artCanvas(type, cls) {
    return '<canvas class="' + (cls || "art") + '" data-art="' + esc(type) + '" width="640" height="480" aria-hidden="true"></canvas>';
  }
  function startArt() {
    app.querySelectorAll("canvas[data-art]").forEach(function (cv) {
      var ctx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * dpr; cv.height = H * dpr;
      var draw = EMBLEMS[TYPES[cv.dataset.art].emblem];
      loop(function (t) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); draw(ctx, t); });
    });
  }
  function loop(fn) {
    if (reduce) { fn(3.4); return; }
    var t0 = performance.now(), id = { raf: 0 };
    (function f(now) { if (!document.hidden) fn((now - t0) / 1000); id.raf = requestAnimationFrame(f); })(t0);
    anims.push(id);
  }
  function stopAll() { anims.forEach(function (a) { cancelAnimationFrame(a.raf); }); anims = []; }

  // ---------------- mapa de puntos ----------------
  function drawMap(cv, opts) {
    var M = L.map, ctx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var CW = 400, CH = 320; cv.width = CW * dpr; cv.height = CH * dpr;
    var b = M.bounds, k = Math.cos(40 * Math.PI / 180);
    var sx = (CW - 30) / ((b[2] - b[0]) * k), sy = (CH - 30) / (b[3] - b[1]), sc = Math.min(sx, sy);
    var ox = (CW - (b[2] - b[0]) * k * sc) / 2, oy = (CH - (b[3] - b[1]) * sc) / 2;
    function P(lon, lat) { return [ox + (lon - b[0]) * k * sc, oy + (b[3] - lat) * sc]; }
    var ins = M.inset, iw = 110, ih = 54, ix = 8, iy = CH - ih - 6;
    var ik = Math.cos(28.5 * Math.PI / 180), isc = Math.min((iw - 8) / ((ins.bounds[2] - ins.bounds[0]) * ik), (ih - 8) / (ins.bounds[3] - ins.bounds[1]));
    function PI_(lon, lat) { return [ix + 4 + (lon - ins.bounds[0]) * ik * isc, iy + 4 + (ins.bounds[3] - lat) * isc]; }
    var main = poly(M.mainland.map(function (p) { return P(p[0], p[1]); }));
    function ell(list, proj, s, kk) { return list.map(function (e) { var c = proj(e[0], e[1]); return { x: c[0], y: c[1], rx: e[2] * kk * s, ry: e[3] * s }; }); }
    var isl = ell(M.islands, P, sc, k), cis = ell(ins.islands, PI_, isc, ik);
    function inE(list, x, y) { return list.some(function (e) { return ((x - e.x) * (x - e.x)) / (e.rx * e.rx) + ((y - e.y) * (y - e.y)) / (e.ry * e.ry) <= 1; }); }
    var land = [];
    for (var y = 2; y < CH; y += 6) for (var x = 2 + ((y / 6) % 2 ? 3 : 0); x < CW; x += 6) {
      if (main(x, y) || inE(isl, x, y) || inE(cis, x, y)) land.push([x, y]);
    }
    var counts = (opts.counts || {}), cities = L.cities;
    var pts = Object.keys(cities).map(function (name) {
      var c = cities[name], can = c[1] < 30;
      var p = can ? PI_(c[0], c[1]) : P(c[0], c[1]);
      return { name: name, x: p[0], y: p[1], n: counts[name] || 0 };
    });
    var me = opts.me && cities[opts.me] ? pts.find(function (p) { return p.name === opts.me; }) : null;
    loop(function (t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, CW, CH);
      ctx.strokeStyle = "rgba(243,234,220,.15)"; ctx.lineWidth = 1; ctx.strokeRect(ix + 0.5, iy + 0.5, iw, ih);
      land.forEach(function (p) { dot(ctx, p[0], p[1], 1.5, INK, 0.2 + 0.05 * Math.sin(t + p[0] * 0.05)); });
      pts.forEach(function (p, i) {
        var big = p.n > 0, r = big ? 3 + Math.min(6, Math.sqrt(p.n)) : 1.8;
        var pulse = (Math.sin(t * 2 + i) + 1) / 2;
        if (big) { var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3); g.addColorStop(0, "rgba(232,169,59,.55)"); g.addColorStop(1, "rgba(232,169,59,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, 7); ctx.fill(); }
        dot(ctx, p.x, p.y, r, GOLD, big ? 0.95 : 0.35 + 0.35 * pulse);
      });
      if (me) {
        var ph = (t % 1.6) / 1.6;
        ctx.beginPath(); ctx.arc(me.x, me.y, 5 + 16 * ph, 0, 7); ctx.strokeStyle = "rgba(214,95,58," + (1 - ph) + ")"; ctx.lineWidth = 2; ctx.stroke();
        dot(ctx, me.x, me.y, 5, TERRA, 1);
      }
    });
  }

  // fondo: polvo dorado que flota
  (function bg() {
    var cv = document.getElementById("bg"), ctx = cv.getContext("2d"), parts = [];
    function size() { cv.width = innerWidth / 3; cv.height = innerHeight / 3; }
    size(); addEventListener("resize", size);
    for (var i = 0; i < 40; i++) parts.push([Math.random(), Math.random(), 0.2 + Math.random() * 0.8, Math.random() * 6]);
    function f(now) {
      var t = now / 1000; ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach(function (p) {
        var x = ((p[0] + t * 0.004 * p[2]) % 1) * cv.width, y = ((p[1] - t * 0.006 * p[2] + 10) % 1) * cv.height;
        dot(ctx, x, y, 0.6 * p[2], GOLD, 0.2 + 0.25 * Math.sin(t + p[3]));
      });
      if (!reduce) requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  })();

  // ---------------- navegación ----------------
  function go(step, i, replace) {
    S.step = step; if (i != null) S.i = i; save();
    var st = { s: S.step, i: S.i };
    try { replace ? history.replaceState(st, "") : history.pushState(st, ""); } catch (e) {}
    render();
  }
  addEventListener("popstate", function (e) {
    var st = e.state; if (!st) return;
    if (S.type && ["quiz", "bridge", "city", "email"].indexOf(st.s) >= 0) { history.pushState({ s: "result", i: 0 }, ""); S.step = "result"; render(); return; }
    S.step = st.s; S.i = st.i || 0; save(); render();
  });

  function render() {
    stopAll();
    window.scrollTo(0, 0);
    (SCREENS[S.step] || SCREENS.intro)();
    startArt();
  }

  function foot() {
    return '<p class="foot"><a href="privacidad.html">' + U.privacy + '</a> · <a href="terminos.html">' + U.terms + "</a></p>";
  }

  // ---------------- pantallas ----------------
  var SCREENS = {
    intro: function () {
      var total = stats && stats.members, cities = stats && stats.cityCount;
      var started = stats && stats.started;
      app.innerHTML =
        '<main class="screen center fade">' +
        '<p class="eyebrow">' + U.eyebrow + "</p>" +
        '<div class="logo">socio<i>.</i></div>' +
        '<p class="tagline">' + U.tagline + "</p>" +
        '<canvas class="map" id="map" aria-label="mapa de miembros"></canvas>' +
        (total >= 25 ? '<p class="stat">' + U.members(fmt(total), fmt(cities)) + "</p>" : "") +
        (started >= 20 ? '<p class="pill"><span class="dot"></span><b>' + fmt(started) + "</b> " + U.started + "</p>" : "") +
        '<p class="lead">' + U.title + "</p>" +
        '<p class="sub">' + U.sub + "</p>" +
        '<p class="note">' + U.why + "</p>" +
        '<div style="width:100%;margin-top:18px"><button class="btn" id="go">' + U.start + "</button></div>" +
        '<p class="note">' + U.signin + ' <a href="' + esc(CFG.signinUrl || "#") + '">' + U.signinLink + "</a></p>" +
        foot() + "</main>";
      drawMap($("#map"), { counts: stats && stats.cities });
      on("#go", "click", function () { S.picks = []; S.deep = false; S.type = null; track("start"); go("quiz", 0); });
    },

    quiz: function () {
      var i = S.i, q = Q[i], part2 = !!q.part;
      var from = part2 ? PART1 : 0, to = part2 ? Q.length : PART1;
      var lastQ = S.deep ? i === Q.length - 1 : i === PART1 - 1;
      var pick = S.picks[i];
      app.innerHTML =
        '<main class="screen fade">' +
        '<div class="qhead"><span>' + (part2 ? U.deep + " · " : "") + U.question + " " + (i - from + 1) + " " + U.of + " " + (to - from) + "</span><span>socio.</span></div>" +
        '<div class="prog"><i style="width:' + ((i - from + 1) / (to - from) * 100) + '%"></i></div>' +
        '<h2 class="q">' + esc(q.q) + "</h2>" +
        '<p class="note">' + (q.key ? U.pickAny : U.pickOne) + "</p>" +
        '<div class="opts">' + q.options.map(function (o, k) {
          return '<button class="opt" data-k="' + k + '" aria-pressed="' + (pick === k) + '">' + esc(o[1]) + "</button>";
        }).join("") + "</div>" +
        '<div class="bar">' + (i > 0 ? '<button class="chip" id="back">' + U.back + "</button>" : "<span></span>") +
        '<button class="btn sm" id="next"' + (pick == null ? " disabled" : "") + ">" + (lastQ ? U.finish : U.next) + "</button></div>" +
        (i === 0 ? '<p style="text-align:center"><button class="link" id="why">' + U.whyLink + "</button></p>" : "") +
        "</main>";
      function advance() {
        track("q" + (i + 1));
        if (i === PART1 - 1 && !S.deep) return go("bridge");
        if (lastQ) return go("city");
        go("quiz", i + 1);
      }
      app.querySelectorAll(".opt").forEach(function (b) {
        b.addEventListener("click", function () {
          buzz();
          S.picks[i] = +b.dataset.k; save();
          app.querySelectorAll(".opt").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
          $("#next").disabled = false;
          setTimeout(advance, 260);
        });
      });
      on("#next", "click", advance);
      on("#back", "click", function () { history.back(); });
      on("#why", "click", function () {
        var m = document.createElement("div");
        m.className = "modal";
        m.innerHTML = "<div><h2>" + U.whyTitle + '</h2><p class="sub">' + U.whyBody + '</p><button class="btn" id="ok">' + U.whyOk + '</button><p style="text-align:center;margin:10px 0 0"><button class="link" id="sk">' + U.whySkip + "</button></p></div>";
        document.body.appendChild(m);
        m.querySelector("#ok").onclick = function () { m.remove(); };
        m.querySelector("#sk").onclick = function () { m.remove(); track("skip_quiz"); go("skip"); };
      });
    },

    bridge: function () {
      app.innerHTML =
        '<main class="screen fade" style="justify-content:center">' +
        '<p class="eyebrow">' + U.bridgeEyebrow + "</p>" +
        "<h2>" + U.bridgeTitle + "</h2>" +
        '<p class="sub">' + U.bridgeBody + "</p>" +
        '<div style="display:grid;gap:10px;margin-top:22px"><button class="btn" id="yes">' + U.bridgeYes + "</button>" +
        '<button class="link" id="no">' + U.bridgeNo + "</button></div></main>";
      on("#yes", "click", function () { S.deep = true; track("deep_yes"); go("quiz", PART1); });
      on("#no", "click", function () { S.deep = false; S.picks = S.picks.slice(0, PART1); track("deep_no"); go("city"); });
    },

    city: function () {
      app.innerHTML =
        '<main class="screen fade">' +
        '<p class="eyebrow">' + U.cityEyebrow + "</p>" +
        "<h2>" + U.cityTitle + "</h2>" +
        '<p class="sub">' + U.cityBody + "</p>" +
        '<canvas class="map" id="map"></canvas>' +
        '<div id="picker"></div>' +
        '<div class="bar"><button class="chip" id="back">' + U.back + '</button><button class="btn sm" id="next">' + U.next + "</button></div>" +
        '<p style="text-align:center"><button class="link" id="none">' + U.citySkip + "</button></p></main>";
      cityPicker($("#picker"), S.city, function (c) { S.city = c; save(); drawMapAgain(); $("#next").disabled = !c; });
      function drawMapAgain() { stopAll(); drawMap($("#map"), { counts: stats && stats.cities, me: S.city }); }
      drawMapAgain();
      $("#next").disabled = !S.city;
      on("#next", "click", function () { track("city"); go("email"); });
      on("#none", "click", function () { S.city = ""; save(); go("email"); });
      on("#back", "click", function () { history.back(); });
    },

    email: function () {
      app.innerHTML =
        '<main class="screen fade">' +
        "<h2>" + U.emailTitle + "</h2>" +
        '<p class="sub">' + U.emailSub + "</p>" +
        '<form id="f" novalidate>' +
        '<label for="n">' + U.name + '</label><input type="text" id="n" maxlength="80" autocomplete="given-name" value="' + esc(S.name) + '">' +
        '<label for="e">' + U.email + '</label><input type="email" id="e" maxlength="254" autocomplete="email" inputmode="email" value="' + esc(S.email) + '">' +
        '<input class="hp" id="w" tabindex="-1" autocomplete="off" aria-hidden="true" name="website">' +
        '<label class="check"><input type="checkbox" id="c"><span class="note" style="margin:0">' + U.consent + ' <a href="privacidad.html">' + U.privacy + "</a></span></label>" +
        '<p class="err" id="err" role="alert"></p>' +
        '<div class="bar"><button type="button" class="chip" id="back">' + U.back + '</button><button class="btn sm" id="go">' + U.show + "</button></div>" +
        "</form></main>";
      on("#back", "click", function () { history.back(); });
      on("#f", "submit", function (ev) {
        ev.preventDefault();
        var name = $("#n").value.trim(), email = $("#e").value.trim(), err = $("#err");
        if (name.length < 1) return (err.textContent = U.errName);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return (err.textContent = U.errEmail);
        if (!$("#c").checked) return (err.textContent = U.errConsent);
        S.name = name; S.email = email;
        S.type = scoreType(S.picks, S.deep);
        save();
        var btn = $("#go"); btn.disabled = true; btn.textContent = U.wait;
        var lead = {
          name: name, email: email, consent: true, website: $("#w").value, city: S.city, src: src, pais: L.country,
          type: S.type, picks: S.picks, deep: S.deep,
          industry: answerOf("industry"), revenue: answerOf("revenue"), years: answerOf("years")
        };
        api("/lead", lead).then(function (j) { if (j.stats) stats = j.stats; })
          .catch(function () { try { var a = JSON.parse(localStorage.getItem("socio_leads") || "[]"); a.push(lead); localStorage.setItem("socio_leads", JSON.stringify(a)); } catch (e) {} })
          .then(function () { track("lead", { type: S.type }); go("story", 0); });
      });
    },

    skip: function () {
      app.innerHTML =
        '<main class="screen fade">' +
        "<h2>" + U.skipTitle + "</h2>" +
        '<p class="sub">' + U.skipBody + "</p>" +
        '<form id="f" novalidate>' +
        '<label for="n">' + U.name + '</label><input type="text" id="n" maxlength="80" autocomplete="given-name">' +
        '<label for="e">' + U.email + '</label><input type="email" id="e" maxlength="254" autocomplete="email">' +
        "<label>" + U.cityTitle + '</label><div id="picker"></div>' +
        '<label class="check"><input type="checkbox" id="c"><span class="note" style="margin:0">' + U.consent + "</span></label>" +
        '<p class="err" id="err" role="alert"></p>' +
        '<div class="bar"><button type="button" class="chip" id="back">' + U.back + '</button><button class="btn sm" id="go">' + U.skipCta + "</button></div>" +
        "</form></main>";
      cityPicker($("#picker"), S.city, function (c) { S.city = c; save(); });
      on("#back", "click", function () { go("quiz", 0); });
      on("#f", "submit", function (ev) {
        ev.preventDefault();
        var name = $("#n").value.trim(), email = $("#e").value.trim(), err = $("#err");
        if (!name) return (err.textContent = U.errName);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return (err.textContent = U.errEmail);
        if (!$("#c").checked) return (err.textContent = U.errConsent);
        var lead = { name: name, email: email, consent: true, city: S.city, src: src, pais: L.country, type: null, skipped: true };
        api("/lead", lead).catch(function () {}).then(function () {
          track("lead", { skipped: true });
          if (CFG.joinUrl) return void (location.href = joinLink());
          joinNetwork(email, app.querySelector("main"));
        });
      });
    },

    story: function () {
      var T = TYPES[S.type], pair = TYPES[T.pairs];
      var slides = ["type"];
      if (S.city) slides.push("city");
      slides.push("like", "end");
      var idx = Math.min(S.i || 0, slides.length - 1), timer = null;
      var cityN = (stats && stats.cities && stats.cities[S.city]) || 0;
      var typeN = stats && stats.types ? stats.types[S.type] || 0 : 0;
      var total = stats ? stats.completed || 0 : 0;
      var pct = total >= 50 && !T.rare ? Math.round(typeN / total * 100) : null;

      function slide(s) {
        if (s === "type") return '<section class="st-scr"><div class="eyebrow up d1">' + U.storyType + '</div><div class="st-big up d2">' + esc(T.name) + '.</div><div class="st-mid up d3">' + esc(T.tag) + '</div><div class="st-art up d4">' + artCanvas(S.type, "") + "</div></section>";
        if (s === "city") return '<section class="st-scr"><div class="eyebrow up d1">' + U.storyCity + '</div><div class="st-big up d2" style="font-size:' + (S.city.length > 11 ? 42 : 54) + 'px">' + esc(S.city.toLowerCase()) + ".</div>" +
          (cityN >= 3 ? '<div class="st-num up d3" data-count="' + cityN + '">0</div><div class="st-mid up d4">' + U.storyCityMany(esc(S.city)) + "</div>" : '<div class="st-mid up d3">' + U.storyCityFew(esc(S.city)) + "</div>") +
          '<div class="st-art up d4"><canvas class="map" id="smap"></canvas></div></section>';
        if (s === "like") {
          if (pct != null) return '<section class="st-scr"><div class="eyebrow up d1">' + U.storyLike + '</div><div class="st-num up d2"><span data-count="' + pct + '">0</span>%</div><div class="st-big up d3" style="font-size:32px;letter-spacing:-1px">' + U.storyLikePct(fmt(total), esc(T.plural)) + '</div><div class="st-mid up d4">' + U.storyPair(esc(pair.name)) + "</div></section>";
          return '<section class="st-scr"><div class="eyebrow up d1">' + U.storyLike + '</div><div class="st-big up d2" style="font-size:40px">' + U.storyPair(esc(pair.name)) + '</div><div class="st-mid up d3">' + esc(T.pairsWhy) + '</div><div class="st-art up d4">' + artCanvas(T.pairs, "") + "</div></section>";
        }
        return '<section class="st-scr"><div class="eyebrow up d1">' + U.storyEndEyebrow + '</div><div class="st-big up d2" style="font-size:50px">' + U.storyEnd + '</div><div class="st-mid up d3">' + U.storyEndBody + '</div><div class="st-cta up d4"><button class="btn" id="see">' + U.storySee + '</button><button class="btn ghost" id="share">' + U.storyShare + "</button></div></section>";
      }
      function show() {
        stopAll(); clearTimeout(timer);
        S.i = idx; save();
        app.innerHTML = '<div class="st" role="region" aria-label="tu resultado">' +
          '<div class="st-bars">' + slides.map(function (_, k) { return '<i class="' + (k < idx || (k === idx && slides[k] === "end") ? "done" : k === idx ? "on" : "") + '"><b></b></i>'; }).join("") + "</div>" +
          '<div class="st-brand">socio.</div><button class="st-skip" id="sk">' + U.skip + "</button>" +
          '<div class="st-tap l" id="tl"></div><div class="st-tap r" id="tr"></div>' + slide(slides[idx]) + "</div>";
        startArt();
        if (slides[idx] === "city") drawMap($("#smap"), { counts: stats && stats.cities, me: S.city });
        app.querySelectorAll("[data-count]").forEach(countUp);
        on("#sk", "click", done);
        on("#tl", "click", function () { if (idx > 0) { idx--; show(); } });
        on("#tr", "click", next);
        on("#see", "click", done);
        on("#share", "click", shareCard);
        if (slides[idx] !== "end" && !reduce) timer = setTimeout(next, 5500);
      }
      function next() { if (idx < slides.length - 1) { idx++; show(); } }
      function done() { clearTimeout(timer); track("complete", { type: S.type }); go("result", 0, true); }
      show();
    },

    result: function () {
      var T = TYPES[S.type];
      if (!T) return go("intro", 0, true);
      var pair = TYPES[T.pairs], tr = S.deep ? traits(S.picks) : null;
      var meters = tr ? [["mind", "instinto", "datos"], ["craft", "ideas", "sistemas"], ["pace", "constante", "valiente"], ["social", "profundidad", "gente"]].map(function (m) {
        return '<div class="meter"><div class="row"><span>' + m[1] + "</span><span>" + m[2] + '</span></div><div class="track"><span class="knob" style="left:' + ((tr[m[0]] + 1) / 2 * 100) + '%"></span></div></div>';
      }).join("") : "";
      app.innerHTML =
        '<main class="screen fade">' +
        '<section class="hero"><p class="eyebrow">' + U.resultEyebrow + "</p>" + artCanvas(S.type) +
        (CFG.handle ? '<p class="small">@' + esc(CFG.handle) + "</p>" : "") +
        '<h1 class="tname">' + esc(T.name) + '.</h1><p class="ttag">' + esc(T.tag) + '</p><p class="sub">' + esc(T.glaze) + "</p></section>" +
        '<div class="card"><h3>' + U.storyTitle + "</h3><p>" + esc(T.story) + "</p></div>" +
        '<div class="card"><h3>' + U.needsTitle + "</h3><ul>" + T.needs.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + '</ul><p class="close">' + esc(T.close) + "</p></div>" +
        '<div class="card"><h3>' + U.blindTitle + "</h3><p>" + esc(T.blind) + "</p></div>" +
        (tr ? '<div class="card"><h3>' + U.mindTitle + "</h3><p>" + esc(traitSummary(tr)) + "</p>" + meters + "</div>" : "") +
        '<div class="card"><h3>' + U.pairTitle + '</h3><div class="pair">' + artCanvas(T.pairs, "") + "<div><b>" + esc(pair.name) + "</b><p>" + esc(T.pairsWhy) + "</p></div></div></div>" +
        '<button class="btn ghost" id="share" style="margin-top:8px">' + U.share + "</button>" +
        '<p style="text-align:center"><button class="link" id="again">' + U.retake + "</button></p>" +
        foot() +
        '<div class="sticky" id="ctaWrap">' + (S.joined ? '<p class="note" style="text-align:center">' + U.ctaSent + "</p>" : '<button class="btn" id="join">' + U.cta + "</button>") + "</div>" +
        "</main>";
      on("#share", "click", shareCard);
      on("#again", "click", function () { S = { step: "intro", i: 0, picks: [], deep: false, city: S.city, name: S.name, email: S.email, type: null, joined: false }; go("intro", 0); });
      on("#join", "click", function () {
        track("join", { type: S.type });
        if (CFG.joinUrl) { api("/join", { email: S.email, pais: L.country, joined: true }).catch(function () {}); location.href = joinLink(); return; }
        $("#join").disabled = true; $("#join").textContent = U.wait;
        joinNetwork(S.email, $("#ctaWrap"));
      });
    }
  };

  // manda el enlace para entrar en la red (/red.html)
  function joinNetwork(email, box) {
    api("/join", { email: email, pais: L.country, joined: true }).then(function (j) {
      S.joined = true; save();
      box.innerHTML = '<p class="note" style="text-align:center">' + U.ctaSent + "</p>" +
        (j.devLink ? '<p class="note" style="text-align:center"><a href="' + esc(j.devLink) + '">' + U.ctaDev + "</a></p>" : "");
    }).catch(function (e) {
      box.innerHTML = '<p class="err" style="text-align:center">' + esc(e.message === "sin servidor" ? U.errServer : e.message) + "</p>";
    });
  }

  function joinLink() {
    var u = new URL(CFG.joinUrl, location.href);
    if (S.email) u.searchParams.set("email", S.email);
    if (S.name) u.searchParams.set("nombre", S.name);
    if (S.type) u.searchParams.set("tipo", S.type);
    if (S.city) u.searchParams.set("ciudad", S.city);
    u.searchParams.set("src", src);
    return u.toString();
  }

  function countUp(el) {
    var target = +el.dataset.count, cur = 0;
    if (reduce) { el.textContent = target; return; }
    var iv = setInterval(function () { cur += Math.max(1, Math.ceil((target - cur) / 6)); if (cur >= target) { cur = target; clearInterval(iv); } el.textContent = cur; }, 45);
  }

  // ---------------- buscador de ciudad ----------------
  function cityPicker(root, value, onChange) {
    var names = Object.keys(L.cities);
    function search(q) {
      var n = norm(q); if (!n) return [];
      var starts = names.filter(function (c) { return norm(c).indexOf(n) === 0; });
      var al = Object.keys(L.aliases).filter(function (a) { return a.indexOf(n) === 0; }).map(function (a) { return L.aliases[a]; });
      var has = names.filter(function (c) { return norm(c).indexOf(n) > 0; });
      return Array.from(new Set(starts.concat(al, has))).slice(0, 7);
    }
    function paint(val) {
      if (val) {
        root.innerHTML = '<div style="display:flex;gap:10px;align-items:center;margin-top:6px"><span class="chip" aria-pressed="true">' + esc(val) + '</span><button type="button" class="chip" id="chg">' + U.cityChange + "</button></div>";
        root.querySelector("#chg").onclick = function () { onChange(""); paint(""); root.querySelector("input").focus(); };
        return;
      }
      root.innerHTML = '<input type="text" placeholder="' + esc(U.cityPlaceholder) + '" aria-label="' + esc(U.cityTitle) + '" autocomplete="off"><div id="res"></div>';
      var inp = root.querySelector("input"), res = root.querySelector("#res");
      inp.oninput = function () {
        var r = search(inp.value);
        if (!inp.value.trim()) { res.innerHTML = ""; return; }
        res.innerHTML = '<div class="list" role="listbox">' + (r.length ? r.map(function (c) { return '<button type="button" role="option" data-c="' + esc(c) + '">' + esc(c) + "</button>"; }).join("") : '<p class="note" style="margin:0;padding:12px 16px">' + U.cityNone + "</p>") + "</div>";
        res.querySelectorAll("[data-c]").forEach(function (b) { b.onclick = function () { onChange(b.dataset.c); paint(b.dataset.c); }; });
      };
    }
    paint(value);
  }

  // ---------------- tarjeta para stories (1080x1920) ----------------
  function makeCard() {
    var T = TYPES[S.type], cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
    var c = cv.getContext("2d");
    var g = c.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, "#1d1210"); g.addColorStop(1, "#0d0908"); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
    var r = c.createRadialGradient(540, 760, 40, 540, 760, 720); r.addColorStop(0, "rgba(214,95,58,.28)"); r.addColorStop(1, "rgba(214,95,58,0)"); c.fillStyle = r; c.fillRect(0, 0, 1080, 1920);
    c.textAlign = "center";
    c.fillStyle = "#f3eadc"; c.font = "800 84px Fraunces, Georgia, serif"; c.fillText("socio.", 540, 170);
    c.fillStyle = "#e8a93b"; c.font = "800 34px Manrope, system-ui, sans-serif"; c.fillText(U.cardEyebrow, 540, 260);
    var art = document.createElement("canvas"); art.width = W * 3; art.height = H * 3;
    var ac = art.getContext("2d"); ac.setTransform(3, 0, 0, 3, 0, 0); EMBLEMS[T.emblem](ac, 3.4);
    c.drawImage(art, 60, 320, 960, 720);
    function wrap(text, size, y, color, weight, font, lh) {
      c.fillStyle = color; c.font = weight + " " + size + "px " + font;
      var words = text.split(" "), line = "", lines = [];
      words.forEach(function (w) { var t = line ? line + " " + w : w; if (c.measureText(t).width > 900 && line) { lines.push(line); line = w; } else line = t; });
      lines.push(line);
      lines.forEach(function (l, i) { c.fillText(l, 540, y + i * size * (lh || 1.3)); });
      return y + lines.length * size * (lh || 1.3);
    }
    var y = wrap(T.name + ".", 128, 1210, "#f3eadc", "800", "Fraunces, Georgia, serif", 1.05);
    y = wrap(T.tag, 48, y + 30, "#e3d7c5", "italic 600", "Fraunces, Georgia, serif");
    wrap(T.glaze, 36, y + 34, "rgba(227,215,197,.75)", "400", "Manrope, system-ui, sans-serif", 1.4);
    if (CFG.handle) { c.fillStyle = "rgba(243,234,220,.55)"; c.font = "600 34px Manrope, sans-serif"; c.fillText("@" + CFG.handle, 540, 1090); }
    c.fillStyle = "rgba(243,234,220,.55)"; c.font = "600 34px Manrope, sans-serif"; c.fillText(U.cardFind + " " + SITE, 540, 1840);
    return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error("png")); }, "image/png"); });
  }
  function shareCard() {
    track("share", { type: S.type });
    makeCard().then(function (blob) {
      var file = new File([blob], "socio-" + S.type + ".png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: U.shareText + " " + SITE });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    }).catch(function () {});
  }

  // ---------------- aviso navegador de instagram/tiktok ----------------
  (function inApp() {
    try {
      var ua = navigator.userAgent || "";
      if (!/Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Bytedance|Snapchat/i.test(ua)) return;
      if (sessionStorage.getItem("socio_iab")) return;
      var ios = /iPhone|iPad|iPod/i.test(ua), box = document.getElementById("iab");
      box.className = "iab";
      box.innerHTML = '<div style="flex:1"><b>' + U.inApp + "</b>" + U.inAppHow(ios) + '</div><span class="arrow">↗</span><button aria-label="cerrar">×</button>';
      box.querySelector("button").onclick = function () { sessionStorage.setItem("socio_iab", "1"); box.remove(); };
    } catch (e) {}
  })();

  // ---------------- arranque ----------------
  if (S.step === "story") S.step = "result";
  if (["quiz", "bridge", "city", "email"].indexOf(S.step) >= 0 && !S.picks.length) S.step = "intro";
  try { history.replaceState({ s: S.step, i: S.i }, ""); } catch (e) {}
  render();
  loadStats().then(function () { if (S.step === "intro" && stats) render(); });
})();
