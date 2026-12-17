// Service worker : met l'application en cache pour qu'elle fonctionne hors ligne.
//
// ⚠️ À CHAQUE MISE À JOUR DE L'APP : incrémenter VERSION ci-dessous,
// sinon les téléphones garderont l'ancienne version en cache.
// (Les données IndexedDB ne sont pas concernées : elles ne sont jamais effacées par ce fichier.)

const VERSION = 'v17';
const CACHE = `carnet-entretien-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/router.js',
  './js/ui.js',
  './js/share.js',
  './js/backupReminder.js',
  './js/dictation.js',
  './js/data/db.js',
  './js/data/vehicles.js',
  './js/data/plates.js',
  './js/data/backup.js',
  './js/pdf/pdfWriter.js',
  './js/pdf/invoice.js',
  './js/data/maintenances.js',
  './js/views/shared.js',
  './js/views/vehicleList.js',
  './js/views/ownerList.js',
  './js/views/summary.js',
  './js/views/unpaid.js',
  './js/views/settings.js',
  './js/views/vehicleDetail.js',
  './js/views/vehicleForm.js',
  './js/views/maintenanceForm.js',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.startsWith('carnet-entretien-') && k !== CACHE)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Stratégie « cache d'abord » : l'app s'ouvre instantanément, même sans réseau.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).catch(() => {
        // Hors ligne et page non trouvée : renvoyer l'accueil.
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    }),
  );
});
