/* Funciona sin señal en la cancha: primero la red, si no hay, la copia guardada. */
const CACHE = "lofc-v2";
const BASE = ["./", "index.html", "css/estilos.css", "js/contenido.js", "js/nucleo.js", "js/asistencia.js", "js/rifas.js", "js/agenda.js", "js/panel.js", "js/sitio.js", "js/estadio3d.js", "assets/escudo.png", "assets/escudo-claro.png", "assets/escudo-completo.png", "assets/favicon.png", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && (new URL(e.request.url).origin === location.origin || e.request.url.includes("fonts."))) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
