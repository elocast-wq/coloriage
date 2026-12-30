// Tout reste sur l'iPad (IndexedDB). Si Safari a fermé la base pendant une mise en veille, on la rouvre.
//   oeuvres : les gestes   fonds : l'image des gestes les plus anciens   feuilles : les coloriages importés   albums : { id, nom, couverture }
const TABLES = ['oeuvres', 'fonds', 'feuilles', 'albums'];
let base = null;
function ouvrir() {
  return base ??= new Promise((ok, ko) => {
    const r = indexedDB.open('marius', 3);
    r.onupgradeneeded = () => { for (const nom of TABLES) if (!r.result.objectStoreNames.contains(nom)) r.result.createObjectStore(nom, { keyPath: 'id' }); };
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); };
    r.onerror = () => { base = null; ko(r.error); };
  });
}
async function faire(mode, action, essais = 3) {
  try {
    const db = await ouvrir();
    return await new Promise((ok, ko) => {
      const t = db.transaction(TABLES, mode), r = action(nom => t.objectStore(nom));
      t.oncomplete = () => ok(r?.result);
      t.onerror = t.onabort = () => ko(t.error);
    });
  } catch (e) {
    base = null;
    if (essais <= 1) throw e;
    await new Promise(r => setTimeout(r, 150));
    return faire(mode, action, essais - 1);
  }
}
export const toutLire = (nom = 'oeuvres') => faire('readonly', s => s(nom).getAll());
export const lireFond = id => faire('readonly', s => s('fonds').get(id)).then(r => r?.png);

// Les enregistrements partent un par un, dans l'ordre : le dernier état gagne toujours.
let file = Promise.resolve();
const ecrire = action => { const r = file.then(() => faire('readwrite', action)); file = r.catch(e => console.warn('enregistrement', e)); return r; };
export function enregistrer(oeuvre, png) {
  oeuvre.modifieLe = Date.now();
  const copie = structuredClone(oeuvre);
  return ecrire(s => { if (png) s('fonds').put({ id: copie.id, png }); return s('oeuvres').put(copie); }).catch(() => {});
}
// Pour l'espace parent : ici, une erreur est signalée à la personne qui importe ou restaure.
export const ranger = (nom, ...choses) => ecrire(s => { for (const c of choses) s(nom).put(c); });
export const enlever = (nom, ...ids) => ecrire(s => { for (const id of ids) { s(nom).delete(id); if (nom === 'oeuvres') s('fonds').delete(id); } });
export const toutRanger = tables => ecrire(s => { for (const [nom, choses] of Object.entries(tables)) for (const c of choses) s(nom).put(c); });
export const attendre = () => file;
export function demanderPersistance() { navigator.storage?.persist?.().catch(() => {}); }
