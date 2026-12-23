// Fonctionnement hors ligne : l'application est gardée sur l'appareil.
// À chaque ouverture avec connexion, la dernière version est téléchargée en arrière-plan
// et servira à l'ouverture suivante.
const CACHE = "volley4x4";
const FICHIERS = ["./", "index.html", "style.css", "schemas.js", "equipe.js", "app.js", "manifest.webmanifest",
  "icone-180.png", "icone-192.png", "icone-512.png",
  ...Array.from({ length: 12 }, (_, k) => `avatars/${String(k + 1).padStart(2, "0")}.jpg`)];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const cache = caches.open(CACHE);
  const garde = cache.then(c => c.match(e.request, { ignoreSearch: true }));
  const reseau = fetch(e.request, { cache: "no-cache" })
    .then(async r => { if (r.ok) await (await cache).put(e.request, r.clone()); return r; });
  // Le navigateur attend la fin du téléchargement et de l'écriture avant d'arrêter ce script.
  e.waitUntil(reseau.catch(() => {}));
  e.respondWith(garde.then(g => g || reseau));
});
