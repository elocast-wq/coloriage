// Les briques de l'espace parent, le seul endroit avec du texte.
const ecran = document.getElementById('parents');
export const creer = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; };
// « click » et non « pointerup » : Safari l'exige pour ouvrir Fichiers, Photos ou la feuille de partage.
export function boutonTexte(classe, texte, action, detail) {
  const b = creer('button', classe, texte); b.type = 'button';
  if (detail) { const t = creer('span', '', texte); t.append(creer('small', '', detail)); b.replaceChildren(t); }
  b.addEventListener('click', () => action(b)); return b;
}
let tour = 0;
export function montrer(large, titre, ...contenu) {
  const boite = creer('div', large ? 'boite large' : 'boite');
  if (titre) boite.append(creer('h1', '', titre));
  boite.append(...contenu.filter(Boolean));
  ecran.replaceChildren(boite); ecran.hidden = false; ecran.scrollTop = 0; tour++;
  return boite;
}
export const ecranActuel = () => tour;   // pour ne pas afficher un résultat arrivé après un changement d'écran
// Le clavier a pu faire glisser la page : elle revient en haut.
export const cacher = () => { ecran.hidden = true; ecran.replaceChildren(); tour++; for (const e of [document.documentElement, document.body, ...document.querySelectorAll('.ecran')]) e.scrollTop = 0; };
export const patienter = texte => montrer(false, texte, creer('div', 'attente'));
export const rangee = (...b) => { const r = creer('div', 'rangee'); r.append(...b.filter(Boolean)); return r; };
export const message = (titre, texte, ...boutons) => montrer(false, titre, creer('p', '', texte), ...boutons);
export const confirmer = (titre, texte, oui, action, non) => message(titre, texte, boutonTexte('danger', oui, b => { b.disabled = true; action(); }), boutonTexte('doux', 'Annuler', non));
export function choisirFichier(accept, suite, plusieurs = false) {
  const i = creer('input'); i.type = 'file'; i.accept = accept; i.multiple = plusieurs; i.hidden = true;
  i.addEventListener('change', () => { const l = [...i.files]; i.remove(); if (l.length) suite(plusieurs ? l : l[0]); });
  document.querySelectorAll('body>input[type=file]').forEach(e => e.remove());
  document.body.append(i); i.click();
}
// La feuille de partage de l'iPad ; à défaut, un simple enregistrement de fichier.
export async function partager(fichier) {
  if (navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = creer('a'), u = URL.createObjectURL(fichier); a.href = u; a.download = fichier.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export const toile = (w, h) => { const c = creer('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/* Une image ou une photo, à l'endroit, réduite à une taille raisonnable. */
export async function lireImage(fichier, max = 2400) {
  const url = URL.createObjectURL(fichier), i = new Image();
  try {
    await new Promise((ok, ko) => { i.onload = ok; i.onerror = () => ko(new Error('image illisible')); i.src = url; });
    const w = i.naturalWidth || 1600, h = i.naturalHeight || 1440, e = Math.min(max / Math.max(w, h), Math.max(1, 900 / Math.max(w, h))), c = toile(w * e, h * e), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
