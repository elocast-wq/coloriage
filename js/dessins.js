// Tout ce que l'on peut colorier, rangé par rayons. Règle : un contour fermé = une zone (data-z="1", "2"...).
import { DESSINS, CHIFFRES, VIVANTS } from './catalogue.js';
import { CARRES, texteCarres } from './carres.js';
import { LETTRES, texteLettre } from './lettres.js';
const FONDS = ['blanche', 'mer', 'route', 'ciel', 'foret', 'espace', 'neige', 'ville', 'arcenciel'].map(id => ({ id, zones: 0 }));
const range = (liste, dossier) => liste.map(d => ({ ...d, dossier }));
const coloriages = range(DESSINS, 'dessins'), chiffres = range(CHIFFRES, 'chiffres'), vivants = range(VIVANTS, 'vivants').map(d => ({ ...d, vivant: true })), carres = range(CARRES), fonds = range(FONDS, 'fonds');
export const FICHES = Object.fromEntries([...coloriages, ...vivants, ...chiffres, ...LETTRES, ...carres, ...fonds].map(d => [d.id, d]));
// type : la façon de colorier (cases, numeros, trace ou libre). Un même dessin peut être dans deux rayons : ce sont deux œuvres.
export const RAYONS = {
  coloriage: { type: 'cases', liste: coloriages, parPage: 9 },
  vivants: { type: 'cases', liste: vivants, parPage: 9 },
  numeros: { type: 'numeros', liste: coloriages, parPage: 9 },
  chiffres: { type: 'cases', liste: chiffres, parPage: 12 },
  lettres: { type: 'trace', liste: LETTRES, parPage: 9 },
  carres: { type: 'numeros', liste: carres, parPage: 9 },
  libre: { type: 'libre', liste: fonds, parPage: 9 },
};
export const rayonDe = (type, id) => Object.keys(RAYONS).find(r => RAYONS[r].liste.some(d => d.id === id && (d.type ?? RAYONS[r].type) === type));
// 24 couleurs, rangées par familles de trois.
export const COULEURS = [
  '#ee3338', '#a81f2d', '#ff7b6b',  '#ff8a1f', '#ffb95e', '#ffcfa3',
  '#ffd21f', '#fff07a', '#9c623c',  '#8ed43f', '#1f9e4c', '#0f5f3a',
  '#1fc4b4', '#4cc7f4', '#b5e6fa',  '#2a62e0', '#1b2f7a', '#b9a2f5',
  '#8f4fe0', '#ff79b4', '#d6278f',  '#8b91a0', '#38343f', '#ffffff'];

const NS = 'http://www.w3.org/2000/svg';
// Un coloriage importé : les zones, puis les traits noirs par-dessus.
export const texteFeuille = f => `<svg xmlns="${NS}" viewBox="0 0 1000 900"><g stroke="none" fill-rule="evenodd">${f.formes.map((d, i) => `<path data-z="${i + 1}" d="${d}" fill="#fff"/>`).join('')}<path pointer-events="none" fill="#24202e" d="${f.traits}"/></g></svg>`;
const sources = new Map();
let copie = 0;
async function texte(f) {
  if (f.carre) return texteCarres(f);
  if (f.lettre) return texteLettre(f);
  if (f.perso) return texteFeuille(f);
  const r = await fetch(`${f.dossier}/${f.id}.svg`);
  if (!r.ok) throw new Error(`dessin ${f.id}`);
  return r.text();
}
export const oublierSvg = id => sources.delete(id);
export async function chargerSvg(id) {
  if (!sources.has(id)) sources.set(id, new DOMParser().parseFromString(await texte(FICHES[id]), 'image/svg+xml').documentElement);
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
