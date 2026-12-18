/* Monta la demo sin servidor en una carpeta (por defecto demo/dist):
   node demo/build.js [carpeta]
   Copia las páginas reales y añade lib/match.js + demo/demo.js antes de app.js / red.js,
   así la demo usa exactamente el mismo quiz, la misma red y el mismo cálculo de encaje. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.resolve(process.argv[2] || path.join(__dirname, "dist"));
fs.mkdirSync(path.join(OUT, "locales"), { recursive: true });

const copy = (from, to) => fs.copyFileSync(path.join(ROOT, from), path.join(OUT, to || from));
["styles.css", "art.js", "app.js", "red.js", "locales/es.js", "privacidad.html", "terminos.html"].forEach((f) => copy(f));
copy("lib/match.js", "match.js");
copy("demo/demo.js", "demo.js");

const inject = '<script src="match.js"></script>\n<script src="demo.js"></script>\n<script src="art.js"></script>';
const search = {
  "index.html": "Demo de socio., un quiz para emprendedores en España: diez preguntas, tu tipo de emprendedor y una tarjeta para compartir. Después entras en la red, donde cada día tienes una mesa con seis personas elegidas para ti. Funciona con perfiles de ejemplo.",
  "red.html": "La red de socio.: una mesa redonda diaria con seis emprendedores, tarjetas de visita, invitaciones a un café, una llamada o una comida, y un tarjetero con el contacto por detrás de cada tarjeta. Demo con perfiles de ejemplo."
};
for (const f of ["index.html", "red.html"]) {
  let html = fs.readFileSync(path.join(ROOT, f), "utf8");
  if (!html.includes('<script src="art.js"></script>')) throw new Error(f + ": no encuentro art.js");
  html = html.replace('<script src="art.js"></script>', inject)
    .replace(/<meta name="robots"[^>]*>\n?/, "")
    .replace(/(<title>[^<]*<\/title>)/, `$1\n<meta name="claude:search" content="${search[f]}">`);
  fs.writeFileSync(path.join(OUT, f), html);
}
console.log("demo en " + OUT);
