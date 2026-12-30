// Les dessins, du plus facile au plus riche. Chaque SVG contient ses zones : data-z="1", "2"...
export const DESSINS = [
  { id: 'loutre', zones: 6 },
  { id: 'pelleteuse', zones: 9 },
  { id: 'dragon', zones: 12 },
];
export const COULEURS = ['#ee3338', '#ff8a1f', '#ffd21f', '#8ed43f', '#1f9e4c', '#4cc7f4',
  '#2a62e0', '#8f4fe0', '#ff79b4', '#9c623c', '#ffcfa3', '#8b91a0'];

const NS = 'http://www.w3.org/2000/svg';
const sources = new Map();
export async function chargerSvg(id) {
  if (!sources.has(id)) {
    const r = await fetch(`dessins/${id}.svg`);
    if (!r.ok) throw new Error(`dessin ${id}`);
    sources.set(id, new DOMParser().parseFromString(await r.text(), 'image/svg+xml').documentElement);
  }
  return document.importNode(sources.get(id), true);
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
    c.setAttribute('fill', couleur); c.dataset.z = `copie`; c.dataset.zone = z;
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
