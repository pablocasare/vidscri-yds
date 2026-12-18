/* Build para Netlify (netlify.toml lo ejecuta: node netlify/build.js).
   1. Copia solo las páginas públicas a dist/ (el código del servidor no se publica).
   2. Genera netlify/locales-gen.cjs con los textos de cada país,
      para que la función los tenga dentro sin leer archivos del disco. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, "locales"), { recursive: true });

const pub = ["index.html", "red.html", "privacidad.html", "terminos.html", "styles.css", "app.js", "art.js", "red.js"];
for (const f of pub) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
const locales = fs.readdirSync(path.join(ROOT, "locales")).filter((f) => f.endsWith(".js"));
for (const f of locales) fs.copyFileSync(path.join(ROOT, "locales", f), path.join(DIST, "locales", f));

const src = {};
for (const f of locales) src[f] = fs.readFileSync(path.join(ROOT, "locales", f), "utf8");
// Netlify convierte cada archivo de netlify/functions en una función, y el nombre solo admite letras,
// números, "-" y "_": nada generado puede ir ahí. Se quita el archivo antiguo si sigue en esa carpeta.
const fnDir = path.join(__dirname, "functions");
fs.rmSync(path.join(fnDir, "locales.gen.cjs"), { force: true });
for (const f of fs.readdirSync(fnDir)) {
  if (!/^[A-Za-z0-9_-]+\.(js|mjs|cjs|ts|mts|cts)$/.test(f)) { console.error("nombre de función no válido para Netlify: netlify/functions/" + f); process.exit(1); }
}
fs.writeFileSync(path.join(__dirname, "locales-gen.cjs"),
  "/* generado por netlify/build.js: no lo edites, edita locales/*.js */\n" +
  '"use strict";\nconst vm = require("vm");\nconst SRC = ' + JSON.stringify(src) + ";\n" +
  "const out = {};\nfor (const k of Object.keys(SRC)) { const box = { window: {} }; vm.runInNewContext(SRC[k], box); const L = box.window.SOCIO_LOCALE; if (L) out[L.country] = L; }\n" +
  "globalThis.SOCIO_LOCALES = out;\nmodule.exports = out;\n");
console.log("dist/ listo (" + pub.length + " archivos + " + locales.length + " países) y netlify/locales-gen.cjs generado");
