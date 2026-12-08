/* 앱 화면 파일을 기억해 두어 빨리 열리게 합니다. 사진은 IndexedDB에 따로 저장돼요. */
const CACHE = 'chueok-v2';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/db.js', 'js/photo.js', 'js/ai.js', 'js/core.js', 'js/views.js', 'js/actions.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== CACHE + '-ext').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* 앱 파일: 인터넷 먼저, 안 되면 기억해 둔 것 · 글꼴·아이콘·AI 모델: 기억해 둔 것 먼저 */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com|unpkg\.com|cdn\.jsdelivr\.net|tfhub\.dev|kaggle\.com|storage\.googleapis\.com/.test(u.host)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE + '-ext').then(x => x.put(e.request, c)); }
      return r;
    })));
  }
});
