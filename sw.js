// sw.js — guarda a interface do app para abrir rápido e funcionar
// offline. Os dados ficam no localStorage do aparelho.
// Mapas, geocodificação e cálculo de rotas precisam de internet e
// NUNCA são guardados aqui (resposta antiga não é resposta atual).
//
// A página principal é buscada primeiro na rede e só usa a cópia
// guardada sem internet — assim o app está sempre atualizado.
const CACHE = "rotas-de-entrega-v9";
const ARQUIVOS = [
  ".",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", (evento) => {
  // Guarda um item por vez: se algum falhar, o restante continua.
  evento.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(
        ARQUIVOS.map((u) => cache.add(new Request(u, { cache: "reload" })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(
        chaves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (evento) => {
  if (evento.data && evento.data.tipo === "pular-espera") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  // Só trata o próprio app; o restante vai direto para a rede.
  if (url.origin !== self.location.origin || evento.request.method !== "GET") return;

  const ehPagina = evento.request.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("/index.html") ||
    url.pathname.endsWith("/manifest.webmanifest");

  if (ehPagina) {
    // Rede primeiro: versão nova aparece na hora. Sem internet,
    // usa a cópia guardada.
    evento.respondWith(
      fetch(evento.request)
        .then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put(evento.request, copia));
          }
          return resposta;
        })
        .catch(() => caches.match(evento.request, { ignoreSearch: true })
          .then((guardado) => guardado || caches.match("index.html")))
    );
    return;
  }

  // Ícones e demais arquivos do app: cache primeiro, atualiza atrás.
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
      return guardado || rede;
    })
  );
});
