// RESILIÊNCIA ÀS CAMADAS INFERIORES: quando Wi-Fi/4G (física/enlace) ou a rota IP falha, a requisição de navegação
// (HTTP) não chega ao servidor; o service worker responde com a tela offline genérica.
// Cache only the generic offline screen and brand icons. Never store private pages or API data.
const CACHE = "adote-offline-v2";
const OFFLINE = "/offline.html";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([OFFLINE, "/icon-192.png", "/icon-512.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("adote-offline-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(OFFLINE)) || new Response("Sem conexão. Reconecte para abrir seus pets.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL("/?cuidados=1", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async clients => {
    for(const client of clients){if(new URL(client.url).origin===self.location.origin){await client.navigate(url);return client.focus();}}
    return self.clients.openWindow(url);
  }));
});
