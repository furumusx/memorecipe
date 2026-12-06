// メモレシピ：オフラインで開けるようにするための最小のサービスワーカー
// 方針：アプリ本体はネット優先（つながれば最新版を取り、手元の控えも更新）、圏外なら控えを使う。
// レシピのデータは端末内（localStorage）にあり、ここでは扱わない。外部への送信もしない。
const CACHE = 'memorecipe-1.1.0';
const SHELL = ['./', './index.html', './icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('memorecipe-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 配布用のレシピデータは控えに入れない（常にその場で取りに行く）
  if (url.pathname.endsWith('.json')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req))
  );
});
