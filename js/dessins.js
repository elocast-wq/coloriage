// Les dessins, du plus facile au plus riche. Règle : un contour fermé = une zone (data-z="1", "2"...).
export const DESSINS = [
  { id: 'pelleteuse', zones: 17 },
  { id: 'loutre', zones: 20 },
  { id: 'dragon', zones: 24 },
];
export const FONDS = ['blanche', 'route', 'mer', 'ciel'].map(id => ({ id }));
// 24 couleurs, rangées par familles de trois.
export const COULEURS = [
  '#ee3338', '#a81f2d', '#ff7b6b',  '#ff8a1f', '#ffb95e', '#ffcfa3',
  '#ffd21f', '#fff07a', '#9c623c',  '#8ed43f', '#1f9e4c', '#0f5f3a',
  '#1fc4b4', '#4cc7f4', '#b5e6fa',  '#2a62e0', '#1b2f7a', '#b9a2f5',
  '#8f4fe0', '#ff79b4', '#d6278f',  '#8b91a0', '#38343f', '#ffffff'];

const NS = 'http://www.w3.org/2000/svg';
const sources = new Map();
let copie = 0;
export async function chargerSvg(id, dossier = 'dessins') {
  if (!sources.has(id)) {
    const r = await fetch(`${dossier}/${id}.svg`);
    if (!r.ok) throw new Error(`dessin ${id}`);
    sources.set(id, new DOMParser().parseFromString(await r.text(), 'image/svg+xml').documentElement);
  }
  // Le même dessin peut être deux fois dans la page : chaque copie a ses propres identifiants de découpe.
  const svg = document.importNode(sources.get(id), true), suffixe = `-${++copie}`;
  for (const c of svg.querySelectorAll('clipPath')) c.id += suffixe;
  for (const f of svg.querySelectorAll('[clip-path]')) f.setAttribute('clip-path', f.getAttribute('clip-path').replace(')', suffixe + ')'));
  return svg;
}
// Les œuvres des versions précédentes gardent leurs couleurs.
export const FORMAT = 3;
export async function moderniser(o) {
  let couleurs = o.couleurs ?? {};
  if (!o.format) {   // toute première version : moins de zones, chacune reprend la couleur de celle dont elle vient
    const formes = [...(await chargerSvg(o.dessin)).querySelectorAll('[data-ancien]')];
    couleurs = Object.fromEntries(formes.filter(f => couleurs[f.dataset.ancien]).map(f => [f.dataset.z, couleurs[f.dataset.ancien]]));
  }
  return { id: o.id, format: FORMAT, type: 'cases', dessin: o.dessin, base: { couleurs, crayon: {} }, actions: [], couvertes: {}, fini: !!o.format && o.fini };
}
const formes = (svg, z) => svg.querySelectorAll(`[data-z="${z}"]`);
export function peindre(svg, z, couleur) {
  for (const f of formes(svg, z)) f.setAttribute('fill', couleur || '#fff');
}

// La couleur s'étale depuis le point touché, puis la zone est peinte pour de bon.
let numero = 0;
export function etaler(svg, z, couleur, x, y) {
  const id = `goutte${++numero}`;
  const clip = document.createElementNS(NS, 'clipPath'), rond = document.createElementNS(NS, 'circle');
  clip.id = id; rond.setAttribute('cx', x); rond.setAttribute('cy', y); rond.setAttribute('r', 0);
  clip.append(rond); svg.append(clip);
  const copies = [];
  let loin = 60;
  for (const f of formes(svg, z)) {
    const b = f.getBBox();
    for (const cx of [b.x, b.x + b.width]) for (const cy of [b.y, b.y + b.height]) loin = Math.max(loin, Math.hypot(cx - x, cy - y));
    const g = document.createElementNS(NS, 'g'), c = f.cloneNode(true);
    c.classList.remove('luit'); c.setAttribute('fill', couleur); c.dataset.z = `copie`; c.dataset.zone = z;
    g.setAttribute('clip-path', `url(#${id})`); g.append(c);
    f.after(g); copies.push(g);
  }
  let fini = false;
  const finir = () => {
    if (fini) return;
    fini = true; peindre(svg, z, couleur);
    copies.forEach(g => g.remove()); clip.remove();
  };
  const debut = performance.now(), duree = 260;
  requestAnimationFrame(function pas(t) {
    if (fini) return;
    const p = Math.max(0, Math.min(1, (t - debut) / duree));
    rond.setAttribute('r', loin * (1 - (1 - p) ** 2));
    p < 1 ? requestAnimationFrame(pas) : finir();
  });
  return finir;
}
