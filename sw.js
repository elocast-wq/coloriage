// Garde toute l'application sur l'iPad. Changer VERSION à chaque publication.
const VERSION = 'marius-18';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/dessins.js', 'js/stockage.js', 'js/sons.js', 'js/peinture.js', 'js/tampons.js', 'js/reglages.js', 'js/parents.js', 'js/gestes.js', 'js/outils.js', 'js/numeros.js', 'js/places.js', 'js/catalogue.js', 'js/carres.js', 'js/lettres.js', 'js/vivants.js', 'js/perso.js', 'js/feuilles.js', 'js/import.js', 'js/interface.js', 'js/sauvegarde.js',
  ...'pdf.js pdf.worker.js jbig2.wasm openjpeg.wasm qcms_bg.wasm'.split(' ').map(f => `bibliotheques/pdfjs/${f}`),
  ...'pelleteuse chat fusee loutre gateau phare tracteur sousmarin caserne camion escargot chateau dragon herisson hibou train arrosage pieuvre tortue cabane renard licorne robot ours'.split(' ').map(d => `dessins/${d}.svg`),
  ...'helicoptere bateau chien voiture sirene baleine papillon lapin astrobot'.split(' ').map(d => `vivants/${d}.svg`),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `chiffres/chiffre-${n}.svg`),
  ...'blanche route mer ciel foret espace neige ville arcenciel'.split(' ').map(f => `fonds/${f}.svg`),
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('marius-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
