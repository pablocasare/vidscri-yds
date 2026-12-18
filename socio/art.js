/* socio. — arte en puntos (semitono). Un emblema por tipo.
   Lo usan el quiz (app.js) y la red (red.js). */
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  // una tinta por tipo, como una tarjeta impresa a una sola tinta
  var INKS = { sigiloso: "#34338a", anfitrion: "#e0442a", arquitecto: "#1f5c46", pionero: "#c98400", imparable: "#2346c8", excepcion: "#141414", brand: "#2346c8" };
  var ACCENT = "#e0442a";
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  var GOLD = [0, 0, 0], INK = [0, 0, 0], TERRA = [0, 0, 0];
  function set(arr, c) { arr[0] = c[0]; arr[1] = c[1]; arr[2] = c[2]; }
  // light: tinta del tipo sobre papel · dark: blanco sobre fondo de color
  function setPal(mode, type) {
    if (mode === "dark") { set(INK, [255, 255, 255]); set(GOLD, [255, 255, 255]); set(TERRA, [255, 255, 255]); return; }
    var ink = rgb(INKS[type] || INKS.brand);
    set(INK, ink); set(GOLD, ink); set(TERRA, type === "anfitrion" ? rgb("#1d2a5c") : rgb(ACCENT));
  }
  setPal("light");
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


  function draw(cv, type, opts) {
    opts = opts || {};
    var ctx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    var T = window.SOCIO_LOCALE.types[type]; if (!T) return function () {};
    var fn = EMBLEMS[T.emblem], mode = opts.mode || "light";
    function frame(t) { setPal(mode, type); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); fn(ctx, t); }
    if (reduce || opts.still) { frame(3.4); return function () {}; }
    var t0 = performance.now(), raf = 0, alive = true;
    (function f(now) { if (!alive) return; if (!document.hidden) frame((now - t0) / 1000); raf = requestAnimationFrame(f); })(t0);
    return function () { alive = false; cancelAnimationFrame(raf); };
  }

  window.SocioArt = { W: W, H: H, circ: circ, rect: rect, poly: poly, dot: dot, halftone: halftone, EMBLEMS: EMBLEMS, INKS: INKS, ACCENT: ACCENT,
    GOLD: GOLD, INK: INK, TERRA: TERRA, setPal: setPal, draw: draw, reduce: reduce };
})();
