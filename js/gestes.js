// Stylet, doigts et paume : qui a le droit de faire quoi.
import { reveiller } from './sons.js';
import { preparerVoix } from './numeros.js';
import { demanderPersistance } from './stockage.js';

const REPOS_STYLET = 5000;
let styletPose = false, dernierStylet = -1e9;
export const contacts = new Set();
export const styletActif = () => styletPose || performance.now() - dernierStylet < REPOS_STYLET;
// Pendant que le stylet dessine, un contact de la main ne doit déclencher aucun bouton.
export const estPaume = e => e.pointerType === 'touch' && (styletPose || performance.now() - dernierStylet < 250);

export function surveiller() {
  const suivre = e => {
    if (e.pointerType === 'pen') {
      dernierStylet = performance.now();
      styletPose = e.type === 'pointerdown' || e.type === 'pointermove' && e.buttons > 0;
    } else if (e.pointerType === 'touch') {
      if (e.type === 'pointerdown') contacts.add(e.pointerId);
      else if (e.type !== 'pointermove') contacts.delete(e.pointerId);
    }
  };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(t, suivre, { capture: true, passive: true });
  addEventListener('blur', () => { contacts.clear(); styletPose = false; });
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'selectstart', 'dragstart', 'dblclick'])
    document.addEventListener(t, e => e.cancelable && !(/^touch|^select/.test(t) && (e.target.closest ? e.target : e.target.parentElement)?.closest('#parents')) && e.preventDefault(), { passive: false });   // l'espace parent défile et accepte le clavier
  for (const t of ['pointerdown', 'pointerup', 'touchend']) addEventListener(t, reveiller, { capture: true, passive: true });
  for (const t of ['pointerup', 'touchend']) addEventListener(t, preparerVoix, { capture: true, passive: true });
  addEventListener('pointerup', demanderPersistance, { once: true });
}

export function remuer(el) { el.classList.remove('remue'); void el.getBoundingClientRect(); el.classList.add('remue'); }

export function bouton(el, action) {
  let doigt = null;
  el.addEventListener('pointerdown', e => {
    if (estPaume(e) || doigt !== null) return;
    doigt = e.pointerId; el.setPointerCapture(doigt); el.classList.add('appui');
  });
  const fin = e => {
    if (e.pointerId !== doigt) return;
    doigt = null; el.classList.remove('appui');
    if (e.type !== 'pointerup') return;
    const r = el.getBoundingClientRect(), marge = 20;   // un petit doigt glisse un peu : on accepte
    if (e.clientX > r.left - marge && e.clientX < r.right + marge && e.clientY > r.top - marge && e.clientY < r.bottom + marge) action();
  };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
}
export function appuiLong(el, duree, action) {
  let doigt = null, minuteur = 0;
  el.addEventListener('pointerdown', e => {
    if (estPaume(e) || doigt !== null) return;
    doigt = e.pointerId; el.setPointerCapture(doigt); el.classList.add('appui');
    minuteur = setTimeout(() => { minuteur = 0; el.classList.remove('appui'); action(); }, duree);
  });
  const fin = e => {
    if (e.pointerId !== doigt) return;
    doigt = null; el.classList.remove('appui');
    if (minuteur) { clearTimeout(minuteur); minuteur = 0; remuer(el); }
  };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
}
