/* 앱 화면 파일을 기억해 두어 빨리 열리게 합니다. 사진은 IndexedDB에 따로 저장돼요. */
const CACHE = 'chueok-v25';
/* 글꼴·아이콘·AI 모델 보관함 (이름이 바뀌지 않아야 앱을 고쳐도 AI 모델을 다시 받지 않아요) */
const EXT = 'chueok-ext-2';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/sky.js', 'js/db.js', 'js/photo.js', 'js/ai.js', 'js/core.js', 'js/views.js', 'js/cloud.js', 'js/actions.js', 'js/social.js', 'js/albums.js', 'js/gmap.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'img/ring-gems.webp', 'img/ring-stars.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
/* 예전 보관함은 지웁니다 (예전 판은 내용을 알 수 없는 응답을 담아 저장 공간이 부풀려 보였어요) */
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== EXT && k !== 'chueok-share').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* 앱 파일: 인터넷 먼저, 안 되면 기억해 둔 것 · 글꼴·아이콘·AI 모델: 기억해 둔 것 먼저 */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  /* 연락처 앱 → 공유 → 은하수: 받은 연락처를 잠깐 맡겨 두고 앱을 열어요 */
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData(); let txt = '';
        for (const f of fd.getAll('contacts')) if (f && typeof f.text === 'function') txt += '\n' + await f.text();
        for (const k of ['title', 'text', 'url']) { const v = fd.get(k); if (typeof v === 'string' && v) txt += '\n' + v; }
        await (await caches.open('chueok-share')).put('shared-contacts', new Response(txt));
      } catch (err) {}
      return Response.redirect(new URL('./?shared=contacts#community', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    /* no-cache: 브라우저가 묵혀 둔 옛 파일 대신 항상 최신 판인지 확인 (바뀐 게 없으면 금방 끝나요) */
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  /* 테스트 서버 대화·데이터(firestore, 로그인)는 절대 보관하지 않아요. Firebase 프로그램 파일만 보관 */
  if (/fonts\.(googleapis|gstatic)\.com|unpkg\.com|cdn\.jsdelivr\.net|tfhub\.dev|kaggle\.com|storage\.googleapis\.com/.test(u.host) || (u.host === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'))) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      /* 정상 응답만 보관: 내용을 알 수 없는(opaque) 응답은 크롬이 1개당 수 MB로 부풀려 계산해요 */
      if (r.ok) { const c = r.clone(); caches.open(EXT).then(x => x.put(e.request, c)); }
      return r;
    })));
  }
});
