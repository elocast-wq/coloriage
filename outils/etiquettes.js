// Trouve où écrire le chiffre dans chaque zone, le plus gros possible, et l'enregistre dans js/places.js.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(), fichiers = fs.readdirSync(path.join(racine, 'dessins')).sort(), places = Object.fromEntries(fichiers.map(f => [f.replace('.svg', ''), {}]));
  const file = [...fichiers];
  // Quatre pages travaillent en même temps.
  await Promise.all([1, 2, 3, 4].map(async () => { const p = await b.newPage({ viewport: { width: 1000, height: 900 } }); for (let f; f = file.shift();) {
    const nom = f.replace('.svg', '');
    await p.setContent(`<style>body{margin:0}svg{display:block}</style>${fs.readFileSync(path.join(racine, 'dessins', f), 'utf8')}`);
    const nb = await p.evaluate(() => document.querySelectorAll('[data-z]').length), r = places[nom] = {};
    for (let z = 1; z <= nb; z++) {
      // Deux images : la zone telle qu'on la voit, puis sans les petits détails dessinés dessus.
      const vues = [];
      for (const details of [true, false]) {
        await p.evaluate(([z, d]) => { for (const e of document.querySelectorAll('[data-z]')) e.setAttribute('fill', e.dataset.z == z ? '#fff' : '#24202e'); for (const e of document.querySelectorAll('g[pointer-events]')) e.style.display = d ? '' : 'none'; }, [z, details]);
        // Le blanc des yeux ne fait partie d'aucune zone.
        await p.evaluate(() => document.querySelectorAll('g[pointer-events] [fill="#fff"]').forEach(e => e.setAttribute('fill', '#24202e')));
        vues.push((await p.screenshot()).toString('base64'));
      }
      r[z] = await p.evaluate(async vues => {
        const chercher = async b64 => {
          const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
          const W = 1000, H = 900, c = new OffscreenCanvas(W, H), g = c.getContext('2d'); g.drawImage(i, 0, 0);
          const d = g.getImageData(0, 0, W, H).data, S = new Int32Array((W + 1) * (H + 1));
          for (let y = 0; y < H; y++) for (let x = 0, l = 0; x < W; x++) { l += d[(y * W + x) * 4] > 200; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + l; }
          const plein = (x, y, w, h) => { const X = x + w, Y = y + h, q = W + 1; return x >= 0 && y >= 0 && X <= W && Y <= H && S[Y * q + X] - S[y * q + X] - S[Y * q + x] + S[y * q + x] === w * h; };
          for (const formes of [[0, 1], [2]]) for (let s = formes[0] ? .8 : 1.25; s >= (formes[0] ? .3 : .5); s -= .05) {
            let mieux = null; const marge = s < .7 ? 2 : 10;
            for (const empile of formes) {
              const w = Math.round([112, 50, 46][empile] * s) + marge, h = Math.round([70, 128, 68][empile] * s) + marge;
              for (let y = 4; y + h < H - 4; y += 3) for (let x = 4; x + w < W - 4; x += 3) {
                if (!plein(x, y, w, h)) continue;
                let m = 0; while (m < 60 && plein(x - m - 4, y - m - 4, w + 2 * m + 8, h + 2 * m + 8)) m += 4;   // la place la plus dégagée
                if (!mieux || m > mieux[5]) mieux = [Math.round(x + w / 2), Math.round(y + h / 2), Math.round(s * 100) / 100, empile, 0, m];
              }
            }
            if (mieux) return mieux.slice(0, 5);
          }
          return null;
        };
        const a = await chercher(vues[0]); if (a && a[2] >= .5) return a;
        const b = await chercher(vues[1]); if (!b || a && b[2] < a[2] * 1.3) return a;
        b[4] = [62, 66, 42][b[3]]; return b;
      }, vues);
    }
    if (process.argv[2] !== 'court' || Object.values(r).some(v => !v || v[2] < .5)) console.log(nom, Object.entries(r).filter(([, v]) => process.argv[2] !== 'court' || !v || v[2] < .5).map(([z, v]) => `${z}:${v ? v[2] + (v[4] ? 'f' : '') : 'RIEN'}`).join(' '));
  } }));
  await b.close();
  fs.writeFileSync(path.join(racine, 'js/places.js'), `// Fabriqué par outils/etiquettes.js : zone -> [x, y, taille, l'un sur l'autre, rond blanc].\nexport const PLACES = {\n${Object.entries(places).map(([n, r]) => `  ${n}: ${JSON.stringify(r).replace(/"/g, '')},`).join('\n')}\n};\n`);
})();
