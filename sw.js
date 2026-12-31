// sw.js — guarda a interface do app para abrir rápido e funcionar
// offline. Os dados ficam no localStorage do aparelho.
// Mapas, geocodificação e cálculo de rotas precisam de internet e
// NUNCA são guardados aqui (resposta antiga não é resposta atual).
const CACHE = "rotas-de-entrega-v3";
const ARQUIVOS = [
  ".",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  // Só intercepta arquivos do próprio app; chamadas externas
  // (Nominatim, OSRM, Maps, OCR) vão direto para a rede.
  if (url.origin !== self.location.origin || evento.request.method !== "GET") return;
  evento.respondWith(
    caches.match(evento.request, { ignoreSearch: true }).then((guardado) => {
      const rede = fetch(evento.request)
        .then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put(evento.request, copia));
          }
          return resposta;
        })
        .catch(() => guardado);
      // Responde com o cache na hora e atualiza em segundo plano.
      return guardado || rede;
    })
  );
});
