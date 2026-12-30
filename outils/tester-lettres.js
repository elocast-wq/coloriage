// Les lettres à suivre : chacune se termine au stylet, le trait reste dans la lettre, le guide passe d'un trait à l'autre.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..'), captures = process.env.CAPTURES, types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
let echecs = 0; const ok = (n, v, i = '') => { if (!v) echecs++; console.log(v ? '  ok  ' : 'ÉCHEC ', n, i); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(racine, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0), b = await chromium.launch(), erreurs = [];
  const page = await b.newPage({ viewport: { width: 1366, height: 1024 }, hasTouch: true }), cdp = await page.context().newCDPSession(page);
  await page.addInitScript(() => { window.dits = []; const v = [{ lang: 'fr-FR', localService: true, default: true, name: 'a' }, { lang: 'en-GB', localService: true, name: 'b' }]; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => v, speak: m => m.volume !== 0 && dits.push(m.text), cancel() {} } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; });
  page.on('pageerror', e => erreurs.push(e.message)); await page.goto(`http://localhost:${srv.address().port}/`); await page.waitForSelector('.rayon svg');
  const attendre = ms => page.waitForTimeout(ms), photo = async n => captures && page.screenshot({ path: path.join(captures, n + '.png') });
  const souris = (type, x, y) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: .5 });
  const tape = async s => { const r = await page.locator(s).first().boundingBox(); await souris('mousePressed', r.x + r.width / 2, r.y + r.height / 2); await souris('mouseReleased', r.x + r.width / 2, r.y + r.height / 2); await attendre(60); };
  const suivre = async (points, dx = 0) => { const r = await page.locator('.page').boundingBox(), P = ([x, y]) => [r.x + (x + dx) / 1000 * r.width, r.y + y / 900 * r.height]; await souris('mousePressed', ...P(points[0])); for (const p of points) await souris('mouseMoved', ...P(p)); await souris('mouseReleased', ...P(points.at(-1))); await attendre(30); };
  const traces = id => page.evaluate(async id => { const { FICHES } = await import('./js/dessins.js'); return FICHES[id].traces.map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); const l = p.getTotalLength(), n = Math.ceil(l / 45); return Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength(l * i / n); return [q.x, q.y]; }); }); }, id);
  const fini = id => page.evaluate(async id => { const s = await import('./js/stockage.js'); await s.attendre(); return (await s.toutLire()).find(o => o.dessin === id && !o.id.includes('~'))?.fini; }, id), guide = () => page.locator('.demo .etoile').count();
  // Rien ne sort de la lettre : on lit la couche dessinée et la forme de la lettre.
  const dehors = () => page.evaluate(() => { const c = document.querySelector('.page canvas'), r = document.querySelector('.page').getBoundingClientRect(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = 0, n = 0; for (let y = 0; y < c.height; y += 10) for (let x = 0; x < c.width; x += 10) if (d[(y * c.width + x) * 4 + 3] > 200) { document.elementsFromPoint(r.left + x / c.width * r.width, r.top + y / c.height * r.height).some(e => e.dataset.z) ? n++ : a++; } return [n, a]; });
  await photo('l0-accueil'); await tape('[data-rayon=lettres]'); await page.waitForSelector('#choix:not([hidden])'); await attendre(200); await photo('l1-choix'); ok('sans texte', (await page.evaluate(() => document.body.innerText)).trim() === '');
  // Le prénom entier, lettre après lettre.
  { await tape('#cartes [data-dessin=prenom-marius]'); await page.waitForSelector('.demo .etoile', { state: 'attached' }); await attendre(700); await photo('p1'); const t = await traces('prenom-marius'); let saute = 0;
    for (const [n, p] of t.entries()) { if (!await guide()) saute++; if (n === t.length - 1) ok('prénom : pas fini avant le dernier trait', !await fini('prenom-marius')); await suivre(p, n % 2 ? 5 : -5); if (n === 5) { await attendre(500); await photo('p2'); } }
    await attendre(150); ok('prénom : les 12 traits, guidés un par un', t.length === 12 && !saute && await fini('prenom-marius') && !await guide()); const [n, a] = await dehors(); ok('prénom : rien ne dépasse', n > 1000 && a < n * .02, `${n}/${a}`);
    ok('prénom : il est dit à l\'ouverture et à la fin', (await page.evaluate(() => dits.splice(0))).join() === 'Marius,Marius'); await attendre(1500); ok('puis les félicitations', (await page.evaluate(() => dits.splice(0))).join() === 'Bravo Marius, t\'es le plus fort !'); await photo('p3'); await tape('#maison'); await page.waitForSelector('#choix:not([hidden])'); await attendre(200); }
  const lettres = 'abcdefghijklmnopqrstuvwxyz', rates = [], sorties = [], etapes = [];
  for (const l of lettres) {
    const id = `lettre-${l}`; while (!await page.locator(`#cartes [data-dessin=${id}]`).count()) { await tape('#apres'); await attendre(200); }
    await tape(`#cartes [data-dessin=${id}]`); await page.waitForSelector('.demo .etoile', { state: 'attached' }); await attendre(60);
    const t = await traces(id); if (l === 'a') { await attendre(700); await photo('l2-a'); }
    for (const [n, p] of t.entries()) { if (!await guide()) etapes.push(l + n); await suivre(p, n % 2 ? 10 : -10); if (l === 'a' && !n) { await attendre(500); await photo('l3-a1'); } }
    await attendre(80); if (!await fini(id) || await guide()) rates.push(l);
    const [n, a] = await dehors(); if (a > n * .02 || n < 100) sorties.push(`${l} ${n}/${a}`); if ('bgr'.includes(l)) { await attendre(1500); await photo('l4-' + l); }
    await tape('#maison'); await page.waitForSelector('#choix:not([hidden])'); await attendre(60);
  }
  ok('les 26 lettres se terminent en suivant les pointillés', !rates.length, rates.join(' ')); ok('le trait reste dans la lettre', !sorties.length, sorties.join(' | ')); ok('le guide montre chaque trait restant', !etapes.length, etapes.join(' '));
  const dits = await page.evaluate(() => window.dits); ok('la lettre est dite', dits[0] === 'a' && dits.includes('i grec') && dits.includes('zède'));
  // Tracer à moitié, à côté, annuler, recommencer, rouvrir.
  const aller = async id => { for (let i = 0; i < 4 && !await page.locator(`#cartes [data-dessin=${id}]`).count(); i++) { await tape('#avant'); await attendre(250); } await tape(`#cartes [data-dessin=${id}]`); await page.waitForSelector('#feuille .demo', { state: 'attached' }); await attendre(200); };
  await aller('lettre-l'); await tape('#recommencer'); await attendre(150); ok('feuille blanche : le guide revient', await guide() === 1); const [L] = await traces('lettre-l');
  await suivre(L.slice(0, 6)); ok('à moitié : pas fini, le guide reste', !await fini('lettre-l') && await guide() === 1); await suivre([[80, 100], [90, 400], [80, 800]]); await attendre(100); ok('à côté : rien ne se passe, aucune trace', (await dehors())[1] < 5 && await guide() === 1);
  await suivre([[250, 450], [450, 450]]); await attendre(100); ok('en débordant : le contour noir reste net', await page.evaluate(() => { const c = document.querySelector('.page canvas'), d = c.getContext('2d').getImageData(0, Math.round(c.height / 2), c.width, 1).data, a = x => d[Math.round(x / 1000 * c.width) * 4 + 3]; return a(294) === 0 && a(406) === 0 && a(330) > 200; })); await tape('#annuler');
  await suivre(L.slice(4)); await attendre(100); ok('repris en deux fois : terminé', await fini('lettre-l') && !await guide()); await tape('#annuler'); await attendre(150); ok('annuler : le guide revient', await guide() === 1);
  // Au-delà de 90 gestes, les anciens sont figés dans une image : le chemin déjà suivi reste acquis.
  for (let i = 0; i < 95; i++) await suivre([[90, 100 + i], [95, 110 + i]]); await attendre(1500); ok('beaucoup de gestes : le début du chemin reste acquis', await page.evaluate(async () => { const s = await import('./js/stockage.js'); await s.attendre(); const o = (await s.toutLire()).find(o => o.id === 'trace:lettre-l'); return o.fond && o.base.points[0].length >= 5; }));
  await suivre(L.slice(4)); await attendre(200); ok('et la lettre se termine', !await guide());
  await page.reload(); await page.waitForSelector('#feuille .demo', { state: 'attached' }); await attendre(500); ok('rouverte : lettre retrouvée, encore finie', !await guide() && (await dehors())[0] > 100);
  const s = await page.evaluate(async () => { const m = await import('./js/sauvegarde.js'), f = (await m.sauvegarder()).fichier; return (await m.lireSauvegarde(f)).oeuvres.filter(o => o.type === 'trace').length; }); ok('les lettres sont dans la sauvegarde', s >= 26, `${s}`);
  await page.setViewportSize({ width: 1024, height: 1366 }); await attendre(300); await photo('l5-portrait'); await tape('#maison'); await attendre(300); await tape('#retour'); await attendre(300); await photo('l6-accueil-portrait');
  ok('aucune erreur', !erreurs.length, erreurs.join(' | ')); await b.close(); srv.close(); console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON'); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
