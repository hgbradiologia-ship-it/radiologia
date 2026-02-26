// Service Worker para PWA
const CACHE_NAME = 'hmx-portal-v4';
const urlsToCache = [
  '/',
  '/agendar',
  '/ver-resultados-exames',
  '/reimprimir-comprovativo',
  '/contato',
  '/sobre',
  '/servicos',
  '/galeria',
  '/consulta-online'
];

// Instalar Service Worker (adicionar URLs uma a uma para não falhar se alguma der 404)
self.addEventListener('install', (event) => {
  self.skipWaiting(); // Ativar imediatamente
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Cache aberto');
        return Promise.allSettled(
          urlsToCache.map((url) =>
            cache.add(url).catch((err) => {
              console.warn('SW: não foi possível cachear', url, err.message);
            })
          )
        );
      })
  );
});

// Ativar Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      clients.claim(),
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) {
              console.log('Removendo cache antigo:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
    ])
  );
});

// Interceptar requisições
self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  const isPost = event.request.method && event.request.method.toUpperCase() === 'POST';
  // API, gestao e POST: SEMPRE ir à rede (nunca cache)
  if (url.includes('/api/') || url.includes('/gestao/') || isPost) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        return response || fetch(event.request);
      })
  );
});

