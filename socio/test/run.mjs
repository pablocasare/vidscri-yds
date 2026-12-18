/* npm test — prueba la versión de Netlify en local, sin desplegar ni cuenta:
   1. node netlify/build.js y empaqueta la función con esbuild (como Netlify)
   2. arranca test/harness.mjs: páginas de dist/, la función, el servidor local de
      Netlify Blobs y Resend simulado (los emails se guardan en un archivo)
   3. backup.test.js: copias de seguridad en socio-registros y borrado de cuenta
   4. e2e.test.js: el recorrido completo en un navegador (necesita playwright:
      npm i -D playwright && npx playwright install chromium). Si no está, se salta. */
import { spawn, execFileSync } from "child_process";
import fs from "fs"; import os from "os"; import path from "path"; import { fileURLToPath } from "url";
import { createRequire } from "module";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "socio-test-"));
const env = {
  ...process.env, PORT: "3303", BLOBS_PORT: "3393", ATOMIC: "1",
  DIST: path.join(root, "dist"), BLOBS_DIR: path.join(tmp, "blobs"), MAILS: path.join(tmp, "emails.jsonl"),
  FAILFLAG: path.join(tmp, "falla-el-guardado"), FAILDELFLAG: path.join(tmp, "falla-el-borrado-de-copias"), FAILFOTOFLAG: path.join(tmp, "falla-el-borrado-de-fotos"), FN: path.join(tmp, "api.mjs"),
  RESEND_API_KEY: "re_prueba", MAIL_FROM: "socio. <hola@example.com>", ADMIN_KEY: "clave-de-prueba", BASE: "http://localhost:3303", MODE: "netlify"
};
fs.writeFileSync(env.MAILS, "");

execFileSync(process.execPath, [path.join(root, "netlify/build.js")], { stdio: "inherit" });
const esbuild = await import("esbuild");
await esbuild.build({
  entryPoints: [path.join(root, "netlify/functions/api.mjs")], bundle: true, platform: "node", format: "esm", target: "node20",
  outfile: env.FN, logLevel: "warning", banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" }
});

const harness = spawn(process.execPath, [path.join(here, "harness.mjs")], { env, cwd: root, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ok, fail) => { harness.stdout.on("data", (d) => /harness on/.test(d) && ok()); harness.on("exit", () => fail(new Error("el harness no arrancó"))); });

const run = (file) => new Promise((ok) => { console.log("\n▶ " + file); spawn(process.execPath, [path.join(here, file)], { env, stdio: "inherit" }).on("exit", ok); });
let failed = 0;
failed += (await run("backup.test.js")) ? 1 : 0;
let hasPlaywright = true;
try { createRequire(path.join(root, "package.json")).resolve("playwright"); } catch (e) { hasPlaywright = false; }
if (hasPlaywright) failed += (await run("e2e.test.js")) ? 1 : 0;
else console.log("\n(e2e.test.js saltado: instala playwright para el recorrido en el navegador)");

harness.kill();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? "\n✗ " + failed + " prueba(s) con fallos" : "\n✓ todas las pruebas pasan");
process.exit(failed ? 1 : 0);
