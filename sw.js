// メモレシピ：オフラインで開けるようにするための最小のサービスワーカー
// 方針：アプリ本体はネット優先（つながれば最新版を取り、手元の控えも更新）、圏外なら控えを使う。
// レシピのデータは端末内（localStorage）にあり、ここでは扱わない。外部への送信もしない。
const CACHE = 'memorecipe-1.1.1';
// 起動時に自動で取り込む配布レシピ（v1.1.1）。控えに入れておき、圏外や再訪時の取得失敗でも取り込めるようにする
const SEED = './memorecipe_import_129.json';
// アイコン（icon-180.png）は公開先にまだ無く、404 だと addAll が失敗してインストールごと止まるため SHELL に入れない
const SHELL = ['./', './index.html', SEED];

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

  // 配布レシピ：ネット優先（取れたら控えも更新）、取れない・エラー応答なら控えを使う
  if (url.pathname.endsWith('/memorecipe_import_129.json')) {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(SEED, copy)); return res; }
          return caches.match(SEED).then(hit => hit || res);
        })
        .catch(() => caches.match(SEED).then(hit => hit || Response.error()))
    );
    return;
  }
  // それ以外の JSON（バックアップ等）は控えに入れない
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
