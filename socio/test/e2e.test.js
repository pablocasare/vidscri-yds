// Prueba completa sin perfiles de ejemplo: dos personas reales (Bruno y Ana).
// MODE=node  → el enlace de acceso sale en pantalla (solo en local)
// MODE=netlify → el enlace llega por "email" (registro de Resend simulado) y NUNCA en la respuesta
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE, MODE = process.env.MODE, MAILS = process.env.MAILS, FACE = require('path').join(__dirname, 'cara.jpg');
const ok = (c, m) => { if (!c) throw new Error('FALLO: ' + m); console.log('  ✓ ' + m); };
let joinBodies = [];

async function linkFor(p, email) {
  if (MODE === 'node') return p.getAttribute('#ctaWrap a', 'href');
  const lines = fs.readFileSync(MAILS, 'utf8').trim().split('\n').map(JSON.parse).filter((m) => m.to[0] === email && /entrar/.test(m.subject));
  const m = /href="([^"]+\/api\/auth\?t=[a-f0-9]+)"/.exec(lines[lines.length - 1].html);
  return m[1];
}
async function signup(ctx, name, email, city, plan, face) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('response', async (r) => { if (r.url().endsWith('/api/join')) joinBodies.push(await r.text()); });
  await p.goto(BASE + '/?src=ig'); await p.click('#go');
  for (const k of plan) { await p.waitForSelector('.opt'); await p.click(`.opt[data-k="${k}"]`); await p.waitForTimeout(300); }
  await p.click('#no'); await p.fill('#picker input', city); await p.click(`[data-c="${city}"]`); await p.click('#next');
  await p.fill('#n', name); await p.fill('#e', email); await p.check('#c'); await p.click('#go');
  await p.waitForSelector('#sk'); await p.click('#sk'); await p.waitForSelector('#join'); await p.click('#join');
  await p.waitForSelector(MODE === 'node' ? '#ctaWrap a' : '#ctaWrap p.note');
  if (MODE === 'netlify') ok(!(await p.$('#ctaWrap a')), name + ': ningún enlace de acceso en pantalla');
  await p.goto(await linkFor(p, email));
  await p.waitForSelector('#pf');
  if (face) { await p.setInputFiles('.photoedit input', FACE); await p.waitForSelector('#rmph'); }
  await p.fill('#bio', name === 'Ana' ? 'una agencia de vídeo en málaga' : 'desarrollador full-stack, busco socio con agencia');
  await p.click('[data-g="socio"]');
  // sin 3 aficiones no se puede guardar
  await p.click('.sticky .btn');
  ok(/al menos 3/.test(await p.textContent('#perr')), name + ': sin 3 aficiones, la tarjeta no se guarda');
  for (const k of name === 'Ana' ? ['padel', 'vino', 'surf'] : ['padel', 'vino', 'ia']) await p.click(`[data-it="${k}"]`);
  ok((await p.textContent('#icount')).trim() === '3 de 12', name + ': elige 3 aficiones');
  await p.fill('#wa', name === 'Ana' ? '+34 600 111 222' : '+34 611 222 333');
  await p.click('.sticky .btn'); await p.waitForSelector('.table, .empty'); await p.waitForTimeout(400);
  return p;
}
let nav = 0;
const go = (p, h) => p.goto(BASE + '/red.html?v=' + (++nav) + '#' + h);
const seats = (p) => p.$$eval('.seat .nm', (e) => e.map((x) => x.textContent));

(async () => {
  console.log('modo ' + MODE + ' en ' + BASE);
  const b = await chromium.launch();
  const B = await b.newContext({ ...devices['iPhone 13'] }), A = await b.newContext({ ...devices['iPhone 13'] });
  const bruno = await signup(B, 'Bruno', 'bruno@example.com', 'Marbella', [2, 0, 0, 1, 0, 0, 0, 1, 3, 3], 'face-b.jpg');
  ok((await seats(bruno)).length === 0, 'registro 1 (Bruno): mesa vacía, no hay perfiles de ejemplo');
  const ana = await signup(A, 'Ana', 'ana@example.com', 'Málaga', [6, 3, 1, 0, 3, 0, 3, 3, 2, 2]);
  ok(JSON.stringify(await seats(ana)) === '["Bruno"]', 'registro 2 (Ana): su mesa tiene a Bruno, y solo a Bruno');
  ok(!(await ana.$('.seat .disc[style*="background-image"]')) === false, 'la foto de Bruno se ve en la mesa');
  const foto = await ana.$eval('.seat .disc', (e) => /url\("?([^")]+)/.exec(e.style.backgroundImage)[1]);
  const fr = await A.request.get(BASE + foto); ok(fr.status() === 200 && (fr.headers()['content-type'] || '').startsWith('image/'), 'la foto se sirve desde ' + (MODE === 'netlify' ? 'Blobs' : 'disco') + ' (' + foto + ')');
  // la mesa de Bruno (vacía hoy) se llena con Ana al registrarse ella
  await go(bruno, 'mesa'); await bruno.waitForSelector('.table'); await bruno.waitForTimeout(300);
  ok(JSON.stringify(await seats(bruno)) === '["Ana"]', 'la mesa de Bruno se llena con Ana al registrarse ella');
  // en la ficha de Bruno, Ana ve lo que tienen en común
  await ana.click('.seat[data-i="0"]'); await ana.waitForSelector('.likes');
  const on = await ana.$$eval('.likes span.on', (e) => e.map((x) => x.textContent));
  ok(/2 en común/.test(await ana.textContent('.common')) && JSON.stringify(on) === '["pádel","vino"]', 'en la ficha de Bruno: "2 en común", pádel y vino resaltados');
  ok(/a los dos os gusta pádel y vino/.test(await ana.textContent('.placecard')), 'y sale como motivo para sentarlos juntos');
  ok((await ana.$$eval('.likes span:not(.on)', (e) => e.map((x) => x.textContent))).join() === 'inteligencia artificial', 'el resto de sus aficiones, sin resaltar');
  // Ana invita a Bruno a una llamada
  await ana.click('#bk'); await ana.waitForSelector('.table');
  await ana.click('.seat[data-i="0"]'); await ana.click('#inv'); await ana.click('[data-f="llamada"]');
  await ana.fill('#nt', '¿comparamos cómo captamos clientes?'); await ana.click('#go'); await ana.waitForSelector('.table');
  ok((await ana.$$('.seat.invited')).length === 1, 'invitación enviada (Ana → Bruno)');
  // Bruno tiene la invitación, y en su mesa Ana aparece como "te ha invitado"
  await go(bruno, 'mesa'); await bruno.waitForSelector('.seat.invitedYou'); ok(true, 'en la mesa de Bruno, Ana aparece como "te ha invitado"');
  await go(bruno, 'invitaciones'); await bruno.waitForSelector('.ticket');
  ok(/llamada/.test(await bruno.textContent('.ticket')), 'Bruno ve el billete: llamada de 20 min');
  await bruno.click('[data-yes="0"]'); await bruno.waitForSelector('.slotc');
  ok((await bruno.$$('.slotc')).length === 1, 'Bruno acepta: Ana entra en su tarjetero');
  await go(ana, 'tarjetero'); await ana.waitForSelector('.slotc'); await ana.click('.slotc'); await ana.waitForSelector('.contact');
  const back = (await ana.textContent('.contact')).replace(/\s+/g, ' ');
  ok(/bruno@example\.com/.test(back) && /611 222 333/.test(back), 'tarjetero de Ana: el dorso tiene el contacto de Bruno');
  if (MODE === 'netlify') {
    const subjects = fs.readFileSync(MAILS, 'utf8').trim().split('\n').map(JSON.parse).map((m) => m.to[0] + ': ' + m.subject);
    ok(subjects.some((s) => /bruno.*te invita a una llamada/.test(s)) && subjects.some((s) => /ana.*ha aceptado/.test(s)), 'emails de invitación y de aceptación enviados');
  }
  // bloqueo
  await ana.click('#blk'); await ana.click('[data-y]'); await ana.waitForTimeout(700);
  await go(ana, 'tarjetero'); await ana.waitForTimeout(800);
  ok((await ana.$$('.slotc')).length === 0, 'Ana bloquea a Bruno: desaparece de su tarjetero');
  await go(bruno, 'tarjetero'); await bruno.waitForTimeout(800);
  ok((await bruno.$$('.slotc')).length === 0, 'y Ana desaparece del de Bruno');
  // leads.csv
  const no = await A.request.get(BASE + '/api/leads.csv?key=mala'); ok(no.status() === 403, 'leads.csv con clave incorrecta: 403');
  const csv = await A.request.get(BASE + '/api/leads.csv?key=' + process.env.ADMIN_KEY); const txt = await csv.text();
  ok(csv.status() === 200 && /ana@example\.com/.test(txt) && /bruno@example\.com/.test(txt) && !/example\.invalid/.test(txt), 'leads.csv con la clave: ' + (txt.trim().split('\n').length - 1) + ' registros, sin perfiles de ejemplo');
  // borrado de cuenta de Bruno
  await go(bruno, 'tarjeta'); await bruno.waitForSelector('#del'); await bruno.click('#del'); await bruno.click('[data-y]');
  await bruno.waitForURL((u) => !/red\.html/.test(u.toString()), { timeout: 8000 });
  const after = await (await A.request.get(BASE + '/api/leads.csv?key=' + process.env.ADMIN_KEY)).text();
  ok(!/bruno@example\.com/.test(after), 'Bruno borra su cuenta: ya no está en los registros');
  ok((await A.request.get(BASE + foto)).status() === 404, 'y su foto se ha borrado');
  ok((await B.request.get(BASE + '/api/me')).status() === 401, 'y su sesión ya no vale');
  if (process.env.BLOBS_DIR) {
    const brunoId = foto.split('/').pop().split('-')[0], path = require('path');
    const files = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
    await new Promise((r) => setTimeout(r, 300));
    const left = files(process.env.BLOBS_DIR).filter((f) => f.includes(brunoId) || fs.readFileSync(f, 'utf8').includes('bruno@example.com') || fs.readFileSync(f, 'utf8').includes(brunoId));
    ok(left.length === 0, 'en todo Blobs no queda ni su email ni su id' + (left.length ? ': ' + left.join(', ') : ''));
  }
  if (MODE === 'netlify') ok(joinBodies.every((t) => !/devLink/.test(t)), 'ninguna respuesta de /api/join contiene devLink (' + joinBodies.length + ' revisadas)');
  const errs = [...bruno.errs, ...ana.errs]; ok(errs.length === 0, 'sin errores en el navegador' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
