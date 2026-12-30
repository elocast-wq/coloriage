// Contrôle de l'import (image, photo, PDF), des albums, du partage et de la sauvegarde.
// Les exemples sont fabriqués ici, à partir de nos propres dessins. Avec un dossier en argument : fabrique seulement les exemples, pour safari.py.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const racine = path.join(__dirname, '..'), captures = process.env.CAPTURES, tmp = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'import-'));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let echecs = 0; const ok = (nom, v, info = '') => { if (!v) echecs++; console.log(v ? '  ok  ' : 'ÉCHEC ', nom, info); };
async function exemples(b) {
  const p = await b.newPage({ viewport: { width: 1000, height: 900 } }), svg = n => fs.readFileSync(path.join(racine, `dessins/${n}.svg`), 'utf8'), f = n => path.join(tmp, n);
  const poser = async (html, w, h) => { await p.setViewportSize({ width: w, height: h }); await p.setContent('<body style="margin:0;background:#fff">' + html); };
  await poser(svg('robot'), 1000, 900); await p.screenshot({ path: f('image.png') });
  await poser(`<div style="position:absolute;inset:0;background:repeating-linear-gradient(8deg,#6b4a2e 0 40px,#5c3d24 40px 83px)"></div><div style="box-sizing:border-box;position:absolute;left:170px;top:230px;width:1150px;height:1560px;background:#f3efe4;transform:rotate(2.2deg);padding:150px 40px">${svg('tortue')}</div><div style="position:absolute;inset:0;background:linear-gradient(115deg,#0000 20%,#0008 95%)"></div>`, 1500, 2000);
  await p.screenshot({ path: f('photo.jpg'), type: 'jpeg', quality: 70 });
  await poser('<svg viewBox="0 0 700 700" fill="none" stroke="#444" stroke-width="2.500"><path d="M356 80A220 220 0 1 1 342 80"/><circle cx="270" cy="260" r="40"/><circle cx="430" cy="260" r="40"/><path d="M60 660V560H200V660Z"/></svg>', 700, 700); await p.screenshot({ path: f('trous.png') });
  // Une feuille de site : logo encadré tout près du dessin, mentions sur le côté, nom du site en bas.
  await poser(`<div style="position:absolute;left:120px;top:76px;width:560px">${svg('herisson')}</div><div style="position:absolute;left:18px;top:28px;font:bold 26px sans-serif;border:2px solid;border-radius:6px;padding:2px 8px">Mon titre de feuille</div><div style="position:absolute;left:745px;top:40px;writing-mode:vertical-rl;font:11px sans-serif">Mentions du site, tous droits, une longue phrase sur le bord de la page, une longue phrase sur le bord de la page</div><div style="position:absolute;left:6px;top:965px;font:bold 20px sans-serif">SITE-EXEMPLE.FR</div>`, 780, 1000); await p.screenshot({ path: f('site.png') });
  await p.setContent('<style>@page{size:A4;margin:12mm}section{break-after:page}svg{width:100%}</style>' + ['chat', 'fusee', 'ours'].map(n => `<section>${svg(n)}</section>`).join('')); await p.pdf({ path: f('feuilles.pdf') });
  fs.writeFileSync(f('faux.pdf'), 'pas un pdf'); fs.writeFileSync(f('faux.json'), '{"a":1}');
  await p.close(); return f;
}
(async () => {
  const serveur = http.createServer((q, r) => { const f = path.join(racine, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
  const url = `http://localhost:${serveur.address().port}/`, b = await chromium.launch(), f = await exemples(b); if (process.argv[2]) process.exit(0);
  const erreurs = [], ailleurs = [];
  let ctx, page;
  const ouvrir = async () => {
    ctx = await b.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, deviceScaleFactor: captures ? 2 : 1 }); page = await ctx.newPage();
    await page.addInitScript(() => { window.partages = []; navigator.canShare = () => true; navigator.share = async d => { window.partages.push({ nom: d.files[0].name, type: d.files[0].type, actif: navigator.userActivation.isActive, texte: d.files[0].type.includes('json') ? await d.files[0].text() : '', taille: d.files[0].size }); }; });
    page.on('pageerror', e => erreurs.push(e.message)); page.on('console', m => ['error', 'warning'].includes(m.type()) && !/willReadFrequently/.test(m.text()) && erreurs.push(m.text()));
    page.on('request', r => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(url)) ailleurs.push(r.url()); });
    await page.goto(url); await page.waitForSelector('.rayon svg');
  };
  const attendre = ms => page.waitForTimeout(ms), photo = async n => captures && page.screenshot({ path: path.join(captures, n + '.png') });
  const tape = async s => { const l = typeof s === 'string' ? page.locator(s).first() : s; await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await attendre(80); };
  const bouton = t => page.locator('#parents button', { hasText: t }).first(), titre = t => page.waitForSelector(`#parents h1:text("${t}")`, { timeout: 20000 });
  const parents = async () => {
    if (await page.locator('#atelier').isVisible()) { await tape('#maison'); await page.waitForSelector('#choix:not([hidden])'); }
    if (await page.locator('#choix').isVisible()) { await tape('#retour'); await page.waitForSelector('#accueil:not([hidden])'); }
    const r = await page.locator('#reglages').boundingBox(); await page.mouse.move(r.x + 20, r.y + 20); await page.mouse.down(); await attendre(3100); await page.mouse.up();
    await titre('Espace parent'); for (const c of '0411') await tape(page.locator('.clavier button', { hasText: c }).first()); await page.waitForSelector('.ligne.va');
  };
  const choisir = async (declencheur, fichier) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), tape(declencheur)]); await c.setFiles(fichier); };
  const pret = () => page.waitForFunction(() => /zones à colorier|même zone/.test(document.querySelector('.message')?.textContent ?? ''), null, { timeout: 20000 }).then(() => page.locator('.message').textContent());
  const table = nom => page.evaluate(nom => new Promise(ok => { const r = indexedDB.open('marius'); r.onsuccess = () => { r.result.transaction(nom).objectStore(nom).getAll().onsuccess = e => { ok(e.target.result.map(x => ({ ...x, png: undefined }))); r.result.close(); }; }; }), nom);

  await ouvrir(); await photo('i0-accueil'); ok('accueil sans texte', (await page.evaluate(() => document.body.innerText)).trim() === ''); ok('accueil : 7 rayons', await page.locator('.rayon').count() === 7);
  await parents(); await photo('i1-menu');

  // Une image, avec des numéros, dans un nouvel album.
  await choisir(bouton('Ajouter des coloriages'), f('image.png')); await titre('Préparer la feuille'); let t = await pret(); await photo('i2-preparer'); ok('image : zones trouvées', parseInt(t) >= 26, t);
  const nbNoir = () => page.evaluate(() => { const c = document.querySelector('.preparer canvas:not(.recadrer canvas)'), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] < 90; return n; });
  const n1 = await nbNoir(); await page.locator('[data-nom=epaisseur]').fill('3'); await attendre(200); await pret(); const n2 = await nbNoir(); ok('le curseur épaissit les traits dans l\'aperçu', n2 > n1 * 1.2, `${n1} -> ${n2}`); await page.locator('[data-nom=epaisseur]').fill('0'); await attendre(200); await pret();
  const fidele = async nom => {   // les traits de la feuille finale sont exactement ceux de l'aperçu
    const v = await page.evaluateHandle(() => document.querySelector('.preparer canvas:not(.recadrer canvas)')); await tape(bouton('Continuer')); await titre('Ranger la feuille'); await page.waitForSelector('#parents .grande img');
    const [differents, noirs] = await page.evaluate(async v => { const i = document.querySelector('#parents .grande img'), lire = async s => { const c = new OffscreenCanvas(500, 450), g = c.getContext('2d'); g.drawImage(s, 0, 0, 500, 450); return g.getImageData(0, 0, 500, 450).data; }; await i.decode(); const a = await lire(v), b = await lire(i); let d = 0, n = 0; for (let k = 0; k < a.length; k += 4) { const x = a[k] < 60 && a[k + 1] < 60, y = b[k] < 60 && b[k + 1] < 60; n += x; d += x && b[k] > 200 || y && Math.max(a[k], a[k + 1], a[k + 2]) > 200; } return [d, n]; }, v);
    ok(`${nom} : la feuille finale est fidèle à l'aperçu`, noirs > 2000 && differents < noirs * .005, `${differents} points sur ${noirs}`);
  };
  await fidele('image'); await photo('i3-ranger');
  await tape(bouton('Préparer aussi')); await titre('Les numéros');
  const toucherZones = async (n, liste) => { await tape(page.locator('.choix-numeros button').nth(n)); for (const z of liste) { const p = await page.evaluate(z => { const e = document.querySelector(`.numeroter [data-z="${z}"]`), m = e.getScreenCTM(), b = e.getBBox(); for (let y = b.y + 6; y < b.y + b.height; y += 6) for (let x = b.x + 6; x < b.x + b.width; x += 6) { const q = new DOMPoint(x, y).matrixTransform(m); if ([[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([i, j]) => document.elementFromPoint(q.x + i, q.y + j) === e)) return [q.x, q.y]; } }, z); if (p) { await page.touchscreen.tap(...p); await attendre(30); } } };
  const nb = await page.locator('.numeroter [data-z]').count(), zones = Array.from({ length: nb }, (_, i) => i + 1);
  await toucherZones(0, zones.slice(0, 5)); await toucherZones(1, zones.slice(5, 10)); await toucherZones(2, zones.slice(10, 15)); await tape(page.locator('.nuancier button').nth(19)); await toucherZones(0, [zones[0]]); await toucherZones(0, [zones[0]]); await photo('i4-numeros');
  await tape(bouton('Enregistrer les numéros')); await titre('Ranger la feuille'); ok('trois numéros enregistrés', await bouton('Par numéros : 3').count() === 1);
  await page.locator('#parents input[type=text]').fill('Mes robots'); await tape(bouton('Créer l\'album')); await titre('Feuille ajoutée');
  // La photo d'une page posée sur une table.
  await choisir(bouton('Ajouter une autre'), f('photo.jpg')); await titre('Préparer la feuille'); t = await pret(); await photo('i5-photo'); ok('photo : page trouvée, table enlevée', parseInt(t) >= 12 && parseInt(t) < 40, t);
  { const p = page.locator('.poignee').first(), r = await p.boundingBox(), w = await page.evaluate(() => document.querySelector('.recadrer .zone').style.width); await page.mouse.move(r.x + 28, r.y + 28); await page.mouse.down(); await page.mouse.move(r.x + 60, r.y + 28, { steps: 4 }); await page.mouse.up(); await attendre(150); await pret(); ok('un coin du cadre se tire', w !== await page.evaluate(() => document.querySelector('.recadrer .zone').style.width)); }
  await fidele('photo'); await tape(page.locator('.vignettes button', { hasText: 'Mes robots' })); await titre('Feuille ajoutée');
  // Un trait mal fermé : « fermer les petits trous » sépare le rond du fond.
  await choisir(bouton('Ajouter une autre'), f('trous.png')); await titre('Préparer la feuille'); await page.locator('[data-nom=trous]').fill('0'); await attendre(200); const a = parseInt(await pret()); await page.locator('[data-nom=trous]').fill('24'); await attendre(200); const c = parseInt(await pret()); ok('fermer les petits trous sépare les zones', c === a + 1, `${a} -> ${c}`); await photo('i6-trous'); await tape(bouton('Annuler')); await page.waitForSelector('.ligne.va');
  // Les textes du bord disparaissent, et l'interrupteur les rend.
  await choisir(bouton('Ajouter des coloriages'), f('site.png')); await titre('Préparer la feuille'); t = await pret(); await photo('i6-site'); const signes = () => page.evaluate(() => { const c = document.querySelector('.preparer canvas:not(.recadrer canvas)'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, noir = i => d[i * 4] < 90 && d[i * 4 + 1] < 90, vu = new Uint8Array(W * H); let n = 0; for (let i = 0; i < W * H; i++) if (!vu[i] && noir(i)) { n++; const p = [i]; vu[i] = 1; while (p.length) { const k = p.pop(); for (const q of [k - 1, k + 1, k - W, k + W]) if (q >= 0 && q < W * H && !vu[q] && noir(q)) { vu[q] = 1; p.push(q); } } } return n; });
  const sans = await signes(); await tape('.preparer [role=switch]'); await attendre(200); await pret(); const avec = await signes();
  ok('textes du bord enlevés, et rendus par l\'interrupteur', sans <= 8 && avec > sans + 15, `${sans} taches noires contre ${avec}, ${t}`); await tape(bouton('Annuler')); await page.waitForSelector('.ligne.va');
  // Un PDF de trois pages.
  await choisir(bouton('Ajouter des coloriages'), f('feuilles.pdf')); await titre('Quelle page ?'); await page.waitForFunction(() => document.querySelectorAll('.vignettes canvas').length >= 3, null, { timeout: 20000 }); await photo('i7-pdf');
  await tape(bouton('Page 2')); await titre('Préparer la feuille'); t = await pret(); ok('PDF : la page choisie est préparée', parseInt(t) >= 8, t); await fidele('PDF'); await page.locator('#parents input[type=text]').fill('Fusées'); await tape(bouton('Créer l\'album')); await titre('Feuille ajoutée'); await tape(bouton('Terminer'));
  const avantFaux = erreurs.length; await choisir(bouton('Ajouter des coloriages'), f('faux.pdf')); await titre('Ce fichier ne s\'ouvre pas'); erreurs.length = avantFaux; await tape(bouton('Retour'));
  // Plusieurs dessins d'un coup, avec un fichier abîmé au milieu, puis toutes les pages d'un PDF.
  const e1 = erreurs.length; await choisir(bouton('Ajouter des coloriages'), ['image.png', 'faux.pdf', 'photo.jpg', 'trous.png', 'site.png'].map(f)); await page.waitForSelector('#parents h1:text("4 dessins prêts")', { timeout: 30000 }); erreurs.length = e1; await attendre(300); await photo('i7-groupe');
  ok('groupe : 4 dessins prêts, le fichier abîmé est signalé', /faux\.pdf/.test(await page.locator('.message').textContent()) && await page.locator('.vignettes img').count() === 4);
  await tape(page.locator('.vignettes button').nth(1)); await titre('Préparer la feuille'); await pret(); await photo('i7-retouche'); await page.locator('[data-nom=epaisseur]').fill('2'); await attendre(200); await pret(); await tape(bouton('Garder ces réglages')); await titre('4 dessins prêts');
  await tape(page.locator('.vignettes button').nth(1)); await titre('Préparer la feuille'); await pret(); ok('groupe : les réglages d\'un dessin sont retrouvés', await page.locator('[data-nom=epaisseur]').inputValue() === '2'); await tape(bouton('Enlever ce dessin')); await titre('3 dessins prêts');
  await tape(bouton('Annuler')); await titre('Abandonner ces dessins ?'); await tape(bouton('Annuler')); await titre('3 dessins prêts');
  const f0 = (await table('feuilles')).length; await tape(bouton('Ranger les 3 dessins')); await titre('Ranger les 3 dessins'); await page.locator('#parents input[type=text]').fill('Plein'); await tape(bouton('Créer l\'album')); await titre('3 dessins ajoutés'); ok('groupe : tout est rangé dans l\'album', (await table('feuilles')).length === f0 + 3);
  await choisir(bouton('Ajouter d\'autres dessins'), f('feuilles.pdf')); await titre('Quelle page ?'); await tape(bouton('Prendre les 3 pages')); await titre('3 dessins prêts'); await tape(bouton('Ranger les 3 dessins')); await titre('Ranger les 3 dessins'); await tape(page.locator('.vignettes button', { hasText: 'Plein' })); await titre('3 dessins ajoutés'); const plein = (await table('albums')).find(a => a.nom === 'Plein').id; ok('PDF entier : les 3 pages rejoignent l\'album', (await table('feuilles')).filter(x => x.album === plein).length === 6);
  await tape(bouton('Terminer')); await tape(bouton('Albums et feuilles')); await tape(bouton('Plein')); await titre('Plein'); await tape(bouton('Supprimer cet album')); await tape(bouton('Oui, supprimer')); await titre('Albums et feuilles'); await attendre(200); await tape(bouton('Retour'));
  // Une couverture au choix.
  await tape(bouton('Albums et feuilles')); await titre('Albums et feuilles'); await tape(bouton('Fusées')); await titre('Fusées'); await choisir(bouton('Choisir une image'), f('photo.jpg')); await page.waitForFunction(() => [...document.querySelectorAll('#parents button')].some(b => b.textContent.includes('Remettre'))); ok('couverture enregistrée', /^data:image\/jpeg/.test((await table('albums')).find(a => a.nom === 'Fusées').couverture)); await photo('i8-album');
  await tape(bouton('Retour')); await tape(bouton('Retour')); await tape(bouton('Retour aux dessins')); await page.waitForSelector('.rayon[data-rayon^=album]');

  // Chez Marius : les albums, sans texte.
  await attendre(300); ok('accueil : les deux albums, sans texte', await page.locator('.rayon').count() === 9 && (await page.evaluate(() => document.body.innerText)).trim() === ''); await photo('i9-accueil');
  const boites = await page.evaluate(() => [...document.querySelectorAll('.rayon')].map(e => e.getBoundingClientRect()).every(r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)); ok('toutes les cartes tiennent à l\'écran', boites);
  await page.setViewportSize({ width: 1024, height: 1366 }); await attendre(200); ok('et en portrait', await page.evaluate(() => [...document.querySelectorAll('.rayon')].map(e => e.getBoundingClientRect()).every(r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight))); await photo('i9-portrait'); await page.setViewportSize({ width: 1366, height: 1024 });
  const albums = await table('albums'), robots = albums.find(a => a.nom === 'Mes robots').id;
  await tape(`[data-rayon=${robots}]`); await page.waitForSelector('#choix:not([hidden])'); await attendre(300); await photo('i10-album'); ok('album : cases, numéros, photo', await page.locator('#cartes .carte').count() === 3 && await page.locator('#cartes .carte.numeros').count() === 1);
  await tape('#cartes .carte.cases'); await page.waitForSelector('#feuille svg'); await attendre(300);
  // Chaque zone se remplit sans déborder ni laisser de liseré blanc contre les traits.
  const feuille = (await table('feuilles')).find(x => x.numeros), centre = z => page.evaluate(z => { const e = document.querySelector(`#feuille [data-z="${z}"]`), m = e.getScreenCTM(), b = e.getBBox(); let mieux = null; for (let y = b.y; y < b.y + b.height; y += 5) for (let x = b.x; x < b.x + b.width; x += 5) { const q = new DOMPoint(x, y).matrixTransform(m); let r = 0; while (r < 40 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([i, j]) => document.elementFromPoint(q.x + i, q.y + j)?.dataset?.z === String(z))) r += 4; if (!mieux || r > mieux[2]) mieux = [q.x, q.y, r]; } return mieux; }, z);
  await tape('[aria-label="Couleur 1"]'); for (const z of [1, 2, 3, 4, 5]) await page.touchscreen.tap(...(await centre(z)).slice(0, 2)); await attendre(500);
  const pleins = await page.evaluate(() => [1, 2, 3, 4, 5].map(z => document.querySelector(`#feuille [data-z="${z}"]`).getAttribute('fill'))); ok('par cases : les zones touchées se remplissent', pleins.every(c => c === '#ee3338'), pleins.join(' '));
  // Le crayon magique reste dans sa zone.
  await tape('[data-outil=magique]'); const cz = await centre(8), cdp = await ctx.newCDPSession(page), stylet = (type, x, y) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'left' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
  await stylet('mousePressed', cz[0], cz[1]); for (let i = 1; i <= 12; i++) await stylet('mouseMoved', cz[0] + i * 25 * (cz[0] > 683 ? -1 : 1), cz[1]); await stylet('mouseReleased', cz[0], cz[1]); await attendre(900);
  const sorti = await page.evaluate(() => { const c = document.querySelector('#feuille canvas'), s = document.querySelector('#feuille svg'), r = s.getBoundingClientRect(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dedans = 0, dehors = 0; for (let y = 4; y < c.height; y += 8) for (let x = 4; x < c.width; x += 8) if (d[(y * c.width + x) * 4 + 3] > 128) { const e = document.elementFromPoint(r.left + x / c.width * r.width, r.top + y / c.height * r.height); e?.dataset?.z === '8' ? dedans++ : dehors++; } return [dedans, dehors]; }); ok('crayon magique : le trait ne sort pas de la zone', sorti[0] > 10 && sorti[1] <= sorti[0] * .03, sorti.join(' dedans / dehors ')); await photo('i11-colorier');
  await page.reload(); await page.waitForSelector('#feuille svg'); await attendre(500); ok('rouvert sur la même feuille importée', await page.evaluate(() => document.querySelector('#feuille [data-z="1"]').getAttribute('fill')) === '#ee3338');
  // Par numéros jusqu'au bout.
  await tape('#maison'); await page.waitForSelector('#choix:not([hidden])'); await tape('#cartes .carte.numeros'); await page.waitForSelector('#feuille .etiquettes'); await attendre(300);
  for (let n = 0; n < feuille.numeros.length; n++) { await tape(page.locator('#palette .pastille').nth(n)); for (const z of feuille.numeros[n][1]) { await page.touchscreen.tap(...(await centre(z)).slice(0, 2)); await attendre(30); } } await attendre(600);
  ok('par numéros : le dessin importé se termine', (await table('oeuvres')).find(o => o.type === 'numeros')?.fini === true); await photo('i12-numeros');
  // Feuille blanche : l'œuvre précédente reste dans l'espace parent.
  await tape('#recommencer'); await attendre(300); await tape('#maison'); await page.waitForSelector('#choix:not([hidden])'); await attendre(300);
  ok('le coloriage recommencé est gardé', (await table('oeuvres')).some(o => o.id.includes('~') && o.actions.length > 3)); ok('aucune suppression chez Marius', await page.locator('#choix button:visible').evaluateAll(l => l.every(b => ['retour', 'avant', 'apres'].includes(b.id) || b.classList.contains('carte'))));
  await tape('#retour'); await page.waitForSelector('#accueil:not([hidden])'); ok('accueil : pas de galerie', !await page.locator('[data-rayon=galerie]').count());

  // Espace parent : partager, supprimer, sauvegarder.
  await parents(); await tape(bouton('Œuvres de Marius')); await titre('Œuvres de Marius'); await attendre(400); await photo('i14-oeuvres'); await tape(page.locator('.vignettes button').nth(1)); await page.waitForSelector('#parents button:text("Enregistrer dans Photos")', { timeout: 20000 }); await attendre(300); await photo('i15-oeuvre');
  await tape(bouton('Enregistrer dans Photos')); await attendre(200); let p = await page.evaluate(() => partages.at(-1)); ok('partage : une image PNG, juste après le toucher', p?.type === 'image/png' && p.actif && p.taille > 20000, JSON.stringify({ ...p, texte: undefined }));
  { const v = await page.evaluate(async () => { const i = document.querySelector('.grande'), c = document.createElement('canvas'); c.width = 500; c.height = 450; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 500, 450); const d = g.getImageData(0, 0, 500, 450).data; let noir = 0, vif = 0; for (let k = 0; k < d.length; k += 4) { noir += d[k] < 80 && d[k + 1] < 80 && d[k + 2] < 80; vif += Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]) > 90; } return [noir, vif]; }); ok('l\'image contient les traits et les couleurs', v[0] > 3000 && v[1] > 3000, v.join(' ')); }
  await tape(bouton('Retour')); await tape(bouton('Retour')); await tape(bouton('Sauvegarder tout')); await titre('Sauvegarde prête'); await photo('i16-sauvegarde'); await tape(bouton('Enregistrer le fichier')); await attendre(200); p = await page.evaluate(() => partages.at(-1)); const sauvegarde = f('sauvegarde.json'); fs.writeFileSync(sauvegarde, p.texte); ok('sauvegarde : un seul fichier', /^marius-sauvegarde-.*\.json$/.test(p.nom) && p.actif, `${p.taille} octets`);
  const avant = { o: (await table('oeuvres')).length, f: (await table('feuilles')).length };
  await tape(bouton('Retour')); await tape(bouton('Œuvres de Marius')); await titre('Œuvres de Marius'); await tape('.vignettes button'); await titre('Cette œuvre'); await tape(bouton('Supprimer cette œuvre')); await titre('Supprimer cette œuvre ?'); await tape(bouton('Annuler')); await titre('Cette œuvre'); ok('annuler ne supprime rien', (await table('oeuvres')).length === avant.o); await tape(bouton('Supprimer cette œuvre')); await titre('Supprimer cette œuvre ?'); await tape(bouton('Oui, supprimer')); await titre('Œuvres de Marius'); ok('supprimer une œuvre', (await table('oeuvres')).length === avant.o - 1);
  await tape(bouton('Retour')); await tape(bouton('Albums et feuilles')); await tape(bouton('Mes robots')); await titre('Mes robots'); await tape(bouton('Supprimer cet album')); await tape(bouton('Oui, supprimer')); await titre('Albums et feuilles'); await attendre(200); ok('supprimer un album enlève ses feuilles', (await table('feuilles')).length === 1 && (await table('albums')).length === 1);

  // Un nouvel iPad : on restaure tout.
  await ctx.close(); await ouvrir(); await parents(); const e0 = erreurs.length; await choisir(bouton('Restaurer'), f('faux.json')); await titre('Ce n\'est pas une sauvegarde'); erreurs.length = e0; await tape(bouton('Retour'));
  { const m = JSON.parse(fs.readFileSync(sauvegarde, 'utf8')); m.feuilles.push({ ...m.feuilles[0], id: 'feuille-piege', traits: '"/><script>alert(1)</script>' }); fs.writeFileSync(f('piege.json'), JSON.stringify(m)); }
  await choisir(bouton('Restaurer'), f('piege.json')); await titre('Restaurer cette sauvegarde ?'); await photo('i17-restaurer'); await tape(bouton('Restaurer')); await titre('C\'est restauré');
  ok('restauration complète, contenu suspect refusé', (await table('oeuvres')).length === avant.o && (await table('feuilles')).length === avant.f && !(await table('feuilles')).some(x => x.id === 'feuille-piege'));
  await tape(bouton('Retour')); await tape(bouton('Retour aux dessins')); await page.waitForSelector('.rayon[data-rayon^=album]'); await tape('[data-rayon^=album]'); await page.waitForSelector('#cartes .carte'); await tape('#cartes .carte'); await page.waitForSelector('#feuille svg'); ok('les œuvres restaurées se rouvrent', true);
  ok('aucune erreur', erreurs.length === 0, erreurs.join(' | ')); ok('aucune requête vers un autre site', ailleurs.length === 0, ailleurs.join(' '));
  await b.close(); serveur.close(); fs.rmSync(tmp, { recursive: true }); console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON'); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
