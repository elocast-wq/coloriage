// Le moteur de dessin. Repère de la feuille : 1000 × 900, quel que soit l'écran : une rotation ne change rien.
// Une œuvre est une suite de gestes (« actions ») que l'on peut rejouer, donc annuler :
//   t : trait { o outil, c couleur, l largeur, z zone ou rien, g grain, p [x, y, pression, ...] }
//   x : tampon { n nom, c, x, y, l taille, a angle }   f : remplissage { z, c }   r : feuille blanche
import { dessinerTampon } from './tampons.js';
export const L = 1000, H = 900;
const E = 2;
const neuf = (w = L * E, h = H * E, options) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', options)]; };

const OUTILS = {
  feutre: { opacite: 1, largeur: p => .82 + .36 * p },
  crayon: { opacite: 1, largeur: p => .7 + .6 * p, grain: true },
  pinceau: { opacite: .82, largeur: p => .4 + 1.2 * p },
  gomme: { opacite: 1, largeur: p => .85 + .3 * p },
};

/* Trace les morceaux de a.p à partir du point n ; renvoie le prochain n et la zone touchée. */
function tracer(ctx, a, n, fini, bord) {
  const p = a.p, nb = p.length / 3, larg = i => Math.max(3, a.l * OUTILS[a.o].largeur(p[i * 3 + 2]));
  const marque = (x, y, l) => { const m = l / 2 + 3; bord[0] = Math.min(bord[0], x - m); bord[1] = Math.min(bord[1], y - m); bord[2] = Math.max(bord[2], x + m); bord[3] = Math.max(bord[3], y + m); };
  ctx.lineCap = ctx.lineJoin = 'round';
  if (!nb) return n;
  if (n === 0) {
    ctx.beginPath(); ctx.arc(p[0], p[1], larg(0) / 2, 0, 7); ctx.fill(); marque(p[0], p[1], larg(0)); n = 1;
  }
  const mil = (i, k) => (p[(i - 1) * 3 + k] + p[i * 3 + k]) / 2;
  for (; n < nb; n++) {
    const x = p[(n - 1) * 3], y = p[(n - 1) * 3 + 1], l = (larg(n - 1) + larg(n)) / 2;
    const x0 = n > 1 ? mil(n - 1, 0) : x, y0 = n > 1 ? mil(n - 1, 1) : y, x1 = mil(n, 0), y1 = mil(n, 1);
    ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x, y, x1, y1); ctx.stroke();
    marque(x0, y0, l); marque(x, y, l); marque(x1, y1, l);
  }
  if (fini && nb > 1) {
    const i = nb - 1, l = larg(i);
    ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(mil(i, 0), mil(i, 1)); ctx.lineTo(p[i * 3], p[i * 3 + 1]); ctx.stroke();
    marque(p[i * 3], p[i * 3 + 1], l); marque(mil(i, 0), mil(i, 1), l);
  }
  return n;
}

/* Le grain du papier pour le crayon, toujours identique d'un lancement à l'autre. */
let tuile = null;
function grain() {
  if (tuile) return tuile;
  const [c, g] = neuf(240, 240), d = g.createImageData(240, 240);
  let s = 7;
  const hasard = () => (s = s * 16807 % 2147483647) / 2147483647;
  // Deux bruits lissés superposés, qui se raccordent d'un carreau à l'autre : un grain doux, comme la cire.
  const bruit = (px, py) => {
    const nx = 240 / px, ny = 240 / py, v = Array.from({ length: nx * ny }, hasard), adoucir = t => t * t * (3 - 2 * t);
    return (x, y) => {
      const i = Math.floor(x / px), j = Math.floor(y / py), u = adoucir(x / px - i), w = adoucir(y / py - j), q = (a, b) => v[(b % ny) * nx + a % nx];
      return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w;
    };
  };
  const fin = bruit(4, 3), gros = bruit(12, 10);
  for (let y = 0; y < 240; y++) for (let x = 0; x < 240; x++)
    d.data[(y * 240 + x) * 4 + 3] = 200 * Math.max(0, Math.min(1, (fin(x, y) * .65 + gros(x, y) * .35 - .55) * 5));
  g.putImageData(d, 0, 0);
  return tuile = c;
}

/* Ce que donnent les gestes pour les zones : couleurs remplies, et zones où le crayon est passé. */
export function resumer(base, actions) {
  let couleurs = { ...base.couleurs }, crayon = { ...base.crayon };
  for (const a of actions) {
    if (a.k === 'f') { couleurs[a.z] = a.c; delete crayon[a.z]; }
    else if (a.k === 't' && a.z) crayon[a.z] = true;
    else if (a.k === 'r') { couleurs = {}; crayon = {}; }
  }
  return { couleurs, crayon };
}

export class Peinture {
  constructor(svg) {
    this.svg = svg;
    [this.couche, this.cx] = neuf(); [this.vif, this.vx] = neuf(); [this.trait, this.tx] = neuf(); [this.temp, this.mx] = neuf(); [this.fond, this.fx] = neuf();
    for (const x of [this.tx, this.fx]) x.scale(E, E);
    this.cx.scale(E, E);
    this.masques = new Map();
    this.file = Promise.resolve();   // tout ce qui touche la feuille passe l'un après l'autre
    this.ouverte = true;
  }
  fermer() {
    this.ouverte = false;
    this.file.finally(() => { for (const c of [this.couche, this.vif, this.trait, this.temp, this.fond]) c.width = c.height = 0; this.masques.clear(); });
  }
  suite(f) { return this.file = this.file.then(() => this.ouverte ? f() : undefined).catch(e => console.warn('peinture', e)); }

  /* Le pochoir d'une zone : sa partie visible, sans les traits noirs. Rien ne peut donc dépasser. */
  async masque(z) {
    if (!z) return null;
    let m = this.masques.get(z);
    if (m) { this.masques.delete(z); this.masques.set(z, m); return m; }
    let x0 = L, y0 = H, x1 = 0, y1 = 0;
    for (const f of this.svg.querySelectorAll(`[data-z="${z}"]`)) { const b = f.getBBox(), t = f.getAttribute('fill') === 'none' ? Number(f.getAttribute('stroke-width')) / 2 : 0; x0 = Math.min(x0, b.x - t); y0 = Math.min(y0, b.y - t); x1 = Math.max(x1, b.x + b.width + t); y1 = Math.max(y1, b.y + b.height + t); }
    x0 = Math.max(0, Math.floor(x0 - 2)); y0 = Math.max(0, Math.floor(y0 - 2)); x1 = Math.min(L, Math.ceil(x1 + 2)); y1 = Math.min(H, Math.ceil(y1 + 2));
    const s = this.svg.cloneNode(true);
    s.querySelectorAll('[data-z="copie"]').forEach(e => e.parentNode.remove());   // couleurs en train de s'étaler
    const guide = s.querySelector('.guide');
    if (guide) { guide.remove(); s.querySelectorAll('path:not([data-z])').forEach(e => e.setAttribute('stroke', '#000')); }   // une lettre : les pointillés se recouvrent, pas le contour
    s.setAttribute('width', L * E); s.setAttribute('height', H * E); s.setAttribute('stroke', '#000');
    for (const e of s.querySelectorAll('[fill]')) if (e.getAttribute('fill') !== 'none') e.setAttribute('fill', e.dataset.z === String(z) ? '#fff' : '#000');
    const image = new Image();
    await new Promise((ok, ko) => { image.onload = ok; image.onerror = () => ko(new Error('pochoir')); image.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(s)); });
    const w = (x1 - x0) * E, h = (y1 - y0) * E, [c, g] = neuf(w, h, { willReadFrequently: true });
    g.drawImage(image, -x0 * E, -y0 * E, L * E, H * E);
    const d = g.getImageData(0, 0, w, h), px = new Uint32Array(d.data.buffer);
    for (let i = 0; i < px.length; i++) px[i] = (px[i] & 255) << 24;   // clair -> visible, noir -> transparent
    g.putImageData(d, 0, 0);
    m = { c, x: x0 * E, y: y0 * E, w, h };
    this.masques.set(z, m);
    if (this.masques.size > 8) this.masques.delete(this.masques.keys().next().value);
    return m;
  }

  /* Passe le trait brut dans le grain et le pochoir, seulement là où il a changé. */
  composer(ctx, a, m, b) {
    const x = Math.max(0, Math.floor(b[0] * E)), y = Math.max(0, Math.floor(b[1] * E)), w = Math.min(L * E, Math.ceil(b[2] * E)) - x, h = Math.min(H * E, Math.ceil(b[3] * E)) - y;
    if (w <= 0 || h <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.clearRect(x, y, w, h); ctx.drawImage(this.trait, x, y, w, h, x, y, w, h);
    if (OUTILS[a.o].grain) {
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = ctx.createPattern(grain(), 'repeat');
      ctx.save(); ctx.translate(a.g % 240, a.g * 7 % 240); ctx.fillRect(x - 240, y - 240, w + 480, h + 480); ctx.restore();
    }
    if (m) { ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(m.c, m.x, m.y); }
    ctx.restore();
  }
  poser(cible, source, a) { cible.save(); cible.globalAlpha = OUTILS[a.o].opacite; cible.drawImage(source, 0, 0, L, H); cible.restore(); }
  preparer(a) { this.tx.clearRect(0, 0, L, H); this.tx.fillStyle = this.tx.strokeStyle = a.c; }

  /* Un geste complet, appliqué d'un coup sur la cible. */
  async appliquer(cible, a) {
    if (a.k === 'r') cible.clearRect(0, 0, L, H);
    else if (a.k === 'x') {
      cible.save(); cible.translate(a.x, a.y); cible.rotate(a.a); cible.scale(a.l / 100, a.l / 100); cible.translate(-50, -50);
      dessinerTampon(cible, a.n, a.c); cible.restore();
    } else if (a.k === 'f') {
      const m = await this.masque(a.z);
      cible.save(); cible.globalCompositeOperation = 'destination-out';
      cible.drawImage(m.c, m.x / E, m.y / E, m.w / E, m.h / E); cible.restore();
    } else if (a.o === 'gomme') {
      cible.save(); cible.globalCompositeOperation = 'destination-out'; tracer(cible, a, 0, true, [L, H, 0, 0]); cible.restore();
    } else {
      const m = await this.masque(a.z), b = [L, H, 0, 0];
      this.preparer(a); tracer(this.tx, a, 0, true, b);
      this.mx.clearRect(0, 0, L * E, H * E); this.composer(this.mx, a, m, b);
      this.poser(cible, this.temp, a);
    }
  }

  /* Le trait en direct. L'appelant ajoute des points dans a.p, puis met geste.fini ou geste.annule. */
  dessiner(geste, apres) {
    const a = geste.a;
    return this.suite(async () => {
      const m = await this.masque(a.z), gomme = a.o === 'gomme';
      if (!gomme) { this.preparer(a); this.vx.clearRect(0, 0, L * E, H * E); this.vif.style.opacity = OUTILS[a.o].opacite; }
      let n = 0;
      await new Promise(ok => {
        const pas = () => {
          if (geste.annule || !this.ouverte) return ok();
          const fini = !!geste.fini, b = [L, H, 0, 0];
          if (gomme) { this.cx.save(); this.cx.globalCompositeOperation = 'destination-out'; n = tracer(this.cx, a, n, fini, b); this.cx.restore(); }
          else { const avant = n; n = tracer(this.tx, a, n, fini, b); if (n !== avant || fini) this.composer(this.vx, a, m, b); }
          if (fini) return ok();
          document.hidden ? setTimeout(pas, 30) : requestAnimationFrame(pas);
        };
        pas();
      });
      if (!this.ouverte) return;
      if (!geste.annule && !gomme) this.poser(this.cx, this.vif, a);
      if (!gomme) this.vx.clearRect(0, 0, L * E, H * E);
      apres?.();
    });
  }
  ajouter(a, apres) { return this.suite(async () => { await this.appliquer(this.cx, a); apres?.(); }); }

  async lireFond(png) {
    this.fx.clearRect(0, 0, L, H);
    if (!png) return;
    const url = URL.createObjectURL(new Blob([png], { type: 'image/png' })), i = new Image();
    try { await new Promise((ok, ko) => { i.onload = ok; i.onerror = () => ko(new Error('fond')); i.src = url; }); this.fx.drawImage(i, 0, 0, L, H); } finally { URL.revokeObjectURL(url); }
  }
  /* Rejoue tout sur une feuille cachée, puis la montre d'un coup : pas de clignotement. */
  rejouer(actions, apres) {
    const liste = [...actions];
    return this.suite(async () => {
      const [c, g] = neuf(); g.scale(E, E);
      g.drawImage(this.fond, 0, 0, L, H);
      // Rien avant la dernière « feuille blanche » n'a besoin d'être redessiné.
      const depart = Math.max(0, liste.findLastIndex(a => a.k === 'r'));
      for (const a of liste.slice(depart)) await this.appliquer(g, a);
      this.cx.clearRect(0, 0, L, H); this.cx.drawImage(c, 0, 0, L, H);
      c.width = c.height = 0;
      apres?.();
    });
  }
  /* Fige les gestes les plus anciens dans une image, pour que l'œuvre reste légère. */
  figer(actions, enregistrer) {
    return this.suite(async () => {
      for (const a of actions) await this.appliquer(this.fx, a);
      const blob = await new Promise(ok => this.fond.toBlob(ok, 'image/png'));
      if (!blob) throw new Error('image');
      enregistrer(await blob.arrayBuffer());
    });
  }
  /* Part de la zone recouverte de crayon, entre 0 et 1. */
  async couverture(z) {
    const m = await this.masque(z), k = 8, w = Math.max(1, Math.ceil(m.w / k)), h = Math.max(1, Math.ceil(m.h / k));
    const [, g] = neuf(w, h, { willReadFrequently: true });
    const somme = () => { const d = g.getImageData(0, 0, w, h).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i] > 70; return s; };
    g.drawImage(m.c, 0, 0, w, h); const total = somme();
    g.globalCompositeOperation = 'copy'; g.drawImage(this.couche, m.x, m.y, m.w, m.h, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m.c, 0, 0, w, h);
    return total ? somme() / total : 0;
  }
  /* Le crayon découpé zone par zone, pour un dessin qui s'anime. couleurs : ce qui a été rempli dessous. */
  async calques(zones, couleurs) {
    const l = [];
    for (const z of zones) {
      const m = await this.masque(z), [c, g] = neuf(m.w, m.h), [, p] = neuf(50, 50, { willReadFrequently: true });
      p.drawImage(m.c, 0, 0, 50, 50); p.globalCompositeOperation = 'source-in'; p.drawImage(this.couche, m.x, m.y, m.w, m.h, 0, 0, 50, 50);
      const d = p.getImageData(0, 0, 50, 50).data, n = {};
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const t = [0, 1, 2].map(k => Math.min(255, Math.round(d[i + k] / 8) * 8)).join(); n[t] = (n[t] || 0) + 1; }
      const teinte = couleurs[z] ?? `rgb(${Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '255,255,255'})`;
      g.drawImage(m.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = couleurs[z] ?? '#fff'; g.fillRect(0, 0, m.w, m.h);
      g.globalCompositeOperation = 'source-atop'; g.drawImage(this.couche, -m.x, -m.y);
      const b = await new Promise(ok => c.toBlob(ok, 'image/png')); c.width = 0;
      if (b) l.push({ z, url: URL.createObjectURL(b), x: m.x / E, y: m.y / E, l: m.w / E, h: m.h / E, teinte });
    }
    return l;
  }
  vignette(couche = this.couche) {
    const [c, g] = neuf(500, 450); g.drawImage(couche, 0, 0, 500, 450); return c.toDataURL('image/png');
  }
  /* La vignette d'une autre suite de gestes, sans toucher à la feuille. */
  async vignetteDe(actions, png) {
    const [c, g] = neuf(); g.scale(E, E);
    if (png) { const u = URL.createObjectURL(new Blob([png], { type: 'image/png' })), i = new Image(); i.src = u; await i.decode().catch(() => {}); if (i.naturalWidth) g.drawImage(i, 0, 0, L, H); URL.revokeObjectURL(u); }
    for (const a of actions) await this.appliquer(g, a);
    const v = this.vignette(c); c.width = 0; return v;
  }
}
