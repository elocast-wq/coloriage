import { DESSINS, COULEURS, FORMAT, chargerSvg, moderniser, peindre, etaler } from './dessins.js';
import { toutLire, enregistrer, demanderPersistance } from './stockage.js';
import * as sons from './sons.js';

const $ = id => document.getElementById(id);
const choix = $('choix'), atelier = $('atelier'), feuille = $('feuille'), palette = $('palette');
const RETOURS_MAX = 200;

const oeuvres = new Map();   // id -> { id, dessin, couleurs: {zone: couleur}, retours: [couleurs précédentes], fini }
let oeuvre = null, svg = null, couleur = 0;
let animations = new Map();  // zone -> fonction qui termine l'animation

/* ---------- Souvenirs légers (couleur active, écran ouvert) ---------- */
const lire = k => { try { return localStorage.getItem(k); } catch { return null; } };
const noter = (k, v) => { try { localStorage.setItem(k, v); } catch { /* tant pis */ } };

/* ---------- Stylet, doigts et paume ---------- */
let styletPose = false, dernierStylet = -1e9;
const surveiller = e => {
  if (e.pointerType !== 'pen') return;
  dernierStylet = performance.now();
  styletPose = e.type === 'pointerdown' || e.type === 'pointermove' && e.buttons > 0;
};
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(t, surveiller, { capture: true, passive: true });
// Pendant que le stylet dessine, un contact de la main ne doit déclencher aucun bouton.
const estPaume = e => e.pointerType === 'touch' && (styletPose || performance.now() - dernierStylet < 250);
const peutDessiner = e => e.pointerType !== 'touch' && e.button === 0;

for (const t of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'selectstart', 'dragstart', 'dblclick'])
  document.addEventListener(t, e => e.cancelable && e.preventDefault(), { passive: false });
for (const t of ['pointerdown', 'pointerup', 'touchend']) addEventListener(t, sons.reveiller, { capture: true, passive: true });
addEventListener('pointerup', demanderPersistance, { once: true });

function bouton(el, action) {
  let doigt = null;
  el.addEventListener('pointerdown', e => {
    if (estPaume(e) || doigt !== null) return;
    doigt = e.pointerId; el.setPointerCapture(doigt); el.classList.add('appui');
  });
  const fin = e => {
    if (e.pointerId !== doigt) return;
    doigt = null; el.classList.remove('appui');
    if (e.type !== 'pointerup') return;
    const r = el.getBoundingClientRect(), marge = 25;   // un petit doigt glisse un peu : on accepte
    if (e.clientX > r.left - marge && e.clientX < r.right + marge && e.clientY > r.top - marge && e.clientY < r.bottom + marge) action();
  };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
}
function appuiLong(el, duree, action) {
  let doigt = null, minuteur = 0;
  el.addEventListener('pointerdown', e => {
    if (estPaume(e) || doigt !== null) return;
    doigt = e.pointerId; el.setPointerCapture(doigt); el.classList.add('appui');
    minuteur = setTimeout(() => { minuteur = 0; el.classList.remove('appui'); action(); }, duree);
  });
  const fin = e => {
    if (e.pointerId !== doigt) return;
    doigt = null; el.classList.remove('appui');
    if (minuteur) { clearTimeout(minuteur); remuer(el); }
  };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
}
function remuer(el) { el.classList.remove('remue'); void el.getBoundingClientRect(); el.classList.add('remue'); }

/* ---------- Écran 1 : choisir ---------- */
async function montrerChoix() {
  terminerAnimations();
  noter('ouvert', '');
  const vignettes = await Promise.all(DESSINS.map(async d => {
    const s = await chargerSvg(d.id), o = oeuvres.get(`cases:${d.id}`);
    if (o) for (const [z, c] of Object.entries(o.couleurs)) peindre(s, z, c);
    const b = document.createElement('button');
    b.className = 'carte'; b.dataset.dessin = d.id; b.append(s);
    bouton(b, () => { sons.sonFeuille(); montrerAtelier(d); });
    return b;
  }));
  choix.replaceChildren(...vignettes);
  oeuvre = svg = null; feuille.replaceChildren();
  atelier.hidden = true; choix.hidden = false;
}

/* ---------- Écran 2 : colorier ---------- */
async function montrerAtelier(dessin) {
  const s = await chargerSvg(dessin.id), id = `cases:${dessin.id}`;
  oeuvre = oeuvres.get(id) ?? { id, format: FORMAT, dessin: dessin.id, couleurs: {}, retours: [], fini: false };
  oeuvres.set(id, oeuvre);
  svg = s;
  toutPeindre();
  svg.addEventListener('pointerdown', toucherFeuille);
  feuille.replaceChildren(svg);
  choix.hidden = true; atelier.hidden = false;
  noter('ouvert', dessin.id); etatBoutons();
}
function toutPeindre() {
  const { zones } = DESSINS.find(d => d.id === oeuvre.dessin);
  for (let z = 1; z <= zones; z++) peindre(svg, z, oeuvre.couleurs[z]);
}
function terminerAnimations() { for (const f of animations.values()) f(); animations.clear(); }

function toucherFeuille(e) {
  if (!peutDessiner(e)) return;
  const forme = e.target.closest('[data-z]');
  if (!forme) return;
  const z = forme.dataset.zone ?? forme.dataset.z, c = COULEURS[couleur];
  sons.sonPeinture(couleur);
  if (oeuvre.couleurs[z] === c) return;
  animations.get(z)?.();
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  animations.set(z, etaler(svg, z, c, p.x, p.y));
  changer({ ...oeuvre.couleurs, [z]: c });
  const { zones } = DESSINS.find(d => d.id === oeuvre.dessin);
  if (!oeuvre.fini && Object.keys(oeuvre.couleurs).length === zones) {
    oeuvre.fini = true; enregistrer(oeuvre); feter();
  }
}
function changer(couleurs) {
  oeuvre.retours.push(oeuvre.couleurs);
  if (oeuvre.retours.length > RETOURS_MAX) oeuvre.retours.shift();
  oeuvre.couleurs = couleurs;
  enregistrer(oeuvre); etatBoutons();
}
function etatBoutons() { $('annuler').classList.toggle('repos', !oeuvre?.retours.length); }

bouton($('maison'), () => { sons.sonFeuille(); montrerChoix(); });
bouton($('annuler'), () => {
  if (!oeuvre?.retours.length) return;
  terminerAnimations();
  oeuvre.couleurs = oeuvre.retours.pop();
  toutPeindre(); sons.sonAnnuler(); enregistrer(oeuvre); etatBoutons();
});
// « Recommencer » s'annule aussi : rien n'est jamais perdu.
appuiLong($('recommencer'), 2000, () => {
  if (!oeuvre || !Object.keys(oeuvre.couleurs).length) return;
  terminerAnimations();
  oeuvre.fini = false;
  changer({}); toutPeindre(); sons.sonFeuille();
});

/* ---------- Palette ---------- */
function choisirCouleur(i) {
  couleur = i; noter('couleur', i);
  [...palette.children].forEach((p, k) => p.classList.toggle('active', k === i));
}
COULEURS.forEach((c, i) => {
  const b = document.createElement('button');
  b.className = 'pastille'; b.setAttribute('aria-label', `Couleur ${i + 1}`);
  const tache = document.createElement('i'); tache.style.setProperty('--c', c); b.append(tache);
  // La couleur change dès que l'on touche, sans attendre que le doigt se lève.
  b.addEventListener('pointerdown', e => { if (!estPaume(e)) { choisirCouleur(i); sons.sonCouleur(i); } });
  palette.append(b);
});

/* ---------- Fête : moins de 2 secondes ---------- */
function feter() {
  sons.sonFete();
  const r = feuille.getBoundingClientRect(), taille = Math.min(innerWidth, innerHeight);
  svg.animate([{ transform: 'none' }, { transform: 'scale(1.03) rotate(-1.5deg)' }, { transform: 'scale(1.03) rotate(1.5deg)' }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
  for (let i = 0; i < 42; i++) {
    const t = document.createElement('i'), d = 18 + Math.random() * 46, a = Math.random() * Math.PI * 2, l = taille * (.25 + Math.random() * .45);
    Object.assign(t.style, { width: `${d}px`, height: `${d}px`, background: COULEURS[i % 11], left: `${r.left + r.width / 2 - d / 2}px`, top: `${r.top + r.height / 2 - d / 2}px` });
    $('fete').append(t);
    const x = Math.cos(a) * l, y = Math.sin(a) * l;
    t.animate([{ transform: 'scale(0)' }, { transform: `translate(${x}px,${y - 40}px) scale(1.1)`, offset: .4, easing: 'ease-in' }, { transform: `translate(${x * 1.1}px,${y + taille * .35}px) scale(.2)`, opacity: 0 }],
      { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }).onfinish = () => t.remove();
  }
}

/* ---------- Démarrage ---------- */
async function demarrer() {
  try { 
    for (let o of await toutLire()) {
      if (o.format !== FORMAT) { o = await moderniser(o); enregistrer(o); }
      oeuvres.set(o.id, o);
    }
   } catch (e) { console.warn('lecture', e); }
  choisirCouleur(Math.min(COULEURS.length - 1, Number(lire('couleur')) || 0));
  const ouvert = DESSINS.find(d => d.id === lire('ouvert'));
  await (ouvert ? montrerAtelier(ouvert) : montrerChoix());
  etatBoutons();
}
demarrer();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('hors connexion', e));
