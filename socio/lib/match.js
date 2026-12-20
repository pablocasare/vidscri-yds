/* Cálculo de matches entre miembros. Lee los mismos archivos de locales/
   que usa el quiz, así que tipos, ciudades y sectores están en un solo sitio. */
(function (root) {
"use strict";
// en Node lee locales/*.js; en el navegador (la demo) usa el locale ya cargado;
// en la función de Netlify, los que deja en globalThis netlify/locales-gen.cjs
const LOCALES = {};
if (root.SOCIO_LOCALES) Object.assign(LOCALES, root.SOCIO_LOCALES); // función de Netlify: netlify/build.js los genera
else if (typeof module !== "undefined" && module.exports) {
  const fs = require("fs"), path = require("path"), vm = require("vm");
  const dir = path.join(__dirname, "..", "locales");
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".js")) continue;
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(dir, f), "utf8"), sandbox);
    const L = sandbox.window.SOCIO_LOCALE;
    if (L) LOCALES[L.country] = L;
  }
} else if (root.SOCIO_LOCALE) LOCALES[root.SOCIO_LOCALE.country] = root.SOCIO_LOCALE;
const loc = (pais) => LOCALES[pais] || LOCALES.es;

// índice de la pregunta con esa clave (industry, revenue, years)
function keyIndex(L, key) { return L.questions.findIndex((q) => q.key === key); }

// A partir de las respuestas, datos estructurados del perfil
function profileFromPicks(pais, picks) {
  const L = loc(pais), out = {};
  for (const key of ["industry", "revenue", "years"]) {
    const qi = keyIndex(L, key), p = qi >= 0 ? picks[qi] : null;
    out[key] = Number.isInteger(p) && L.questions[qi].options[p] ? p : null;
  }
  // rasgos de la parte 2
  const sum = {}, max = {}; let any = false;
  picks.forEach((p, qi) => {
    const w = Number.isInteger(p) && L.questions[qi] && L.questions[qi].options[p] && L.questions[qi].options[p][2];
    if (!w) return;
    any = true; sum[w[0]] = (sum[w[0]] || 0) + w[1]; max[w[0]] = (max[w[0]] || 0) + 2;
  });
  out.traits = any ? Object.fromEntries(["mind", "craft", "pace", "social"].map((k) => [k, max[k] ? sum[k] / max[k] : 0])) : null;
  return out;
}

function label(pais, key, idx) {
  const L = loc(pais), qi = keyIndex(L, key);
  return qi >= 0 && idx != null && L.questions[qi].options[idx] ? L.questions[qi].options[idx][1] : "";
}

function km(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* Puntuación de encaje de B para A, sobre 100, con los motivos en texto. */
function score(A, B) {
  const L = loc(A.pais), R = L.red.reasons, T = L.types;
  let s = 0; const why = [];
  const tA = T[A.type], tB = T[B.type];

  if (tA && tB) {
    if (tA.pairs === B.type || tB.pairs === A.type) { s += 28; why.push(R.pair(tA.name, tB.name)); }
    else if (A.type === B.type) { s += 10; why.push(R.sameType(tA.plural)); }
  }

  const cA = L.cities[A.city], cB = L.cities[B.city];
  if (A.city && A.city === B.city) { s += 24; why.push(R.city(B.city)); }
  else if (cA && cB) {
    const d = Math.round(km(cA, cB));
    if (d <= 80) { s += 16; why.push(R.near(B.city, d)); }
    else if (d <= 250) s += 6;
  }

  if (A.industry != null && A.industry === B.industry) {
    const last = L.questions[keyIndex(L, "industry")].options.length - 1; // "otra cosa"
    if (A.industry !== last) { s += 18; why.push(R.industry(label(A.pais, "industry", A.industry))); }
  }

  const noRev = L.questions[keyIndex(L, "revenue")].options.length - 1; // "prefiero no decirlo"
  let stage = 0;
  if (A.revenue != null && B.revenue != null && A.revenue !== noRev && B.revenue !== noRev) {
    const d = Math.abs(A.revenue - B.revenue); stage += d === 0 ? 8 : d === 1 ? 5 : 0;
  }
  if (A.years != null && B.years != null) { const d = Math.abs(A.years - B.years); stage += d === 0 ? 4 : d === 1 ? 2 : 0; }
  s += stage; if (stage >= 8) why.push(R.stage);

  const goals = Object.fromEntries(L.goals.map((g) => [g.key, g]));
  const fits = [];
  for (const g of A.lookingFor || []) {
    if (!goals[g]) continue;
    if (goals[g].match.some((m) => (B.lookingFor || []).includes(m))) fits.push(goals[g].label);
  }
  if (fits.length) { s += Math.min(20, 12 + 4 * (fits.length - 1)); why.push(R.goals(fits.slice(0, 2).join(" y "))); }

  const common = commonInterests(A, B);
  if (common.length) { s += Math.min(12, 4 * common.length); why.push(R.interests(common.slice(0, 3).map((k) => interestLabel(L, k)))); }

  if (A.traits && B.traits && A.traits.craft * B.traits.craft < -0.15) { s += 4; why.push(R.craft); }

  return { score: Math.min(99, Math.round(s)), why, common: common.map((k) => interestLabel(L, k)) };
}

// aficiones: claves válidas, etiquetas y las que comparten dos personas
function interestKeys(L) { return (L.interests || []).flatMap((g) => g.items.map((it) => it[0])); }
function interestLabel(L, k) {
  for (const g of L.interests || []) for (const it of g.items) if (it[0] === k) return it[1];
  return "";
}
function commonInterests(A, B) {
  const b = new Set(B.interests || []);
  return (A.interests || []).filter((k) => b.has(k));
}

// las fotos se guardan como nombre de archivo; la demo las guarda como data URL
function fotoUrl(f) { return /^data:image\//.test(f) ? f : "/foto/" + f; }

function publicView(m) {
  const L = loc(m.pais);
  return {
    id: m.id, name: (m.name || "").split(" ")[0], city: m.city, type: m.type,
    typeName: L.types[m.type] ? L.types[m.type].name : "",
    industry: label(m.pais, "industry", m.industry), years: label(m.pais, "years", m.years),
    bio: m.bio || "", interests: (m.interests || []).map((k) => interestLabel(L, k)).filter(Boolean), lookingFor: (m.lookingFor || []).map((k) => (L.goals.find((g) => g.key === k) || {}).label).filter(Boolean),
    photos: (m.photos || []).map(fotoUrl),
    prompts: (m.prompts || []).filter((p) => L.prompts[p.q] && p.a).map((p) => ({ q: L.prompts[p.q], a: p.a })),
    demo: !!m.demo
  };
}
function contactView(m) {
  return { email: m.email, whatsapp: m.whatsapp || "", instagram: m.instagram || "", linkedin: m.linkedin || "" };
}

const api = { LOCALES, loc, profileFromPicks, score, publicView, contactView, label, fotoUrl, interestKeys };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SocioMatch = api;
})(typeof window !== "undefined" ? window : globalThis);
