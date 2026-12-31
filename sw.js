// sw.js — guarda a interface do app para abrir rápido e funcionar
// offline. Os dados ficam no localStorage do aparelho.
// Mapas, geocodificação e cálculo de rotas precisam de internet e
// NUNCA são guardados aqui (resposta antiga não é resposta atual).
//
// Versão 6: a página (index.html) é buscada PRIMEIRO na rede e só
// cai para o cache sem internet — assim ninguém fica preso numa
// versão antiga do app depois de uma atualização no GitHub.
const CACHE = "rotas-de-entrega-v6";
const ARQUIVOS = [
  ".",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", (evento) => {
  // Um arquivo por vez (allSettled): se algum faltar no repositório,
  // o service worker instala mesmo assim — nada de tudo-ou-nada.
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
  // Só intercepta arquivos do próprio app; chamadas externas
  // (Nominatim, OSRM, Maps, OCR) vão direto para a rede.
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
