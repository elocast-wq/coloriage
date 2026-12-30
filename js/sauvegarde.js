// « Sauvegarder tout » et « Restaurer » : un seul fichier, avec les œuvres, les feuilles, les albums et les réglages.
import { toutLire, toutRanger, attendre } from './stockage.js';
import { FICHES, FORMAT } from './dessins.js';
import { reglages, regler } from './reglages.js';

const enTexte = tampon => { const o = new Uint8Array(tampon); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
const enOctets = texte => Uint8Array.from(atob(texte), c => c.charCodeAt(0)).buffer;
export async function sauvegarder() {
  await attendre();
  const [oeuvres, fonds, feuilles, albums] = await Promise.all(['oeuvres', 'fonds', 'feuilles', 'albums'].map(toutLire)), d = new Date(), jour = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  // En plusieurs morceaux : une grosse sauvegarde ne demande pas une énorme phrase d'un coup.
  const morceaux = [`{"application":"coloriage-marius","version":1,"date":"${jour}","reglages":${JSON.stringify(reglages)}`];
  for (const [nom, l] of Object.entries({ oeuvres, fonds: fonds.map(f => ({ id: f.id, png: enTexte(f.png) })), feuilles, albums })) { morceaux.push(`,"${nom}":[`); l.forEach((x, i) => morceaux.push((i ? ',' : '') + JSON.stringify(x))); morceaux.push(']'); }
  morceaux.push('}');
  return { fichier: new File(morceaux, `marius-sauvegarde-${jour}.json`, { type: 'application/json' }), oeuvres: oeuvres.length, feuilles: feuilles.length };
}

/* Un fichier vient de l'extérieur : on ne garde que ce qui a exactement la forme attendue. */
const texte = (v, max = 200) => typeof v === 'string' && v.length <= max, nombre = Number.isFinite, objet = v => v && typeof v === 'object' && !Array.isArray(v);
const teinte = v => /^#[0-9a-f]{6}$/i.test(v), chemin = v => typeof v === 'string' && /^[MLZ0-9. -]*$/.test(v), image = v => v == null || typeof v === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v);
const identifiant = v => texte(v, 80) && /^[\w:~-]+$/.test(v), zone = v => /^\d{1,3}$/.test(String(v));
const geste = a => objet(a) && (a.k === 'r' || a.k === 'f' && zone(a.z) && teinte(a.c) || a.k === 'x' && texte(a.n, 30) && teinte(a.c) && [a.x, a.y, a.l, a.a].every(nombre)
  || a.k === 't' && ['feutre', 'crayon', 'pinceau', 'gomme'].includes(a.o) && (a.o === 'gomme' || teinte(a.c)) && nombre(a.l) && (!a.z || zone(a.z)) && Array.isArray(a.p) && a.p.length % 3 === 0 && a.p.every(nombre));
const numeros = l => l == null || Array.isArray(l) && l.length > 0 && l.length <= 5 && l.every(n => Array.isArray(n) && teinte(n[0]) && Array.isArray(n[1]) && n[1].length && n[1].every(z => Number.isInteger(z) && z > 0));
const feuille = f => objet(f) && identifiant(f.id) && f.id.startsWith('feuille-') && identifiant(f.album) && Number.isInteger(f.zones) && f.zones > 0 && f.zones < 500 && Array.isArray(f.formes) && f.formes.length === f.zones && f.formes.every(chemin) && chemin(f.traits)
  && numeros(f.numeros) && objet(f.places) && Object.entries(f.places).every(([z, p]) => zone(z) && Array.isArray(p) && p.length === 5 && p.every(nombre)) && Array.from({ length: f.zones }, (_, i) => i + 1).every(z => f.places[z]);
const album = a => objet(a) && identifiant(a.id) && a.id.startsWith('album-') && texte(a.nom, 40) && image(a.couverture);
const oeuvre = o => objet(o) && identifiant(o.id) && identifiant(o.dessin) && o.format === FORMAT && ['cases', 'numeros', 'libre'].includes(o.type) && o.id.split('~')[0] === `${o.type}:${o.dessin}` && objet(o.base) && objet(o.base.couleurs) && Object.entries(o.base.couleurs).every(([z, c]) => zone(z) && teinte(c))
  && objet(o.base.crayon) && Object.keys(o.base.crayon).every(zone) && objet(o.couvertes) && Array.isArray(o.actions) && o.actions.every(geste) && image(o.vignette);

export async function lireSauvegarde(fichier) {
  const d = JSON.parse(await fichier.text());
  if (d?.application !== 'coloriage-marius' || d.version !== 1) throw new Error('pas une sauvegarde');
  const trier = (l, bon) => (Array.isArray(l) ? l : []).filter(x => { try { return bon(x); } catch { return false; } });
  const albums = trier(d.albums, album), noms = new Set(albums.map(a => a.id)), feuilles = trier(d.feuilles, f => feuille(f) && noms.has(f.album)), connues = new Set(feuilles.map(f => f.id));
  const oeuvres = trier(d.oeuvres, o => oeuvre(o) && (FICHES[o.dessin] || connues.has(o.dessin)) && (o.type !== 'numeros' || (FICHES[o.dessin] ?? feuilles.find(f => f.id === o.dessin)).numeros)), fonds = new Map(trier(d.fonds, f => identifiant(f.id) && /^[A-Za-z0-9+/=]+$/.test(f.png)).map(f => [f.id, f.png]));
  return { oeuvres, fonds, feuilles, albums, reglages: d.reglages, date: texte(d.date, 10) ? d.date : '' };
}
/* On ajoute sans rien effacer. Si une œuvre existe des deux côtés, la plus récente est gardée. */
export async function restaurer(s) {
  const ici = new Map((await toutLire('oeuvres')).map(o => [o.id, o])), oeuvres = s.oeuvres.filter(o => !((ici.get(o.id)?.modifieLe ?? -1) >= (o.modifieLe ?? 0)));
  const fonds = oeuvres.filter(o => o.fond && s.fonds.has(o.id)).map(o => ({ id: o.id, png: enOctets(s.fonds.get(o.id)) }));
  await toutRanger({ albums: s.albums, feuilles: s.feuilles, oeuvres, fonds });
  for (const nom of ['doigt', 'son', 'anglais']) if (typeof s.reglages?.[nom] === 'boolean') regler(nom, s.reglages[nom]);
}
