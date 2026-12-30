// Transforme une image, une photo ou une page de PDF en feuille à colorier : fond blanc, traits noirs nets, zones fermées.
// Tout se passe sur l'iPad. Feuille : 1000 × 900 ; calculs sur une grille K fois plus fine.
export const L = 1000, H = 900, MARGE = 22;
const K = 1.4, W = L * K, HT = H * K, N = W * HT;
const toile = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const borne = (v, a, b) => Math.max(a, Math.min(b, v));

/* La clarté d'un morceau d'image, réduit à w × h. Une couleur vive compte comme claire, seul le noir est de l'encre. */
function clarte(source, r, w, h) {
  // Une grande photo est réduite par moitiés : les traits fins ne disparaissent pas.
  let c = source, { x, y, w: cw, h: ch } = r;
  while (cw > w * 2 && ch > h * 2) { const t = toile(cw / 2, ch / 2), g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, t.width, t.height); g.drawImage(c, x, y, cw, ch, 0, 0, t.width, t.height); c = t; x = y = 0; cw = t.width; ch = t.height; }
  const t = toile(w, h), g = t.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, t.width, t.height); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, cw, ch, 0, 0, t.width, t.height);
  const d = g.getImageData(0, 0, t.width, t.height).data, v = new Float32Array(t.width * t.height);
  for (let i = 0; i < v.length; i++) v[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255;
  t.width = 0; return v;
}
function flou(v, w, h, fois = 1) {
  let a = v;
  for (let f = 0; f < fois; f++) for (const pas of [1, w]) {
    const b = new Float32Array(a.length);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const debut = pas === 1 ? x === 0 : y === 0, fin = pas === 1 ? x === w - 1 : y === h - 1;
      b[i] = (a[debut ? i : i - pas] + 2 * a[i] + a[fin ? i : i + pas]) / 4;
    }
    a = b;
  }
  return a;
}
/* Enlève les ombres : chaque point est comparé à la clarté du papier tout autour. */
function sansOmbre(v, w, h) {
  const T = 24, tw = Math.ceil(w / T), th = Math.ceil(h / T), t = new Float32Array(tw * th);
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const l = [];
    for (let y = j * T; y < Math.min(h, (j + 1) * T); y += 3) for (let x = i * T; x < Math.min(w, (i + 1) * T); x += 3) l.push(v[y * w + x]);
    l.sort((a, b) => a - b); t[j * tw + i] = l[Math.floor(l.length * .9)];
  }
  const tri = [...t].sort((a, b) => a - b), blanc = tri[Math.floor(tri.length * .9)] || 1, max = new Float32Array(t.length);
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    let m = blanc * .5;
    for (let b = Math.max(0, j - 2); b <= Math.min(th - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(tw - 1, i + 2); a++) m = Math.max(m, t[b * tw + a]);
    max[j * tw + i] = m;
  }
  const f = flou(max, tw, th, 2), r = new Float32Array(v.length);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    const a = borne(x / T - .5, 0, tw - 1), b = borne(y / T - .5, 0, th - 1), i = Math.floor(a), j = Math.floor(b), i2 = Math.min(tw - 1, i + 1), j2 = Math.min(th - 1, j + 1), u = a - i, z = b - j;
    r[k] = Math.min(1, v[k] / ((f[j * tw + i] * (1 - u) + f[j * tw + i2] * u) * (1 - z) + (f[j2 * tw + i] * (1 - u) + f[j2 * tw + i2] * u) * z));
  }
  return r;
}
/* Le meilleur seuil entre le papier et l'encre (méthode d'Otsu). */
function seuil(v, bas, haut) {
  const h = new Float64Array(256); for (const x of v) h[Math.floor(borne(x, 0, 1) * 255)]++;
  let total = 0, n = 0, s = 0, mieux = -1, r = .6; for (let i = 0; i < 256; i++) total += i * h[i];
  for (let i = 0; i < 255; i++) { n += h[i]; s += i * h[i]; if (!n || n === v.length) continue; const e = (s / n - (total - s) / (v.length - n)) ** 2 * n * (v.length - n); if (e > mieux) { mieux = e; r = (i + 1) / 255; } }
  return borne(r, bas, haut);
}
/* Les taches d'un masque : appelle voir(points, boîte) pour chacune. */
function taches(m, w, h, voir) {
  const vu = new Uint8Array(m.length), pile = new Int32Array(m.length);
  for (let d = 0; d < m.length; d++) {
    if (!m[d] || vu[d]) continue;
    let n = 1, x0 = w, y0 = h, x1 = 0, y1 = 0; pile[0] = d; vu[d] = 1;
    for (let k = 0; k < n; k++) {
      const i = pile[k], x = i % w, y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) { const j = b * w + a; if (m[j] && !vu[j]) { vu[j] = 1; pile[n++] = j; } }
    }
    voir(pile.subarray(0, n), [x0, y0, x1, y1]);
  }
}

/* Sur une photo, trouve la page posée sur la table. Renvoie un cadre en points de l'image. */
export function trouverPage(source) {
  const g = Math.min(1, 200 / Math.max(source.width, source.height)), w = Math.round(source.width * g), h = Math.round(source.height * g), tout = { x: 0, y: 0, w: source.width, h: source.height };
  const v = clarte(source, tout, w, h), s = seuil(v, .2, .9) * .82, m = new Uint8Array(w * h);
  // Les traits du dessin sont bouchés : il reste la grande tache claire du papier.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let c = 0; for (let b = -2; b <= 2 && !c; b++) for (let a = -2; a <= 2; a++) { const i = x + a, j = y + b; if (i >= 0 && j >= 0 && i < w && j < h && v[j * w + i] > s) { c = 1; break; } } m[y * w + x] = c; }
  let boite = null, aire = 0; const page = new Uint8Array(w * h);
  taches(m, w, h, (p, b) => { if (p.length > aire) { aire = p.length; boite = b; page.fill(0); for (const i of p) page[i] = 1; } });
  let dedans = 0, dehors = 0, n = 0; for (let i = 0; i < v.length; i++) page[i] ? dedans += v[i] : (dehors += v[i], n++);
  if (!boite || aire < w * h * .2 || n < w * h * .04 || dehors / n > dedans / aire * .8) return tout;
  let [x0, y0, x1, y1] = boite;
  const plein = (a, b, c, d) => { let k = 0, t = 0; for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) { t++; k += page[y * w + x]; } return k / t; };
  while (x1 - x0 > w * .2 && y1 - y0 > h * .2) {   // on resserre jusqu'à ne plus voir la table
    const c = [plein(x0, y0, x0, y1), plein(x0, y0, x1, y0), plein(x1, y0, x1, y1), plein(x0, y1, x1, y1)], i = c.indexOf(Math.min(...c));
    if (c[i] > .88) break;
    if (i === 0) x0++; else if (i === 1) y0++; else if (i === 2) x1--; else y1--;
  }
  x0 += 2; y0 += 2; x1 -= 2; y1 -= 2;
  return { x: x0 / g, y: y0 / g, w: (x1 - x0) / g, h: (y1 - y0) / g };
}

/* Les titres, logos et mentions du bord : une bande allongée de plusieurs petits signes, à l'écart du dessin. */
function textesDuBord(m, w, h) {
  const R = Math.round(Math.max(w, h) * .012), gros = new Uint8Array(m.length), signes = [], textes = [], reste = m.slice();
  // Le dessin principal est mis à part : un logo collé à ses cheveux reste un logo.
  let grand = 0, principal = null;
  taches(m, w, h, (p, b) => { signes.push(b); const a = (b[2] - b[0]) * (b[3] - b[1]); if (a > grand) { grand = a; principal = p.slice(); } });
  if (principal) for (const i of principal) reste[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (reste[y * w + x]) for (let b = Math.max(0, y - R); b <= Math.min(h - 1, y + R); b++) gros.fill(1, b * w + Math.max(0, x - R), b * w + Math.min(w, x + R + 1));
  taches(gros, w, h, (p, [x0, y0, x1, y1]) => {
    const l = x1 - x0 + 1 - 2 * R, t = y1 - y0 + 1 - 2 * R, dans = signes.filter(b => b[0] >= x0 && b[1] >= y0 && b[2] <= x1 && b[3] <= y1).length;
    const bande = l >= 4 * t && l > w * .15 && t < h * .1 && (y1 - R < h * .14 || y0 + R > h * .86) || t >= 4 * l && t > h * .15 && l < w * .1 && (x1 - R < w * .14 || x0 + R > w * .86);
    if (bande && dans >= 5) textes.push([x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h]);
  });
  return textes;
}
/* Les traits d'une image, nettoyés, avec les poussières, les bords de page et les zones à « oublier » en moins. */
function encre(source, r, w, h, poussiere, oublier = []) {
  const v = sansOmbre(flou(clarte(source, r, w, h), w, h), w, h), s = seuil(v, .5, .8), m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = v[i] < s ? 1 : 0;
  const boite = [w, h, 0, 0];
  taches(m, w, h, (p, [x0, y0, x1, y1]) => {
    const bord = x0 < 3 && x1 < w * .05 || y0 < 3 && y1 < h * .05 || x1 > w - 4 && x0 > w * .95 || y1 > h - 4 && y0 > h * .95;
    if (p.length < poussiere || bord || oublier.some(o => x0 >= o[0] * w - 1 && y0 >= o[1] * h - 1 && x1 <= o[2] * w + 1 && y1 <= o[3] * h + 1)) { for (const i of p) m[i] = 0; return; }
    boite[0] = Math.min(boite[0], x0); boite[1] = Math.min(boite[1], y0); boite[2] = Math.max(boite[2], x1); boite[3] = Math.max(boite[3], y1);
  });
  return { m, boite };
}
/* Distance de chaque point au point marqué le plus proche (Felzenszwalb et Huttenlocher). */
function distances(m, w, h) {
  const INF = 1e12, d = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : INF;
  const passe = (depart, pas, l) => {
    for (let i = 0; i < l; i++) f[i] = d[depart + i * pas];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < l; q++) {
      let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    for (let q = 0, j = 0; q < l; q++) { while (z[j + 1] < q) j++; d[depart + q * pas] = (q - v[j]) ** 2 + f[v[j]]; }
  };
  for (let x = 0; x < w; x++) passe(x, w, h);
  for (let y = 0; y < h; y++) passe(y * w, 1, w);
  const r = new Float32Array(d.length); for (let i = 0; i < r.length; i++) r[i] = Math.sqrt(Math.min(d[i], 1e8));
  return r;
}
const LISSE = 7;   // efface les marches d'escalier d'une petite image, garde les vrais angles
/* Première étape, une fois par cadrage : la distance de chaque point au bord des traits (négative dans l'encre). */
export function lireTraits(source, cadre, sansTextes = true) {
  const g = Math.min(1, 700 / Math.max(cadre.w, cadre.h)), pw = Math.max(8, Math.round(cadre.w * g)), ph = Math.max(8, Math.round(cadre.h * g));
  let { boite: b } = encre(source, cadre, pw, ph, 12), textes = sansTextes ? textesDuBord(encre(source, cadre, pw, ph, 2).m, pw, ph) : [];
  if (textes.length) { const { boite } = encre(source, cadre, pw, ph, 12, textes); if (boite[2] > boite[0] && boite[3] > boite[1]) b = boite; else textes = []; }
  if (b[2] <= b[0] || b[3] <= b[1]) return null;
  const fx = cadre.w / pw, fy = cadre.h / ph, r = { x: cadre.x + Math.max(0, b[0] - 2) * fx, y: cadre.y + Math.max(0, b[1] - 2) * fy };
  r.w = Math.min(cadre.x + cadre.w, cadre.x + (b[2] + 3) * fx) - r.x; r.h = Math.min(cadre.y + cadre.h, cadre.y + (b[3] + 3) * fy) - r.y;
  const e = Math.min((W - 2 * MARGE * K) / r.w, (HT - 2 * MARGE * K) / r.h), w = Math.max(8, Math.round(r.w * e)), h = Math.max(8, Math.round(r.h * e)), x0 = Math.round((W - w) / 2), y0 = Math.round((HT - h) / 2);
  const ici = textes.map(o => [(cadre.x + o[0] * cadre.w - r.x) / r.w, (cadre.y + o[1] * cadre.h - r.y) / r.h, (cadre.x + o[2] * cadre.w - r.x) / r.w, (cadre.y + o[3] * cadre.h - r.y) / r.h]);
  const { m } = encre(source, r, w, h, 27, ici), M = new Uint8Array(N), V = new Uint8Array(N);
  let aire = 0, tour = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) M[(y + y0) * W + x + x0] = m[y * w + x];
  // Un trait coupé par le bord de la page laisserait fuir la couleur : on ferme alors ce bord.
  // Un trait qui longe seulement le bord ne compte pas, ni un côté où le dessin s'arrête avant le cadre.
  const cote = (n, coupe, lire) => { const c = Uint8Array.from({ length: n }, (_, i) => coupe ? lire(i) : 0); for (let a = 0; a < n; a++) if (c[a]) { let b = a; while (b < n && c[b]) b++; if (b - a > 24 * K) c.fill(0, a, b); a = b; } return c; };
  const haut = cote(w, b[1] < 4, x => m[3 * w + x]), bas = cote(w, b[3] > ph - 5, x => m[(h - 4) * w + x]), gauche = cote(h, b[0] < 4, y => m[y * w + 3]), droite = cote(h, b[2] > pw - 5, y => m[y * w + w - 4]);
  if ([haut, bas, gauche, droite].some(c => c.includes(1))) {
    // Petite marge : les traits continuent jusqu'au bord de la feuille. Grande marge : un trait ferme ce côté.
    const mx = x0 <= 45 * K ? x0 : 0, my = y0 <= 45 * K ? y0 : 0, xa = x0 - mx, xb = mx ? W : x0 + w, ya = y0 - my, yb = my ? HT : y0 + h;
    for (let x = 0; x < w; x++) { if (haut[x]) for (let y = ya; y < y0 + 4; y++) M[y * W + x + x0] = 1; if (bas[x]) for (let y = y0 + h - 4; y < yb; y++) M[y * W + x + x0] = 1; }
    for (let y = 0; y < h; y++) { if (gauche[y]) M.fill(1, (y + y0) * W + xa, (y + y0) * W + x0 + 4); if (droite[y]) M.fill(1, (y + y0) * W + x0 + w - 4, (y + y0) * W + xb); }
    if (!mx) for (let y = ya; y < yb; y++) for (let k = 0; k < 9; k++) M[y * W + x0 - k] = M[y * W + x0 + w + k] = 1;
    if (!my) for (let x = xa; x < xb; x++) for (let k = 0; k < 9; k++) M[(y0 - k) * W + x] = M[(y0 + h + k) * W + x] = 1;
  }
  for (let i = 0; i < N; i++) { V[i] = M[i] ^ 1; if (M[i]) { aire++; if (M[i - 1] === 0 || M[i + 1] === 0 || M[i - W] === 0 || M[i + W] === 0) tour++; } }
  if (!aire) return null;
  const a = distances(M, W, HT), c = distances(V, W, HT), d = new Float32Array(N);
  for (let i = 0; i < N; i++) d[i] = (a[i] - c[i] + (M[i] ? .5 : -.5)) / K;
  // Des traits fins sont épaissis d'office, pour ressembler aux autres dessins.
  const epais = 2 * aire / Math.max(1, tour) / K;
  return { d: flou(d, W, HT, 2), lisse: flou(d, W, HT, LISSE), auto: Math.round(borne((6.5 - epais) / 2, 0, 3) * 2) / 2 };
}

/* Deuxième étape, à chaque réglage : épaisseur du trait et fermeture des trous -> zones. */
export function decouper(traits, { epaisseur = 0, trous = 6 }) {
  const { d } = traits, e = traits.auto + epaisseur, z = new Int32Array(N), coeur = new Uint8Array(N), file = new Int32Array(N);
  let n = 0, fin = 0;
  for (let i = 0; i < N; i++) coeur[i] = d[i] - e > trous / 2 + .4 ? 1 : 0;
  const voisins = (i, f) => { const x = i % W; if (x) f(i - 1); if (x < W - 1) f(i + 1); if (i >= W) f(i - W); if (i < N - W) f(i + W); };
  const inonder = (depart, possible) => { let a = fin; n++; z[depart] = n; file[fin++] = depart; for (; a < fin; a++) voisins(file[a], j => { if (!z[j] && possible(j)) { z[j] = n; file[fin++] = j; } }); };
  for (let i = 0; i < N; i++) if (coeur[i] && !z[i]) inonder(i, j => coeur[j]);
  // Chaque zone reprend la place perdue le long des traits, sans jamais les traverser.
  const libre = i => d[i] > e;
  for (let a = 0; a < fin; a++) voisins(file[a], j => { if (!z[j] && libre(j)) { z[j] = z[file[a]]; file[fin++] = j; } });
  for (let i = 0; i < N; i++) if (!z[i] && libre(i)) inonder(i, libre);
  if (!n) return null;
  // Sous l'encre, chaque point rejoint la zone la plus proche : la couleur passe sous le trait, sans liseré blanc.
  for (let a = 0; a < fin; a++) voisins(file[a], j => { if (!z[j]) { z[j] = z[file[a]]; file[fin++] = j; } });
  // Les zones minuscules rejoignent leur voisine.
  const aire = new Float64Array(n + 1), large = new Float64Array(n + 1), touche = Array.from({ length: n + 1 }, () => new Map());
  for (let i = 0; i < N; i++) {
    const a = z[i]; if (d[i] > e) { aire[a]++; large[a] = Math.max(large[a], d[i] - e); }
    for (const j of [i % W < W - 1 ? i + 1 : i, i < N - W ? i + W : i]) { const b = z[j]; if (a !== b) { const p = d[i] > e && d[j] > e ? 30 : 1; touche[a].set(b, (touche[a].get(b) || 0) + p); touche[b].set(a, (touche[b].get(a) || 0) + p); } }
  }
  const chef = Int32Array.from({ length: n + 1 }, (_, i) => i), vivantes = new Set(Array.from({ length: n }, (_, i) => i + 1));
  const petite = (i, f) => large[i] < 8 * f || aire[i] / K / K < 550 * f * f;
  for (let f = 1; ; f *= 1.15) {
    for (;;) {
      let p = 0; for (const i of vivantes) if (petite(i, f) && touche[i].size && (!p || aire[i] < aire[p])) p = i;
      if (!p || vivantes.size < 2) break;
      let v = 0, m = 0; for (const [b, l] of touche[p]) if (l > m) { m = l; v = b; }
      chef[p] = v; vivantes.delete(p); aire[v] += aire[p]; large[v] = Math.max(large[v], large[p]);
      for (const [b, l] of touche[p]) { touche[b].delete(p); if (b !== v) { touche[v].set(b, (touche[v].get(b) || 0) + l); touche[b].set(v, (touche[b].get(v) || 0) + l); } }
    }
    if (vivantes.size <= 80) break;   // au-delà, un enfant n'en verrait pas la fin
  }
  const rang = new Map([...vivantes].map((v, i) => [v, i + 1])), final = Int32Array.from(chef, c => { while (chef[c] !== c) c = chef[c]; return rang.get(c) ?? 0; });
  for (let i = 0; i < N; i++) z[i] = final[z[i]];
  return { z, n: rang.size, d, e, lisse: sansMiettes(traits.lisse, e) };
}
/* Les miettes de blanc coincées entre deux traits deviennent de l'encre. */
function sansMiettes(lisse, e) {
  const blanc = new Uint8Array(N), r = lisse.slice(); for (let i = 0; i < N; i++) blanc[i] = lisse[i] > e ? 1 : 0;
  taches(blanc, W, HT, p => { if (p.length > 160 * K * K) return; let m = 0; for (const i of p) m = Math.max(m, lisse[i] - e); if (m < 2.2) for (const i of p) r[i] = e - .6; });
  return r;
}

/* Simplifie une ligne brisée (Douglas et Peucker). */
function simplifier(p, tol) {
  const n = p.length / 2; if (n < 5) return p;
  const garde = new Uint8Array(n), pile = [[0, n - 1]]; garde[0] = garde[n - 1] = 1;
  while (pile.length) {
    const [a, b] = pile.pop(), ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, l = Math.hypot(dx, dy); let m = tol, k = 0;
    for (let i = a + 1; i < b; i++) { const x = p[i * 2] - ax, y = p[i * 2 + 1] - ay, e = l ? Math.abs(x * dy - y * dx) / l : Math.hypot(x, y); if (e > m) { m = e; k = i; } }
    if (k) { garde[k] = 1; pile.push([a, k], [k, b]); }
  }
  const r = []; for (let i = 0; i < n; i++) if (garde[i]) r.push(p[i * 2], p[i * 2 + 1]); return r;
}
const nb = v => String(Math.round(v * 10) / 10);
function boucle(p, tol) {   // p : points d'une boucle fermée ; on la coupe en deux pour bien la simplifier
  const m = Math.floor(p.length / 4) * 2, r = [...simplifier(p.slice(0, m + 2), tol), ...simplifier([...p.slice(m), p[0], p[1]], tol).slice(2, -2)];
  if (r.length < 6) return '';
  let s = 'M'; for (let i = 0; i < r.length; i += 2) s += (i ? 'L' : '') + nb(r[i]) + ' ' + nb(r[i + 1]); return s + 'Z';
}
/* Une boucle lisse : de vraies courbes, et les angles francs restent des angles. */
function courbe(p, tol) {
  const n0 = p.length / 2; let q = p;
  for (let f = 0; f < 3; f++) { const r = new Array(p.length); for (let i = 0; i < n0; i++) for (const k of [0, 1]) r[i * 2 + k] = (q[(i + n0 - 1) % n0 * 2 + k] + 2 * q[i * 2 + k] + q[(i + 1) % n0 * 2 + k]) / 4; q = r; }
  const m = Math.floor(n0 / 2) * 2, s = [...simplifier(q.slice(0, m + 2), tol), ...simplifier([...q.slice(m), q[0], q[1]], tol).slice(2, -2)], n = s.length / 2;
  if (n < 3) return '';
  let t = '';
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n * 2, b = i * 2, c = (i + 1) % n * 2, ux = s[a] - s[b], uy = s[a + 1] - s[b + 1], vx = s[c] - s[b], vy = s[c + 1] - s[b + 1], lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1;
    const vif = -(ux * vx + uy * vy) / lu / lv < .8, ku = vif ? Math.min(.5, 2.5 / lu) : .5, kv = vif ? Math.min(.5, 2.5 / lv) : .5;   // .8 : un virage de plus de 37°
    t += `${i ? 'L' : 'M'}${nb(s[b] + ux * ku)} ${nb(s[b + 1] + uy * ku)}Q${nb(s[b])} ${nb(s[b + 1])} ${nb(s[b] + vx * kv)} ${nb(s[b + 1] + vy * kv)}`;
  }
  return t + 'Z';
}
/* Le contour de chaque zone, en suivant les bords des points. */
function contours({ z, n }) {
  const S = W + 1, suites = Array.from({ length: n + 1 }, () => new Map()), ajouter = (c, a, b) => { const m = suites[c], l = m.get(a); l ? l.push(b) : m.set(a, [b]); };
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, c = z[i], p = y * S + x;
    if (!y || z[i - W] !== c) ajouter(c, p, p + 1);
    if (x === W - 1 || z[i + 1] !== c) ajouter(c, p + 1, p + 1 + S);
    if (y === HT - 1 || z[i + W] !== c) ajouter(c, p + 1 + S, p + S);
    if (!x || z[i - 1] !== c) ajouter(c, p + S, p);
  }
  return suites.slice(1).map(m => {
    let s = '';
    for (const depart of m.keys()) while (m.get(depart)?.length) {
      const p = []; let a = depart;
      do { p.push((a % S) / K, Math.floor(a / S) / K); const l = m.get(a), b = l.pop(); if (!l.length) m.delete(a); a = b; } while (a !== depart);
      s += boucle(p, .7);
    }
    return s;
  });
}
/* Les traits noirs, au contour bien lisse. */
function tracer({ lisse: grille, e }) {
  // Un bord vide tout autour : un trait qui touche le bord de la feuille reste une forme fermée.
  const w = W + 2, h = HT + 2, d = new Float32Array(w * h).fill(e + 1), suite = new Map(), v = i => e - d[i];   // positif dans l'encre
  for (let y = 0; y < HT; y++) d.set(grille.subarray(y * W, (y + 1) * W), (y + 1) * w + 1);
  const coupe = (a, b) => v(a) / (v(a) - v(b));
  // Un point par arête : horizontale 2i, verticale 2i + 1.
  const ou = k => { const i = k >> 1, x = i % w, y = (i - x) / w; return k & 1 ? [x - 1, y - 1 + coupe(i, i + w)] : [x - 1 + coupe(i, i + 1), y - 1]; };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, a = v(i) > 0, b = v(i + 1) > 0, c = v(i + w + 1) > 0, g = v(i + w) > 0; if (a === b && b === c && c === g) continue;
    const haut = 2 * i, bas = 2 * (i + w), gauche = 2 * i + 1, droite = 2 * (i + 1) + 1, q = (p, r) => suite.set(p, r);
    switch (a * 8 + b * 4 + c * 2 + g) {
      case 1: q(bas, gauche); break; case 2: q(droite, bas); break; case 3: q(droite, gauche); break; case 4: q(haut, droite); break;
      case 5: q(haut, gauche); q(bas, droite); break; case 6: q(haut, bas); break; case 7: q(haut, gauche); break; case 8: q(gauche, haut); break;
      case 9: q(bas, haut); break; case 10: q(gauche, bas); q(droite, haut); break; case 11: q(droite, haut); break; case 12: q(gauche, droite); break;
      case 13: q(bas, droite); break; case 14: q(gauche, bas); break;
    }
  }
  let s = '';
  while (suite.size) {
    const p = []; let k = suite.keys().next().value; const debut = k;
    do { const [x, y] = ou(k); p.push((x + .5) / K, (y + .5) / K); const b = suite.get(k); suite.delete(k); k = b; } while (k !== undefined && k !== debut);
    if (p.length > 8) s += courbe(p, .5);
  }
  return s;
}
/* Où écrire le numéro dans chaque zone : le plus gros possible. Mêmes formats que js/places.js. */
function placer({ z, n, d, e }) {
  const w = L / 2, h = H / 2, r = {}, boites = Array.from({ length: n + 1 }, () => [w, h, 0, 0]), c = new Int32Array(w * h), creux = Array.from({ length: n + 1 }, () => [0, 0, -1]);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const j = Math.min(HT - 1, Math.round((y + .5) * 2 * K)) * W + Math.min(W - 1, Math.round((x + .5) * 2 * K)); if (d[j] - e < 1.5) continue;
    const k = c[i] = z[j], b = boites[k]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    if (d[j] > creux[k][2]) creux[k] = [x, y, d[j]];
  }
  for (let k = 1; k <= n; k++) {
    const [x0, y0, x1, y1] = boites[k], bw = x1 - x0 + 1, bh = y1 - y0 + 1, q = bw + 1; if (bw < 2) { r[k] = [L / 2, H / 2, .3, 2, 0]; continue; }
    const S = new Int32Array(q * (bh + 1));
    for (let y = 0; y < bh; y++) for (let x = 0, l = 0; x < bw; x++) { l += c[(y + y0) * w + x + x0] === k; S[(y + 1) * q + x + 1] = S[y * q + x + 1] + l; }
    const plein = (x, y, a, b) => x >= 0 && y >= 0 && x + a <= bw && y + b <= bh && S[(y + b) * q + x + a] - S[y * q + x + a] - S[(y + b) * q + x] + S[y * q + x] === a * b;
    boucle: for (const [formes, haut, bas] of [[[0, 1], 1.25, .5], [[2], .9, .25]]) for (let s = haut; s >= bas; s -= .1) {
      let mieux = null;
      for (const f of formes) {
        const a = Math.ceil([112, 50, 46][f] * s / 2) + 2, b = Math.ceil([70, 128, 68][f] * s / 2) + 2;
        for (let y = 0; y + b <= bh; y += 2) for (let x = 0; x + a <= bw; x += 2) if (plein(x, y, a, b)) { let m = 0; while (m < 24 && plein(x - m - 2, y - m - 2, a + 2 * m + 4, b + 2 * m + 4)) m += 2; if (!mieux || m > mieux[5]) mieux = [Math.round((x + x0 + a / 2) * 2), Math.round((y + y0 + b / 2) * 2), Math.round(s * 100) / 100, f, 0, m]; }
      }
      if (mieux) { r[k] = mieux.slice(0, 5); break boucle; }
    }
    r[k] ??= [creux[k][0] * 2, creux[k][1] * 2, .3, 2, 0];
  }
  return r;
}
/* La feuille prête à être enregistrée. */
export function finir(decoupe) { return { zones: decoupe.n, formes: contours(decoupe), traits: tracer(decoupe), places: placer(decoupe) }; }
/* Redessine les traits d'une feuille déjà rangée, à l'épaisseur voulue. Les zones ne bougent pas : les coloriages restent bons. */
export const EPAISSEURS = { fins: 7, moyens: 10, epais: 13 };
export async function retracer(f, epaisseur) {
  const t = toile(W, HT), g = t.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, HT); g.scale(K, K); g.fillStyle = '#000'; g.fill(new Path2D(f.brut ?? f.traits));
  const px = g.getImageData(0, 0, W, HT).data, M = new Uint8Array(N), V = new Uint8Array(N); t.width = 0;
  let aire = 0, tour = 0;
  for (let i = 0; i < N; i++) { M[i] = px[i * 4] < 128 ? 1 : 0; V[i] = M[i] ^ 1; }
  for (let i = 0; i < N; i++) if (M[i]) { aire++; if (M[i - 1] === 0 || M[i + 1] === 0 || M[i - W] === 0 || M[i + W] === 0) tour++; }
  if (!aire) return f.traits;
  const a = distances(M, W, HT), c = distances(V, W, HT), d = new Float32Array(N); for (let i = 0; i < N; i++) d[i] = (a[i] - c[i] + (M[i] ? .5 : -.5)) / K;
  const large = 2 * aire / Math.max(1, tour) / K, e = borne((epaisseur - large) / 2, -large * .22, 4), lisse = flou(d, W, HT, LISSE);
  return tracer({ lisse: sansMiettes(lisse, e), e });
}
/* L'aperçu : chaque zone dans une teinte pâle, pour voir d'un coup d'œil si la couleur va déborder. */
export function apercu(decoupe, canvas, teintes = true) {
  canvas.width = W; canvas.height = HT;
  const g = canvas.getContext('2d'), im = g.createImageData(W, HT), px = new Uint32Array(im.data.buffer), { z, lisse: d, e } = decoupe;
  const roue = i => { const t = i * 2.399963, c = a => Math.round(212 + 40 * Math.cos(t + a)); return 255 << 24 | c(4.2) << 16 | c(2.1) << 8 | c(0); }, couleurs = Array.from({ length: decoupe.n + 1 }, (_, i) => teintes ? roue(i) : 0xffffffff);
  for (let i = 0; i < N; i++) {
    const t = borne((d[i] - e) * K + .5, 0, 1), c = couleurs[z[i]];
    px[i] = t >= 1 ? c : 255 << 24 | Math.round((c >> 16 & 255) * t + 46 * (1 - t)) << 16 | Math.round((c >> 8 & 255) * t + 32 * (1 - t)) << 8 | Math.round((c & 255) * t + 36 * (1 - t));
  }
  g.putImageData(im, 0, 0);
}
