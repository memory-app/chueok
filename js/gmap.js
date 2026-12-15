/* ── 구글 지도 (config.js 에 키와 지도 ID가 있을 때만) ──
   · 사진마다 찍은 자리에 사진 핀, 가까운 사진은 숫자로 묶였다가 확대하면 나뉘어요.
   · 장소 검색은 구글 장소 검색(국내외). 지도를 눌러 직접 찍을 수도 있어요.
   · 구글 약관: 장소 번호(placeId)는 계속 저장해도 되지만, 검색으로 받은 좌표·이름은 30일까지만.
     그래서 25일이 지나면 장소 번호로 다시 받아 새로 고치고, 30일이 넘었는데 못 받으면 좌표를 비워 둬요.
     지도를 눌러 직접 찍은 자리와 사진 속 위치(GPS)는 내 정보라 그대로 둬요. */
const gmCfg = () => (window.APP_CONFIG && APP_CONFIG.gmaps) || {};
let gmFail = false, gmP = null;
/* 기기마다 하루 사용량 상한: 무료 사용량 안에 머물도록 넘으면 무료 지도로 바꿔요 */
const GM_DAY = { map: 40, search: 30 };
const gmUse = () => { const d = new Date().toDateString(); let o = {}; try { o = JSON.parse(localStorage.getItem('gmUse') || '{}'); } catch (e) {} return o.d === d ? o : { d }; };
const gmLeft = k => (gmUse()[k] || 0) < GM_DAY[k];
const gmCount = k => { const o = gmUse(); o[k] = (o[k] || 0) + 1; localStorage.setItem('gmUse', JSON.stringify(o)); };
const gmOn = () => !gmFail && !!(gmCfg().key && gmCfg().mapId) && gmLeft('map');
function loadGoogle() {
  return gmP || (gmP = new Promise((res, rej) => {
    window.__gmReady = res;
    window.gm_authFailure = () => { gmFail = true; toast('구글 지도 키를 확인해 주세요. 우선 무료 지도로 보여요', 5000); render(); };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(gmCfg().key)}&v=weekly&language=ko&region=KR&loading=async&callback=__gmReady`;
    s.async = true; s.onerror = () => { gmP = null; rej(new Error('구글 지도를 불러오지 못했어요')); };
    document.head.appendChild(s);
  }).then(async () => {
    await Promise.all(['maps', 'marker', 'places'].map(l => google.maps.importLibrary(l)));
    await loadScript('https://unpkg.com/@googlemaps/markerclusterer@2.5.3/dist/index.min.js');
  }).catch(e => { gmP = null; throw e; }));
}
const gmDark = { mapId: '', colorScheme: 'DARK', disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy', clickableIcons: false };
function gmPop(p) {
  const u = st.thumbURL.get(p.id), d = document.createElement('div'); d.className = 'mpop';
  d.innerHTML = `${u ? `<img src="${u}" alt="">` : ''}<b>${esc(p.placeName || p.region || '찍은 곳')}</b><small>${fmtDate(p.takenAt)} · ${bandKo(p.band)}</small><button type="button" class="btn gold">사진 보기</button>`;
  d.querySelector('button').addEventListener('click', () => go('#photo/' + p.id));
  return d;
}
/* 30일 규칙: 장소 번호로 좌표·이름 새로 받기 */
async function refreshPlaces(list) {
  const now = Date.now(), DAY = 864e5;
  const stale = list.filter(p => p.placeId && now - (p.geoAt || 0) > 25 * DAY).slice(0, 30);
  for (const p of stale) {
    try {
      const pl = new google.maps.places.Place({ id: p.placeId });
      await pl.fetchFields({ fields: ['location', 'displayName'] });
      p.lat = pl.location.lat(); p.lng = pl.location.lng();
      if (pl.displayName) { p.placeName = pl.displayName; p.region = pl.displayName; }
      p.geoAt = now; await savePhoto(p);
    } catch (e) {
      if (now - (p.geoAt || 0) > 30 * DAY) { p.lat = null; p.lng = null; p.placeName = ''; await savePhoto(p); }
    }
  }
  return stale.length;
}
/* 앱을 열면 하루 한 번, 오래된 장소가 있으면 새로 고쳐요 */
setTimeout(async () => {
  if (!gmOn() || Date.now() - (+localStorage.getItem('gmRefreshAt') || 0) < 864e5) return;
  const list = [...st.photos.values()].filter(p => p.placeId && Date.now() - (p.geoAt || 0) > 25 * 864e5);
  localStorage.setItem('gmRefreshAt', String(Date.now()));
  if (!list.length) return;
  try { await loadGoogle(); await refreshPlaces(list); } catch (e) {}
}, 6000);

async function drawGoogleMap(box) {
  try { await loadGoogle(); } catch (e) { const l = box.querySelector('[data-maploading]'); if (l) l.textContent = '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요'; return; }
  if (!box.isConnected || !gmOn()) return;
  gmCount('map');
  const band = st.mapBand, all = () => [...st.photos.values()].filter(p => p.lat != null && p.lng != null && (band === 'all' || p.band === band));
  if (await refreshPlaces(all())) {}
  const ps = all();
  await Promise.all(ps.map(p => thumbURL(p.id).catch(() => '')));
  if (!box.isConnected) return;
  box.querySelector('[data-maploading]')?.remove();
  const { AdvancedMarkerElement } = google.maps.marker;
  const m = new google.maps.Map(box.querySelector('[data-leaf]'), { ...gmDark, mapId: gmCfg().mapId, center: { lat: 36.2, lng: 127.8 }, zoom: 6.5 });
  const info = new google.maps.InfoWindow();
  const byId = new Map();
  const markers = ps.map(p => {
    const u = st.thumbURL.get(p.id), d = document.createElement('div'); d.className = 'mph';
    d.innerHTML = u ? `<img src="${u}" alt="">` : icoPlain('image', '', 'ph-fill');
    const mk = new AdvancedMarkerElement({ position: { lat: p.lat, lng: p.lng }, content: d, title: p.placeName || p.region || '' });
    mk.pid = p.id; mk.addListener('click', () => { info.setContent(gmPop(p)); info.open({ map: m, anchor: mk }); });
    byId.set(p.id, mk); return mk;
  });
  new markerClusterer.MarkerClusterer({ map: m, markers, renderer: { render: ({ count, position, markers: ms }) => {
    const d = document.createElement('div'); d.className = 'mcl'; const u = ms[0] && st.thumbURL.get(ms[0].pid);
    d.innerHTML = `${u ? `<img src="${u}" alt="">` : ''}<b>${count}</b>`;
    return new AdvancedMarkerElement({ position, content: d, zIndex: 1000 + count });
  } } });
  const places = mapPlaces(band);
  if (places.length > 1) new google.maps.Polyline({ map: m, clickable: false, path: places.map(p => ({ lat: p.lat, lng: p.lng })), strokeOpacity: 0,
    icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: .9, strokeColor: '#f6dca2', scale: 2 }, offset: '0', repeat: '12px' }] });
  const fit = pts => { if (pts.length === 1) { m.setCenter({ lat: pts[0][0], lng: pts[0][1] }); m.setZoom(17); return; }
    const b = new google.maps.LatLngBounds(); pts.forEach(([a, c]) => b.extend({ lat: a, lng: c })); m.fitBounds(b, 40);
    google.maps.event.addListenerOnce(m, 'idle', () => { if (m.getZoom() > 17) m.setZoom(17); }); };
  st.mapCtl = { focus: fit };
  const view = st.mapView || 'fit', focus = st.mapFocus; st.mapFocus = null;
  if (focus && focus.pid && byId.has(focus.pid)) { const fp = st.photos.get(focus.pid); m.setCenter({ lat: fp.lat, lng: fp.lng }); m.setZoom(19);
    google.maps.event.addListenerOnce(m, 'idle', () => { info.setContent(gmPop(fp)); info.open({ map: m, anchor: byId.get(focus.pid) }); }); }
  else if (view === 'korea') { m.setCenter({ lat: 36.2, lng: 127.8 }); m.setZoom(6.5); }
  else if (view === 'world' || !ps.length) { m.setCenter({ lat: 25, lng: 60 }); m.setZoom(1.6); }
  else fit(ps.map(p => [p.lat, p.lng]));
}

/* 장소 고르기 창 (구글): 장소·주소 검색 또는 지도를 눌러 직접 찍기 */
async function pickPlaceGoogle(title, init) {
  try { await loadGoogle(); } catch (e) { toast('구글 지도를 불러오지 못했어요'); return null; }
  const s = sheet(`<h2>${esc(title)}</h2>
    <form class="psearch" data-psearch><div class="field"><input type="search" placeholder="장소 이름이나 주소 (예: 해운대 해수욕장)" aria-label="장소 이름이나 주소" enterkeyhint="search"></div><button class="btn gold" type="submit">찾기</button></form>
    <div class="list presults" data-presults></div>
    <div class="pmap" data-pmap></div>
    <p class="note" data-pnote style="margin:6px 0 10px">찾기로 고르거나, 지도를 눌러 찍은 곳에 핀을 꽂으세요. 핀은 끌어서 옮길 수 있어요.</p>
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">취소</button><button class="btn gold" type="button" data-x="1" disabled>여기로 정하기</button></div>`);
  gmCount('map');
  const m = new google.maps.Map(s.el.querySelector('[data-pmap]'), { ...gmDark, mapId: gmCfg().mapId, center: init ? { lat: init.lat, lng: init.lng } : { lat: 36.2, lng: 127.8 }, zoom: init ? 16 : 6.5 });
  const ok = s.el.querySelector('[data-x="1"]'), note = s.el.querySelector('[data-pnote]'), res = s.el.querySelector('[data-presults]');
  let pos = null, mk = null;
  const setPos = (lat, lng, name, placeId) => {
    pos = { lat, lng, name: name || '', placeId: placeId || '' };
    if (!mk) {
      const d = document.createElement('div'); d.className = 'mpin'; d.innerHTML = icoPlain('map-pin', '', 'ph-fill');
      mk = new google.maps.marker.AdvancedMarkerElement({ map: m, position: { lat, lng }, content: d, gmpDraggable: true });
      mk.addListener('dragend', () => { const q = mk.position; setPos(typeof q.lat === 'function' ? q.lat() : q.lat, typeof q.lng === 'function' ? q.lng() : q.lng, '', ''); });
    } else mk.position = { lat, lng };
    ok.disabled = false; note.textContent = pos.name ? `‘${pos.name}’` : `지도에서 고른 곳 (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  };
  if (init) setPos(init.lat, init.lng, init.name || '', init.placeId || '');
  m.addListener('click', e => setPos(e.latLng.lat(), e.latLng.lng(), '', ''));
  s.el.querySelector('[data-psearch]').addEventListener('submit', async e => {
    e.preventDefault(); const q = e.target.querySelector('input').value.trim(); if (!q) return;
    if (!gmLeft('search')) { res.innerHTML = '<p class="note" style="margin:4px 0">오늘은 검색을 많이 했어요. 내일 다시 찾거나, 지금은 지도를 눌러 직접 찍어 주세요.</p>'; return; }
    res.innerHTML = '<p class="note" style="margin:4px 0">찾는 중…</p>';
    try {
      gmCount('search');
      const { places } = await google.maps.places.Place.searchByText({ textQuery: q, fields: ['id', 'displayName', 'location', 'formattedAddress'], language: 'ko', region: 'kr', maxResultCount: 6, locationBias: m.getCenter() });
      if (!places.length) { res.innerHTML = '<p class="note" style="margin:4px 0">찾지 못했어요. 다르게 적거나 지도를 눌러 직접 찍어 주세요.</p>'; return; }
      res.innerHTML = places.map((x, i) => `<button class="li" type="button" data-i="${i}">${icon('map-pin')}<span class="f">${esc(x.displayName || '')}<small>${esc(x.formattedAddress || '')}</small></span></button>`).join('');
      res.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
        const x = places[+b.dataset.i]; setPos(x.location.lat(), x.location.lng(), x.displayName, x.id);
        m.setCenter(x.location); m.setZoom(17); res.innerHTML = '';
      }));
    } catch (err) { res.innerHTML = `<p class="note" style="margin:4px 0">검색하지 못했어요 (${esc(err.message || '')}). 지도를 눌러 직접 찍어 주세요.</p>`; }
  });
  s.el.querySelector('[data-x="0"]').addEventListener('click', () => s.close(null));
  ok.addEventListener('click', async () => {
    if (!pos) return;
    if (!pos.placeId) {   /* 직접 찍은 곳: 이름은 내가 적어요 (비워도 돼요) */
      const reg = AI.region(pos.lat, pos.lng);
      const n = await promptBox('이 장소 이름 (선택)', '예: 할머니 댁, 해운대 바닷가. 비워 두면 지역 이름으로 보여요', reg ? reg.name : '', '장소 이름');
      pos.name = (n || (reg ? reg.name : '')).trim();
    }
    s.close(pos);
  });
  return s.closed;
}
