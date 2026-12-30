import { FICHES, RAYONS, rayonDe, COULEURS, FORMAT, chargerSvg, moderniser, peindre, etaler } from './dessins.js';
import { toutLire, lireFond, enregistrer, enlever } from './stockage.js';
import { charger } from './perso.js';
import { Peinture, resumer, L, H } from './peinture.js';
import { TAMPONS, imageTampon } from './tampons.js';
import { image, TAILLES, AFFICHE_LIBRE, FLECHE, ECOUTER } from './outils.js';
import { lire, noter, reglages } from './reglages.js';
import { surveiller, bouton, appuiLong, estPaume, styletActif, contacts } from './gestes.js';
import { numeroDe, marque, etiqueter, dire, direLettre, feliciter } from './numeros.js';
import { Guide, traitDe, suivis, suivant, afficheLettres } from './lettres.js';
import { Vie, placer } from './vivants.js';
import { ouvrirParents } from './parents.js';
import * as sons from './sons.js';

const $ = id => document.getElementById(id);
const accueil = $('accueil'), choix = $('choix'), atelier = $('atelier'), feuille = $('feuille'), palette = $('palette'), barre = $('barre');
const GESTES_MAX = 90, GESTES_GARDES = 50;   // on peut toujours annuler au moins 50 gestes

const oeuvres = new Map();   // id -> œuvre, voir nouvelle()
const nouvelle = (id, type, dessin) => ({ id, format: FORMAT, type, dessin, base: { couleurs: {}, crayon: {} }, actions: [], couvertes: {}, fini: false });
let oeuvre = null, svg = null, page = null, peinture = null, guide = null, couleur = 0, numero = 0;
let animations = new Map();  // zone -> fonction qui termine l'animation
const outil = { cases: lire('outil-cases') ?? 'remplir', libre: lire('outil-libre') ?? 'feutre', taille: Number(lire('taille') ?? 1), tampon: lire('tampon') ?? 'etoile' };
if (!TAMPONS[outil.tampon]) outil.tampon = 'etoile';
const outilActif = () => oeuvre.type === 'numeros' ? 'numeros' : oeuvre.type === 'trace' ? 'feutre' : outil[oeuvre.type];
const numeros = () => FICHES[oeuvre.dessin].numeros;

surveiller();

/* ---------- Écran 1 : les rayons ---------- */
const rond = (n, x, y, c) => `<g transform="translate(${x} ${y}) scale(3)"><path fill="${c}" d="M-68 6C-74 -34 -30 -52 6 -50C48 -50 74 -26 70 10C68 44 32 52 -4 50C-40 50 -64 38 -68 6Z"/><rect x="-50" y="-34" width="104" height="70" rx="24" fill="#fffdf8" stroke="none"/><g transform="translate(2 1) scale(.72)">${marque(n, false)}</g></g>`;
async function affiche(rayon) {
  if (RAYONS[rayon].couverture) { const i = new Image(); i.src = RAYONS[rayon].couverture; i.alt = ''; i.className = 'couverture'; return i; }
  if (rayon.startsWith('album-')) return chargerSvg(RAYONS[rayon].liste[0].id);
  if (rayon === 'libre') return AFFICHE_LIBRE;
  if (rayon === 'lettres') return afficheLettres();
  if (rayon === 'numeros') return `<svg viewBox="0 0 1000 900" stroke-width="5"><path fill="#fff" stroke="none" d="M0 0H1000V900H0Z"/>${rond(0, 290, 210, '#ee3338')}${rond(1, 700, 450, '#4cc7f4')}${rond(2, 290, 690, '#ffd21f')}</svg>`;
  const id = { coloriage: 'loutre', vivants: 'papillon', chiffres: 'chiffre-3', carres: 'carre-coeur' }[rayon], s = await chargerSvg(id), f = FICHES[id];
  const teintes = f.numeros ?? [['#ee3338', [2]], ['#ffd21f', [3]], ['#4cc7f4', [4]], ['#8ed43f', [5]], ['#ff79b4', [6]]];
  for (const [c, zones] of teintes) for (const z of zones) if (rayon !== 'coloriage' || z !== 1) peindre(s, z, c);
  return s;
}
async function montrerAccueil() {
  const fixes = Object.keys(RAYONS).filter(r => !r.startsWith('album-')), noms = [...fixes, ...Object.keys(RAYONS).filter(r => r.startsWith('album-'))];
  $('rayons').className = noms.length > 12 ? 'par20' : noms.length > 9 ? 'par12' : noms.length > 8 ? 'par9' : 'par8';
  if (!$('rayons').children.length) $('rayons').append(...await Promise.all(noms.map(async nom => {
    const b = document.createElement('button'), cadre = document.createElement('span'), a = await affiche(nom);
    b.className = 'carte rayon'; b.dataset.rayon = nom; b.setAttribute('aria-label', nom); cadre.className = 'cadre';
    typeof a === 'string' ? cadre.innerHTML = a : cadre.append(a);
    b.append(cadre); bouton(b, () => { sons.sonFeuille(); montrerChoix(nom); });
    return b;
  })));
  choix.hidden = atelier.hidden = true; accueil.hidden = false;
  saluer();
}
// Le papillon de l'accueil bat des ailes un instant : ce rayon-là bouge.
let salut = 0;
function saluer() {
  cancelAnimationFrame(salut);
  const s = $('rayons').querySelector('[data-rayon=vivants] svg'), debut = performance.now(), pas = m => {
    const t = Math.max(0, m - debut) / 1000, fini = t > 5 || accueil.hidden;
    placer(s, 'papillon', fini ? null : t); if (!fini) salut = requestAnimationFrame(pas);
  };
  if (s) salut = requestAnimationFrame(pas);
}

/* ---------- Écran 2 : choisir ---------- */
let rayon = null, pages = {};   // la page affichée de chaque rayon
async function carte(d, type) {
  const s = await chargerSvg(d.id), o = oeuvres.get(d.oeuvre ?? `${type}:${d.id}`);
  const b = document.createElement('button');
  b.className = `carte ${type}`; b.dataset.dessin = d.id; if (d.oeuvre) b.dataset.oeuvre = d.oeuvre;
  // Le trait et la couleur dans un même cadre aux proportions de la feuille : ils se superposent exactement.
  const cadre = document.createElement('span'); cadre.className = 'cadre'; cadre.append(s); b.append(cadre);
  // Une mosaïque montre en pâle ce qu'elle va devenir ; un dessin par numéros montre ses chiffres.
  if (d.oeuvre && !d.carre);   // l'espace parent montre l'œuvre seule
  else if (d.carre) for (const [c, zones] of d.numeros) for (const z of zones) peindre(s, z, `color-mix(in srgb,${c} 30%,#fff)`);
  else if (type === 'numeros') etiqueter(s, d.id);
  if (o) {
    for (const [z, c] of Object.entries(resumer(o.base, o.actions).couleurs)) { peindre(s, z, c); s.querySelector(`[data-pour="${z}"]`)?.remove(); }
    if (o.vignette) { const i = new Image(); i.src = o.vignette; i.alt = ''; cadre.append(i); }
  }
  bouton(b, () => { sons.sonFeuille(); montrerAtelier(d.id, type, d.oeuvre); });
  return b;
}
let demande = 0;
// Pour l'espace parent : toutes les œuvres commencées, la plus récente d'abord.
const vide = o => { const r = o.actions.findLastIndex(a => a.k === 'r'); return r >= 0 ? r === o.actions.length - 1 : !o.actions.length && !o.fond && !Object.keys(o.base.couleurs).length; };
const galerie = () => [...oeuvres.values()].filter(o => FICHES[o.dessin] && !vide(o)).sort((a, b) => (b.modifieLe ?? 0) - (a.modifieLe ?? 0)).map(o => ({ ...FICHES[o.dessin], type: o.type, oeuvre: o.id }));
async function montrerChoix(nom = rayon) {
  await quitterFeuille();
  noter('ouvert', '');
  const { type, liste, parPage } = RAYONS[rayon = nom], nb = Math.max(1, Math.ceil(liste.length / parPage)), p = pages[nom] = Math.max(0, Math.min(nb - 1, pages[nom] ?? 0)), moi = ++demande;
  const cartes = await Promise.all(liste.slice(p * parPage, (p + 1) * parPage).map(d => carte(d, d.type ?? type)));
  if (moi !== demande || oeuvre) return;
  $('cartes').className = `par${parPage}`; $('cartes').replaceChildren(...cartes);
  $('points').replaceChildren(...nb > 1 ? Array.from({ length: nb }, (_, i) => { const e = document.createElement('i'); e.classList.toggle('ici', i === p); return e; }) : []);
  $('avant').classList.toggle('cache', p === 0); $('apres').classList.toggle('cache', p === nb - 1);
  choix.dataset.rayon = nom;
  accueil.hidden = atelier.hidden = true; choix.hidden = false;
}
for (const [id, pas] of [['avant', -1], ['apres', 1]]) {
  $(id).innerHTML = FLECHE;
  bouton($(id), () => { pages[rayon] += pas; sons.sonCouleur(pas > 0 ? 8 : 4); montrerChoix(); });
}
bouton($('retour'), () => { demande++; sons.sonFeuille(); montrerAccueil(); });
async function quitterFeuille() {
  if (!oeuvre) return;
  finirTrait(); terminerAnimations(); fermerTampons(); endormir();
  const o = oeuvre, p = peinture;
  oeuvre = svg = null;
  await p.file;
  // Les coloriages d'avant une « feuille blanche » deviennent des œuvres à part, visibles dans l'espace parent.
  await mettreDeCote(o, p);
  garderVignette(o, p);
  guide?.fermer(); guide = null;
  p.fermer(); peinture = null; feuille.replaceChildren();
}
const GESTES_A_GARDER = 3;   // une ou deux touches par erreur ne font pas une œuvre
async function mettreDeCote(o, p, actions = o.actions, couper = true) {
  const der = actions.findLastIndex(a => a.k === 'r');
  if (der < 0) return;
  let debut = 0;
  const fond = o.fond ? await lireFond(o.id).catch(() => null) : null;
  for (let i = 0; i <= der; i++) {
    if (actions[i].k !== 'r') continue;
    const gestes = actions.slice(debut, i), base = debut ? { couleurs: {}, crayon: {} } : o.base, png = debut ? null : fond;
    if (gestes.length >= GESTES_A_GARDER || png || Object.keys(base.couleurs).length >= GESTES_A_GARDER) {
      const c = { ...nouvelle(`${o.id.split('~')[0]}~${Date.now().toString(36)}${i}`, o.type, o.dessin), base: structuredClone(base), actions: gestes, fond: !!png };
      if (o.type !== 'numeros') await p.suite(async () => { c.vignette = await p.vignetteDe(gestes, png); });
      oeuvres.set(c.id, c); enregistrer(c, png ?? undefined);
    }
    debut = i + 1;
  }
  if (couper) { o.base = { couleurs: {}, crayon: {} }; o.actions = actions.slice(der + 1); o.fond = false; }
}
function garderVignette(o, p) {
  o.vignette = o.type !== 'numeros' && (o.actions.length || o.fond) ? p.vignette() : undefined;
  enregistrer(o);
}

/* ---------- Écran 3 : colorier ou dessiner ---------- */
async function montrerAtelier(dessin, type, id = `${type}:${dessin}`) {
  const s = await chargerSvg(dessin);
  if (oeuvre) return;
  oeuvre = oeuvres.get(id) ?? nouvelle(id, type, dessin);
  oeuvres.set(id, oeuvre);
  if (type === 'numeros') etiqueter(s, dessin);
  svg = s; peinture = new Peinture(svg);
  page = document.createElement('div'); page.className = 'page';
  page.append(svg, peinture.couche, peinture.vif);
  page.addEventListener('pointerdown', poserSurFeuille); page.addEventListener('pointermove', glisser);
  for (const t of ['pointerup', 'pointercancel']) { page.addEventListener(t, lever); page.addEventListener(t, () => reveiller()); }
  feuille.replaceChildren(page);
  atelier.classList.toggle('numeros', type === 'numeros');
  montrerPalette();
  type === 'numeros' ? choisirNumero(premierNumero()) : choisirCouleur(couleur);
  toutPeindre();
  const o = oeuvre;
  if (o.fond) peinture.suite(async () => { const png = await lireFond(o.id); await peinture?.lireFond(png); });
  if (o.fond || o.actions.length) peinture.rejouer(o.actions);
  accueil.hidden = choix.hidden = true; atelier.hidden = false;
  if (type === 'trace') { guide = new Guide(page, FICHES[dessin]); guider(); direSaLettre(); }
  if (/^chiffre-/.test(dessin) && reglages.son) dire(Number(dessin.slice(8)) - 1, reglages.anglais ? 'en' : 'fr');
  noter('ouvert', id); noter('rayon', rayon ?? '');
  montrerBarre(); etatBoutons(); reveiller(900);
}
const zones = () => FICHES[oeuvre.dessin].zones;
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
  const copie = mettreDeCote(o, peinture, vieux, false);
  copie.then(() => peinture?.ouverte && oeuvre === o ? peinture.figer(vieux, png => {
    const points = o.type === 'trace' && suivis(FICHES[o.dessin], vieux, o.base.points);
    o.base = resumer(o.base, vieux); if (points) o.base.points = points; o.actions.splice(0, vieux.length); o.fond = true;
    enregistrer(o, png);
  }) : 0).finally(() => { allege = false; });
}
function remplir(forme, x, y, c = COULEURS[couleur], groupe) {
  if (!forme) return;
  const z = forme.dataset.zone ?? forme.dataset.z, { couleurs, crayon } = resumer(oeuvre.base, oeuvre.actions);
  sons.sonPeinture(oeuvre.type === 'numeros' ? numero * 4 : couleur);
  if (couleurs[z] === c && !crayon[z]) return;
  animations.get(z)?.();
  const p = surPage(x, y);
  animations.set(z, etaler(svg, z, c, p.x, p.y));
  const a = { k: 'f', z, c };
  if (groupe) a.s = groupe;
  if (crayon[z]) peinture.ajouter(a);
  delete oeuvre.couvertes[z];
  ajouter(a); verifierFin();
}
/* ---------- Les lettres à suivre ---------- */
const direSaLettre = () => reglages.son && direLettre(FICHES[oeuvre.dessin].lettre, reglages.anglais ? 'en' : 'fr');
// Montre le prochain trait à suivre. Pas d'erreur possible : on attend simplement que le chemin soit recouvert.
function guider(vientDeTracer) {
  if (!guide || !oeuvre) return;
  const f = FICHES[oeuvre.dessin], n = suivant(f, suivis(f, oeuvre.actions, oeuvre.base.points)), avant = guide.n;
  n === avant ? guide.revenir() : guide.montrer(n);
  if (!vientDeTracer) return;
  if (n < 0 && !oeuvre.fini) { oeuvre.fini = true; enregistrer(oeuvre); feter(); direSaLettre(); } else if (n >= 0 && n !== avant) sons.sonBravo();
}

/* ---------- Par numéros ---------- */
const couleursPosees = () => resumer(oeuvre.base, oeuvre.actions).couleurs;
const complet = (n, posees) => numeros()[n][1].every(z => posees[z]);
const aColorier = z => oeuvre.type !== 'numeros' || numeroDe(oeuvre.dessin, z) >= 0;
function premierNumero() {
  const posees = couleursPosees(), n = numeros().findIndex((_, i) => !complet(i, posees));
  return Math.max(0, n);
}
function toucherNumero(forme, x, y, glisse) {
  if (!forme) return;
  const z = forme.dataset.zone ?? forme.dataset.z;
  if (couleursPosees()[z] || !aColorier(z)) return;
  // Pas la bonne couleur : la zone gigote un peu, sans bruit, et reste blanche.
  if (numeroDe(oeuvre.dessin, z) !== numero) return glisse || gigoter(z);
  remplir(forme, x, y, numeros()[numero][0], glisse);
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
  const posees = couleursPosees(), [c, liste] = numeros()[numero];
  svg.style.setProperty('--lueur', c);
  for (const f of svg.querySelectorAll('[data-z]')) if (f.dataset.z !== 'copie') f.classList.toggle('luit', liste.includes(Number(f.dataset.z)) && !posees[f.dataset.z]);
  for (const e of svg.querySelectorAll('[data-pour]')) e.classList.toggle('faite', !!posees[e.dataset.pour]);
  [...palette.children].forEach((p, n) => p.classList.toggle('complet', complet(n, posees)));
}
function choisirNumero(n) {
  numero = n;
  atelier.style.setProperty('--couleur', numeros()[n][0]);
  marquerActive(n); illuminer();
}
function tamponner(x, y) {
  const p = surPage(x, y), a = { k: 'x', n: outil.tampon, c: COULEURS[couleur], x: p.x, y: p.y, l: TAILLES.tampon[outil.taille], a: (Math.random() - .5) * .5 };
  sons.sonTampon(couleur);
  peinture.ajouter(a); ajouter(a);
}
function verifierFin() {
  if (oeuvre.type === 'libre' || oeuvre.type === 'trace' || oeuvre.fini) return;
  if (restantes().length) return;
  oeuvre.fini = true; enregistrer(oeuvre); feter();
}
function restantes() {
  const { couleurs } = resumer(oeuvre.base, oeuvre.actions);
  return Array.from({ length: zones() }, (_, i) => i + 1).filter(z => aColorier(z) && !couleurs[z] && !oeuvre.couvertes[z]);
}

/* ---------- Les dessins qui s'animent ---------- */
let vie = null, minuteur = 0, essai = 0;
// Tout est colorié : le dessin prend vie. Il ne manque presque rien : les derniers endroits clignotent doucement.
function reveiller(delai = 1600) {
  clearTimeout(minuteur);
  if (!oeuvre || !FICHES[oeuvre.dessin].vivant || vie) return;
  const n = restantes(), moi = essai;
  if (n.length > 3) return montrerManque([]);
  minuteur = setTimeout(() => { if (moi === essai && oeuvre) n.length ? montrerManque(n) : animer(moi); }, n.length ? 2500 : delai);
  if (!n.length) montrerManque([]);
}
const montrerManque = l => { for (const f of svg.querySelectorAll('[data-z]')) f.classList.toggle('manque', l.includes(Number(f.dataset.z))); };
function animer(moi) {
  const o = oeuvre, p = peinture;
  p.suite(async () => {
    const juste = () => moi === essai && oeuvre === o && !geste && !vie && !restantes().length;
    if (!juste()) return;
    terminerAnimations();
    const { couleurs, crayon } = resumer(o.base, o.actions), calques = await p.calques(Object.keys(crayon).filter(z => crayon[z]), couleurs);
    if (juste()) vie = new Vie(page, svg, o.dessin, calques); else calques.forEach(c => URL.revokeObjectURL(c.url));
  });
}
// Dès que l'on touche la feuille, chaque partie reprend sa place : on peut recolorier, puis le dessin repart.
function endormir() {
  essai++; clearTimeout(minuteur);
  if (!vie) return;
  const v = vie; vie = null; v.arreter();
  if (svg && oeuvre && v.calques.length) toutPeindre();
}
// Une zone coloriée au crayon compte comme finie quand elle est presque toute recouverte.
function mesurer(z) {
  if (oeuvre.type === 'trace') return;
  const o = oeuvre, p = peinture;
  p.suite(async () => {
    const pleine = await p.couverture(z) >= .7, avant = !!o.couvertes[z];
    if (pleine) o.couvertes[z] = true; else delete o.couvertes[z];
    if (pleine !== avant) enregistrer(o);
    if (oeuvre === o) { verifierFin(); reveiller(); }
  });
}

/* ---------- Stylet et doigt sur la feuille ---------- */
const TAPE_MAX = 450, GLISSE_MAX = 24, MAIN_LARGE = 75;
let geste = null, tape = null, cadre = null, balai = null;   // balai : on glisse d'un carré à l'autre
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
  endormir();
  if (!aTrait()) {
    if (doigt) tape = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), forme };
    else if (FICHES[oeuvre.dessin].carre) balayer(e.pointerId, forme, e.clientX, e.clientY);
    else agir(forme, e.clientX, e.clientY);
    return;
  }
  finirTrait();
  const nom = outilActif(), lettre = oeuvre.type === 'trace', z = lettre ? '1' : oeuvre.type === 'cases' ? forme?.dataset.zone ?? forme?.dataset.z : undefined;
  if (oeuvre.type === 'cases' && !z) return;
  animations.get(z)?.();
  cadre = page.getBoundingClientRect();
  const a = { k: 't', o: nom === 'magique' ? 'crayon' : nom, c: COULEURS[couleur], l: lettre ? traitDe(FICHES[oeuvre.dessin]) : TAILLES[nom][outil.taille], g: Math.floor(Math.random() * 1e4), p: [] };
  if (z) a.z = z;
  guide?.cacher();
  const o = oeuvre;
  geste = { a, id: e.pointerId, doigt, debut: performance.now(), x: e.clientX, y: e.clientY, chemin: 0, force: null, z };
  point(e);
  try { page.setPointerCapture(e.pointerId); } catch { /* le trait continue sans */ }
  peinture.dessiner(geste, () => { if (a.z && oeuvre === o) mesurer(a.z); });
}
// Dans une mosaïque, le stylet ou le doigt peut glisser : les bons carrés se remplissent au passage.
function balayer(id, forme, x, y) {
  if (balai?.id !== id) {
    balai = { id, groupe: Date.now() };
    const z = forme?.dataset.z;
    if (z && numeroDe(oeuvre.dessin, z) !== numero) return toucherNumero(forme, x, y);
  }
  toucherNumero(forme, x, y, balai.groupe);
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
  if (tape?.id === e.pointerId && FICHES[oeuvre.dessin].carre && contacts.size === 1 && Math.hypot(e.clientX - tape.x, e.clientY - tape.y) > GLISSE_MAX) {
    const t = tape; tape = null; balayer(t.id, t.forme, t.x, t.y);
  }
  if (balai?.id === e.pointerId) {
    const pas = e.getCoalescedEvents?.() ?? [];
    for (const c of pas.length ? pas : [e]) balayer(balai.id, document.elementFromPoint(c.clientX, c.clientY)?.closest('#feuille [data-z]'), c.clientX, c.clientY);
    return;
  }
  if (geste?.id !== e.pointerId) return;
  const liste = e.getCoalescedEvents?.() ?? [];
  for (const c of liste.length ? liste : [e]) point(c);
  geste.chemin = Math.max(geste.chemin, Math.hypot(e.clientX - geste.x, e.clientY - geste.y));
}
function lever(e) {
  if (balai?.id === e.pointerId) { balai = null; return; }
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
  ajouter(g.a); guider(true);
}
function abandonner() {
  if (!geste) return;
  const g = geste; geste = null;
  g.annule = true; guide?.revenir();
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
  terminerAnimations(); endormir();
  const a = oeuvre.actions.pop();
  while (a.s && oeuvre.actions.at(-1)?.s === a.s) oeuvre.actions.pop();   // un geste glissé s'annule d'un coup
  const avant = resumer(oeuvre.base, oeuvre.actions);
  toutPeindre(); sons.sonAnnuler();
  // Un simple remplissage sur une zone sans crayon ne touche pas à la couche dessinée.
  if (a.k !== 'f' || avant.crayon[a.z]) peinture.rejouer(oeuvre.actions);
  if (a.z) avant.crayon[a.z] ? mesurer(a.z) : delete oeuvre.couvertes[a.z];
  if (a.k === 'r') for (const z in avant.crayon) mesurer(z);
  enregistrer(oeuvre); etatBoutons(); guider(); reveiller();
});
// Feuille blanche d'un simple appui ; « annuler » la reprend : rien n'est jamais perdu.
bouton($('recommencer'), () => {
  if (!oeuvre || !oeuvre.actions.length && !Object.keys(oeuvre.base.couleurs).length && !oeuvre.fond || oeuvre.actions.at(-1)?.k === 'r') return;
  finirTrait(); terminerAnimations(); fermerTampons(); endormir();
  oeuvre.fini = false; oeuvre.couvertes = {};
  const a = { k: 'r' };
  peinture.ajouter(a); ajouter(a); toutPeindre(); guider(); reveiller(); sons.sonFeuille();
});
appuiLong($('reglages'), 3000, () => ouvrirParents({
  oeuvres, galerie, vignette: async d => (await carte(d, d.type)).querySelector('.cadre'), image: imageDe,
  async supprimer(ids) { for (const id of ids) oeuvres.delete(id); await enlever('oeuvres', ...ids); },
  async relire() { oeuvres.clear(); await lireOeuvres(); },
  fermer() { $('rayons').replaceChildren(); montrerAccueil(); },
}));
// L'œuvre entière en image, pour Photos ou l'imprimante : les couleurs, les traits noirs, puis le crayon.
async function imageDe(o) {
  const s = await chargerSvg(o.dessin), p = new Peinture(s), c = document.createElement('canvas'), g = c.getContext('2d');
  try {
    document.body.append(s); s.setAttribute('class', 'hors-champ');   // Safari mesure seulement un dessin présent dans la page
    c.width = 2000; c.height = 1800; g.fillStyle = '#fff'; g.fillRect(0, 0, 2000, 1800);
    for (const [z, c] of Object.entries(resumer(o.base, o.actions).couleurs)) peindre(s, z, c);
    if (o.fond) await p.lireFond(await lireFond(o.id));
    await p.rejouer(o.actions);
    const copie = s.cloneNode(true), i = new Image(); copie.removeAttribute('class'); copie.setAttribute('width', 2000); copie.setAttribute('height', 1800);
    await new Promise((ok, ko) => { i.onload = ok; i.onerror = () => ko(new Error('image')); i.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copie)); });
    g.drawImage(i, 0, 0, 2000, 1800); g.drawImage(p.couche, 0, 0, 2000, 1800);
    return await new Promise(ok => c.toBlob(ok, 'image/png'));
  } finally { s.remove(); p.fermer(); c.width = 0; }
}

/* ---------- Barre d'outils ---------- */
function montrerBarre() {
  const libre = oeuvre.type === 'libre', b = [];
  if (oeuvre.type === 'numeros') return barre.replaceChildren();
  if (oeuvre.type === 'trace') {   // réécouter la lettre et revoir le geste
    const el = document.createElement('button'); el.id = 'ecouter'; el.setAttribute('aria-label', 'Écouter la lettre'); el.innerHTML = ECOUTER;
    bouton(el, () => { if (!oeuvre) return; direSaLettre(); guide?.montrer(guide.n); });
    return barre.replaceChildren(el);
  }
  for (const nom of libre ? ['feutre', 'crayon', 'pinceau', 'gomme', 'tampon'] : ['remplir', 'magique']) {
    const el = document.createElement('button');
    el.dataset.outil = nom; el.setAttribute('aria-label', nom);
    el.innerHTML = nom === 'tampon' ? imageTampon(outil.tampon) : image(nom);
    bouton(el, () => {
      if (!oeuvre) return;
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
  for (const el of barre.querySelectorAll('.taille')) { el.classList.toggle('active', Number(el.dataset.taille) === outil.taille); el.style.visibility = outilActif() === 'remplir' ? 'hidden' : ''; }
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
  palette.replaceChildren(...numeros().map(([c], i) => pastille(c, i, n => {
    choisirNumero(n);
    if (!reglages.son || !dire(n, reglages.anglais ? 'en' : 'fr')) sons.sonCouleur(n * 4);
  }, `<svg viewBox="-66 -48 132 96">${marque(i, false)}</svg>`)));
  marquerActive(numero);
}

/* ---------- Fête : moins de 2 secondes ---------- */
function feter() {
  sons.sonFete();
  const o = oeuvre; setTimeout(() => { if (reglages.son && oeuvre === o) feliciter(); }, 800);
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
async function lireOeuvres() {
  for (let o of await toutLire()) {
    if (o.format !== FORMAT) { o = await moderniser(o); enregistrer(o); }
    oeuvres.set(o.id, o);
  }
}
async function demarrer() {
  try { await charger(); await lireOeuvres(); } catch (e) { console.warn('lecture', e); }
  choisirCouleur(Math.min(COULEURS.length - 1, Number(lire('couleur')) || 0));
  const id = lire('ouvert') ?? '', [type, dessin] = id.split('~')[0].split(':');
  // On revient au rayon d'où l'on venait.
  rayon = id.includes('~') ? null : rayonDe(type, dessin) ?? null;
  if (!rayon || !FICHES[dessin]) { rayon = null; return montrerAccueil(); }
  const { liste, parPage } = RAYONS[rayon];
  pages[rayon] = Math.max(0, Math.floor(liste.findIndex(d => d.id === dessin) / parPage));
  await montrerAtelier(dessin, type, id);
}
demarrer();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('hors connexion', e));
