// Les lettres à suivre au stylet : des capitales bâton, tracées dans l'ordre et le sens appris à l'école.
const BARRE = x => `M${x} 150V750`;
const TRACES = {
  a: ['M500 150L300 750', 'M500 150L700 750', 'M375 530H625'],
  b: [BARRE(330), 'M330 150H490C660 150 660 435 490 435H330', 'M330 435H510C720 435 720 750 510 750H330'],
  c: ['M690 260C600 110 300 100 300 450C300 800 600 790 690 640'],
  d: [BARRE(330), 'M330 150H440C790 150 790 750 440 750H330'],
  e: [BARRE(340), 'M340 150H680', 'M340 450H630', 'M340 750H680'],
  f: [BARRE(340), 'M340 150H680', 'M340 450H630'],
  g: ['M690 260C600 110 300 100 300 450C300 810 690 810 690 640V500H540'],
  h: [BARRE(310), BARRE(690), 'M310 450H690'],
  i: [BARRE(500)],
  j: ['M610 150V580C610 800 370 810 350 620'],
  k: [BARRE(340), 'M680 150L340 480', 'M455 370L700 750'],
  l: ['M350 150V750H680'],
  m: [BARRE(260), 'M260 150L500 540L740 150', BARRE(740)],
  n: [BARRE(300), 'M300 150L700 750', BARRE(700)],
  o: ['M500 150C210 150 210 750 500 750C790 750 790 150 500 150'],
  p: [BARRE(340), 'M340 150H510C730 150 730 490 510 490H340'],
  q: ['M500 150C210 150 210 750 500 750C790 750 790 150 500 150', 'M560 590L730 780'],
  r: [BARRE(340), 'M340 150H510C720 150 720 470 510 470H340', 'M490 470L700 750'],
  s: ['M670 250C610 110 330 110 330 290C330 480 680 410 680 610C680 800 390 800 320 650'],
  t: [BARRE(500), 'M290 150H710'],
  u: ['M310 150V530C310 830 690 830 690 530V150'],
  v: ['M290 150L500 750L710 150'],
  w: ['M200 150L360 750L500 290L640 750L800 150'],
  x: ['M300 150L700 750', 'M700 150L300 750'],
  y: ['M290 150L500 460', 'M710 150L500 460V750'],
  z: ['M310 150H690L310 750H690'],
};
const NS = 'http://www.w3.org/2000/svg', LARGE = 100;
const TRAIT = 50, ATTEINT = 44;   // largeur du trait de Marius ; distance à laquelle un point est « suivi »
export const traitDe = f => TRAIT * (f.k ?? 1);
/* Le prénom entier : les mêmes lettres, resserrées côte à côte. k : l'échelle des traits et du guide. */
const BORDS = { m: [260, 740, .31], a: [300, 700, .3], r: [340, 700, .28], i: [500, 500, 0], u: [310, 690, .27], s: [320, 680, .28] };
function mot(texte, k, haut) {
  const ECART = 66, larges = [...texte].map(l => (BORDS[l][1] - BORDS[l][0]) * BORDS[l][2]);
  let x0 = (1000 - larges.reduce((a, b) => a + b) - ECART * (texte.length - 1)) / 2;
  const traces = [...texte].flatMap((l, n) => {
    const [g, , e] = BORDS[l], x = v => Math.round(x0 + (v - g) * e), y = v => Math.round(450 + (v - 450) * haut);
    const suite = TRACES[l].map(d => d.replace(/([MLHVC])([^MLHVC]*)/g, (_, c, v) => c + v.trim().split(/[ ,]+/).map((q, i) => (c === 'V' || c !== 'H' && i % 2 ? y : x)(Number(q))).join(' ')));
    x0 += larges[n] + ECART; return suite;
  });
  return { id: `prenom-${texte}`, zones: 0, lettre: texte, k, traces };
}
export const LETTRES = [mot('marius', .46, .58), ...Object.keys(TRACES).map(l => ({ id: `lettre-${l}`, zones: 0, lettre: l, traces: TRACES[l] }))];
const dessin = (f, plus) => {
  const chemins = (attributs, liste = f.traces) => liste.map(d => `<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${attributs}/>`).join('');
  return `<svg xmlns="${NS}" viewBox="0 0 1000 900" stroke="none"><path fill="#fff3d6" stroke="none" d="M0 0H1000V900H0Z"/>${chemins(`stroke="#24202e" stroke-width="${LARGE * (f.k ?? 1) + (f.k ? 16 : 24)}"`)}${chemins(`data-z="1" stroke="#fff" stroke-width="${LARGE * (f.k ?? 1)}"`)}${plus(chemins)}</svg>`;
};
export const texteLettre = f => dessin(f, c => `<g class="guide">${c(`stroke="#8b91a0" stroke-width="${f.k ? 9 : 13}" stroke-dasharray="0.1 ${f.k ? 20 : 30}"`)}</g>`);
// L'image de l'accueil : le A, à moitié suivi.
export const afficheLettres = () => dessin({ traces: TRACES.a }, c => c(`stroke="#8b91a0" stroke-width="16" stroke-dasharray="0.1 38"`) + c(`stroke="#4cc7f4" stroke-width="${TRAIT + 14}"`, [TRACES.a[0]]) + c(`stroke="#ff79b4" stroke-width="${TRAIT + 14}"`, ['M500 150L598 444']));

/* Des points réguliers le long de chaque trait. */
const reperes = new Map();
function points(f) {
  if (!reperes.has(f.id)) reperes.set(f.id, f.traces.map(d => {
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d);
    const l = p.getTotalLength(), n = Math.max(2, Math.round(l / (24 * (f.k ?? 1))));
    return Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength(l * i / n); return [q.x, q.y]; });
  }));
  return reperes.get(f.id);
}
/* Les points déjà suivis, trait par trait. « avant » : ceux des gestes figés dans l'image de fond. */
export function suivis(f, actions, avant) {
  const debut = actions.findLastIndex(a => a.k === 'r'), gestes = actions.slice(debut + 1).filter(a => a.k === 't');
  return points(f).map((liste, n) => {
    const vus = new Set(debut < 0 ? avant?.[n] : []);
    liste.forEach(([x, y], i) => {
      if (vus.has(i)) return;
      for (const { p } of gestes) for (let k = 0; k < p.length; k += 3) {
        const j = Math.max(0, k - 3), dx = p[k] - p[j], dy = p[k + 1] - p[j + 1], u = dx || dy ? Math.max(0, Math.min(1, ((x - p[j]) * dx + (y - p[j + 1]) * dy) / (dx * dx + dy * dy))) : 0;
        if (Math.hypot(p[j] + u * dx - x, p[j + 1] + u * dy - y) <= ATTEINT * (f.k ?? 1)) { vus.add(i); return; }
      }
    });
    return [...vus];
  });
}
const NECESSAIRE = .9;   // un petit manque ne compte pas : on n'échoue jamais
export const suivant = (f, vus) => points(f).findIndex((l, n) => vus[n].length < l.length * NECESSAIRE);

/* Le guide, au-dessus du dessin : le rond vert du départ, des flèches, et une étoile qui montre le geste. */
export class Guide {
  constructor(page, f) {
    this.f = f; this.n = -1; this.boucle = 0;
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('viewBox', '0 0 1000 900'); this.svg.setAttribute('class', 'demo');
    page.append(this.svg);
  }
  montrer(n) {
    cancelAnimationFrame(this.boucle); this.n = n; this.svg.replaceChildren(); this.svg.classList.remove('repos');
    if (n < 0) return;
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', this.f.traces[n]);
    const k = this.f.k ? .6 : 1, l = p.getTotalLength(), en = t => p.getPointAtLength(l * t), [a] = [en(0)];
    const fleche = t => { const q = en(t), r = en(Math.min(1, t + .02)); return `<path fill="none" stroke="#1f9e4c" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" d="M-14 -25L12 0L-14 25" transform="translate(${q.x} ${q.y}) rotate(${Math.atan2(r.y - q.y, r.x - q.x) * 180 / Math.PI}) scale(${k})"/>`; };
    const nb = Math.max(1, Math.round(l / 260));
    this.svg.innerHTML = `${Array.from({ length: nb }, (_, i) => fleche((i + .75) / (nb + .25))).join('')}<circle cx="${a.x}" cy="${a.y}" r="${34 * k}" fill="#1f9e4c" stroke="#fff" stroke-width="${8 * k}"/><g class="etoile"><path fill="#ffd21f" stroke="#24202e" stroke-width="6" stroke-linejoin="round" d="M0 -40L11 -13L40 -11L18 8L25 37L0 21L-25 37L-18 8L-40 -11L-11 -13Z"/></g>`;
    const etoile = this.svg.lastChild, duree = 700 + l * 1.7, pause = 900, debut = performance.now();
    const pas = t => {
      const e = Math.max(0, t - debut) % (duree + pause), q = en(Math.min(1, e / duree));
      etoile.setAttribute('transform', `translate(${q.x} ${q.y}) scale(${k})`); etoile.setAttribute('opacity', e > duree ? Math.max(0, 1 - (e - duree) / 400) : 1);
      this.boucle = requestAnimationFrame(pas);
    };
    pas(debut);
  }
  cacher() { this.svg.classList.add('repos'); }
  revenir() { this.svg.classList.remove('repos'); }
  fermer() { cancelAnimationFrame(this.boucle); this.svg.remove(); }
}
