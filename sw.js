// Garde toute l'application sur l'iPad. Changer VERSION à chaque publication.
const VERSION = 'marius-8';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/dessins.js', 'js/stockage.js', 'js/sons.js', 'js/peinture.js', 'js/tampons.js', 'js/reglages.js', 'js/parents.js', 'js/gestes.js', 'js/outils.js', 'js/numeros.js', 'js/places.js',
  'dessins/loutre.svg', 'dessins/pelleteuse.svg', 'dessins/dragon.svg',
  'fonds/blanche.svg', 'fonds/route.svg', 'fonds/mer.svg', 'fonds/ciel.svg',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('marius-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
