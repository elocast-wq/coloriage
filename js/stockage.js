// Tout reste sur l'iPad (IndexedDB). Si Safari a fermé la base pendant une mise en veille, on la rouvre.
let base = null;
function ouvrir() {
  return base ??= new Promise((ok, ko) => {
    const r = indexedDB.open('marius', 2);
    r.onupgradeneeded = () => {
      // « oeuvres » : les gestes. « fonds » : l'image des gestes les plus anciens.
      for (const nom of ['oeuvres', 'fonds']) if (!r.result.objectStoreNames.contains(nom)) r.result.createObjectStore(nom, { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); };
    r.onerror = () => { base = null; ko(r.error); };
  });
}
async function faire(mode, action, essais = 3) {
  try {
    const db = await ouvrir();
    return await new Promise((ok, ko) => {
      const t = db.transaction(['oeuvres', 'fonds'], mode), r = action(t.objectStore('oeuvres'), t.objectStore('fonds'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => ko(t.error);
    });
  } catch (e) {
    base = null;
    if (essais <= 1) throw e;
    await new Promise(r => setTimeout(r, 150));
    return faire(mode, action, essais - 1);
  }
}
export const toutLire = () => faire('readonly', s => s.getAll());
export const lireFond = id => faire('readonly', (s, f) => f.get(id)).then(r => r?.png);

// Les enregistrements partent un par un, dans l'ordre : le dernier état gagne toujours.
let file = Promise.resolve();
export function enregistrer(oeuvre, png) {
  const copie = structuredClone(oeuvre);
  copie.modifieLe = Date.now();
  return file = file.then(() => faire('readwrite', (s, f) => { if (png) f.put({ id: copie.id, png }); return s.put(copie); })).catch(e => console.warn('enregistrement', e));
}
export function demanderPersistance() { navigator.storage?.persist?.().catch(() => {}); }
