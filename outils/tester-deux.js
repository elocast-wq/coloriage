// Deux iPads : échanger les feuilles et les sauvegardes sans jamais perdre une œuvre. Et l'affichage sur les autres tailles d'iPad.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..'), types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
let echecs = 0; const ok = (n, v, i = '') => { if (!v) echecs++; console.log(v ? '  ok  ' : 'ÉCHEC ', n, i); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(racine, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0), url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), erreurs = [];
  const ipad = async () => { const p = await (await b.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true })).newPage(); p.on('pageerror', e => erreurs.push(e.message)); await p.goto(url); await p.waitForSelector('.rayon svg'); return p; };
  const A = await ipad(), B = await ipad();
  const poser = (p, t) => p.evaluate(async t => { const s = await import('./js/stockage.js'); await s.toutRanger(t); }, t);
  const lire = (p, t) => p.evaluate(async t => (await import('./js/stockage.js')).toutLire(t), t);
  const envoyer = async (de, a, seules = false) => { const txt = await de.evaluate(async x => (await (await import('./js/sauvegarde.js')).sauvegarder(x)).fichier.text(), seules); await a.evaluate(async t => { const m = await import('./js/sauvegarde.js'); await m.restaurer(await m.lireSauvegarde(new File([t], 'x.json'))); }, txt); return JSON.parse(txt); };
  const o = (z, le, plus = {}) => ({ id: 'cases:loutre', format: 3, type: 'cases', dessin: 'loutre', base: { couleurs: {}, crayon: {} }, actions: z.map(([n, c]) => ({ k: 'f', z: String(n), c })), couvertes: {}, fini: false, modifieLe: le, ...plus });
  const feuille = (id, album) => ({ id, album, creeLe: 1, zones: 1, formes: ['M0 0L1000 0L1000 900L0 900Z'], traits: 'M10 10L90 10L90 90Z', places: { 1: [500, 450, 1, 0, 0] } });
  await poser(A, { oeuvres: [o([[2, '#ee3338'], [3, '#ffd21f']], 100)], albums: [{ id: 'album-a', nom: 'Pompiers', couverture: null, creeLe: 1 }], feuilles: [feuille('feuille-a', 'album-a')], fonds: [] });
  await poser(B, { oeuvres: [o([[2, '#2a62e0']], 200)], albums: [{ id: 'album-b', nom: 'pompiers', couverture: null, creeLe: 1 }], feuilles: [feuille('feuille-b', 'album-b')], fonds: [] });
  await B.evaluate(async () => (await import('./js/reglages.js')).regler('anglais', true));
  const f = await envoyer(A, B, true); ok('feuilles seules : le fichier ne contient ni œuvre ni réglage', !f.oeuvres.length && !f.fonds.length && !Object.keys(f.reglages).length);
  ok('feuilles seules : œuvres et réglages de l\'autre iPad intacts', (await lire(B, 'oeuvres')).length === 1 && await B.evaluate(async () => (await import('./js/reglages.js')).reglages.anglais));
  ok('même nom d\'album : un seul album, deux feuilles', (await lire(B, 'albums')).length === 1 && (await lire(B, 'feuilles')).every(x => x.album === 'album-b') && (await lire(B, 'feuilles')).length === 2);
  await envoyer(A, B); let l = await lire(B, 'oeuvres'); ok('fichier plus ancien : les deux versions sont gardées', l.length === 2 && l.find(x => x.id === 'cases:loutre').actions[0].c === '#2a62e0' && l.some(x => x.id.includes('~r') && x.actions.length === 2));
  await envoyer(A, B); ok('restaurer deux fois ne fait pas de double', (await lire(B, 'oeuvres')).length === 2);
  await envoyer(B, A); l = await lire(A, 'oeuvres'); ok('fichier plus récent : l\'ancienne version locale est gardée à part', l.length === 2 && l.find(x => x.id === 'cases:loutre').actions[0].c === '#2a62e0' && l.find(x => x.id.includes('~r')).actions.length === 2);
  await poser(A, { oeuvres: [o([[2, '#2a62e0'], [4, '#1f9e4c']], 300)] }); await envoyer(A, B); l = await lire(B, 'oeuvres'); ok('une œuvre simplement continuée remplace la précédente', l.length === 2 && l.find(x => x.id === 'cases:loutre').actions.length === 2);
  // Une œuvre avec une image de fond (beaucoup de gestes) garde son image quand elle est mise de côté.
  await B.evaluate(async () => { const s = await import('./js/stockage.js'); const w = (await s.toutLire()).find(x => x.id === 'cases:loutre'); await s.toutRanger({ oeuvres: [{ ...w, fond: true, modifieLe: 250 }], fonds: [{ id: w.id, png: new Uint8Array([1, 2, 3]).buffer }] }); });
  await envoyer(A, B); ok('l\'image de fond suit l\'œuvre mise de côté', await B.evaluate(async () => { const s = await import('./js/stockage.js'), w = (await s.toutLire()).find(x => x.fond); return w?.id.includes('~r') && (await s.lireFond(w.id))?.byteLength === 3; }));
  // Beaucoup d'albums, puis toutes les tailles d'iPad.
  await poser(B, { albums: Array.from({ length: 12 }, (_, i) => ({ id: `album-x${i}`, nom: `Album ${i}`, couverture: null, creeLe: i })), feuilles: Array.from({ length: 12 }, (_, i) => feuille(`feuille-x${i}`, `album-x${i}`)) });
  await A.reload(); await A.waitForSelector('.rayon svg'); await B.evaluate(() => localStorage.setItem('ouvert', '')); await B.reload(); await B.waitForSelector('.rayon svg');
  const tailles = [[1366, 1024], [1376, 1032], [1210, 834], [1194, 834], [1180, 820], [1112, 834], [1080, 810], [1024, 768], [1133, 744]];
  const dehors = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || Math.min(r.width, r.height) < 60).map(([e, r]) => `${e.id || e.className}:${Math.round(r.width)}x${Math.round(r.height)}@${Math.round(r.left)},${Math.round(r.top)}`), sel);
  const toutes = async (p, nom, sel) => { const m = []; for (const [w, h] of tailles) for (const v of [[w, h], [h, w]]) { await p.setViewportSize({ width: v[0], height: v[1] }); await p.waitForTimeout(60); const d = await dehors(p, sel); if (d.length) m.push(`${v.join('x')} ${d.slice(0, 3).join(' ')}`); } ok(nom, !m.length, m.join(' | ')); await p.setViewportSize({ width: 1366, height: 1024 }); };
  ok('20 cartes sur l\'accueil', await B.locator('.rayon').count() === 20);
  await toutes(A, 'accueil : tout tient sur chaque iPad', '.rayon'); await toutes(B, 'accueil avec 13 albums', '.rayon');
  const va = async (p, s) => { const r = await p.locator(s).first().boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(500); };
  await va(A, '[data-rayon=chiffres]'); await toutes(A, 'liste des chiffres', '#cartes .carte,.rond'); await va(A, '#retour'); await va(A, '[data-rayon=coloriage]'); await toutes(A, 'liste des dessins', '#cartes .carte,.rond'); await va(A, '#cartes .carte'); await toutes(A, 'coloriage : feuille, outils et couleurs', '#feuille svg,#outils button,#barre button,.pastille:not(.active)');
  ok('aucune erreur', !erreurs.length, erreurs.join(' | ')); await b.close(); srv.close(); console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON'); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
