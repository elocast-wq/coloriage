// Contrôle du crayon magique, du dessin libre, du stylet et de l'espace parent.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), aller = require('./aller.js');
const racine = path.join(__dirname, '..'), captures = process.env.CAPTURES, partie = process.argv[2];   // magique | libre | main
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
let echecs = 0;
const ok = (nom, v, info = '') => { if (!v) echecs++; console.log(v ? '  ok  ' : 'ÉCHEC ', nom, info); };
(async () => {
  const serveur = http.createServer((q, r) => { const f = path.join(racine, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
  const url = `http://localhost:${serveur.address().port}/`, profil = fs.mkdtempSync(path.join(os.tmpdir(), 'marius-'));
  const ctx = await chromium.launchPersistentContext(profil, { viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true });
  const page = ctx.pages()[0], cdp = await ctx.newCDPSession(page), erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message)); page.on('console', m => ['error', 'warning'].includes(m.type()) && !/willReadFrequently/.test(m.text()) && erreurs.push(m.text()));
  const attendre = ms => page.waitForTimeout(ms), photo = n => captures && page.screenshot({ path: path.join(captures, n + '.png') });
  const pret = () => page.waitForSelector('.ecran:not([hidden]) .carte svg, #feuille svg');
  await page.goto(url); await pret();
  const centre = async s => { const b = await page.locator(s).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const souris = (type, x, y, force = .5) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force });
  const tape = async s => { const [x, y] = await centre(s); await souris('mousePressed', x, y); await souris('mouseReleased', x, y); await attendre(120); };
  let cadre; const viser = async () => { const b = await page.locator('.page').boundingBox(); cadre = b; };
  const P = (x, y) => [cadre.x + x / 1000 * cadre.width, cadre.y + y / 900 * cadre.height];
  const trait = async (pts, force = .5) => {
    await souris('mousePressed', ...P(...pts[0]), force);
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25); for (let k = 1; k <= n; k++) await souris('mouseMoved', ...P(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), typeof force === 'function' ? force(i + k / n) : force); }
    await souris('mouseReleased', ...P(...pts.at(-1)), 0); await attendre(120);
  };
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // Points dessinés sur la couche, tous les 4 pixels, avec la zone qui se trouve dessous.
  const dessines = () => page.evaluate(() => {
    const c = document.querySelector('.page canvas'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data, r = document.querySelector('.page').getBoundingClientRect(), v = {}; let total = 0;
    for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) if (d[(y * c.width + x) * 4 + 3] > 60) { total++; 
      // Une zone n'est comptée que si le point est franchement dedans, à plus de 2 px de tout bord.
      const zs = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([a, b]) => document.elementFromPoint(r.left + x / c.width * r.width + a, r.top + y / c.height * r.height + b)?.closest('[data-z]')?.dataset.z ?? '-');
      if (zs.every(z => z === zs[0])) v[zs[0]] = (v[zs[0]] || 0) + 1; }
    return { total, v };
  });
  const empreinte = () => page.evaluate(() => { const c = document.querySelector('.page canvas'), p = document.createElement('canvas'); p.width = 200; p.height = 180; const g = p.getContext('2d'); g.drawImage(c, 0, 0, 200, 180); return Array.from(g.getImageData(0, 0, 200, 180).data); });
  const ecart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 24) n++; return n; };
  const base = () => page.evaluate(() => new Promise(ok => { const r = indexedDB.open('marius'); r.onsuccess = () => { const q = r.result.transaction('oeuvres').objectStore('oeuvres').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map(o => ({ id: o.id, gestes: o.actions.length, fond: !!o.fond, fini: o.fini, couvertes: Object.keys(o.couvertes) }))); }; }; }));
  const zigzag = (x0, y0, x1, y1, pas) => { const l = []; for (let y = y0, s = 0; y <= y1; y += pas, s ^= 1) l.push([s ? x1 : x0, y], [s ? x0 : x1, y]); return l; };

  if (!partie || partie === 'magique') {
    await aller(page, tape, 'coloriage', 'pelleteuse'); await viser(); await tape('[data-outil=magique]'); await tape('[data-taille="2"]'); await tape('.pastille:nth-child(1)');
    await trait(zigzag(300, 440, 990, 640, 40)); await attendre(400); await photo('m1-magique');
    let d = await dessines(); const zs = Object.keys(d.v);
    ok('crayon magique : la couleur reste dans la zone de départ', zs.length === 1 && d.total > 2000, JSON.stringify(d.v));
    ok('zone bien recouverte : comptée comme finie', (await base())[0].couvertes.length === 1);
    const e1 = await empreinte();
    await tape('.pastille:nth-child(6)'); await trait([[400, 60], [900, 60], [100, 330], [900, 700]]); await attendre(400);
    d = await dessines(); ok('trait parti du ciel : rien sur la pelleteuse', Object.keys(d.v).every(z => z === '1' || z === zs[0]), JSON.stringify(d.v));
    await photo('m2-ciel');
    { const e = await empreinte(); await tape('#recommencer'); await attendre(400); const vide = ecart(e, await empreinte()); await tape('#annuler'); await attendre(500); ok('feuille blanche efface le crayon, annuler le rend', vide > 500 && ecart(e, await empreinte()) < 20, `${vide} puis ${ecart(e, await empreinte())}`); }
    await tape('#annuler'); await attendre(500); ok('annuler enlève seulement le dernier trait', ecart(e1, await empreinte()) < 20, `écart ${ecart(e1, await empreinte())}`);
    await page.reload(); await pret(); await attendre(900); ok('rouvert : crayon identique', ecart(e1, await empreinte()) < 20);
    // Remplir par-dessus le crayon, puis annuler.
    await viser(); await tape('[data-outil=remplir]'); await tape('.pastille:nth-child(3)'); await souris('mousePressed', ...P(420, 560)); await souris('mouseReleased', ...P(420, 560)); await attendre(500);
    d = await dessines(); ok('remplir remplace le crayon', d.total < 20, JSON.stringify(d)); await tape('#annuler'); await attendre(500);
    ok('annuler rend le crayon', ecart(e1, await empreinte()) < 20);
    // Finir le reste au remplissage : la fête doit venir.
    const pts = await page.evaluate(z0 => { const r = document.querySelector('.page').getBoundingClientRect(), o = {}; for (let y = 10; y < r.height; y += 9) for (let x = 10; x < r.width; x += 9) { const z = document.elementFromPoint(r.left + x, r.top + y)?.closest('[data-z]')?.dataset.z; if (z && z !== z0) o[z] = [r.left + x, r.top + y]; } return Object.values(o); }, zs[0]);
    for (const p of pts) { await souris('mousePressed', ...p); await souris('mouseReleased', ...p); await attendre(30); }
    await attendre(200); ok('crayon + remplissage : dessin terminé', (await base())[0].fini);
    await attendre(1800); await tape('#maison'); await attendre(400); await photo('m3-choisir');
  }
  if (!partie || partie === 'libre') {
    await aller(page, tape, 'libre', 'mer'); await viser(); await tape('[data-taille="1"]');
    const vague = (y, k = 60) => Array.from({ length: 25 }, (_, i) => [80 + i * 34, y + Math.sin(i / 2) * k]);
    const couleur = n => tape(`.pastille:nth-child(${n})`);
    await tape('[data-outil=feutre]'); await couleur(1); await trait(vague(120));
    await tape('[data-outil=crayon]'); await couleur(8); await trait(vague(230));
    await tape('[data-outil=pinceau]'); await couleur(5); await trait(vague(340), t => Math.min(1, .05 + t / 25)); await couleur(2); await trait(vague(380), .6);
    let d0 = (await dessines()).total;
    await tape('[data-outil=feutre]'); await tape('[data-taille="0"]'); await couleur(7); await trait([[100, 480], [500, 480]], .004); let d1 = (await dessines()).total;
    ok('appui très léger : trait visible', d1 - d0 > 100, `${d1 - d0} points`);
    await trait([[100, 510], [500, 510]], 1); ok('appui fort : trait plus épais', (await dessines()).total - d1 > (d1 - d0) * 1.1, `${(await dessines()).total - d1} points`);
    await tape('[data-outil=gomme]'); await tape('[data-taille="1"]'); d0 = (await dessines()).total; await trait([[450, 60], [450, 420]]); ok('la gomme efface', (await dessines()).total < d0 - 500);
    await tape('[data-outil=tampon]'); await attendre(250); await photo('l1-tampons');
    const noms = await page.$$eval('#tampons button', l => l.map(e => e.dataset.tampon)); ok('10 tampons', noms.length === 10);
    ok('tampons de 80 px au moins', await page.$$eval('#tampons button', l => l.every(e => e.getBoundingClientRect().width >= 80)));
    for (let i = 0; i < 10; i++) { if (i) await tape('[data-outil=tampon]'); await tape(`[data-tampon=${noms[i]}]`); await couleur(i + 1); const [x, y] = P(130 + (i % 5) * 185, 600 + Math.floor(i / 5) * 190); await souris('mousePressed', x, y); await souris('mouseReleased', x, y); }
    await attendre(300); await photo('l2-libre');
    const e2 = await empreinte();
    await page.setViewportSize({ width: 1024, height: 1366 }); await attendre(300); await photo('l3-portrait');
    ok('rotation : dessin identique', ecart(e2, await empreinte()) === 0);
    ok('portrait : tout tient à l’écran', await page.evaluate(() => [...document.querySelectorAll('#atelier button,.page')].filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })));
    await page.setViewportSize({ width: 1366, height: 1024 }); await attendre(200); await viser();
    // Beaucoup de gestes : les plus anciens sont figés dans une image, sans que rien ne bouge.
    await tape('[data-outil=feutre]'); await tape('[data-taille="0"]');
    for (let i = 0; i < 80; i++) { const [x, y] = P(40 + i * 11, 30); await souris('mousePressed', x, y); await souris('mouseMoved', x + 4, y + 12); await souris('mouseReleased', x + 4, y + 12, 0); }
    await attendre(1500); const b = (await base()).find(o => o.id === 'libre:mer'); ok('dessin long : reste léger', b.fond && b.gestes <= 90, JSON.stringify(b));
    const e3 = await empreinte(); await page.reload(); await pret(); await attendre(1500); ok('rouvert : dessin long identique', ecart(e3, await empreinte()) < 40, `écart ${ecart(e3, await empreinte())}`);
    for (let i = 0; i < 30; i++) await tape('#annuler'); await attendre(1200); await viser();
    ok('30 retours en arrière après réouverture', (await base()).find(o => o.id === 'libre:mer').gestes === b.gestes - 30);
    // Fermeture juste après un trait.
    await trait([[600, 200], [900, 260]]); const e4 = await empreinte(); await page.reload(); await pret(); await attendre(1500); ok('fermé juste après un trait : rien de perdu', ecart(e4, await empreinte()) < 40);
    // Fluidité : temps entre deux images pendant un long trait au pinceau.
    await viser(); await tape('[data-outil=pinceau]'); await tape('[data-taille="2"]');
    await page.evaluate(() => { window.temps = []; let t0 = performance.now(); (function f(t) { temps.push(t - t0); t0 = t; if (temps.length < 400) requestAnimationFrame(f); })(t0); });
    await trait(zigzag(60, 60, 940, 860, 160)); const t = await page.evaluate(() => temps.slice(5).sort((a, b) => a - b)); ok('fluidité (sans carte graphique ici)', true, `médiane ${t[t.length >> 1].toFixed(0)} ms, 95 % sous ${t[Math.floor(t.length * .95)].toFixed(0)} ms`);
    await aller(page, tape, 'libre', 'ciel'); await attendre(300); await photo('l4-ciel'); await aller(page, tape, 'libre', 'route'); await attendre(300); await photo('l5-route');
  }
  if (!partie || partie === 'main') {
    ok('aucun texte visible', (await page.evaluate(() => document.body.innerText)).trim() === '');
    await aller(page, async s => { await attendre(300); await page.touchscreen.tap(...await centre(s)); await attendre(200); }, 'libre', 'blanche'); await attendre(300); await viser();
    await page.touchscreen.tap(...await centre('[data-outil=feutre]')); await attendre(150);
    const doigt = async (a, b) => { const [x, y] = P(...a), [u, v] = P(...b); await T('touchStart', [{ x, y }]); for (let k = 1; k <= 10; k++) await T('touchMove', [{ x: x + (u - x) * k / 10, y: y + (v - y) * k / 10 }]); await T('touchEnd', []); await attendre(200); };
    await doigt([100, 100], [500, 200]); let n = (await dessines()).total; ok('le doigt dessine', n > 200, `${n} points`);
    { const [x, y] = P(700, 700); await T('touchStart', [{ x, y }]); await attendre(700); await T('touchEnd', []); await attendre(200); ok('main posée sans bouger : aucune trace', (await dessines()).total === n); }
    { const [x, y] = P(700, 700); await T('touchStart', [{ x, y, id: 1 }]); await T('touchStart', [{ x, y, id: 1 }, { x: x + 50, y: y + 40, id: 2 }]); await T('touchMove', [{ x: x - 90, y, id: 1 }, { x: x - 40, y: y + 40, id: 2 }]); await T('touchEnd', []); await attendre(200); ok('main posée en plusieurs points : aucune trace', (await dessines()).total === n); }
    { const [x, y] = P(700, 700); await T('touchStart', [{ x, y }]); for (let k = 1; k < 9; k++) await T('touchMove', [{ x: x + k * 6, y }]); await attendre(400); await souris('mousePressed', ...P(200, 500)); await attendre(100); await T('touchEnd', []); await souris('mouseReleased', ...P(200, 500)); await attendre(250);
      const m = (await dessines()).total - n; ok('paume avant le stylet : sa trace disparaît', m > 0 && m < 200, `${m} points, le point du stylet`); n += m; }
    await doigt([100, 400], [500, 400]); ok('juste après le stylet : les doigts sont ignorés', (await dessines()).total === n);
    await tape('#maison'); await attendre(300); await tape('#retour'); await attendre(300);
    // Espace parent
    const [gx, gy] = await centre('#reglages'); await souris('mousePressed', gx, gy); await attendre(2000); await souris('mouseReleased', gx, gy); await attendre(100); ok('appui de 2 s : l’espace parent reste fermé', await page.locator('#parents').isHidden());
    await souris('mousePressed', gx, gy); await attendre(3200); await souris('mouseReleased', gx, gy); await attendre(150); ok('appui de 3 s : code demandé', await page.locator('.code').isVisible()); await photo('p1-code');
    const touche = c => tape(`.clavier button:has-text("${c}")`);
    for (const c of '1234') await touche(c); await attendre(500);
    ok('mauvais code : reste fermé', await page.locator('.clavier').isVisible());
    for (const c of '0411') await touche(c); await attendre(200); ok('bon code : menu ouvert', await page.locator('.ligne.va').count() === 6); await tape('.ligne.va:has-text("Réglages")'); ok('réglages ouverts', await page.locator('[role=switch]').count() === 3); await photo('p2-reglages');
    await tape('[role=switch]'); await tape('#parents button:has-text("Retour")'); await tape('.fermer'); await aller(page, tape, 'libre', 'blanche'); await attendre(5300); await viser(); n = (await dessines()).total;
    await doigt([100, 600], [500, 600]); ok('réglage « doigt » désactivé : le doigt ne dessine plus', (await dessines()).total === n);
    await trait([[100, 700], [500, 700]]); ok('mais le stylet oui', (await dessines()).total > n);
  }
  ok('aucune erreur', !erreurs.length, erreurs.join(' | '));
  await ctx.close(); fs.rmSync(profil, { recursive: true, force: true });
  console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon'); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
