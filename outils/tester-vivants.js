// Les dessins qui s'animent : quand tout est colorié (et pas avant), au remplissage comme au crayon, et retour en place dès qu'on touche.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), aller = require('./aller.js');
const racine = path.join(__dirname, '..'), captures = process.env.CAPTURES, partie = process.argv[2], types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };   // partie : crayon, ou des dessins séparés par des virgules
let echecs = 0; const ok = (n, v, i = '') => { if (!v) echecs++; console.log(v ? '  ok  ' : 'ÉCHEC ', n, i); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(racine, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0), b = await chromium.launch(), erreurs = [];
  const page = await b.newPage({ viewport: { width: 1366, height: 1024 }, hasTouch: true }), cdp = await page.context().newCDPSession(page);
  await page.addInitScript(() => { window.dits = []; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ lang: 'fr-FR', localService: true, default: true, name: 'a' }], speak: m => m.volume !== 0 && dits.push(m.text), cancel() {} } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; });
  page.on('pageerror', e => erreurs.push(e.message)); page.on('console', m => m.type() === 'warning' && !/willReadFrequently/.test(m.text()) && erreurs.push(m.text()));
  await page.goto(`http://localhost:${srv.address().port}/`); await page.waitForSelector('.rayon svg');
  const attendre = ms => page.waitForTimeout(ms), photo = async n => captures && page.screenshot({ path: path.join(captures, n + '.png') });
  const souris = (type, x, y) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: .5 });
  const pose = async (x, y) => { await souris('mousePressed', x, y); await souris('mouseReleased', x, y); };
  const tape = async s => { const r = await page.locator(s).first().boundingBox(); await pose(r.x + r.width / 2, r.y + r.height / 2); await attendre(90); };
  const points = () => page.evaluate(() => { const r = document.querySelector('.page').getBoundingClientRect(), v = {}; for (let y = 8; y < r.height - 8; y += 8) for (let x = 8; x < r.width - 8; x += 8) { const z = (a, o) => document.elementFromPoint(r.left + x + a, r.top + y + o)?.closest('[data-z]')?.dataset.z, n = z(0, 0); if (n && !v[n] && [[14, 0], [-14, 0], [0, 14], [0, -14]].every(([a, o]) => z(a, o) === n)) v[n] = [r.left + x, r.top + y]; } return v; });
  const vivant = () => page.locator('.page.vivant').count(), poses = () => page.evaluate(() => [...document.querySelectorAll('#feuille [data-bouge]')].map(g => g.getAttribute('transform')));
  const fiches = await page.evaluate(async () => (await import('./js/dessins.js')).RAYONS.vivants.liste.map(d => ({ id: d.id, numeros: d.numeros })));
  const couleurDe = (f, z) => f.numeros.find(([, l]) => l.includes(Number(z)))[0], palette = await page.evaluate(async () => (await import('./js/dessins.js')).COULEURS);
  const choisir = c => tape(`.pastille:nth-child(${palette.indexOf(c) + 1})`), attends = (n, ms = 9000) => page.waitForFunction(n => !!document.querySelector('.page.vivant') === n, n, { timeout: ms }).then(() => true, () => false);
  if (!partie) {
    ok('accueil : 7 rayons, sans galerie', await page.locator('.rayon').count() === 7 && !await page.locator('[data-rayon=galerie]').count()); await photo('v-accueil');
    // Au départ, chaque partie est à sa place ; ensuite chacune bouge, sans jamais produire de position impossible.
    const m = await page.evaluate(async () => { const { MOUVEMENTS } = await import('./js/vivants.js'), { RAYONS, chargerSvg } = await import('./js/dessins.js'), mal = [];
      for (const { id } of RAYONS.vivants.liste) { const s = await chargerSvg(id), l = [...s.querySelectorAll('[data-bouge]')].map(g => g.dataset.bouge); if (l.slice().sort().join() !== Object.keys(MOUVEMENTS[id]).sort().join()) mal.push(id + ' : parties différentes');
        for (const n of l) { const f = MOUVEMENTS[id][n], g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), mat = t => { g.setAttribute('transform', f(t)); return g.transform.baseVal.consolidate()?.matrix; }, z = mat(0); if (!z || Math.abs(z.a - 1) + Math.abs(z.b) + Math.abs(z.c) + Math.abs(z.d - 1) > .01 || Math.hypot(z.e, z.f) > .6) mal.push(`${id}/${n} ne part pas de sa place`); const vus = new Set(); for (let t = 0; t < 6; t += .0417) { const s = f(t); if (/NaN|Infinity/.test(s)) mal.push(`${id}/${n} ${s}`); vus.add(s); } if (vus.size < 20) mal.push(`${id}/${n} immobile`); } } return mal; });
    ok('chaque partie part de sa place et bouge', !m.length, m.join(' | '));
  }
  for (const f of fiches) {
    if (partie && !partie.split(',').includes(f.id)) continue;
    await aller(page, tape, 'vivants', f.id); await attendre(200); const p = await points(), zs = Object.keys(p).sort((a, b) => couleurDe(f, a) < couleurDe(f, b) ? -1 : 1); let c;
    for (const [i, z] of zs.entries()) { if (couleurDe(f, z) !== c) await choisir(c = couleurDe(f, z)); if (i === zs.length - 1) { if (f === fiches[0] || partie) { await attendre(2700); ok(`${f.id} : la dernière zone clignote`, await page.locator('.manque').count() >= 1); } ok(`${f.id} : immobile tant qu'il manque une zone`, !await vivant()); } await pose(...p[z]); await attendre(40); }
    ok(`${f.id} : s'anime une fois terminé`, await attends(true)); await attendre(450); const a = await poses(); await photo(`v-${f.id}-1`); await attendre(900); const d = await poses(); await photo(`v-${f.id}-2`);
    ok(`${f.id} : toutes les parties bougent`, a.length > 3 && a.every((t, i) => t && t !== d[i])); ok(`${f.id} : félicité à voix haute`, (await page.evaluate(() => dits.splice(0))).join() === 'Bravo Marius, t\'es le plus fort !');
    if (f === fiches[0] || partie) {
      await choisir('#8f4fe0'); await pose(...p[1]); await attendre(350); ok('toucher : tout reprend sa place', !await vivant() && (await poses()).every(t => !t)); ok('et la zone change de couleur', await page.evaluate(() => document.querySelector('#feuille [data-z="1"]').getAttribute('fill')) === '#8f4fe0');
      ok('puis le dessin repart, sans refaire la fête', await attends(true) && !(await page.evaluate(() => dits.length))); await tape('#annuler'); await attendre(150); ok('annuler l\'arrête', !await vivant()); ok('et il repart', await attends(true));
      await page.reload(); await page.waitForSelector('#feuille svg'); ok('rouvert : il s\'anime', await attends(true)); await tape('#recommencer'); await attendre(2200); ok('feuille blanche : plus d\'animation', !await vivant() && (await poses()).every(t => !t));
    }
    await tape('#maison'); await page.waitForSelector('#choix:not([hidden])');
  }
  if (partie === 'crayon') {
    // Tout au crayon : chaque partie emporte son crayon, et rien ne change au moment où l'animation démarre.
    const f = fiches.find(f => f.id === 'baleine'); await aller(page, tape, 'vivants', f.id); await tape('[data-outil=magique]'); await tape('[data-taille="2"]'); const p = await points(), r = await page.locator('.page').boundingBox(); let c;
    for (const z of Object.keys(p).sort((a, b) => couleurDe(f, a) < couleurDe(f, b) ? -1 : 1)) { if (couleurDe(f, z) !== c) await choisir(c = couleurDe(f, z)); const q = await page.evaluate(z => { const e = [...document.querySelectorAll(`#feuille [data-z="${z}"]`)].map(e => e.getBoundingClientRect()); return [Math.min(...e.map(r => r.left)), Math.min(...e.map(r => r.top)), Math.max(...e.map(r => r.right)), Math.max(...e.map(r => r.bottom))]; }, z), x0 = Math.max(r.x + 2, q[0]), x1 = Math.min(r.x + r.width - 2, q[2]), y0 = Math.max(r.y + 2, q[1]), y1 = Math.min(r.y + r.height - 2, q[3]);
      await souris('mousePressed', ...p[z]); for (let y = y0, s = 0; y <= y1 + 20; y += 26, s ^= 1) for (const x of s ? [x1, (x0 + x1) / 2, x0] : [x0, (x0 + x1) / 2, x1]) await souris('mouseMoved', x, Math.min(y, y1)); await souris('mouseReleased', x1, y1); }
    // La fête passée, on compare l'image juste avant et le même instant 0 de l'animation.
    ok('crayon : s\'anime une fois terminé', await attends(true, 20000)); await attendre(2500); const zone = { x: r.x + 12, y: r.y + 12, width: r.width - 24, height: r.height - 24 }, vue = () => page.screenshot({ clip: zone, scale: 'css' }).then(b => b.toString('base64')); await photo('v-crayon-1');
    await page.evaluate(() => { window.vraiRaf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; }); await attendre(80); await page.evaluate(() => document.querySelectorAll('#feuille [data-bouge]').forEach(g => g.removeAttribute('transform'))); const anime = await vue(); if (captures) fs.writeFileSync(path.join(captures, 'c-a.png'), Buffer.from(anime, 'base64')); ok('crayon : des images par zone, le calque caché', await page.locator('#feuille image').count() >= 11); await photo('v-crayon-2');
    await page.evaluate(() => { document.querySelector('.page').classList.remove('vivant'); document.querySelectorAll('#feuille image').forEach(i => i.remove()); document.querySelectorAll('#feuille [data-z]').forEach(e => e.setAttribute('fill', '#fff')); window.requestAnimationFrame = window.vraiRaf; }); const repos = await vue(); if (captures) fs.writeFileSync(path.join(captures, 'c-b.png'), Buffer.from(repos, 'base64'));
    const e = await page.evaluate(async ([a, b]) => { const d = await Promise.all([a, b].map(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const w = Math.round(i.width / 6), h = Math.round(i.height / 6), c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); return g.getImageData(0, 0, w, h).data;   // par carrés de 6 : le grain du crayon est lissé autrement, la couleur non
      })); let n = 0; for (let k = 0; k < d[0].length; k += 4) if (Math.abs(d[0][k] - d[1][k]) + Math.abs(d[0][k + 1] - d[1][k + 1]) + Math.abs(d[0][k + 2] - d[1][k + 2]) > 45) n++; return n / (d[0].length / 4); }, [anime, repos]); ok('crayon : le coloriage de Marius ne change pas en s\'animant', e < .004, `${(e * 100).toFixed(2)} % de carrés différents`);
  }
  ok('aucune erreur', !erreurs.length, erreurs.join(' | ')); await b.close(); srv.close(); console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON'); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
