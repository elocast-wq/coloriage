// Ajouter une feuille : fichier -> page du PDF -> cadrage et traits -> numéros -> album. Rien ne quitte l'iPad.
import { creer, boutonTexte, montrer, patienter, message, confirmer, rangee, choisirFichier, lireImage, toile, ecranActuel } from './interface.js';
import { trouverPage, lireTraits, decouper, apercu, finir } from './feuilles.js';
import { COULEURS, texteFeuille } from './dessins.js';
import { marque } from './numeros.js';
import { albums, feuillesDe, garder, garderFeuilles, nouvelId, ALBUMS_MAX } from './perso.js';

const souffler = () => new Promise(r => setTimeout(r, 40));   // laisse l'écran s'afficher avant un calcul
const estPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
export function importer(retour) {
  choisirFichier('image/*,application/pdf,.pdf', async l => {
    if (l.length > 1) return groupe(l, retour);
    const [f] = l;
    patienter('Ouverture de la feuille…'); await souffler();
    try {
      if (estPdf(f)) await pages(f, retour);
      else preparer(await lireImage(f), { retour });
    } catch (e) {
      console.warn('import', e);
      message('Ce fichier ne s\'ouvre pas', e?.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : 'Choisissez une image, une photo ou un PDF.', boutonTexte('fort', 'Choisir un autre fichier', () => importer(retour)), boutonTexte('doux', 'Retour', retour));
    }
  }, true);
}

/* ---------- Les PDF ---------- */
let ouvert = null;   // un seul PDF en mémoire à la fois
const fermerPdf = () => { ouvert?.tache.destroy(); ouvert = null; };
async function ouvrirPdf(fichier) {
  if (ouvert?.fichier === fichier) return ouvert.tache.promise;
  fermerPdf();
  const pdfjs = await import('../bibliotheques/pdfjs/pdf.js'), ici = new URL('bibliotheques/pdfjs/', document.baseURI).href;
  pdfjs.GlobalWorkerOptions.workerSrc = ici + 'pdf.worker.js';
  ouvert = { fichier, tache: pdfjs.getDocument({ data: await fichier.arrayBuffer(), wasmUrl: ici, isEvalSupported: false, enableXfa: false }) };
  return ouvert.tache.promise;
}
async function pagePdf(fichier, n, max) {
  const p = await (await ouvrirPdf(fichier)).getPage(n), v = p.getViewport({ scale: 1 }), vue = p.getViewport({ scale: max / Math.max(v.width, v.height) }), c = toile(vue.width, vue.height);
  await p.render({ canvas: c, viewport: vue, background: '#fff' }).promise; p.cleanup(); return c;
}
async function pages(fichier, retour) {
  const nb = (await ouvrirPdf(fichier)).numPages;
  const choisir = async n => { patienter('Ouverture de la page…'); try { const c = await pagePdf(fichier, n, 2200); preparer(c, { retour }); } catch (e) { console.warn('page', e); message('Cette page ne s\'ouvre pas', 'Essayez une autre page ou une photo de la page.', boutonTexte('fort', 'Retour', retour)); } finally { fermerPdf(); } };
  if (nb === 1) return choisir(1);
  const PAR = 12;
  const montrerPages = async debut => {
    const g = creer('div', 'vignettes'), fin = Math.min(nb, debut + PAR - 1), b = [];
    for (let n = debut; n <= fin; n++) { const e = boutonTexte('', `Page ${n}`, () => choisir(n)); b.push(e); g.append(e); }
    montrer(true, 'Quelle page ?', g, nb <= GROUPE_MAX && boutonTexte('fort', `Prendre les ${nb} pages`, () => groupe([fichier], retour)),
      rangee(debut > 1 && boutonTexte('doux', 'Pages précédentes', () => montrerPages(debut - PAR)), fin < nb && boutonTexte('doux', 'Pages suivantes', () => montrerPages(fin + 1)), boutonTexte('doux', 'Annuler', () => { fermerPdf(); retour(); })));
    const moi = ecranActuel();
    for (let n = debut; n <= fin && moi === ecranActuel(); n++) { try { b[n - debut].prepend(await pagePdf(fichier, n, 360)); } catch { /* la page reste sans aperçu */ } }
  };
  await montrerPages(1);
}

/* ---------- Plusieurs dessins d'un coup ---------- */
const GROUPE_MAX = 60;
const REGLAGES = { epaisseur: 0, trous: 6, textes: true };
async function groupe(fichiers, retour) {
  const prets = [], rates = [], sources = [];
  let arret = false;
  const etat = creer('p', 'message', 'Ouverture des fichiers…'), jauge = creer('progress');
  montrer(false, 'Préparation des dessins', etat, jauge, creer('p', '', 'Environ une seconde par dessin. Laissez l\'application ouverte.'), boutonTexte('doux', 'Arrêter et voir ceux qui sont prêts', b => { b.disabled = true; arret = true; }));
  const moi = ecranActuel(); await souffler();
  for (const f of fichiers) {
    if (!estPdf(f)) { sources.push({ nom: f.name, lire: () => lireImage(f) }); continue; }
    try { const nb = (await ouvrirPdf(f)).numPages; for (let n = 1; n <= nb; n++) sources.push({ nom: nb > 1 ? `${f.name}, page ${n}` : f.name, lire: () => pagePdf(f, n, 2200) }); } catch (e) { console.warn('import', e); rates.push(f.name); }
  }
  const trop = Math.max(0, sources.length - GROUPE_MAX); sources.length = Math.min(sources.length, GROUPE_MAX);
  jauge.max = sources.length; jauge.value = 0;
  for (const [i, s] of sources.entries()) {
    if (arret || moi !== ecranActuel()) break;
    etat.textContent = `Dessin ${i + 1} sur ${sources.length}`; await souffler();
    try {
      const image = await s.lire(), cadre = trouverPage(image), traits = lireTraits(image, cadre, REGLAGES.textes), d = traits && decouper(traits, REGLAGES);
      image.width = 0;
      if (d) prets.push({ f: finir(d), lire: s.lire }); else rates.push(s.nom);
    } catch (e) { console.warn('import', e); rates.push(s.nom); }
    jauge.value = i + 1;
  }
  if (moi !== ecranActuel()) return fermerPdf();
  fermerPdf(); relire(prets, rates, trop, retour);
}
/* Le résultat, en un coup d'œil : on touche un dessin pour le retoucher ou l'enlever. */
function relire(prets, rates, trop, retour) {
  const encore = () => relire(prets, rates, trop, retour), g = creer('div', 'vignettes'), n = prets.length;
  if (!n) return message('Aucun dessin trouvé', 'Choisissez des images en noir et blanc, des photos de coloriages ou des PDF.', boutonTexte('fort', 'Choisir d\'autres fichiers', () => importer(retour)), boutonTexte('doux', 'Retour', retour));
  for (const p of prets) {
    const b = boutonTexte('', p.f.zones < 3 ? 'À retoucher' : `${p.f.zones} zones`, async () => {
      patienter('Ouverture du dessin…'); await souffler();
      try {
        const image = await p.lire(); fermerPdf();
        preparer(image, { retour: encore, suite: f => { p.f = f; encore(); }, enlever: () => { prets.splice(prets.indexOf(p), 1); encore(); }, reglages: p.reglages ??= { ...REGLAGES } });
      } catch (e) { console.warn('import', e); message('Ce dessin ne s\'ouvre plus', 'Sa version préparée est gardée.', boutonTexte('fort', 'Retour', encore)); }
    });
    if (p.f.zones < 3) b.classList.add('revoir');
    g.append(b); vignetteFeuille(p.f, true).then(v => b.prepend(v));
  }
  const notes = [rates.length && `${rates.length > 1 ? 'Fichiers non ouverts' : 'Fichier non ouvert'} : ${rates.slice(0, 5).join(', ')}${rates.length > 5 ? '…' : ''}.`, trop && `${GROUPE_MAX} dessins au maximum par ajout : il en reste ${trop} à ajouter ensuite.`].filter(Boolean).join(' ');
  montrer(true, `${n} ${n > 1 ? 'dessins prêts' : 'dessin prêt'}`, creer('p', '', 'Chaque teinte est une zone. Touchez un dessin pour le retoucher ou l\'enlever.'), notes && creer('p', 'message', notes), g,
    boutonTexte('fort', n > 1 ? `Ranger les ${n} dessins` : 'Ranger le dessin', () => album(prets.map(p => p.f), retour, encore)),
    boutonTexte('doux', 'Annuler', () => confirmer('Abandonner ces dessins ?', 'Ils ne sont pas encore rangés dans un album.', 'Oui, abandonner', retour, encore)));
}

/* ---------- Le cadrage et les traits ---------- */
// suite, enlever : quand la feuille fait partie d'un groupe.
function preparer(source, { retour, suite: rendre, enlever, reglages = { ...REGLAGES } }) {
  let cadre = trouverPage(source), traits = null, decoupe = null, attente = 0;
  const bloc = creer('div', 'recadrer'), voile = creer('div', 'voile'), zone = creer('div', 'zone'), vue = creer('canvas'), etat = creer('p', 'message', ' ');
  const poignees = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => {
    const p = creer('div', 'poignee'); let prise = null;
    p.addEventListener('pointerdown', e => { prise = e.pointerId; p.setPointerCapture(prise); e.preventDefault(); });
    p.addEventListener('pointermove', e => {
      if (e.pointerId !== prise) return;
      const r = bloc.getBoundingClientRect(), W = source.width, H = source.height, mini = Math.min(W, H) * .15, x = Math.max(0, Math.min(W, (e.clientX - r.left) / r.width * W)), y = Math.max(0, Math.min(H, (e.clientY - r.top) / r.height * H));
      let x0 = cadre.x, y0 = cadre.y, x1 = x0 + cadre.w, y1 = y0 + cadre.h;
      a ? x1 = Math.max(x0 + mini, x) : x0 = Math.min(x1 - mini, x); b ? y1 = Math.max(y0 + mini, y) : y0 = Math.min(y1 - mini, y);
      cadre = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; placer();
    });
    for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, e => { if (e.pointerId === prise) { prise = null; recalculer(true); } });
    return [p, a, b];
  });
  const placer = () => {
    const x = cadre.x / source.width * 100, y = cadre.y / source.height * 100, w = cadre.w / source.width * 100, h = cadre.h / source.height * 100;
    Object.assign(zone.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
    for (const [p, a, b] of poignees) Object.assign(p.style, { left: `${x + a * w}%`, top: `${y + b * h}%` });
  };
  const poser = () => { voile.replaceChildren(source, zone); bloc.style.aspectRatio = `${source.width}/${source.height}`; bloc.style.width = `min(100%,${(32 * source.width / source.height).toFixed(2)}vh)`; bloc.replaceChildren(voile, ...poignees.map(p => p[0])); placer(); };
  const suite = boutonTexte('fort', rendre ? 'Garder ces réglages' : 'Continuer', async () => { const d = decoupe; patienter('Préparation du coloriage…'); await souffler(); const f = finir(d); rendre ? rendre(f) : album([f], retour, () => preparer(source, { retour, reglages })); });
  const recalculer = (relire, delai = 60) => {
    clearTimeout(attente); etat.textContent = 'Préparation…'; suite.disabled = true;
    if (relire) traits = null;
    attente = setTimeout(() => {
      if (!bloc.isConnected) return;
      traits ??= lireTraits(source, cadre, reglages.textes); decoupe = traits && decouper(traits, reglages);
      if (!decoupe) { etat.textContent = 'Aucun trait trouvé ici. Agrandissez le cadre vert ou choisissez une autre image.'; vue.width = vue.width; return; }
      apercu(decoupe, vue); suite.disabled = false;
      etat.textContent = decoupe.n < 3 ? 'Presque tout est dans la même zone : montez « Fermer les petits trous » ou épaississez les traits.' : `${decoupe.n} zones à colorier. Chaque teinte de l'aperçu est une zone.`;
    }, delai);
  };
  const curseur = (nom, texte, detail, min, max, pas) => {
    const l = creer('label', 'reglage', texte), i = creer('input'); i.type = 'range'; Object.assign(i, { min, max, step: pas, value: reglages[nom] }); i.dataset.nom = nom;
    i.addEventListener('input', () => { reglages[nom] = Number(i.value); recalculer(false, 120); });
    l.append(creer('small', '', detail), i); return l;
  };
  const textes = boutonTexte('ligne', 'Enlever les textes du bord', b => { reglages.textes = !reglages.textes; b.setAttribute('aria-checked', reglages.textes); recalculer(true); }, 'Titre, logo et mentions autour du dessin.');
  textes.append(creer('b')); textes.setAttribute('role', 'switch'); textes.setAttribute('aria-checked', reglages.textes);
  const gauche = creer('div'), droite = creer('div'), deux = creer('div', 'preparer');
  gauche.append(creer('h2', '', 'Le cadre'), bloc, boutonTexte('doux', 'Tourner l\'image', () => {
    const c = toile(source.height, source.width), g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(source, 0, 0);
    source = c; cadre = trouverPage(source); poser(); recalculer(true);
  }),
    curseur('epaisseur', 'Traits plus ou moins épais', 'À gauche plus fins, à droite plus épais.', -4, 6, .5),
    curseur('trous', 'Fermer les petits trous', 'À monter si deux endroits différents ont la même teinte : la couleur ne débordera plus.', 0, 24, 1), textes);
  droite.append(creer('h2', '', 'Le coloriage'), vue, etat);
  deux.append(gauche, droite);
  poser();
  montrer(true, 'Préparer la feuille', creer('p', '', 'Tirez les coins verts pour ne garder que le dessin.'), deux, rangee(boutonTexte('doux', rendre ? 'Retour sans changer' : 'Annuler', retour), enlever && boutonTexte('danger', 'Enlever ce dessin', enlever), suite));
  recalculer(true);
}

/* ---------- Les numéros ---------- */
export function numeroter(f, garderNumeros, retour) {
  const DEPART = ['#ee3338', '#4cc7f4', '#ffd21f', '#8ed43f', '#8f4fe0'], choix = DEPART.map((c, i) => f.numeros?.[i]?.[0] ?? c), attribue = new Map();
  // Les couleurs de départ ne doivent pas doubler celles déjà choisies.
  choix.forEach((c, i) => { if (choix.indexOf(c) < i) choix[i] = COULEURS.find(x => x !== '#ffffff' && !choix.includes(x)); });
  f.numeros?.forEach(([, zones], i) => zones.forEach(z => attribue.set(z, i)));
  let actif = 0;
  const dessin = new DOMParser().parseFromString(texteFeuille(f), 'image/svg+xml').documentElement, svg = document.importNode(dessin, true), couche = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  couche.setAttribute('pointer-events', 'none'); svg.append(couche);
  const cases = creer('div', 'choix-numeros'), nuancier = creer('div', 'nuancier'), suite = boutonTexte('fort', 'Enregistrer les numéros', () => {
    const n = choix.map((c, i) => [c, [...attribue].filter(([, v]) => v === i).map(([z]) => z).sort((a, b) => a - b)]).filter(([, z]) => z.length);
    garderNumeros(n);
  });
  const peindre = () => {
    let s = '';
    for (const p of svg.querySelectorAll('[data-z]')) {
      const z = Number(p.dataset.z), n = attribue.get(z); p.setAttribute('fill', n === undefined ? '#fff' : `color-mix(in srgb,${choix[n]} 55%,#fff)`);
      if (n !== undefined) { const [x, y, t, e] = f.places[z]; s += `<g transform="translate(${x} ${y}) scale(${t})">${marque(n, e)}</g>`; }
    }
    couche.innerHTML = s; suite.disabled = !attribue.size;
    [...cases.children].forEach((b, i) => { b.classList.toggle('active', i === actif); b.style.setProperty('--c', choix[i]); });
    [...nuancier.children].forEach((b, i) => { b.disabled = choix.includes(COULEURS[i]) && choix[actif] !== COULEURS[i]; });
  };
  svg.addEventListener('click', e => { const p = e.target.closest('[data-z]'); if (!p) return; const z = Number(p.dataset.z); attribue.get(z) === actif ? attribue.delete(z) : attribue.set(z, actif); peindre(); });
  choix.forEach((_, i) => { const b = boutonTexte('', '', () => { actif = i; peindre(); }); b.setAttribute('aria-label', `Numéro ${i + 1}`); b.innerHTML = `<svg viewBox="-66 -48 132 96">${marque(i, false)}</svg>`; cases.append(b); });
  for (const c of COULEURS.slice(0, -1)) { const b = boutonTexte('', '', () => { choix[actif] = c; peindre(); }); b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Couleur'); nuancier.append(b); }
  const droite = creer('div'), deux = creer('div', 'numeroter');
  droite.append(creer('h2', '', '1. Le numéro'), cases, creer('h2', '', '2. Sa couleur'), nuancier, creer('h2', '', '3. Touchez les zones'), creer('p', '', 'Touchez une zone pour lui donner ce numéro, une deuxième fois pour l\'enlever. Une zone sans numéro restera blanche.'), suite, boutonTexte('doux', 'Retour', retour));
  deux.append(svg, droite); montrer(true, 'Les numéros', deux); peindre();
}

/* ---------- L'album ---------- */
/* Une couverture au format d'une carte, remplie sans déformer. */
export async function couvertureDepuis(canvas) {
  // Une photo remplit la carte ; un logo, tout en largeur ou en hauteur, reste entier avec une marge.
  const forme = canvas.width / canvas.height, logo = forme > 1.6 || forme < .75;
  const c = toile(600, 540), g = c.getContext('2d'), e = logo ? Math.min(550 / canvas.width, 490 / canvas.height) : Math.max(600 / canvas.width, 540 / canvas.height);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 540); g.drawImage(canvas, (600 - canvas.width * e) / 2, (540 - canvas.height * e) / 2, canvas.width * e, canvas.height * e);
  return c.toDataURL('image/jpeg', .85);
}
export async function vignetteFeuille(f, teintes = false) {
  let s = texteFeuille(f); if (teintes) s = s.replace(/data-z="(\d+)"([^>]*)fill="#fff"/g, (_, z, m) => `data-z="${z}"${m}fill="hsl(${Math.round(z * 137.5) % 360} 75% 84%)"`);
  const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); i.alt = '';
  const cadre = creer('span', 'cadre'); cadre.append(i); return cadre;
}
function album(l, retour, avant) {
  const seule = l.length === 1, [f] = l;   // les numéros se préparent feuille par feuille
  const vue = creer('div'), liste = creer('div', 'vignettes'), nom = creer('input'); nom.type = 'text'; nom.maxLength = 40; nom.placeholder = 'Nom du nouvel album';
  if (seule) vignetteFeuille(f).then(c => { vue.style.maxWidth = '340px'; c.classList.add('grande'); vue.append(c); });
  const garde = async (id, b) => {
    b.disabled = true;
    try {
      if (!id) { if (!nom.value.trim()) { b.disabled = false; nom.focus(); return; } id = nouvelId('album'); await garder('albums', { id, nom: nom.value.trim(), couverture: null, creeLe: Date.now() }); }
      const t = Date.now(); await garderFeuilles(l.map((f, i) => ({ id: nouvelId('feuille'), album: id, creeLe: t + i, ...f })));
      message(seule ? 'Feuille ajoutée' : `${l.length} dessins ajoutés`, `Marius ${seule ? 'la' : 'les'} trouvera sur l'accueil, dans l'album « ${albums.get(id).nom} »${f.numeros ? ', à colorier par cases ou par numéros' : ''}. ${seule ? 'Elle reste' : 'Ils restent'} uniquement sur cet iPad.`,
        boutonTexte('fort', seule ? 'Ajouter une autre feuille' : 'Ajouter d\'autres dessins', () => importer(retour)), boutonTexte('doux', 'Terminer', retour));
    } catch (e) { console.warn('feuille', e); message(seule ? 'La feuille n\'a pas pu être enregistrée' : 'Les dessins n\'ont pas pu être enregistrés', 'Il manque peut-être de la place sur l\'iPad. Libérez un peu d\'espace, puis réessayez.', boutonTexte('fort', 'Réessayer', () => album(l, retour, avant)), boutonTexte('doux', 'Annuler', retour)); }
  };
  for (const a of [...albums.values()].sort((a, b) => a.creeLe - b.creeLe)) { const b = boutonTexte('', a.nom, b => garde(a.id, b)); liste.append(b); vignetteAlbum(a).then(c => b.prepend(c)); }
  const neuf = albums.size < ALBUMS_MAX;
  montrer(true, seule ? 'Ranger la feuille' : `Ranger les ${l.length} dessins`, seule && vue,
    seule && boutonTexte('ligne va', f.numeros ? `Par numéros : ${f.numeros.length} ${f.numeros.length > 1 ? 'couleurs' : 'couleur'}` : 'Préparer aussi « par numéros »', () => numeroter(f, n => album([{ ...f, numeros: n }], retour, avant), () => album(l, retour, avant)), f.numeros ? 'Toucher pour modifier les numéros.' : 'Facultatif : jusqu\'à 5 couleurs, puis vous touchez les zones.'),
    albums.size && creer('h2', '', 'Dans quel album ?'), albums.size && liste,
    neuf && creer('h2', '', albums.size ? 'Ou un nouvel album' : 'Le premier album'), neuf && nom, neuf && boutonTexte('fort', seule ? 'Créer l\'album et ranger la feuille' : 'Créer l\'album et tout ranger', b => garde(null, b)),
    rangee(boutonTexte('doux', seule ? 'Revenir aux traits' : 'Revenir aux dessins', avant), boutonTexte('doux', 'Annuler', retour)));
}
export async function vignetteAlbum(a) {
  if (a.couverture) { const i = new Image(), c = creer('span', 'cadre'); i.src = a.couverture; i.alt = ''; c.append(i); return c; }
  const [f] = feuillesDe(a.id); return f ? vignetteFeuille(f) : creer('span', 'cadre');
}
