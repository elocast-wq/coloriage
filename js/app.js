import { DESSINS, FONDS, COULEURS, FORMAT, chargerSvg, moderniser, peindre, etaler } from './dessins.js';
import { toutLire, lireFond, enregistrer } from './stockage.js';
import { Peinture, resumer, L, H } from './peinture.js';
import { TAMPONS, imageTampon } from './tampons.js';
import { image, TAILLES } from './outils.js';
import { lire, noter, reglages } from './reglages.js';
import { surveiller, bouton, appuiLong, estPaume, styletActif, contacts } from './gestes.js';
import { NUMEROS, numeroDe, marque, etiqueter, dire } from './numeros.js';
import { ouvrirParents } from './parents.js';
import * as sons from './sons.js';

const $ = id => document.getElementById(id);
const choix = $('choix'), atelier = $('atelier'), feuille = $('feuille'), palette = $('palette'), barre = $('barre');
const GESTES_MAX = 90, GESTES_GARDES = 50;   // on peut toujours annuler au moins 50 gestes

const oeuvres = new Map();   // id -> œuvre, voir nouvelle()
const nouvelle = (id, type, dessin) => ({ id, format: FORMAT, type, dessin, base: { couleurs: {}, crayon: {} }, actions: [], couvertes: {}, fini: false });
let oeuvre = null, svg = null, page = null, peinture = null, couleur = 0, numero = 0;
let animations = new Map();  // zone -> fonction qui termine l'animation
const outil = { cases: lire('outil-cases') ?? 'remplir', libre: lire('outil-libre') ?? 'feutre', taille: Number(lire('taille') ?? 1), tampon: lire('tampon') ?? 'etoile' };
if (!TAMPONS[outil.tampon]) outil.tampon = 'etoile';
const outilActif = () => oeuvre.type === 'numeros' ? 'numeros' : outil[oeuvre.type];
// Un dessin se colorie de deux façons, par cases ou par numéros : deux œuvres séparées, on retrouve la dernière utilisée.
const facon = d => lire(`facon-${d}`) === 'numeros' && NUMEROS[d] ? 'numeros' : 'cases';

surveiller();

/* ---------- Écran 1 : choisir ---------- */
async function carte(d, type) {
  const s = await chargerSvg(d.id, type === 'libre' ? 'fonds' : 'dessins'), o = oeuvres.get(`${type}:${d.id}`);
  const b = document.createElement('button');
  b.className = `carte ${type === 'libre' ? 'libre' : 'cases'}`; b.dataset.dessin = d.id;
  // Le trait et la couleur dans un même cadre aux proportions de la feuille : ils se superposent exactement.
  const cadre = document.createElement('span'); cadre.className = 'cadre'; cadre.append(s); b.append(cadre);
  if (o) {
    for (const [z, c] of Object.entries(resumer(o.base, o.actions).couleurs)) peindre(s, z, c);
    if (o.vignette) { const i = new Image(); i.src = o.vignette; i.alt = ''; cadre.append(i); }
  }
  if (type !== 'cases') { const t = document.createElement('span'); t.className = 'badge'; t.innerHTML = image(type === 'libre' ? 'crayon' : 'numeros'); b.append(t); }
  bouton(b, () => { sons.sonFeuille(); montrerAtelier(d.id, type); });
  return b;
}
async function montrerChoix() {
  await quitterFeuille();
  noter('ouvert', '');
  $('cartes').replaceChildren(...await Promise.all([...DESSINS.map(d => carte(d, facon(d.id))), ...FONDS.map(d => carte(d, 'libre'))]));
  atelier.hidden = true; choix.hidden = false;
}
async function quitterFeuille() {
  if (!oeuvre) return;
  finirTrait(); terminerAnimations(); fermerTampons();
  const o = oeuvre, p = peinture;
  oeuvre = svg = null;
  await p.file;
  garderVignette(o, p);
  p.fermer(); peinture = null; feuille.replaceChildren();
}
function garderVignette(o, p) {
  o.vignette = o.type !== 'numeros' && (o.actions.length || o.fond) ? p.vignette() : undefined;
  enregistrer(o);
}

/* ---------- Écran 2 : colorier ou dessiner ---------- */
async function montrerAtelier(dessin, type) {
  const s = await chargerSvg(dessin, type === 'libre' ? 'fonds' : 'dessins'), id = `${type}:${dessin}`;
  if (oeuvre) return;
  oeuvre = oeuvres.get(id) ?? nouvelle(id, type, dessin);
  oeuvres.set(id, oeuvre);
  if (type !== 'libre') noter(`facon-${dessin}`, type);
  if (type === 'numeros') etiqueter(s, dessin);
  svg = s; peinture = new Peinture(svg);
  page = document.createElement('div'); page.className = 'page';
  page.append(svg, peinture.couche, peinture.vif);
  page.addEventListener('pointerdown', poserSurFeuille); page.addEventListener('pointermove', glisser);
  for (const t of ['pointerup', 'pointercancel']) page.addEventListener(t, lever);
  feuille.replaceChildren(page);
  atelier.classList.toggle('numeros', type === 'numeros');
  montrerPalette();
  type === 'numeros' ? choisirNumero(premierNumero()) : choisirCouleur(couleur);
  toutPeindre();
  const o = oeuvre;
  if (o.fond) peinture.suite(async () => { const png = await lireFond(o.id); await peinture?.lireFond(png); });
  if (o.fond || o.actions.length) peinture.rejouer(o.actions);
  choix.hidden = true; atelier.hidden = false;
  noter('ouvert', `${type}:${dessin}`);
  montrerBarre(); etatBoutons();
}
const zones = () => DESSINS.find(d => d.id === oeuvre.dessin)?.zones ?? 0;
function toutPeindre() {
  const { couleurs } = resumer(oeuvre.base, oeuvre.actions);
  for (let z = 1; z <= zones(); z++) peindre(svg, z, couleurs[z]);
  illuminer();
}
function terminerAnimations() { for (const f of animations.values()) f(); animations.clear(); }

/* ---------- Gestes de Marius ---------- */
function ajouter(action) {
  oeuvre.actions.push(action);
  enregistrer(oeuvre); etatBoutons(); alleger();
}
let allege = false;
function alleger() {
  if (allege || oeuvre.actions.length <= GESTES_MAX) return;
  allege = true;
  const o = oeuvre, vieux = o.actions.slice(0, o.actions.length - GESTES_GARDES);
  peinture.figer(vieux, png => {
    o.base = resumer(o.base, vieux); o.actions.splice(0, vieux.length); o.fond = true;
    enregistrer(o, png);
  }).finally(() => { allege = false; });
}
function remplir(forme, x, y, c = COULEURS[couleur]) {
  if (!forme) return;
  const z = forme.dataset.zone ?? forme.dataset.z, { couleurs, crayon } = resumer(oeuvre.base, oeuvre.actions);
  sons.sonPeinture(oeuvre.type === 'numeros' ? numero * 4 : couleur);
  if (couleurs[z] === c && !crayon[z]) return;
  animations.get(z)?.();
  const p = surPage(x, y);
  animations.set(z, etaler(svg, z, c, p.x, p.y));
  const a = { k: 'f', z, c };
  if (crayon[z]) peinture.ajouter(a);
  delete oeuvre.couvertes[z];
  ajouter(a); verifierFin();
}
/* ---------- Par numéros ---------- */
const couleursPosees = () => resumer(oeuvre.base, oeuvre.actions).couleurs;
const complet = (n, posees) => NUMEROS[oeuvre.dessin][n][1].every(z => posees[z]);
function premierNumero() {
  const posees = couleursPosees(), n = NUMEROS[oeuvre.dessin].findIndex((_, i) => !complet(i, posees));
  return Math.max(0, n);
}
function toucherNumero(forme, x, y) {
  if (!forme) return;
  const z = forme.dataset.zone ?? forme.dataset.z;
  if (couleursPosees()[z]) return;
  // Pas la bonne couleur : la zone gigote un peu, sans bruit, et reste blanche.
  if (numeroDe(oeuvre.dessin, z) !== numero) return gigoter(z);
  remplir(forme, x, y, NUMEROS[oeuvre.dessin][numero][0]);
  illuminer();
  if (complet(numero, couleursPosees()) && !oeuvre.fini) sons.sonBravo();
}
function gigoter(z) {
  const pas = [0, -7, 7, -4, 4, 0].map(d => ({ transform: `translate(${d}px,0)` }));
  for (const f of svg.querySelectorAll(`[data-z="${z}"],[data-pour="${z}"] .saut`)) f.animate(pas, { duration: 420, easing: 'ease-in-out' });
}
// Les zones de la couleur choisie s'illuminent doucement ; une zone coloriée perd son étiquette.
function illuminer() {
  if (oeuvre?.type !== 'numeros') return;
  const posees = couleursPosees(), [c, liste] = NUMEROS[oeuvre.dessin][numero];
  svg.style.setProperty('--lueur', c);
  for (const f of svg.querySelectorAll('[data-z]')) if (f.dataset.z !== 'copie') f.classList.toggle('luit', liste.includes(Number(f.dataset.z)) && !posees[f.dataset.z]);
  for (const e of svg.querySelectorAll('[data-pour]')) e.classList.toggle('faite', !!posees[e.dataset.pour]);
  [...palette.children].forEach((p, n) => p.classList.toggle('complet', complet(n, posees)));
}
function choisirNumero(n) {
  numero = n;
  atelier.style.setProperty('--couleur', NUMEROS[oeuvre.dessin][n][0]);
  marquerActive(n); illuminer();
}
async function changerFacon(type) {
  const d = oeuvre.dessin;
  sons.sonFeuille(); await quitterFeuille(); await montrerAtelier(d, type);
}

function tamponner(x, y) {
  const p = surPage(x, y), a = { k: 'x', n: outil.tampon, c: COULEURS[couleur], x: p.x, y: p.y, l: TAILLES.tampon[outil.taille], a: (Math.random() - .5) * .5 };
  sons.sonTampon(couleur);
  peinture.ajouter(a); ajouter(a);
}
function verifierFin() {
  if (oeuvre.type === 'libre' || oeuvre.fini) return;
  const { couleurs } = resumer(oeuvre.base, oeuvre.actions);
  for (let z = 1; z <= zones(); z++) if (!couleurs[z] && !oeuvre.couvertes[z]) return;
  oeuvre.fini = true; enregistrer(oeuvre); feter();
}
// Une zone coloriée au crayon compte comme finie quand elle est presque toute recouverte.
function mesurer(z) {
  const o = oeuvre, p = peinture;
  p.suite(async () => {
    const pleine = await p.couverture(z) >= .7, avant = !!o.couvertes[z];
    if (pleine) o.couvertes[z] = true; else delete o.couvertes[z];
    if (pleine !== avant) enregistrer(o);
    if (oeuvre === o) verifierFin();
  });
}

/* ---------- Stylet et doigt sur la feuille ---------- */
const TAPE_MAX = 450, GLISSE_MAX = 24, MAIN_LARGE = 75;
let geste = null, tape = null, cadre = null;
function surPage(x, y) { const r = page.getBoundingClientRect(); return { x: (x - r.left) / r.width * L, y: (y - r.top) / r.height * H }; }
const aTrait = () => !['remplir', 'tampon', 'numeros'].includes(outilActif());

// Un deuxième contact, ou le stylet qui arrive : ce que l'on prenait pour un doigt était la main.
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || contacts.size > 1) tape = null;
  if (geste?.doigt && (e.pointerType === 'pen' || performance.now() - geste.debut < 300)) abandonner();
}, { capture: true, passive: true });

function poserSurFeuille(e) {
  if (!oeuvre) return;
  if (!$('tampons').hidden) return fermerTampons();
  const doigt = e.pointerType === 'touch';
  if (doigt ? !reglages.doigt || contacts.size !== 1 || styletActif() || Math.max(e.width, e.height) > MAIN_LARGE : e.button !== 0) return;
  const forme = e.target.closest('[data-z]');
  if (!aTrait()) {
    if (doigt) tape = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), forme };
    else agir(forme, e.clientX, e.clientY);
    return;
  }
  finirTrait();
  const nom = outilActif(), z = oeuvre.type === 'cases' ? forme?.dataset.zone ?? forme?.dataset.z : undefined;
  if (oeuvre.type === 'cases' && !z) return;
  animations.get(z)?.();
  cadre = page.getBoundingClientRect();
  const a = { k: 't', o: nom === 'magique' ? 'crayon' : nom, c: COULEURS[couleur], l: TAILLES[nom][outil.taille], g: Math.floor(Math.random() * 1e4), p: [] };
  if (z) a.z = z;
  const o = oeuvre;
  geste = { a, id: e.pointerId, doigt, debut: performance.now(), x: e.clientX, y: e.clientY, chemin: 0, force: null, z };
  point(e);
  try { page.setPointerCapture(e.pointerId); } catch { /* le trait continue sans */ }
  peinture.dessiner(geste, () => { if (a.z && oeuvre === o) mesurer(a.z); });
}
const agir = (forme, x, y) => {
  const nom = outilActif();
  if (nom === 'tampon') tamponner(x, y); else if (nom === 'numeros') toucherNumero(forme, x, y); else remplir(forme, x, y);
};
function point(e) {
  const p = geste.a.p, x = (e.clientX - cadre.left) / cadre.width * L, y = (e.clientY - cadre.top) / cadre.height * H, n = p.length;
  if (n && Math.hypot(x - p[n - 3], y - p[n - 2]) < 1) return;
  // Le stylet mesure la pression ; un appui très léger reste visible. Lissée pour éviter les à-coups.
  const f = e.pointerType === 'pen' && e.pressure > 0 ? Math.min(1, Math.sqrt(e.pressure)) : .6;
  geste.force = geste.force === null ? f : geste.force * .7 + f * .3;
  p.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(geste.force * 100) / 100);
}
function glisser(e) {
  if (geste?.id !== e.pointerId) return;
  const liste = e.getCoalescedEvents?.() ?? [];
  for (const c of liste.length ? liste : [e]) point(c);
  geste.chemin = Math.max(geste.chemin, Math.hypot(e.clientX - geste.x, e.clientY - geste.y));
}
function lever(e) {
  if (tape?.id === e.pointerId) {
    const t = tape; tape = null;
    if (e.type === 'pointerup' && !styletActif() && performance.now() - t.t <= TAPE_MAX && Math.hypot(e.clientX - t.x, e.clientY - t.y) <= GLISSE_MAX) agir(t.forme, t.x, t.y);
    return;
  }
  if (geste?.id !== e.pointerId) return;
  // Un contact du doigt interrompu par l'iPad, ou long et immobile : c'était la main.
  if (geste.doigt && (e.type === 'pointercancel' || geste.chemin < 8 && performance.now() - geste.debut > TAPE_MAX)) return abandonner();
  if (e.type === 'pointerup') point(e);
  finirTrait();
}
function finirTrait() {
  if (!geste) return;
  const g = geste; geste = null;
  g.fini = true;
  ajouter(g.a);
}
function abandonner() {
  if (!geste) return;
  const g = geste; geste = null;
  g.annule = true;
  if (g.a.o === 'gomme') peinture.rejouer(oeuvre.actions);
}
// L'iPad met l'application de côté en plein trait : on garde ce qui est dessiné.
addEventListener('visibilitychange', () => {
  if (!document.hidden || !oeuvre) return;
  finirTrait(); garderVignette(oeuvre, peinture);
});

/* ---------- Boutons ---------- */
function etatBoutons() { $('annuler').classList.toggle('repos', !oeuvre?.actions.length); }
bouton($('maison'), () => { sons.sonFeuille(); montrerChoix(); });
bouton($('annuler'), () => {
  if (!oeuvre) return;
  finirTrait();
  if (!oeuvre.actions.length) return;
  terminerAnimations();
  const a = oeuvre.actions.pop(), avant = resumer(oeuvre.base, oeuvre.actions);
  toutPeindre(); sons.sonAnnuler();
  // Un simple remplissage sur une zone sans crayon ne touche pas à la couche dessinée.
  if (a.k !== 'f' || avant.crayon[a.z]) peinture.rejouer(oeuvre.actions);
  if (a.z) avant.crayon[a.z] ? mesurer(a.z) : delete oeuvre.couvertes[a.z];
  if (a.k === 'r') for (const z in avant.crayon) mesurer(z);
  enregistrer(oeuvre); etatBoutons();
});
// Feuille blanche d'un simple appui ; « annuler » la reprend : rien n'est jamais perdu.
bouton($('recommencer'), () => {
  if (!oeuvre || !oeuvre.actions.length && !Object.keys(oeuvre.base.couleurs).length && !oeuvre.fond || oeuvre.actions.at(-1)?.k === 'r') return;
  finirTrait(); terminerAnimations(); fermerTampons();
  oeuvre.fini = false; oeuvre.couvertes = {};
  const a = { k: 'r' };
  peinture.ajouter(a); ajouter(a); toutPeindre(); sons.sonFeuille();
});
appuiLong($('reglages'), 3000, ouvrirParents);

/* ---------- Barre d'outils ---------- */
function montrerBarre() {
  const libre = oeuvre.type === 'libre', b = [];
  for (const nom of libre ? ['feutre', 'crayon', 'pinceau', 'gomme', 'tampon'] : ['remplir', 'magique', ...NUMEROS[oeuvre.dessin] ? ['numeros'] : []]) {
    const el = document.createElement('button');
    el.dataset.outil = nom; el.setAttribute('aria-label', nom);
    el.innerHTML = nom === 'tampon' ? imageTampon(outil.tampon) : image(nom);
    bouton(el, () => {
      if (!oeuvre) return;
      if (oeuvre.type !== 'libre' && (nom === 'numeros') !== (oeuvre.type === 'numeros')) {
        if (nom !== 'numeros') { outil.cases = nom; noter('outil-cases', nom); }
        return changerFacon(nom === 'numeros' ? 'numeros' : 'cases');
      }
      if (nom === 'numeros') return;
      const deja = outilActif() === nom;
      outil[oeuvre.type] = nom; noter(`outil-${oeuvre.type}`, nom); sons.sonCouleur(4);
      if (nom === 'tampon' && (!deja || $('tampons').hidden)) $('tampons').hidden = false; else fermerTampons();
      etatBarre();
    });
    b.push(el);
  }
  b.push(document.createElement('hr'));
  [22, 38, 58].forEach((d, i) => {
    const el = document.createElement('button'), rond = document.createElement('i');
    el.className = 'taille'; el.dataset.taille = i; el.setAttribute('aria-label', `Taille ${i + 1}`);
    rond.style.width = rond.style.height = `${d}px`; el.append(rond);
    bouton(el, () => { outil.taille = i; noter('taille', i); sons.sonCouleur(2 - i + 2); etatBarre(); });
    b.push(el);
  });
  barre.replaceChildren(...b); etatBarre();
}
function etatBarre() {
  for (const el of barre.querySelectorAll('[data-outil]')) el.classList.toggle('active', el.dataset.outil === outilActif());
  for (const el of barre.querySelectorAll('.taille')) { el.classList.toggle('active', Number(el.dataset.taille) === outil.taille); el.style.visibility = ['remplir', 'numeros'].includes(outilActif()) ? 'hidden' : ''; }
}
function fermerTampons() { $('tampons').hidden = true; }
for (const nom of Object.keys(TAMPONS)) {
  const el = document.createElement('button');
  el.innerHTML = imageTampon(nom); el.dataset.tampon = nom; el.setAttribute('aria-label', nom);
  bouton(el, () => { outil.tampon = nom; noter('tampon', nom); barre.querySelector('[data-outil=tampon]').innerHTML = imageTampon(nom); sons.sonTampon(5); fermerTampons(); });
  $('tampons').append(el);
}

/* ---------- Palette ---------- */
function choisirCouleur(i) {
  couleur = i; noter('couleur', i);
  atelier.style.setProperty('--couleur', COULEURS[i]);
  marquerActive(i);
}
function marquerActive(i) { [...palette.children].forEach((p, k) => p.classList.toggle('active', k === i)); }
const pastille = (c, i, choisir, dessus = '') => {
  const b = document.createElement('button');
  b.className = 'pastille'; b.setAttribute('aria-label', `Couleur ${i + 1}`);
  const tache = document.createElement('i'); tache.style.setProperty('--c', c); tache.innerHTML = dessus; b.append(tache);
  // La couleur change dès que l'on touche, sans attendre que le doigt se lève.
  b.addEventListener('pointerdown', e => { if (!estPaume(e) && oeuvre) choisir(i); });
  return b;
};
const LES_COULEURS = COULEURS.map((c, i) => pastille(c, i, i => { choisirCouleur(i); sons.sonCouleur(i); }));
function montrerPalette() {
  if (oeuvre.type !== 'numeros') { palette.replaceChildren(...LES_COULEURS); return marquerActive(couleur); }
  palette.replaceChildren(...NUMEROS[oeuvre.dessin].map(([c], i) => pastille(c, i, n => {
    choisirNumero(n);
    if (!reglages.son || !dire(n, reglages.anglais ? 'en' : 'fr')) sons.sonCouleur(n * 4);
  }, `<svg viewBox="-66 -48 132 96">${marque(i, false)}</svg>`)));
  marquerActive(numero);
}

/* ---------- Fête : moins de 2 secondes ---------- */
function feter() {
  sons.sonFete();
  const r = page.getBoundingClientRect(), taille = Math.min(innerWidth, innerHeight);
  page.animate([{ transform: 'none' }, { transform: 'scale(1.03) rotate(-1.5deg)' }, { transform: 'scale(1.03) rotate(1.5deg)' }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
  for (let i = 0; i < 42; i++) {
    const t = document.createElement('i'), d = 18 + Math.random() * 46, a = Math.random() * Math.PI * 2, l = taille * (.25 + Math.random() * .45);
    Object.assign(t.style, { width: `${d}px`, height: `${d}px`, background: COULEURS[i % 21], left: `${r.left + r.width / 2 - d / 2}px`, top: `${r.top + r.height / 2 - d / 2}px` });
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
  const [type, dessin] = (lire('ouvert') ?? '').split(':');
  const existe = type === 'cases' || type === 'numeros' && NUMEROS[dessin] ? DESSINS : type === 'libre' ? FONDS : [];
  await (existe.some(d => d.id === dessin) ? montrerAtelier(dessin, type) : montrerChoix());
}
demarrer();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('hors connexion', e));
