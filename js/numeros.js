// Le mode par numéros : 3 à 5 couleurs par dessin, un chiffre et un symbole par couleur.
import { PLACES } from './places.js';
import { FICHES } from './dessins.js';
export const numeroDe = (dessin, z) => FICHES[dessin].numeros.findIndex(([, zones]) => zones.includes(Number(z)));

// Chaque chiffre a toujours son symbole : on peut réussir sans connaître ses chiffres.
const CHIFFRES = ['M10 15L24 4V56', 'M6 17C7 0 36 0 34 18C33 31 14 40 6 56H36', 'M7 9C17 -1 35 4 33 17C32 26 24 28 17 28C30 28 37 36 34 45C30 60 11 58 5 48', 'M29 56V4L4 41H38', 'M34 4H11L8 28C18 20 36 24 35 40C34 58 12 60 5 48'];
const SYMBOLES = [
  '<circle cx="22" cy="22" r="19"/>', '<path d="M22 3L28 16L42 17.500L31.500 27L34.500 41L22 34L9.500 41L12.500 27L2 17.500L16 16Z"/>',
  '<path d="M22 40C8 30 3 22 3 14C3 4 17 1 22 12C27 1 41 4 41 14C41 22 36 30 22 40Z"/>', '<rect x="5" y="5" width="34" height="34" rx="3"/>', '<path d="M22 5L41 38H3Z"/>'];
// Le chiffre et son symbole, centrés sur (0, 0) : côte à côte (112 × 70) ou l'un sur l'autre (50 × 128).
// Dans une toute petite zone, le chiffre seul (46 × 68) : il reste assez gros pour être lu.
export function marque(n, empile) {
  if (empile === 2) return `<path class="chiffre" d="${CHIFFRES[n]}" transform="translate(-21 -30)"/>`;
  const [a, b] = empile ? ['-20 -59', '-22 18'] : ['-51 -30', '10 -22'];
  return `<path class="chiffre" d="${CHIFFRES[n]}" transform="translate(${a})"/><g class="symbole" transform="translate(${b})">${SYMBOLES[n]}</g>`;
}
export function etiqueter(svg, dessin) {
  const NS = 'http://www.w3.org/2000/svg', couche = document.createElementNS(NS, 'g');
  couche.setAttribute('class', 'etiquettes');
  for (const [z, [x, y, taille, empile, fond]] of Object.entries(FICHES[dessin].places ?? PLACES[dessin])) {
    const n = numeroDe(dessin, z); if (n < 0) continue;   // zone laissée sans numéro
    const g = document.createElementNS(NS, 'g');
    g.dataset.pour = z; g.setAttribute('transform', `translate(${x} ${y}) scale(${taille})`);
    // Sur un petit détail noir (le moyeu d'une roue), un rond blanc garde le chiffre bien lisible.
    g.innerHTML = `<g class="saut">${fond ? `<circle class="fond" r="${fond}"/>` : ''}${marque(n, empile)}</g>`;
    couche.append(g);
  }
  svg.append(couche);
}

// Le chiffre prononcé par la voix de l'iPad. Uniquement une voix installée sur l'appareil ; sans voix, on continue sans.
const MOTS = { fr: ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'], en: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'] };
const REGIONS = { fr: 'fr-FR', en: 'en-GB' };
export const dire = (n, langue) => prononcer(MOTS[langue][n], langue);
const NOMS = ['a', 'bé', 'cé', 'dé', 'e', 'effe', 'gé', 'ache', 'i', 'ji', 'ka', 'elle', 'emme', 'enne', 'o', 'pé', 'ku', 'erre', 'esse', 'té', 'u', 'vé', 'double vé', 'ixe', 'i grec', 'zède'];
export const direLettre = (l, langue) => prononcer(l.length > 1 ? l[0].toUpperCase() + l.slice(1) : langue === 'fr' ? NOMS[l.charCodeAt(0) - 97] : l.toUpperCase(), langue);
export const feliciter = () => prononcer('Bravo Marius, t\'es le plus fort !', 'fr', { ton: 1.2, vitesse: .95, suite: true });
// Safari n'accepte la voix qu'après un toucher : un mot muet au premier appui l'autorise pour la suite.
let prete = false;
export function preparerVoix() {
  if (prete) return; prete = true;
  try { const m = new SpeechSynthesisUtterance(' '); m.volume = 0; window.speechSynthesis.speak(m); } catch { /* pas de voix */ }
}
// suite : attend la fin de ce qui est en train d'être dit.
function prononcer(mot, langue, { ton = 1.1, vitesse = .85, suite = false } = {}) {
  try {
    const s = window.speechSynthesis, toutes = s?.getVoices() ?? [], v = toutes.filter(v => v.localService && v.lang.toLowerCase().startsWith(langue));
    if (!s || toutes.length && !v.length) return false;
    const m = new SpeechSynthesisUtterance(mot);
    m.lang = REGIONS[langue]; m.rate = vitesse; m.pitch = ton;
    const voix = v.find(v => v.default) ?? v.find(v => v.lang.replace('_', '-') === REGIONS[langue]) ?? v[0];
    if (voix) { m.voice = voix; m.lang = voix.lang; }
    if (!suite && (s.speaking || s.pending)) s.cancel();
    s.speak(m); return true;
  } catch { return false; }
}
