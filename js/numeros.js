// Le mode par numéros. Pour chaque dessin : 3 à 5 couleurs, et pour chacune les zones à colorier.
// Après un changement ici ou dans dessins/, relancer « node outils/etiquettes.js ».
import { PLACES } from './places.js';
export const NUMEROS = {
  pelleteuse: [['#ffd21f', [3, 6, 7, 10, 11, 12, 14, 15, 16]], ['#4cc7f4', [1, 17]], ['#9c623c', [2, 5]], ['#8b91a0', [4, 8, 9, 13]]],
  loutre: [['#ee3338', [6, 7, 9, 11, 16, 17, 20]], ['#4cc7f4', [1, 19]], ['#ffb95e', [4, 5, 15, 18]], ['#9c623c', [3, 8, 10, 12, 13, 14]], ['#8ed43f', [2]]],
  dragon: [['#8ed43f', [7, 9, 10, 11, 15, 16, 19, 20]], ['#ffd21f', [12, 13, 14, 17, 18, 21, 23]], ['#8f4fe0', [4, 5, 6, 8, 22, 24]], ['#4cc7f4', [1]], ['#1f9e4c', [2, 3]]],
};
export const numeroDe = (dessin, z) => NUMEROS[dessin].findIndex(([, zones]) => zones.includes(Number(z)));

// Chaque chiffre a toujours son symbole : on peut réussir sans connaître ses chiffres.
const CHIFFRES = ['M10 15L24 4V56', 'M6 17C7 0 36 0 34 18C33 31 14 40 6 56H36', 'M7 9C17 -1 35 4 33 17C32 26 24 28 17 28C30 28 37 36 34 45C30 60 11 58 5 48', 'M29 56V4L4 41H38', 'M34 4H11L8 28C18 20 36 24 35 40C34 58 12 60 5 48'];
const SYMBOLES = [
  '<circle cx="22" cy="22" r="19"/>', '<path d="M22 3L28 16L42 17.500L31.500 27L34.500 41L22 34L9.500 41L12.500 27L2 17.500L16 16Z"/>',
  '<path d="M22 40C8 30 3 22 3 14C3 4 17 1 22 12C27 1 41 4 41 14C41 22 36 30 22 40Z"/>', '<rect x="5" y="5" width="34" height="34" rx="3"/>', '<path d="M22 5L41 38H3Z"/>'];
// Le chiffre et son symbole, centrés sur (0, 0) : côte à côte (112 × 70) ou l'un sur l'autre (50 × 128).
export function marque(n, empile) {
  const [a, b] = empile ? ['-20 -59', '-22 18'] : ['-51 -30', '10 -22'];
  return `<path class="chiffre" d="${CHIFFRES[n]}" transform="translate(${a})"/><g class="symbole" transform="translate(${b})">${SYMBOLES[n]}</g>`;
}
export function etiqueter(svg, dessin) {
  const NS = 'http://www.w3.org/2000/svg', couche = document.createElementNS(NS, 'g');
  couche.setAttribute('class', 'etiquettes');
  for (const [z, [x, y, taille, empile, fond]] of Object.entries(PLACES[dessin])) {
    const g = document.createElementNS(NS, 'g'), n = numeroDe(dessin, z);
    g.dataset.pour = z; g.setAttribute('transform', `translate(${x} ${y}) scale(${taille})`);
    // Sur un petit détail noir (le moyeu d'une roue), un rond blanc garde le chiffre bien lisible.
    g.innerHTML = `<g class="saut">${fond ? `<circle class="fond" r="${fond}"/>` : ''}${marque(n, empile)}</g>`;
    couche.append(g);
  }
  svg.append(couche);
}

// Le chiffre prononcé par la voix de l'iPad. Uniquement une voix installée sur l'appareil ; sans voix, on continue sans.
const MOTS = { fr: ['un', 'deux', 'trois', 'quatre', 'cinq'], en: ['one', 'two', 'three', 'four', 'five'] };
const REGIONS = { fr: 'fr-FR', en: 'en-GB' };
export function dire(n, langue) {
  try {
    const s = window.speechSynthesis, toutes = s?.getVoices() ?? [], v = toutes.filter(v => v.localService && v.lang.toLowerCase().startsWith(langue));
    if (!s || toutes.length && !v.length) return false;
    const m = new SpeechSynthesisUtterance(MOTS[langue][n]);
    m.lang = REGIONS[langue]; m.rate = .85; m.pitch = 1.1;
    const voix = v.find(v => v.default) ?? v.find(v => v.lang.replace('_', '-') === REGIONS[langue]) ?? v[0];
    if (voix) { m.voice = voix; m.lang = voix.lang; }
    if (s.speaking || s.pending) s.cancel();
    s.speak(m); return true;
  } catch { return false; }
}
