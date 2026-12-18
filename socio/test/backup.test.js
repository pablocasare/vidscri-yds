// Copias de seguridad en socio-registros: solo cuando falla el guardado principal,
// visibles en leads.csv como "pendiente", y borradas al guardarse bien o al borrar la cuenta.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const B = process.env.BASE, K = process.env.ADMIN_KEY;
const FLAG = process.env.FAILFLAG, DELFLAG = process.env.FAILDELFLAG, FOTOFLAG = process.env.FAILFOTOFLAG, BLOBS = process.env.BLOBS_DIR, MAILS = process.env.MAILS;
const ok = (c, m) => { if (!c) { console.error('FALLO: ' + m); process.exit(1); } console.log('  ✓ ' + m); };
const sha = (e) => crypto.createHash('sha256').update(e).digest('hex');
const files = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]) : [];
const backups = () => files(BLOBS).filter((f) => /socio-registros/.test(f) && !/metadata/.test(f));
const backupsOf = (email) => backups().filter((f) => f.includes(sha(email)));
const fotoBlobs = (n) => files(BLOBS).filter((f) => f.includes(n) && f.includes(path.sep + 'entries' + path.sep));
const dbMentions = (n) => files(BLOBS).some((f) => !f.includes(n) && fs.readFileSync(f, 'utf8').includes(n));
const signIn = async (email) => {
  await fetch(B + '/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, pais: 'es' }) });
  const m = fs.readFileSync(MAILS, 'utf8').trim().split('\n').map(JSON.parse).reverse().find((x) => x.to[0] === email);
  return (await fetch(/href="([^"]+\/api\/auth\?t=[a-f0-9]+)"/.exec(m.html)[1], { redirect: 'manual' })).headers.get('set-cookie').split(';')[0];
};
const anyTrace = (email) => files(BLOBS).filter((f) => f.includes(sha(email)) || fs.readFileSync(f, 'utf8').includes(email));
const lead = (email) => fetch(B + '/api/lead', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.' + Math.floor(Math.random() * 250) }, body: JSON.stringify({ email, name: email.split('@')[0], consent: true, pais: 'es', city: 'Madrid', type: 'pionero', picks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }) });
const csv = async () => (await fetch(B + '/api/leads.csv?key=' + K)).text();

(async () => {
  // 1. un registro normal no deja copia
  ok((await lead('eva@example.com')).status === 200 && backups().length === 0, 'registro normal (eva): guardado y ninguna copia en socio-registros');

  // 2. si el guardado principal falla, sí hay copia, y sale en leads.csv como pendiente
  fs.writeFileSync(FLAG, '1');
  const r1 = await lead('carla@example.com');
  ok(r1.status === 503, 'con el guardado principal fallando: la página recibe un error (503), no un falso "ok"');
  ok(backupsOf('carla@example.com').length === 1, 'carla: 1 copia en socio-registros, con el sha256 del email en la clave');
  ok(!backups().some((f) => f.includes('carla@example.com')), 'el email no aparece en el nombre de la clave');
  fs.unlinkSync(FLAG);
  ok(/carla@example\.com.*"pendiente"/.test(await csv()), 'leads.csv muestra a carla como "pendiente" (recuperable)');

  // 3. cuando su registro se guarda bien, la copia se borra
  ok((await lead('carla@example.com')).status === 200, 'carla repite el test y se guarda bien');
  ok(backupsOf('carla@example.com').length === 0, 'su copia de seguridad se ha borrado (ya sobraba)');
  ok(!/"pendiente"/.test(await csv()), 'leads.csv ya no tiene pendientes');

  // 4. falla el registro de dani, entra en la red y borra su cuenta: no queda nada suyo
  fs.writeFileSync(FLAG, '1');
  ok((await lead('dani@example.com')).status === 503 && backupsOf('dani@example.com').length === 1, 'dani: el guardado falla y queda 1 copia');
  fs.unlinkSync(FLAG);
  ok((await fetch(B + '/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'dani@example.com', pais: 'es' }) })).status === 200, 'dani pide su enlace de acceso');
  const mail = fs.readFileSync(MAILS, 'utf8').trim().split('\n').map(JSON.parse).reverse().find((m) => m.to[0] === 'dani@example.com');
  const link = /href="([^"]+\/api\/auth\?t=[a-f0-9]+)"/.exec(mail.html)[1];
  const auth = await fetch(link, { redirect: 'manual' });
  const cookie = auth.headers.get('set-cookie').split(';')[0];
  ok(auth.status === 302 && /socio_s=/.test(cookie), 'dani entra con el enlace del email');
  ok(backupsOf('dani@example.com').length === 1, 'su copia sigue ahí (el acceso no la toca)');
  const del = await fetch(B + '/api/me', { method: 'DELETE', headers: { cookie } });
  ok(del.status === 200, 'dani borra su cuenta');
  ok(backupsOf('dani@example.com').length === 0, 'socio-registros: 0 copias de dani');
  const trace = anyTrace('dani@example.com');
  ok(trace.length === 0, 'en todo Blobs no queda ningún archivo con su email ni con su sha256' + (trace.length ? ': ' + trace.join(', ') : ''));
  ok(!/dani@example\.com/.test(await csv()), 'y no sale en leads.csv');
  ok(/eva@example\.com/.test(await csv()) && /carla@example\.com/.test(await csv()), 'eva y carla siguen guardadas');

  // 5. si no se pueden borrar sus copias, la cuenta NO se borra y la respuesta lo dice; al reintentar, sí
  fs.writeFileSync(FLAG, '1');
  ok((await lead('fran@example.com')).status === 503 && backupsOf('fran@example.com').length === 1, 'fran: el guardado falla y queda 1 copia');
  fs.unlinkSync(FLAG);
  const fc = await signIn('fran@example.com');
  // fran sube una foto
  const jpg = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'cara.jpg')).toString('base64');
  const up = await (await fetch(B + '/api/photo', { method: 'POST', headers: { 'content-type': 'application/json', cookie: fc }, body: JSON.stringify({ data: jpg }) })).json();
  const foto = up.photos && up.photos[0];
  const fotoOk = async () => { const r = await fetch(B + '/foto/' + foto); return r.status === 200 && /image\/jpeg/.test(r.headers.get('content-type')) && (await r.arrayBuffer()).byteLength > 1000; };
  ok(!!foto && await fotoOk(), 'fran sube una foto y se puede abrir');
  fs.writeFileSync(DELFLAG, '1');
  const d1 = await fetch(B + '/api/me', { method: 'DELETE', headers: { cookie: fc } });
  const d1b = await d1.json();
  ok(d1.status === 503 && /no se pudo borrar/.test(d1b.error), 'si borrar sus copias falla: error ' + d1.status + ' "' + d1b.error + '"');
  ok((await fetch(B + '/api/me', { headers: { cookie: fc } })).status === 200, 'su cuenta y su sesión siguen intactas (puede reintentarlo)');
  ok(backupsOf('fran@example.com').length === 1 && /fran@example\.com/.test(await csv()), 'su copia y su registro siguen ahí, nada a medias');
  ok(await fotoOk(), 'después del 503 su foto sigue existiendo y se puede abrir');
  const me = await (await fetch(B + '/api/me', { headers: { cookie: fc } })).json();
  ok(JSON.stringify(me).includes(foto), 'y su tarjeta la sigue mostrando');
  fs.unlinkSync(DELFLAG);
  ok((await fetch(B + '/api/me', { method: 'DELETE', headers: { cookie: fc } })).status === 200, 'al reintentar, el borrado funciona');
  ok(backupsOf('fran@example.com').length === 0 && anyTrace('fran@example.com').length === 0 && !/fran@example\.com/.test(await csv()), 'y no queda nada de fran: ni copias, ni datos, ni en leads.csv');
  ok((await fetch(B + '/foto/' + foto)).status === 404 && fotoBlobs(foto).length === 0, 'su foto ya no existe en socio-fotos');

  // 6. si borrar la foto falla después de borrar la cuenta: queda apuntada, /foto/ no la sirve y se borra en el siguiente intento
  const gc = await signIn('gema@example.com');
  const gup = await (await fetch(B + '/api/photo', { method: 'POST', headers: { 'content-type': 'application/json', cookie: gc }, body: JSON.stringify({ data: jpg }) })).json();
  const gfoto = gup.photos && gup.photos[0];
  const gr = await fetch(B + '/foto/' + gfoto);
  ok(gr.status === 200 && fotoBlobs(gfoto).length === 1, 'gema sube una foto y se puede abrir');
  ok(!/public|immutable/.test(gr.headers.get('cache-control')), 'las fotos no se guardan en cachés compartidas (' + gr.headers.get('cache-control') + ')');
  fs.writeFileSync(FOTOFLAG, '1');
  ok((await fetch(B + '/api/me', { method: 'DELETE', headers: { cookie: gc } })).status === 200, 'gema borra su cuenta; borrar la foto falla después de guardar');
  ok((await fetch(B + '/api/me', { headers: { cookie: gc } })).status === 401, 'su cuenta y su sesión ya no existen');
  ok(fotoBlobs(gfoto).length === 1, 'la foto sigue en socio-fotos (el borrado ha fallado)');
  ok(dbMentions(gfoto), 'y queda apuntada en los datos principales como pendiente de borrar');
  ok((await fetch(B + '/foto/' + gfoto)).status === 404, '/foto/ ya no la devuelve');
  await fetch(B + '/api/stats?pais=es');
  ok(fotoBlobs(gfoto).length === 1 && dbMentions(gfoto), 'mientras siga fallando, sigue apuntada');
  fs.unlinkSync(FOTOFLAG);
  await fetch(B + '/api/stats?pais=es');
  ok(fotoBlobs(gfoto).length === 0, 'el siguiente intento la elimina de socio-fotos');
  ok(!dbMentions(gfoto), 'y la quita de la lista de pendientes');
  ok(anyTrace('gema@example.com').length === 0, 'no queda nada de gema');
})().catch((e) => { console.error(e); process.exit(1); });
