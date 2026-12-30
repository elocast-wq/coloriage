// Les dessins qui s'animent quand tout est colorié. Chaque partie mobile a sa position en fonction du temps (secondes) ; à 0, tout est à sa place.
const TOUR = Math.PI * 2;
const va = (t, duree, ampleur, decalage = 0) => ampleur * (Math.sin(TOUR * (t / duree + decalage)) - Math.sin(TOUR * decalage)) ;
const glisse = (x, y = 0) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;
const tourne = (a, x, y) => `rotate(${a.toFixed(2)} ${x} ${y})`;
const etire = (sx, sy, x, y) => `translate(${x} ${y}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-x} ${-y})`;
// Traverse la page et revient de l'autre côté. v : unités par seconde ; avant, apres : distances jusqu'à être caché de chaque côté.
const defile = (t, v, avant, apres) => { const d = Math.abs(v), sens = Math.sign(v), n = avant + apres; return sens * ((t * d + apres) % n - apres); };
const saut = (t, duree) => Math.abs(Math.sin(Math.PI * t / duree));
const doux = t => Math.min(1, t * 3);   // on part toujours de la position dessinée
// Un objet s'élance par moments : « part » de la période en mouvement, puis une pause.
const elan = (t, periode, part) => { const p = t % periode / (periode * part); return p < 1 ? p : 0; };

export const MOUVEMENTS = {
  helicoptere: {
    corps: t => `${glisse(va(t, 5, 26), va(t, 2.6, -34))} ${tourne(va(t, 5, 3), 400, 440)}`,
    pales: t => etire(Math.cos(t * 15), 1, 401, 127), petite: t => tourne(t * 620, 895, 341),
    seau: t => tourne(va(t, 1.9, 11), 400, 700), nuage: t => glisse(defile(t, -90, 990, 330)),
  },
  bateau: {
    bateau: t => `${glisse(0, va(t, 2.4, -16))} ${tourne(va(t, 3.2, 4), 500, 760)}`,
    jet: t => `${etire(1 + va(t, .5, .025), 1 + va(t, .7, .07), 715, 400)} ${tourne(va(t, 1.6, 4), 715, 400)}`,
    vague1: t => glisse(-(t * 45 % 250)), vague2: t => glisse(t * 70 % 250, va(t, 2.4, 8)),
  },
  chien: {
    queue: t => tourne(va(t, .42, 17), 640, 760), tete: t => `${tourne(va(t, 2.6, 7), 500, 540)} ${glisse(0, -8 * saut(t, .65))}`,
    oreilleg: t => tourne(12 * saut(t, .65), 345, 285), oreilled: t => tourne(-12 * saut(t, .65), 655, 285),
    langue: t => etire(1, 1 + .2 * saut(t, .42), 500, 480), os: t => { const e = elan(t, 2.6, .4); return `${glisse(0, -300 * 4 * e * (1 - e))} ${tourne(360 * e, 160, 793)}`; },
    nuage: t => glisse(defile(t, 50, 1010, 310)),
  },
  voiture: {
    caisse: t => `${glisse(0, -9 * saut(t, .3))} ${tourne(va(t, 1.7, .9), 500, 700)}`, pilote: t => glisse(0, -10 * saut(t, .3)),
    rouea: t => tourne(t * 480, 235, 715), roueb: t => tourne(t * 480, 755, 715),
    bandes: t => glisse(-(t * 560 % 1340)), arbre: t => glisse(defile(t, -430, 1010, 300)), nuage: t => glisse(defile(t, -70, 400, 920)),
  },
  sirene: {
    sirene: t => `${glisse(va(t, 6, 14), va(t, 3, -24))} ${tourne(va(t, 4, 2.5), 500, 450)}`, queue: t => tourne(va(t, 1.7, 9), 500, 530),
    brasg: t => tourne(va(t, .9, 17), 450, 420), brasd: t => tourne(va(t, 3, -7), 550, 420), tete: t => tourne(va(t, 3, 4), 500, 370),
    algueg: t => tourne(va(t, 3.4, 5), 95, 870), algued: t => tourne(va(t, 3.9, -5), 905, 870),
    bulle1: t => glisse(va(t, 2, 14), -defile(t, 95, 660, 380)), bulle2: t => glisse(va(t, 2.4, 16), -defile(t, 80, 250, 800)), bulle3: t => glisse(va(t, 1.8, 14), -defile(t, 110, 710, 330)),
    poisson: t => glisse(defile(t, -120, 1010, 300), va(t, 1.6, 22)),
  },
  baleine: {
    baleine: t => `${glisse(va(t, 6, 18), va(t, 3, -34))} ${tourne(va(t, 3, 4, .0), 450, 640)}`, queue: t => tourne(va(t, 1.5, 10), 750, 690),
    nageoire: t => tourne(va(t, 1.5, 13), 455, 640), jet: t => etire(1 + va(t, .6, .04), 1 + va(t, 1.5, .13), 390, 390),
    vague1: t => glisse(-(t * 40 % 250)), vague2: t => glisse(t * 60 % 250, va(t, 3, 8)), nuage: t => glisse(defile(t, -45, 830, 440)),
    ballon: t => `${glisse(0, -210 * saut(t, 1.3))} ${tourne(t * 130, 870, 775)}`,
  },
  papillon: {
    papillon: t => `${glisse(va(t, 5, 42), va(t, 2.5, -38))} ${tourne(va(t, 5, 5), 500, 460)}`,
    aileg: t => etire(.68 + .32 * Math.cos(TOUR * t * 1.4), 1, 500, 430), ailed: t => etire(.68 + .32 * Math.cos(TOUR * t * 1.4), 1, 500, 430), antennes: t => tourne(va(t, 1.1, 5), 500, 200),
    fleur1: t => tourne(va(t, 2.8, 8), 118, 850), fleur2: t => tourne(va(t, 3.3, -8), 882, 870),
  },
  lapin: {
    lapin: t => { const h = saut(t, .85), e = doux(t) * (1 - Math.min(1, h * 4)); return `${glisse(0, -130 * h)} ${etire(1 + .06 * e, 1 - .07 * e, 500, 755)}`; },
    oreilleg: t => tourne(-15 * saut(t, .85), 455, 290), oreilled: t => tourne(15 * saut(t, .85), 545, 290),
    brasg: t => tourne(26 * saut(t, .85), 420, 500), brasd: t => tourne(-26 * saut(t, .85), 580, 500),
    toile: t => glisse(0, 12 * doux(t) * (1 - saut(t, .85))), nuage: t => glisse(defile(t, -50, 970, 340)),
    carotte: t => { const h = saut(t + .425, .85) - 1; return `${glisse(0, 70 * h)} ${tourne(va(t, 1.7, 14), 175, 450)}`; },
  },
  astrobot: {
    robot: t => `${glisse(va(t, 4.4, 34), va(t, 2.2, -36))} ${tourne(va(t, 4.4, 4), 500, 500)}`, tete: t => tourne(va(t, 1.4, 6), 500, 405), antenne: t => tourne(va(t, .7, 12), 500, 200),
    brasg: t => tourne(va(t, 1.1, 15), 385, 490), brasd: t => tourne(va(t, 1.1, 15), 615, 490),
    flammeg: t => etire(1 + va(t, .23, .06), 1 + .2 * doux(t) + va(t, .3, .25), 336, 620), flammed: t => etire(1 + va(t, .27, .06), 1 + .2 * doux(t) + va(t, .26, .25), 664, 620),
    planete: t => tourne(va(t, 5, 12), 845, 190),
    astre1: t => `${etire(1 + va(t, 1.3, .16), 1 + va(t, 1.3, .16), 130, 130)} ${tourne(t * 30, 130, 130)}`, astre2: t => `${etire(1 + va(t, 1.7, .16), 1 + va(t, 1.7, .16), 110, 620)} ${tourne(t * -24, 110, 620)}`, astre3: t => `${etire(1 + va(t, 1.5, .16), 1 + va(t, 1.5, .16), 890, 560)} ${tourne(t * 27, 890, 560)}`,
  },
};
export const placer = (svg, id, t) => { for (const g of svg.querySelectorAll('[data-bouge]')) t === null ? g.removeAttribute('transform') : g.setAttribute('transform', MOUVEMENTS[id][g.dataset.bouge](t)); };

const DOUBLES = { bandes: 1340 };   // la route défile sans fin : une copie suit l'original

/* La vie d'un dessin. « calques » : le crayon découpé zone par zone, pour qu'il suive chaque partie. */
export class Vie {
  constructor(page, svg, id, calques = []) {
    Object.assign(this, { page, svg, id, calques, images: [], boucle: 0 });
    for (const { z, url, x, y, l, h, teinte } of calques) {
      const f = [...svg.querySelectorAll(`[data-z="${z}"]`)].at(-1), i = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      for (const [k, v] of Object.entries({ href: url, x, y, width: l, height: h, 'pointer-events': 'none', preserveAspectRatio: 'none' })) i.setAttribute(k, v);
      f.setAttribute('fill', teinte); f.after(i); this.images.push(i);   // la teinte se voit là où une autre partie cachait la feuille
    }
    for (const g of svg.querySelectorAll('[data-bouge]')) if (DOUBLES[g.dataset.bouge]) {
      const c = g.cloneNode(true); c.removeAttribute('data-bouge'); c.setAttribute('transform', glisse(DOUBLES[g.dataset.bouge])); g.append(c); this.images.push(c);
    }
    page.classList.add('vivant');
    const debut = performance.now(), pas = m => { placer(svg, id, Math.max(0, m - debut) / 1000); this.boucle = requestAnimationFrame(pas); };
    this.boucle = requestAnimationFrame(pas);
  }
  arreter() {
    cancelAnimationFrame(this.boucle); placer(this.svg, this.id, null);
    this.images.forEach(i => i.remove()); this.calques.forEach(c => URL.revokeObjectURL(c.url)); this.page.classList.remove('vivant');
  }
}
