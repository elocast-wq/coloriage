// Contrôle automatique dans Chromium, à la taille de l'iPad Pro 12,9".
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), aller = require('./aller.js');
const racine = path.join(__dirname, '..'), captures = process.env.CAPTURES, partie = process.argv[2]; // partie : des dessins séparés par des virgules, « gestes », ou rien pour tout
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let echecs = 0;
const ok = (nom, v, info = '') => { if (!v) echecs++; console.log(v ? '  ok  ' : 'ÉCHEC ', nom, info); };
(async () => {
  const serveur = http.createServer((q, r) => {
    const f = path.join(racine, q.url.split('?')[0].replace(/\/$/, '/index.html'));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); });
  }).listen(0);
  const port = serveur.address().port, url = `http://localhost:${port}/`;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'marius-'));
  const options = { viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true };
  let ctx = await chromium.launchPersistentContext(profil, options), page, cdp;
  const erreurs = [], ailleurs = [];
  const ouvrir = async () => {
    page = ctx.pages()[0] ?? await ctx.newPage();
    page.on('pageerror', e => erreurs.push(e.message)); page.on('console', m => ['error', 'warning'].includes(m.type()) && erreurs.push(m.text()));
    page.on('request', r => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(url)) ailleurs.push(r.url()); });
    cdp = await ctx.newCDPSession(page); await page.goto(url); await page.waitForSelector('.ecran:not([hidden]) .carte svg, #feuille svg');
  };
  const stylet = async (x, y, type = 'pen') => {
    for (const t of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', buttons: t === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: type });
  };
  const centre = async s => { const b = await page.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const doigt = async s => { await page.waitForTimeout(300); await page.touchscreen.tap(...await centre(s)); await page.waitForTimeout(150); };
  const couleurs = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#feuille [data-z]')].map(e => [e.dataset.z, e.getAttribute('fill')])));
  const photo = async n => captures && page.screenshot({ path: path.join(captures, n + '.png') });
  // Pour chaque zone : le point visible le plus éloigné des bords, et sa distance.
  const points = () => page.evaluate(() => {
    const s = document.querySelector('#feuille svg'), r = s.getBoundingClientRect(), P = 6, W = Math.floor(r.width / P), H = Math.floor(r.height / P), m = [], res = {};
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m.push(+document.elementFromPoint(r.left + i * P + 3, r.top + j * P + 3)?.closest('[data-z]')?.dataset.z || 0);
    const d = m.map(() => 0);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; d[k] = m[k] !== m[k - 1] || m[k] !== m[k - W] || m[k] !== m[k - W - 1] || m[k] !== m[k - W + 1] ? 0 : Math.min(d[k - 1], d[k - W], d[k - W - 1], d[k - W + 1]) + 1; }
    for (let j = H - 2; j > 0; j--) for (let i = W - 2; i > 0; i--) { const k = j * W + i; if (m[k] !== m[k + 1] || m[k] !== m[k + W] || m[k] !== m[k + W + 1] || m[k] !== m[k + W - 1]) d[k] = 0; else d[k] = Math.min(d[k], d[k + 1] + 1, d[k + W] + 1, d[k + W + 1] + 1, d[k + W - 1] + 1); }
    m.forEach((z, k) => { if (z && (!res[z] || d[k] * P * 2 > res[z].t)) res[z] = { t: d[k] * P * 2, x: r.left + (k % W) * P + 3, y: r.top + Math.floor(k / W) * P + 3 }; });
    return res;
  });
  await ouvrir(); await photo('1-choisir');
  ok('aucun texte visible', (await page.evaluate(() => document.body.innerText)).trim() === '');
  const rayons = await page.evaluate(async () => { const { RAYONS } = await import('./js/dessins.js'); return ['coloriage', 'chiffres', 'vivants'].flatMap(r => RAYONS[r].liste.map(d => [r, d.id])); });
  for (const [r, d] of rayons) {
    if (partie && !partie.split(',').includes(d)) continue;
    await aller(page, doigt, r, d);
    const pts = await points(), n = Object.keys(pts).length;
    const petite = Math.min(...Object.values(pts).map(p => p.t));
    ok(`${d} : ${n} zones, la plus petite fait`, petite >= 44, `${petite} px ; à surveiller : ${Object.entries(pts).filter(([, p]) => p.t < 48).map(([z, p]) => z + '=' + p.t).join(' ') || 'aucune'}`);
    // Un contour fermé = une zone : on inonde chaque surface claire du dessin blanc et on regarde à qui elle appartient.
    const { melanges, morceaux } = await page.evaluate(async b => {
      const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode();
      const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0);
      const p = g.getImageData(0, 0, i.width, i.height).data, W = i.width, vu = new Uint8Array(W * i.height), r = document.querySelector('#feuille svg').getBoundingClientRect();
      const x0 = Math.ceil(r.left) + 2, x1 = Math.floor(r.right) - 2, y0 = Math.ceil(r.top) + 2, y1 = Math.floor(r.bottom) - 2, parZone = {}, melanges = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        if (vu[y * W + x] || p[(y * W + x) * 4] < 200) continue;
        const pile = [[x, y]], zones = {}; let aire = 0; vu[y * W + x] = 1;
        while (pile.length) { const [a, o] = pile.pop(); aire++;
          if (a % 5 === 0 && o % 5 === 0 && p[(o * W + a) * 4] === 255) { const z = document.elementFromPoint(a + .5, o + .5)?.closest('[data-z]')?.dataset.z; if (z) zones[z] = (zones[z] || 0) + 1; }
          for (const [m, n] of [[a + 1, o], [a - 1, o], [a, o + 1], [a, o - 1]]) if (m >= x0 && m < x1 && n >= y0 && n < y1 && !vu[n * W + m] && p[(n * W + m) * 4] >= 200) { vu[n * W + m] = 1; pile.push([m, n]); } }
        const grandes = Object.keys(zones).filter(z => zones[z] > 8); if (grandes.length > 1) melanges.push(grandes.join('+'));
        if (aire > 250) for (const z of grandes) (parZone[z] ??= []).push(aire);
      }
      return { melanges, morceaux: Object.entries(parZone).filter(([, l]) => l.length > 1).map(([z, l]) => z + ':' + l.join('/')) };
    }, (await page.screenshot({ scale: 'css' })).toString('base64'));
    ok(`${d} : aucune ligne manquante entre deux zones`, !melanges.length, melanges.join(' '));
    console.log('        zones en plusieurs morceaux :', morceaux.join('  ') || 'aucune');
    // Zone par zone : on compare l'image avant et après, hors des 3 px autour de chaque frontière.
    let deborde = 0;
    await page.evaluate(() => {
      const r = document.querySelector('#feuille svg').getBoundingClientRect(), zone = (x, y) => document.elementFromPoint(x, y)?.closest('[data-z]')?.dataset.z;
      window.interieur = [];
      for (let y = Math.ceil(r.top) + 4; y < r.bottom - 4; y += 4) for (let x = Math.ceil(r.left) + 4; x < r.right - 4; x += 4) {
        const z = zone(x + .5, y + .5);
        if (z && [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]].every(([a, b]) => zone(x + .5 + a, y + .5 + b) === z)) interieur.push([x, y, z]);
      }
      window.image = null;
    });
    // Renvoie les zones dont au moins un point a changé depuis l'appel précédent.
    const changements = async () => { const b = (await page.screenshot({ scale: 'css' })).toString('base64');
      return page.evaluate(async b => {
        const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode();
        const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0);
        const p = new Uint32Array(g.getImageData(0, 0, i.width, i.height).data.buffer), v = {};
        if (window.image) for (const [x, y, z] of interieur) {
          // Couleur changée ET unie autour du point : vraie peinture, pas un simple lissage du trait.
          const k = y * i.width + x;
          if ([0, 8, 16].some(o => Math.abs((p[k] >> o & 255) - (image[k] >> o & 255)) > 6) && [1, -1, i.width, -i.width].every(n => p[k + n] === p[k])) v[z] = (v[z] || 0) + 1;
        }
        window.image = p; return v;
      }, b); };
    await changements();
    for (const z of Object.keys(pts)) {
      const b = await page.locator('.pastille').nth((z - 1) % 12).boundingBox(); await stylet(b.x + b.width / 2, b.y + b.height / 2);
      await stylet(pts[z].x, pts[z].y); await page.waitForTimeout(330);
      if (Object.keys(pts).length == z) { await photo(`fete-${d}`); await page.waitForTimeout(2000); }
      if (r === 'vivants' && Object.keys(pts).length == z) break;   // il s'anime : voir tester-vivants.js
      const v = await changements();
      for (const autre in v) if (autre !== z) {
        deborde++; console.log(`        zone ${z} touche la zone ${autre} (${v[autre]} points)`);
      }
      if (!v[z]) deborde++;
    }
    ok(`${d} : aucune couleur ne déborde`, deborde === 0);
    ok(`${d} : tout se remplit`, Object.values(await couleurs()).every(c => c !== '#fff'));
    await photo(`2-${d}`);
    await doigt('#maison');
  }
  await photo('3-choisir-colorie');
  if (!partie || partie === 'gestes') {

  await aller(page, doigt, 'coloriage', 'loutre');
  const p = (await points())[1];
  if (partie) for (const q of Object.values(await points())) await stylet(q.x, q.y);
  await page.waitForTimeout(500);
  let a = JSON.stringify(await couleurs());
  await page.waitForTimeout(400); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(400);
  ok('doigt ou paume sur la feuille : aucune trace', JSON.stringify(await couleurs()) === a);
  // Stylet au repos depuis plus de 5 s : la tape du doigt colorie, la main posée non.
  await page.waitForTimeout(5100);
  const etat = async () => JSON.stringify(await couleurs()), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await T('touchStart', [{ x: p.x, y: p.y }]); await page.waitForTimeout(700); await T('touchEnd', []); await page.waitForTimeout(350);
  ok('main posée longtemps : aucune trace', await etat() === a);
  await T('touchStart', [{ x: p.x, y: p.y, id: 1 }, { x: p.x + 60, y: p.y + 30, id: 2 }]); await T('touchEnd', []); await page.waitForTimeout(350);
  ok('main posée en plusieurs points : aucune trace', await etat() === a);
  await T('touchStart', [{ x: p.x, y: p.y }]); await T('touchMove', [{ x: p.x + 80, y: p.y }]); await T('touchEnd', []); await page.waitForTimeout(350);
  ok('main qui glisse : aucune trace', await etat() === a);
  await doigt('.pastille:nth-child(9)'); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(400);
  ok('tape du doigt : la zone se colorie', (await couleurs())[1] === '#9c623c');
  await doigt('#annuler'); ok('et s’annule', await etat() === a);
  const bt = await page.locator('button:visible').evaluateAll(l => Math.min(...l.map(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))));
  ok('boutons de 80 px au moins', bt >= 80, `${bt} px`);
  await doigt('#recommencer'); await page.waitForTimeout(100); await photo('4-recommencer');
  ok('un simple appui : feuille blanche', Object.values(await couleurs()).every(c => c === '#fff'));
  await doigt('#recommencer');   // un deuxième appui ne change rien : un seul « annuler » suffit
  await doigt('#annuler'); ok('annuler retrouve le dessin effacé', JSON.stringify(await couleurs()) === a);
  const ref = await couleurs();
  for (let i = 0; i < 25; i++) { const b = await page.locator('.pastille').nth(i % 2 + 2).boundingBox(); await stylet(b.x + 40, b.y + 60); await stylet(p.x, p.y); }
  for (let i = 0; i < 25; i++) { const [x, y] = await centre('#annuler'); await stylet(x, y); }
  ok('25 retours en arrière', JSON.stringify(await couleurs()) === JSON.stringify(ref));

  // Dernier geste puis fermeture brutale, sans attendre.
  { const b = await page.locator('.pastille').nth(8).boundingBox(); await stylet(b.x + 40, b.y + 60); await stylet(p.x, p.y); await page.waitForTimeout(60); }
  a = JSON.stringify({ ...ref, 1: '#9c623c' });
  await page.setViewportSize({ width: 1024, height: 1366 }); await page.waitForTimeout(400);
  ok('rotation : dessin gardé', JSON.stringify(await couleurs()) === a); await photo('5-portrait');
  const dedans = await page.evaluate(() => [...document.querySelectorAll('#atelier button,#feuille svg')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  ok('portrait : tout tient à l’écran', dedans);
  await page.evaluate(() => navigator.serviceWorker.ready); await ctx.close();
  serveur.close(); serveur.closeAllConnections();   // plus de serveur du tout : comme en mode avion
  ctx = await chromium.launchPersistentContext(profil, options); await ouvrir();
  ok('fermée puis rouverte sans réseau : dessin retrouvé', JSON.stringify(await couleurs()) === a);
  { const b = await page.locator('.pastille').nth(3).boundingBox(); await stylet(b.x + 40, b.y + 60); await stylet(p.x, p.y); await page.waitForTimeout(300); await page.reload(); await page.waitForSelector('#feuille svg'); }
  ok('enregistre sans réseau', (await couleurs())[1] === '#ff8a1f');
  await doigt('#maison'); await page.setViewportSize({ width: 1024, height: 1366 }); await photo('6-choisir-portrait');
  }
  ok('aucune requête vers un autre site', !ailleurs.length, ailleurs.join(' ')); ok('aucune erreur', !erreurs.length, erreurs.join(' | '));
  await ctx.close(); fs.rmSync(profil, { recursive: true, force: true });
  console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon'); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
