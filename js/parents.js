// Espace parent : un code, puis les feuilles, les albums, les œuvres, les réglages et la sauvegarde.
import { remuer } from './gestes.js';
import { reglages, regler } from './reglages.js';
import { creer, boutonTexte, montrer, cacher, patienter, message, confirmer, rangee, choisirFichier, lireImage, partager, ecranActuel } from './interface.js';
import { importer, numeroter, couvertureDepuis, vignetteFeuille, vignetteAlbum } from './import.js';
import { sauvegarder, lireSauvegarde, restaurer } from './sauvegarde.js';
import { feuilles, albums, feuillesDe, garder, garderFeuilles, jeter, charger, nouvelId, ALBUMS_MAX } from './perso.js';
import { retracer, EPAISSEURS } from './feuilles.js';
import { oublierSvg } from './dessins.js';

const CODE = '0411';   // une barrière pour enfant, pas une protection : ce fichier est public
let app = null;        // ce que js/app.js prête à l'espace parent
const fermer = () => { cacher(); app.fermer(); };
const pluriel = (n, un, des) => `${n || 'aucune'} ${n > 1 ? des : un}`;

export function ouvrirParents(lien) {
  app = lien;
  const points = creer('p', 'code'), clavier = creer('div', 'clavier');
  let saisie = '';
  const afficher = () => { points.textContent = '●'.repeat(saisie.length) + '○'.repeat(CODE.length - saisie.length); };
  const touche = c => {
    if (saisie.length >= CODE.length) return;
    saisie = c === '⌫' ? saisie.slice(0, -1) : saisie + c;
    afficher();
    if (saisie === CODE) menu();
    else if (saisie.length >= CODE.length) { remuer(points); setTimeout(() => { saisie = ''; afficher(); }, 400); }
  };
  for (const c of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0']) clavier.append(boutonTexte('', c, () => touche(c)));
  afficher();
  montrer(false, 'Espace parent', creer('p', '', 'Entrez le code :'), points, clavier, boutonTexte('fermer', 'Retour aux dessins', fermer));
}
function menu() {
  const va = (titre, detail, action) => boutonTexte('ligne va', titre, action, detail);
  montrer(false, 'Espace parent',
    va('Ajouter des coloriages', 'Un ou plusieurs dessins : images, photos ou PDF.', () => importer(menu)),
    va('Albums et feuilles', `${feuilles.size ? pluriel(feuilles.size, 'feuille ajoutée', 'feuilles ajoutées') : 'Vos coloriages ajoutés'}. Tri, logos, qualité des traits, numéros.`, montrerAlbums),
    va('Œuvres de Marius', 'Enregistrer dans Photos, imprimer ou supprimer.', () => montrerOeuvres(0)),
    va('Réglages', 'Doigt, sons, chiffres en anglais.', montrerReglages),
    va('Sauvegarder tout', 'Un seul fichier avec les œuvres, les feuilles et les réglages.', montrerSauvegarde),
    va('Restaurer', 'Reprendre un fichier venu de cet iPad ou d\'un autre.', reprendre),
    boutonTexte('fermer', 'Retour aux dessins', fermer));
}
function montrerReglages() {
  const ligne = (nom, titre, detail) => {
    const l = boutonTexte('ligne', titre, b => { regler(nom, !reglages[nom]); b.setAttribute('aria-checked', reglages[nom]); }, detail);
    l.append(creer('b')); l.setAttribute('role', 'switch'); l.setAttribute('aria-checked', reglages[nom]);
    return l;
  };
  montrer(false, 'Réglages',
    ligne('doigt', 'Dessiner aussi au doigt', 'Désactivé : seul le stylet dessine sur la feuille, et la main posée ne laisse jamais de trace. Les boutons restent utilisables au doigt.'),
    ligne('son', 'Sons', 'Les petites notes des couleurs, la musique de fin et la voix qui dit les chiffres.'),
    ligne('anglais', 'Chiffres en anglais', 'Désactivé : la voix dit « un, deux, trois ». Activé : « one, two, three ».'),
    boutonTexte('doux', 'Retour', menu));
}

/* ---------- Albums et feuilles ---------- */
const echec = e => { console.warn('espace parent', e); message('Ça n\'a pas marché', 'Rien n\'a été perdu. Réessayez dans un instant.', boutonTexte('fort', 'Retour', menu)); };
const oeuvresDe = ids => [...app.oeuvres.values()].filter(o => ids.includes(o.dessin)).map(o => o.id);
function grille(choses, nom, vignette, action) {
  const g = creer('div', 'vignettes');
  for (const c of choses) { const b = boutonTexte('', nom(c), () => action(c)); g.append(b); Promise.resolve(vignette(c)).then(v => b.prepend(v)).catch(e => console.warn('vignette', e)); }
  return g;
}
function montrerAlbums() {
  const l = [...albums.values()].sort((a, b) => a.creeLe - b.creeLe);
  montrer(true, 'Albums et feuilles', l.length ? grille(l, a => `${a.nom} (${feuillesDe(a.id).length})`, vignetteAlbum, montrerAlbum) : creer('p', '', 'Pas encore d\'album. Il se crée quand vous ajoutez votre premier coloriage.'),
    rangee(boutonTexte('fort', 'Ajouter des coloriages', () => importer(montrerAlbums)), feuilles.size && boutonTexte('doux', 'Envoyer vers un autre iPad', envoyerFeuilles), boutonTexte('doux', 'Retour', menu)));
}
/* Trier : on touche les dessins qui vont ensemble, puis leur album. */
function trier(id, retour) {
  const choisis = new Set(), l = feuillesDe(id), g = creer('div', 'vignettes');
  const suite = boutonTexte('fort', '', () => destination([...choisis], id, retour));
  const compter = () => { suite.disabled = !choisis.size; suite.textContent = choisis.size ? `Ranger ${pluriel(choisis.size, 'ce dessin', 'dessins').replace('1 ce', 'ce')}` : 'Touchez les dessins qui vont ensemble'; };
  for (const f of l) {
    const b = boutonTexte('', '', () => { choisis.has(f.id) ? choisis.delete(f.id) : choisis.add(f.id); b.classList.toggle('active', choisis.has(f.id)); b.setAttribute('aria-pressed', choisis.has(f.id)); compter(); });
    b.setAttribute('aria-pressed', false); g.append(b); vignetteFeuille(f).then(v => b.prepend(v));
  }
  compter();
  const bas = creer('div', 'collant'); bas.append(rangee(boutonTexte('doux', 'Terminé', retour), suite));
  montrer(true, `Trier « ${albums.get(id).nom} »`, creer('p', '', 'Touchez tous les dessins d\'un même thème, puis choisissez leur album. Recommencez pour le thème suivant.'), g, bas);
}
function destination(ids, id, retour) {
  const autres = [...albums.values()].filter(a => a.id !== id).sort((a, b) => a.creeLe - b.creeLe), nom = creer('input'); nom.type = 'text'; nom.maxLength = 40; nom.placeholder = 'Nom du thème';
  const vers = async (album, b) => {
    b.disabled = true;
    try {
      if (!album) { album = nouvelId('album'); await garder('albums', { id: album, nom: nom.value.trim() || `Album ${albums.size + 1}`, couverture: null, creeLe: Date.now() }); }
      await garderFeuilles(ids.map(f => ({ ...feuilles.get(f), album })));
      feuillesDe(id).length ? trier(id, retour) : montrerAlbums();
    } catch (e) { echec(e); }
  };
  montrer(true, `Où ranger ${ids.length > 1 ? `ces ${ids.length} dessins` : 'ce dessin'} ?`, autres.length && creer('h2', '', 'Dans un album'), autres.length && grille(autres, a => `${a.nom} (${feuillesDe(a.id).length})`, vignetteAlbum, a => vers(a.id, {})),
    albums.size < ALBUMS_MAX && creer('h2', '', 'Dans un nouvel album'), albums.size < ALBUMS_MAX && nom, albums.size < ALBUMS_MAX && boutonTexte('fort', 'Créer l\'album et ranger', b => vers(null, b)),
    boutonTexte('doux', 'Annuler', () => trier(id, retour)));
}
/* La qualité des traits, pour une ou plusieurs feuilles. Les zones et les coloriages ne changent pas. */
const plusTard = () => new Promise(ok => setTimeout(ok, 30));
function embellir(ids, retour) {
  const modele = feuilles.get(ids[0]), g = creer('div', 'vignettes traits'), choix = [['Aujourd\'hui', null], ['Traits fins', 'fins'], ['Traits moyens', 'moyens'], ['Traits épais', 'epais']];
  let voulu = 'fins'; const boutons = new Map();
  const suite = boutonTexte('fort', ids.length > 1 ? `Refaire les ${ids.length} dessins` : 'Refaire ce dessin', async () => {
    const etat = creer('p', 'message'), jauge = creer('progress'); jauge.max = ids.length; jauge.value = 0; montrer(false, 'Les traits sont redessinés', etat, jauge, creer('p', '', 'Laissez l\'application ouverte.')); const moi = ecranActuel(), faits = [];
    try {
      for (const [i, id] of ids.entries()) { etat.textContent = `Dessin ${i + 1} sur ${ids.length}`; await plusTard(); if (moi !== ecranActuel()) return; const f = feuilles.get(id); faits.push({ ...f, brut: f.brut ?? f.traits, traits: await retracer(f, EPAISSEURS[voulu]) }); jauge.value = i + 1; }
      await garderFeuilles(faits); ids.forEach(oublierSvg); retour();
    } catch (e) { echec(e); }
  });
  const choisir = v => { voulu = v; for (const [k, b] of boutons) b.classList.toggle('active', k === v); };
  for (const [nom, v] of choix) { const b = boutonTexte('', nom, () => v && choisir(v)); if (v) boutons.set(v, b); g.append(b); }
  const faits = ids.filter(id => feuilles.get(id).brut);
  montrer(true, 'Qualité des traits', creer('p', '', `Les traits sont redessinés en courbes bien lisses, tous de la même épaisseur. Les coloriages de Marius ne bougent pas.${ids.length > 1 ? ' Voici le premier dessin en exemple.' : ''}`), g, suite,
    faits.length && boutonTexte('doux', 'Remettre les traits d\'origine', async () => { try { await garderFeuilles(faits.map(id => { const { brut, ...f } = feuilles.get(id); return { ...f, traits: brut }; })); faits.forEach(oublierSvg); retour(); } catch (e) { echec(e); } }), boutonTexte('doux', 'Retour', retour));
  choisir(voulu); const moi = ecranActuel();
  (async () => { for (const [i, [, v]] of choix.entries()) { await plusTard(); if (moi !== ecranActuel()) return; const f = v ? { ...modele, traits: await retracer(modele, EPAISSEURS[v]) } : modele; g.children[i].prepend(await vignetteFeuille(f)); } })().catch(e => console.warn('traits', e));
}
function montrerAlbum({ id }) {
  const a = albums.get(id), l = feuillesDe(id), ici = () => montrerAlbum(a), nom = creer('input'); nom.type = 'text'; nom.maxLength = 40; nom.value = a.nom;
  nom.addEventListener('change', () => { if (nom.value.trim()) garder('albums', { ...albums.get(id), nom: nom.value.trim() }).catch(echec); });
  const couverture = c => garder('albums', { ...albums.get(id), couverture: c }).then(ici, echec);
  montrer(true, a.nom, creer('h2', '', 'Nom de l\'album'), nom,
    creer('h2', '', 'Image de couverture'), rangee(boutonTexte('doux', 'Choisir un logo, une image ou une photo', () => choisirFichier('image/*', async f => { patienter('Un instant…'); try { await couverture(await couvertureDepuis(await lireImage(f, 1600))); } catch (e) { echec(e); } })), a.couverture && boutonTexte('doux', 'Remettre le premier dessin', () => couverture(null))),
    creer('h2', '', 'Feuilles'), l.length && rangee(boutonTexte('doux', 'Trier par thème', () => trier(id, ici)), boutonTexte('doux', 'Améliorer les traits', () => embellir(l.map(f => f.id), ici))), l.length ? grille(l, f => f.numeros ? 'Cases et numéros' : 'Cases', vignetteFeuille, montrerFeuille) : creer('p', '', 'Cet album est vide : il n\'apparaît pas chez Marius.'),
    boutonTexte('danger', 'Supprimer cet album', () => {
      const ids = l.map(f => f.id), o = oeuvresDe(ids);
      confirmer('Supprimer cet album ?', `« ${a.nom} », ${pluriel(l.length, 'feuille', 'feuilles')} et ${pluriel(o.length, 'œuvre coloriée', 'œuvres coloriées')} dessus seront effacées.`, 'Oui, supprimer', async () => {
        try { await app.supprimer(o); for (const f of ids) await jeter('feuilles', f); await jeter('albums', id); montrerAlbums(); } catch (e) { echec(e); }
      }, ici);
    }), boutonTexte('doux', 'Retour', montrerAlbums));
}
function montrerFeuille({ id }) {
  const f = feuilles.get(id), ici = () => montrerFeuille(f), changer = plus => garder('feuilles', { ...f, ...plus }).then(() => montrerFeuille(f), echec), autres = [...albums.values()].filter(a => a.id !== f.album);
  const vue = creer('div'); vignetteFeuille(f).then(c => { c.classList.add('grande'); vue.append(c); });
  montrer(false, `${f.zones} zones`, vue,
    boutonTexte('fort', f.numeros ? 'Modifier les numéros' : 'Préparer « par numéros »', () => numeroter(f, n => changer({ numeros: n }), ici)),
    f.numeros && boutonTexte('doux', 'Enlever les numéros', async () => { try { await app.supprimer([...app.oeuvres.values()].filter(o => o.dessin === id && o.type === 'numeros').map(o => o.id)); await changer({ numeros: null }); } catch (e) { echec(e); } }),
    boutonTexte('doux', 'Améliorer les traits', () => embellir([id], ici)),
    boutonTexte('doux', 'Prendre comme couverture de l\'album', async () => {
      try { const i = (await vignetteFeuille(f)).firstChild; await i.decode().catch(() => {}); const c = document.createElement('canvas'); c.width = 1000; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 900); g.drawImage(i, 0, 0, 1000, 900); await garder('albums', { ...albums.get(f.album), couverture: await couvertureDepuis(c) }); montrerAlbum(albums.get(f.album)); } catch (e) { echec(e); }
    }),
    autres.length && creer('h2', '', 'Déplacer dans'), autres.length && rangee(...autres.map(a => boutonTexte('doux', a.nom, () => changer({ album: a.id })))),
    boutonTexte('danger', 'Supprimer cette feuille', () => {
      const o = oeuvresDe([id]);
      confirmer('Supprimer cette feuille ?', o.length ? `${pluriel(o.length, 'œuvre coloriée', 'œuvres coloriées')} dessus ${o.length > 1 ? 'partiront' : 'partira'} aussi. Pour garder un souvenir, passez d'abord par « Œuvres de Marius ».` : 'Marius ne l\'a pas encore coloriée.', 'Oui, supprimer', async () => {
        try { await app.supprimer(o); await jeter('feuilles', id); montrerAlbum(albums.get(f.album)); } catch (e) { echec(e); }
      }, ici);
    }), boutonTexte('doux', 'Retour', () => montrerAlbum(albums.get(f.album))));
}

/* ---------- Œuvres ---------- */
const PAR = 12;
function montrerOeuvres(debut) {
  const l = app.galerie(); if (debut >= l.length) debut = Math.max(0, debut - PAR);
  const date = d => { const m = app.oeuvres.get(d.oeuvre).modifieLe; return m ? new Date(m).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''; };
  montrer(true, 'Œuvres de Marius', l.length ? grille(l.slice(debut, debut + PAR), date, app.vignette, d => montrerOeuvre(d, debut)) : creer('p', '', 'Ses œuvres apparaîtront ici dès son premier coloriage.'),
    rangee(debut > 0 && boutonTexte('doux', 'Plus récentes', () => montrerOeuvres(debut - PAR)), debut + PAR < l.length && boutonTexte('doux', 'Plus anciennes', () => montrerOeuvres(debut + PAR)), boutonTexte('doux', 'Retour', menu)));
}
async function montrerOeuvre(d, debut) {
  const retour = () => montrerOeuvres(debut), o = app.oeuvres.get(d.oeuvre), vue = creer('div', 'place'), envoi = boutonTexte('fort', 'Préparation de l\'image…', () => {});
  envoi.disabled = true;
  montrer(false, 'Cette œuvre', vue, envoi, creer('p', '', 'Dans la feuille qui s\'ouvre : « Enregistrer l\'image » pour Photos, ou « Imprimer ».'),
    boutonTexte('danger', 'Supprimer cette œuvre', () => confirmer('Supprimer cette œuvre ?', 'Son coloriage sera effacé de cet iPad.', 'Oui, supprimer', async () => { try { await app.supprimer([o.id]); retour(); } catch (e) { echec(e); } }, () => montrerOeuvre(d, debut))),
    boutonTexte('doux', 'Retour', retour));
  const moi = ecranActuel();
  // L'image est prête avant l'appui : Safari n'ouvre le partage que juste après un toucher.
  try {
    const f = new File([await app.image(o)], 'oeuvre-de-marius.png', { type: 'image/png' }); if (moi !== ecranActuel()) return;
    const i = new Image(); i.className = 'grande'; i.alt = ''; i.src = URL.createObjectURL(f); i.onload = () => URL.revokeObjectURL(i.src); vue.append(i);
    const b = boutonTexte('fort', 'Enregistrer dans Photos ou imprimer', () => partager(f)); envoi.replaceWith(b);
  } catch (e) { if (moi === ecranActuel()) echec(e); }
}

/* ---------- Sauvegarde ---------- */
async function envoyerFeuilles() {
  patienter('Préparation des feuilles…'); const moi = ecranActuel();
  try {
    const s = await sauvegarder(true); if (moi !== ecranActuel()) return;
    message('Feuilles prêtes à partir', `${pluriel(s.feuilles, 'feuille', 'feuilles')} et leurs albums, dans un seul fichier. Envoyez-le par AirDrop. Sur l'autre iPad : espace parent, « Restaurer ». Ses coloriages et ses réglages ne changent pas.`,
      boutonTexte('fort', 'Envoyer', () => partager(s.fichier)), boutonTexte('doux', 'Retour', montrerAlbums));
  } catch (e) { echec(e); }
}
async function montrerSauvegarde() {
  patienter('Préparation de la sauvegarde…'); const moi = ecranActuel();
  try {
    const s = await sauvegarder(); if (moi !== ecranActuel()) return;
    message('Sauvegarde prête', `${pluriel(s.oeuvres, 'œuvre', 'œuvres')}, ${pluriel(s.feuilles, 'feuille ajoutée', 'feuilles ajoutées')} et vos réglages, dans un seul fichier (${Math.max(.1, s.fichier.size / 1e6).toFixed(1).replace('.', ',')} Mo). Choisissez « Enregistrer dans Fichiers ».`,
      boutonTexte('fort', 'Enregistrer le fichier', () => partager(s.fichier)), boutonTexte('doux', 'Retour', menu));
  } catch (e) { echec(e); }
}
function reprendre() {
  choisirFichier('.json,application/json', async f => {
    patienter('Lecture de la sauvegarde…');
    let s; try { s = await lireSauvegarde(f); } catch (e) { console.warn('sauvegarde', e); return message('Ce n\'est pas une sauvegarde', 'Choisissez le fichier « marius-sauvegarde » enregistré depuis cette application.', boutonTexte('fort', 'Choisir un autre fichier', reprendre), boutonTexte('doux', 'Retour', menu)); }
    message('Restaurer cette sauvegarde ?', `${s.date ? `Du ${s.date.split('-').reverse().join('/')} : ` : ''}${pluriel(s.oeuvres.length, 'œuvre', 'œuvres')} et ${pluriel(s.feuilles.length, 'feuille ajoutée', 'feuilles ajoutées')}. Rien n'est effacé sur cet iPad : si le même dessin a été colorié des deux côtés, les deux versions sont gardées.`,
      boutonTexte('fort', 'Restaurer', async b => { b.disabled = true; try { await restaurer(s); await charger(); await app.relire(); message('C\'est restauré', 'Tout est en place, sans rien effacer.', boutonTexte('fort', 'Retour', menu)); } catch (e) { echec(e); } }), boutonTexte('doux', 'Annuler', menu));
  });
}
