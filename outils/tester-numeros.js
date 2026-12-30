// Contrôle du mode par numéros.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), aller = require('./aller.js');
const racine = path.join(__dirname, '..'), captures = process.env.CAPTURES, partie = process.argv[2];   // des dessins séparés par des virgules | gestes | carres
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
  // Une fausse voix, pour savoir ce que l'iPad dirait.
  await page.addInitScript(() => {
    window.dits = []; const v = [{ lang: 'fr-FR', localService: true, name: 'a' }, { lang: 'en-GB', localService: true, name: 'b' }, { lang: 'fr-FR', localService: false, default: true, name: 'internet' }];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => window.sansVoix ? v.slice(2) : v, speak: m => m.volume !== 0 && dits.push(`${m.text}/${m.lang}/${m.voice?.name}`), cancel() {} } });
  });
  await page.goto(url); await pret();
  const centre = async s => { const b = await page.locator(s).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const souris = (type, x, y, force = .5) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force });
  const tape = async s => { const [x, y] = await centre(s); await souris('mousePressed', x, y); await souris('mouseReleased', x, y); await attendre(120); };
  const FICHES = await page.evaluate(async () => { const { RAYONS } = await import('./js/dessins.js'); return ['numeros', 'carres'].flatMap(r => RAYONS[r].liste.map(d => [r, d.id, d.numeros])); });
  const pose = async (x, y) => { await souris('mousePressed', x, y); await souris('mouseReleased', x, y); };
  // Le centre de chaque étiquette, et la zone qui se trouve vraiment dessous.
  const etiquettes = () => page.evaluate(() => [...document.querySelectorAll('#feuille [data-pour]')].map(g => {
    const r = g.getBoundingClientRect(), z = g.dataset.pour, zone = (x, y) => document.elementFromPoint(x, y)?.closest('[data-z]')?.dataset.z;
    const b = [...g.querySelectorAll('.chiffre,.symbole')].map(e => e.getBoundingClientRect());
    return { z, x: r.left + r.width / 2, y: r.top + r.height / 2, h: Math.round(b[0].height), dedans: b.every(b => [[.1, .1], [.9, .1], [.1, .9], [.9, .9], [.5, .5]].every(([i, j]) => zone(b.left + b.width * i, b.top + b.height * j) === z)) };
  }));
  const couleurs = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#feuille [data-z]')].filter(e => e.dataset.z !== 'copie').map(e => [e.dataset.z, e.getAttribute('fill')])));
  const luit = () => page.evaluate(() => [...document.querySelectorAll('#feuille .luit')].map(e => Number(e.dataset.z)));
  const base = id => page.evaluate(id => new Promise(ok => { const r = indexedDB.open('marius'); r.onsuccess = () => { const q = r.result.transaction('oeuvres').objectStore('oeuvres').get(id); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), id);
  const memes = (a, b) => JSON.stringify([...a].sort((x, y) => x - y)) === JSON.stringify([...b].sort((x, y) => x - y));
  for (const [rayon, d, liste] of FICHES) {
    if (partie && !partie.split(',').includes(d)) continue;
    await aller(page, tape, rayon, d); await page.waitForSelector('#feuille .etiquettes'); await attendre(400);
    const nb = Object.keys(await couleurs()).length, toutes = liste.flatMap(l => l[1]);
    ok(`${d} : 3 à 5 couleurs, chaque zone a un numéro et un seul`, liste.length >= 3 && liste.length <= 5 && memes(toutes, Array.from({ length: nb }, (_, i) => i + 1)));
    const e = await etiquettes(), petites = e.filter(x => x.h < 26);
    ok(`${d} : chaque chiffre est dans sa zone`, e.length === nb && e.every(x => x.dedans), e.filter(x => !x.dedans).map(x => x.z).join(' '));
    console.log(`        hauteur des chiffres : ${Math.min(...e.map(x => x.h))} à ${Math.max(...e.map(x => x.h))} px ; sous 26 px : ${petites.map(x => `${x.z} (${x.h})`).join(' ') || 'aucun'}`);
    ok(`${d} : une pastille par couleur`, await page.locator('.pastille').count() === liste.length);
    await photo(`n1-${d}`);
    let faux = 0, lueurs = 0, mal = 0;
    for (let n = 0; n < liste.length; n++) {
      await tape(`.pastille:nth-child(${n + 1})`);
      if (!memes(await luit(), liste[n][1])) lueurs++;
      // D'abord toutes les zones restantes d'une autre couleur : rien ne doit changer.
      const avant = JSON.stringify(await couleurs());
      for (const x of e) if (!liste[n][1].includes(Number(x.z))) await pose(x.x, x.y);
      if (JSON.stringify(await couleurs()) !== avant) faux++;
      for (const x of e) if (liste[n][1].includes(Number(x.z))) await pose(x.x, x.y);
      await attendre(400);
      const c = await couleurs(); for (const z of liste[n][1]) if (c[z] !== liste[n][0]) mal++;
      if ((await luit()).length) lueurs++;
      if (n === 1) await photo(`n2-${d}`);
    }
    ok(`${d} : une mauvaise zone reste comme elle est`, !faux); ok(`${d} : les bonnes zones s’illuminent`, !lueurs); ok(`${d} : le dessin peut être terminé`, !mal && (await base(`numeros:${d}`)).fini);
    ok(`${d} : plus aucun chiffre à la fin`, await page.locator('#feuille [data-pour]:not(.faite)').count() === 0);
    await attendre(1900); await photo(`n3-${d}`); await tape('#maison'); await attendre(300);
  }
  if (!partie || partie === 'gestes') {
    await aller(page, tape, 'coloriage', 'loutre');
    await tape('.pastille:nth-child(1)'); const p = await page.locator('.page').boundingBox();
    await pose(p.x + 40, p.y + 40); await attendre(400); const cases = JSON.stringify(await couleurs());
    ok('par cases : 24 couleurs', await page.locator('.pastille').count() === 24);
    await aller(page, tape, 'numeros', 'loutre'); await page.waitForSelector('#feuille .etiquettes'); if (!partie) await tape('#recommencer'); await attendre(300);
    ok('par numéros : feuille à part, blanche', Object.values(await couleurs()).every(c => c === '#fff'));
    ok('aucun texte', await page.evaluate(() => !document.querySelector('#atelier').innerText.trim() && !document.querySelector('#atelier text')));
    const tailles = await page.locator('.pastille').evaluateAll(l => l.map(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)));
    ok('pastilles de 80 px au moins', Math.min(...tailles) >= 80, `${Math.round(Math.min(...tailles))} px`);
    const e = await etiquettes(), de = z => e.find(x => x.z == z), va = z => pose(de(z).x, de(z).y);
    await tape('.pastille:nth-child(4)'); await tape('.pastille:nth-child(1)');
    ok('chiffres prononcés en français, avec la voix de l’appareil', (await page.evaluate(() => dits)).join() === 'quatre/fr-FR/a,un/fr-FR/a', (await page.evaluate(() => dits)).join());
    await va(14); const bouge = await page.evaluate(() => document.querySelector('#feuille [data-z="14"]').getAnimations().some(a => !a.animationName));
    ok('mauvaise zone : elle bouge, reste blanche', bouge && (await couleurs())[14] === '#fff'); await photo('n4-gigote');
    await va(6); await va(7); await attendre(350); ok('bonnes zones coloriées', (await couleurs())[7] === '#ee3338');
    await tape('.pastille:nth-child(2)'); await va(7); await attendre(300); ok('une zone réussie ne change plus', (await couleurs())[7] === '#ee3338');
    await tape('#annuler'); await attendre(200); ok('annuler rend la zone et son chiffre', (await couleurs())[7] === '#fff' && await page.locator('#feuille [data-pour="7"].faite').count() === 0);
    const avant = JSON.stringify(await couleurs()); await page.reload(); await pret(); await attendre(400);
    ok('rouvert au même endroit, dans le même mode', JSON.stringify(await couleurs()) === avant && await page.locator('#feuille .etiquettes').count() === 1);
    await tape('#recommencer'); ok('feuille blanche', Object.values(await couleurs()).every(c => c === '#fff')); await tape('#annuler'); ok('puis annuler', JSON.stringify(await couleurs()) === avant);
    await aller(page, tape, 'coloriage', 'loutre'); await attendre(400); ok('retour aux cases : le coloriage est intact', JSON.stringify(await couleurs()) === cases && await page.locator('.pastille').count() === 24);
    await aller(page, tape, 'numeros', 'loutre'); await attendre(300); await page.setViewportSize({ width: 1024, height: 1366 }); await attendre(400); await photo('n5-portrait');
    const deborde = await page.evaluate(() => [...document.querySelectorAll('.pastille i,.page,#barre button,#outils button')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }).length);
    ok('portrait : tout tient à l’écran', !deborde && JSON.stringify(await couleurs()) === avant); await page.setViewportSize({ width: 1366, height: 1024 });
    // Anglais, puis sans voix, puis sans son.
    await tape('#maison'); await attendre(300); await photo('n6-choisir');
    await page.evaluate(() => { localStorage.setItem('anglais', 'oui'); }); await page.reload(); await pret(); await aller(page, tape, 'numeros', 'loutre'); await attendre(200);
    await tape('.pastille:nth-child(3)'); ok('option anglais', (await page.evaluate(() => dits)).join() === 'three/en-GB/b');
    await page.evaluate(() => { window.sansVoix = true; }); await tape('.pastille:nth-child(2)'); ok('aucune voix installée : on continue sans, jamais de voix internet', (await page.evaluate(() => dits)).length === 1 && await page.locator('.pastille:nth-child(2).active').count() === 1);
    await page.evaluate(() => { localStorage.setItem('son', 'non'); }); await page.reload(); await pret(); await tape('.pastille:nth-child(3)'); ok('sons coupés : pas de voix', (await page.evaluate(() => dits)).length === 0);
    // Des appuis très rapprochés sur les cartes, les flèches et la maison ne cassent rien.
    await tape('#maison'); await attendre(300);
    { const f = await centre('#apres'), g = await centre('#avant'); for (const q of [f, f, f, g, f]) await pose(...q); await attendre(500);
      ok('flèches très rapides : une page de cartes', await page.locator('#cartes .carte').count() > 0 && await page.locator('#points .ici').count() === 1);
      const c1 = await centre('#cartes .carte:nth-child(1)'), c2 = await centre('#cartes .carte:nth-child(2)'); await pose(...c1); await pose(...c2); await attendre(600);
      ok('deux cartes presque en même temps : une seule feuille', await page.locator('#feuille .page').count() === 1 && await page.locator('#choix').isHidden()); }
  }
  if (!partie || partie === 'carres') {
    // Les rayons de l'accueil.
    await page.goto(url); await pret();
    if (await page.locator('#atelier').isVisible()) { await tape('#maison'); await tape('#retour'); }
    const tient = () => page.evaluate(() => [...document.querySelectorAll('.carte,.rond:not(.cache),#points i')].filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
    const chevauche = () => page.evaluate(() => { const l = [...document.querySelectorAll('.carte,.rond:not(.cache)')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); return l.some((a, i) => l.some((b, j) => j > i && a.left < b.right - 6 && b.left < a.right - 6 && a.top < b.bottom - 6 && b.top < a.bottom - 6)); });
    ok('accueil : 7 rayons', await page.locator('.rayon').count() === 7); await attendre(300);
    for (const [forme, w, h] of [['paysage', 1366, 1024], ['portrait', 1024, 1366]]) {
      await page.setViewportSize({ width: w, height: h }); await attendre(300); await photo(`r-accueil-${forme}`);
      ok(`${forme}, accueil : tout tient à l’écran`, await tient() && !await chevauche());
      for (const [r, n] of [['coloriage', 24], ['numeros', 24], ['chiffres', 10], ['carres', 18], ['libre', 9]]) {
        await tape(`.rayon[data-rayon=${r}]`); await page.waitForSelector('#choix:not([hidden])'); await attendre(250);
        while (await page.locator('#avant:not(.cache)').count()) { await tape('#avant'); await attendre(250); }
        let total = 0, bien = true;
        for (let k = 1; ; k++) {
          total += await page.locator('#cartes .carte').count(); bien &&= await tient() && !await chevauche(); await photo(`r-${r}-${k}-${forme}`);
          if (!await page.locator('#apres:not(.cache)').count()) break;
          await tape('#apres'); await attendre(250);
        }
        ok(`${forme}, ${r} : ${n} dessins, tout tient à l’écran`, total === n && bien, `${total}`);
        ok(`${forme}, ${r} : aucun texte`, (await page.evaluate(() => document.body.innerText)).trim() === '' && !await page.locator('text').count());
        await tape('#retour'); await attendre(200);
      }
    }
    await page.setViewportSize({ width: 1366, height: 1024 }); await attendre(200);
    // Glisser d'un carré à l'autre.
    await aller(page, tape, 'carres', 'carre-pomme'); await attendre(300); if (!partie) await tape('#recommencer');
    const p = await page.locator('.page').boundingBox(), C = (x, y) => [p.x + (x + .5) * p.width / 10, p.y + (y + .5) * p.height / 9], poses = async () => Object.values(await couleurs()).filter(c => c !== '#fff').length;
    const glisse = async (a, b) => { await souris('mousePressed', ...C(...a)); for (let k = 1; k <= 20; k++) await souris('mouseMoved', ...C(a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20)); await souris('mouseReleased', ...C(...b)); await attendre(400); };
    await tape('.pastille:nth-child(1)'); await glisse([1, 4], [8, 4]); ok('glisser remplit les bons carrés, saute les autres', await poses() === 7, `${await poses()}`); await photo('c1-glisse');
    await glisse([1, 5], [8, 5]); ok('deuxième rangée', await poses() === 15, `${await poses()}`);
    await tape('#annuler'); await attendre(200); ok('annuler enlève toute la rangée', await poses() === 7, `${await poses()}`);
    await attendre(5200); const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    { const [x, y] = C(1, 6), [u] = C(8, 6); await T('touchStart', [{ x, y }]); for (let k = 1; k <= 20; k++) await T('touchMove', [{ x: x + (u - x) * k / 20, y }]); await T('touchEnd', []); await attendre(400); }
    ok('le doigt aussi', await poses() === 15, `${await poses()}`);
    const n = await poses(); await page.reload(); await pret(); await attendre(400); ok('rouvert : mosaïque retrouvée', await poses() === n);
    await tape('#maison'); await attendre(300); ok('la maison ramène à la bonne page du rayon', await page.locator('#choix[data-rayon=carres] [data-dessin=carre-pomme]').isVisible()); await photo('c2-choisir');
    // Le chiffre est dit à l'ouverture.
    await page.evaluate(() => { localStorage.setItem('son', 'oui'); localStorage.setItem('anglais', 'non'); }); await page.goto('about:blank'); await page.goto(url); await pret();
    await aller(page, tape, 'chiffres', 'chiffre-8'); ok('le chiffre ouvert est prononcé', (await page.evaluate(() => dits)).join() === 'huit/fr-FR/a', (await page.evaluate(() => dits)).join());
  }
  ok('aucune erreur', !erreurs.length, erreurs.join(' | '));
  console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon');
  await ctx.close(); serveur.close(); fs.rmSync(profil, { recursive: true, force: true }); process.exit(echecs ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
