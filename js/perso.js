// Les coloriages ajoutés dans l'espace parent, rangés par albums. Ils restent sur l'iPad.
import { FICHES, RAYONS, oublierSvg } from './dessins.js';
import { toutLire, ranger, enlever } from './stockage.js';
export const feuilles = new Map(), albums = new Map();
export const ALBUMS_MAX = 12;
export const nouvelId = debut => `${debut}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const feuillesDe = album => [...feuilles.values()].filter(f => f.album === album).sort((a, b) => a.creeLe - b.creeLe);

// Un album est un rayon de l'accueil : chaque feuille y est par cases et, si elle est préparée, aussi par numéros.
export function rafraichir() {
  for (const id of Object.keys(FICHES)) if (FICHES[id].perso) delete FICHES[id];
  for (const r of Object.keys(RAYONS)) if (r.startsWith('album-')) delete RAYONS[r];
  for (const f of feuilles.values()) FICHES[f.id] = { ...f, perso: true };
  for (const a of [...albums.values()].sort((a, b) => a.creeLe - b.creeLe)) {
    const liste = feuillesDe(a.id).flatMap(({ id }) => [{ ...FICHES[id], type: 'cases' }, ...FICHES[id].numeros ? [{ ...FICHES[id], type: 'numeros' }] : []]);
    if (liste.length) RAYONS[a.id] = { type: 'cases', liste, parPage: 9, couverture: a.couverture };
  }
}
export async function charger() {
  feuilles.clear(); albums.clear();
  for (const f of await toutLire('feuilles')) feuilles.set(f.id, f);
  for (const a of await toutLire('albums')) albums.set(a.id, a);
  rafraichir();
}
export async function garder(table, chose) { await ranger(table, chose); (table === 'albums' ? albums : feuilles).set(chose.id, chose); rafraichir(); }
export async function garderFeuilles(liste) { await ranger('feuilles', ...liste); for (const f of liste) feuilles.set(f.id, f); rafraichir(); }
export async function jeter(table, id) { await enlever(table, id); (table === 'albums' ? albums : feuilles).delete(id); oublierSvg(id); rafraichir(); }
