// frontend/public/sw.js
const CACHE_NAME = 'my-life-os-cache-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/favicon.ico',
];

// Service Worker インストール時に静的資産をキャッシュ (オフライン起動の準備)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching app shell');
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// 古いキャッシュのクレンジング
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Service Worker] Removing old cache', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// フェッチ要求に対するキャッシュファースト/ネットワークフォールバック戦略
self.addEventListener('fetch', (event) => {
  // APIリクエストや外部通信はキャッシュせず、ネットワークへ直接通す
  if (event.request.url.includes('/api/v1/')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // レスポンスが正常ならクローンしてキャッシュを更新
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // 通信エラー（オフライン）時はキャッシュから返却
        return caches.match(event.request);
      })
  );
});
