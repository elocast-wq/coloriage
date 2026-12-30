// Petits sons doux fabriqués par l'application, sans aucun fichier audio.
let ctx = null;
import { reglages } from './reglages.js';
export function reveiller() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { /* pas de son : on continue */ }
}
function note(freq, debut = 0, duree = .22, volume = .13, glisse = 1) {
  if (!reglages.son || ctx?.state !== 'running') return;
  const t = ctx.currentTime + debut, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq * glisse, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + .07);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + .012);
  g.gain.exponentialRampToValueAtTime(.0001, t + duree);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + duree + .02);
}
// Chaque couleur a sa note : colorier fait une petite mélodie.
const GAMME = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175];
const ton = i => GAMME[Math.floor(i / 2) % 12];   // 24 couleurs, deux par note
export const sonCouleur = i => note(ton(i), 0, .3, .1);
export const sonPeinture = i => { note(ton(i), 0, .25, .13, .5); };
export const sonTampon = i => { note(ton(i) / 2, 0, .14, .18, 1.8); };
export const sonBravo = () => [659, 880].forEach((f, i) => note(f, i * .1, .35, .1));
export const sonAnnuler = () => note(330, 0, .18, .1, 1.5);
export const sonFeuille = () => { note(392, 0, .2, .08); note(294, .1, .3, .08); };
export const sonFete = () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * .11, .5, .11));
