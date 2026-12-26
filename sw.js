/* Funciona sin señal en la cancha: primero la red, si no hay, la copia guardada. */
const CACHE = "lofc-v35";
const BASE = ["./", "index.html", "css/estilos.css", "js/contenido.js", "js/nucleo.js", "js/pdf.js", "js/asistencia.js", "js/convocados.js", "js/foto.js", "js/rifas.js", "js/entrega.js", "js/ventaweb.js", "js/tesoreria.js", "js/ticket.js", "js/agenda.js", "js/plantel.js", "js/noticias.js", "js/avisos-comun.js", "js/avisos.js", "js/panel.js", "js/sitio.js", "js/estadio3d.js", "js/nube.js", "assets/escudo.png", "assets/escudo-claro.png", "assets/escudo-completo.png", "assets/favicon.png", "manifest.webmanifest", "sorteo.html", "css/sorteo.css", "js/sorteo.js", "assets/sorteo/yape-qr.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (/googleapis\.com$/.test(new URL(e.request.url).hostname)) return; // la nube (Firestore/Auth) va directo, sin pasar por la caché
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && (new URL(e.request.url).origin === location.origin || e.request.url.includes("fonts.") || e.request.url.includes("gstatic.com/firebasejs/"))) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
