// Tout reste sur l'iPad (IndexedDB). Si Safari a fermé la base pendant une mise en veille, on la rouvre.
let base = null;
function ouvrir() {
  return base ??= new Promise((ok, ko) => {
    const r = indexedDB.open('marius', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('oeuvres', { keyPath: 'id' });
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); };
    r.onerror = () => { base = null; ko(r.error); };
  });
}
async function faire(mode, action, essais = 3) {
  try {
    const db = await ouvrir();
    return await new Promise((ok, ko) => {
      const t = db.transaction('oeuvres', mode), r = action(t.objectStore('oeuvres'));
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

// Les enregistrements partent un par un, dans l'ordre : le dernier état gagne toujours.
let file = Promise.resolve();
export function enregistrer(oeuvre) {
  const copie = structuredClone(oeuvre);
  copie.modifieLe = Date.now();
  return file = file.then(() => faire('readwrite', s => s.put(copie))).catch(e => console.warn('enregistrement', e));
}
export function demanderPersistance() { navigator.storage?.persist?.().catch(() => {}); }
