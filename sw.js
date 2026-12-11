// sw.js — 오프라인에서도 앱이 열리도록 화면 파일을 저장해 둡니다.
// Supabase(서버 통신)는 캐시하지 않고 그때그때 보냅니다.

const CACHE = 'car-manager-v12';

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './store.js',
  './sync.js',
  './calc.js',
  './ui.js',
  './components.js',
  './seed.js',
  './channels.js',
  './mode.js',
  './readonly.js',
  './views/home.js',
  './views/buy.js',
  './views/tax.js',
  './views/deals.js',
  './views/stock.js',
  './views/vehicle.js',
  './views/sell.js',
  './views/quotes.js',
  './views/records.js',
  './views/channels.js',
  './views/settings.js',
  './views/forms.js',
  './manifest.webmanifest',
  './manifest-view.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon-180.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS).catch(() => null))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // 서버(Supabase) 통신은 캐시하지 않습니다.
  if (url.hostname.endsWith('supabase.co')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  // 코드(js/css)는 최신을 먼저 받아 보고, 실패하면 저장해 둔 것을 씁니다.
  if (request.destination === 'script' || request.destination === 'style') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        // 옛 캐시를 쓰는 동안 뒤에서 최신 파일을 받아 둡니다.
        fetch(request)
          .then((res) => {
            if (res.ok) caches.open(CACHE).then((c) => c.put(request, res.clone())).catch(() => {});
          })
          .catch(() => {});
        return cached;
      }
      return fetch(request)
        .then((res) => {
          if (res.ok && url.origin === location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
    }),
  );
});
