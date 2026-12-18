/* Datos en un archivo JSON (para server.js). Suficiente para los primeros miles
   de miembros; en Netlify se usa Netlify Blobs (netlify/functions/api.mjs). */
"use strict";
const fs = require("fs");
const path = require("path");
const { empty } = require("./app");

const DATA = process.env.SOCIO_DATA ? path.resolve(process.env.SOCIO_DATA) : path.join(__dirname, "..", "data");
const FILE = path.join(DATA, "db.json");

let db = empty();
try { db = Object.assign(empty(), JSON.parse(fs.readFileSync(FILE, "utf8"))); } catch (e) {}

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(flush, 200);
}
function flush() {
  clearTimeout(timer);
  fs.mkdirSync(DATA, { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}
process.on("SIGINT", () => { flush(); process.exit(0); });
process.on("SIGTERM", () => { flush(); process.exit(0); });

const crypto = require("crypto");
const id = (n = 12) => crypto.randomBytes(n).toString("hex");
const now = () => Date.now();

module.exports = { get db() { return db; }, save, flush, id, now, DATA };
