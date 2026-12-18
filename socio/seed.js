/* Crea miembros de EJEMPLO para probar la red en local.
   node seed.js            → añade 40 miembros de ejemplo
   node seed.js --borrar   → elimina todos los miembros de ejemplo
   Solo se ven arrancando el servidor con DEMO=1, y llevan la etiqueta "ejemplo".
   No los uses en producción como si fueran miembros reales. */
"use strict";
const store = require("./lib/db");
const M = require("./lib/match");
const L = M.loc("es");
const D = store.db;

function wipe() {
  for (const m of Object.values(D.members)) if (m.demo) { delete D.byEmail[m.email]; delete D.members[m.id]; }
  for (const [k, i] of Object.entries(D.intros)) if (!D.members[i.from] || !D.members[i.to]) delete D.intros[k];
}
wipe();
if (process.argv.includes("--borrar")) { store.flush(); console.log("miembros de ejemplo borrados"); process.exit(0); }

const names = ["Lucía", "Javier", "Marta", "Álvaro", "Carmen", "Diego", "Paula", "Sergio", "Elena", "Pablo", "Nerea", "Hugo", "Irene", "Marcos", "Alba", "Raúl", "Claudia", "Iker", "Sara", "Adrián"];
const cities = ["Madrid", "Madrid", "Madrid", "Barcelona", "Barcelona", "Valencia", "Málaga", "Marbella", "Sevilla", "Bilbao", "Palma", "Alicante", "Zaragoza", "Las Palmas de Gran Canaria", "San Sebastián"];
const bios = [
  "tengo una tienda de cosmética en shopify y quiero abrir mercado en latam",
  "agencia de vídeo para marcas de moda. buscando alguien técnico para montar un saas",
  "invierto en pisos para alquiler de media estancia y quiero escalar con socios",
  "desarrollo una app de reservas para pádel. ya tenemos 40 clubes",
  "consultoría de automatización con ia para despachos de abogados",
  "creador de contenido de finanzas personales, 120k en instagram",
  "dos restaurantes en el centro y preparando el tercero",
  "trading de opciones a tiempo completo desde hace 5 años",
  "agencia de captación de clientes para clínicas dentales",
  "saliendo de una consultora para lanzar mi primer producto"
];
const types = Object.keys(L.types).filter((t) => t !== "excepcion");
const goals = L.goals.map((g) => g.key);
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const pick = (n) => Math.floor(Math.random() * n);

for (let i = 0; i < 40; i++) {
  const id = store.id(8), email = `ejemplo${i}@example.invalid`;
  const g = new Set(); while (g.size < 1 + pick(3)) g.add(rnd(goals));
  D.members[id] = {
    id, email, demo: true, verified: true, visible: true, createdAt: store.now(), pais: "es",
    name: rnd(names), city: rnd(cities), type: i === 0 ? "excepcion" : rnd(types),
    industry: pick(9), revenue: pick(6), years: pick(4), traits: { mind: Math.random() * 2 - 1, craft: Math.random() * 2 - 1, pace: Math.random() * 2 - 1, social: Math.random() * 2 - 1 },
    bio: rnd(bios), lookingFor: [...g], whatsapp: "", instagram: "", linkedin: ""
  };
  D.byEmail[email] = id;
}
store.flush();
console.log("40 miembros de ejemplo creados. arranca con: DEMO=1 node server.js");
