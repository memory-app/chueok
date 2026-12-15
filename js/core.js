/* 공통: 상태, 데이터 다루기, 나이대 계산, 그림 불러오기, 대화상자 */
const S = window.Settings;
const st = {
  photos: new Map(), folders: new Map(), groups: new Map(), shares: [], music: new Map(),
  thumbURL: new Map(), fullURL: new Map(),
  sel: null, selKey: '', imp: null, ytTab: 'popular', yt: {}, edit: null, installEvt: null
};
const app = document.getElementById('app');

/* ── 작은 도구 ── */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (n, cls = '') => `<i class="i ${cls} ph-duotone ph-${n}" aria-hidden="true"></i>`;
const icoPlain = (n, cls = '', w = 'ph-bold') => `<i class="i ${cls} ${w} ph-${n}" aria-hidden="true"></i>`;
const go = h => { if (location.hash === h) render(); else location.hash = h; };
/* 뒤로: 내 보관소로 돌아가야 하는 화면(폴더 등)은 바로 전 화면이 내 보관소일 때만 '뒤로', 아니면 내 보관소로 바로 가요 */
const back = fallback => {
  const fb = fallback || '#home', toMe = /^#me\b/.test(fb), prevMe = /^me\b/.test(st.prevHash || '');
  if (history.length > 1 && st.cameFromApp && (!toMe || prevMe)) history.back(); else go(fb);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = () => new Date();

/* ── 나이대 ── */
const bandLabel = b => b === 0 ? '1s' : b + 's';
const bandKo = b => b === 0 ? '어린 시절' : b + '대';
const bandRange = b => b === 0 ? '0~9세' : `${b}~${b + 9}세`;
function ageAt(ts) {
  const s = S.get(), d = new Date(ts);
  return d.getFullYear() - s.birthY - ((d.getMonth() + 1) < s.birthM ? 1 : 0);
}
const bandOf = ts => Math.min(120, Math.max(0, Math.floor(ageAt(ts) / 10) * 10));
const curBand = () => bandOf(Date.now());
const visibleBands = () => { const s = S.get(); return s.bands.filter(b => !s.hidden.includes(b)).sort((a, b) => a - b); };
function ensureBand(b) {
  const s = S.get();
  if (!s.bands.includes(b)) S.set({ bands: [...s.bands, b].sort((x, y) => x - y) });
}

/* ── 날짜 표시 ── */
const fmtDate = ts => { if (!ts) return '날짜 없음'; const d = new Date(ts); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const fmtMonth = ts => { const d = new Date(ts); return `${d.getFullYear()}년 ${d.getMonth() + 1}월`; };
const fmtAgo = ts => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return '방금'; if (m < 60) return m + '분 전';
  const h = Math.round(m / 60); if (h < 24) return h + '시간 전';
  return fmtDate(ts);
};

/* ── 꾸미기 필터 ── */
const FILTERS = [
  ['none', '원본', ''], ['fade', '빛바랜', 'sepia(.38) saturate(.85) contrast(.95)'], ['warm', '따뜻하게', 'sepia(.22) saturate(1.25) hue-rotate(-8deg)'],
  ['mono', '흑백', 'grayscale(1) contrast(1.05)'], ['vivid', '선명하게', 'contrast(1.15) saturate(1.3)'], ['cool', '시원하게', 'saturate(1.1) hue-rotate(12deg) brightness(1.03)']
];
function filterCss(edit) {
  if (!edit) return '';
  const f = (FILTERS.find(x => x[0] === edit.f) || FILTERS[0])[2];
  const b = edit.b && edit.b !== 100 ? ` brightness(${edit.b / 100})` : '';
  return (f + b).trim();
}
const imgStyle = p => { const c = filterCss(p && p.edit); return c ? ` style="filter:${c}"` : ''; };

/* ── 데이터 ── */
async function loadAll() {
  const [ph, fo, gr, sh, mu] = await Promise.all(['photos', 'folders', 'groups', 'shares', 'music'].map(s => DB.all(s)));
  ph.forEach(p => st.photos.set(p.id, p));
  fo.forEach(f => st.folders.set(f.id, f));
  gr.forEach(g => st.groups.set(g.id, g));
  st.shares = sh.sort((a, b) => b.at - a.at);
  mu.forEach(m => st.music.set(m.id, { id: m.id, name: m.name }));
}
const savePhoto = p => { st.photos.set(p.id, p); return DB.put('photos', p); };
const saveFolder = f => { st.folders.set(f.id, f); return DB.put('folders', f); };
const saveGroup = g => { st.groups.set(g.id, g); return DB.put('groups', g); };

const byDateDesc = (a, b) => (b.takenAt || 0) - (a.takenAt || 0);
const topFolders = band => [...st.folders.values()].filter(f => f.band === band && !f.parentId).sort((a, b) => a.createdAt - b.createdAt);
const childFolders = id => [...st.folders.values()].filter(f => f.parentId === id).sort((a, b) => a.createdAt - b.createdAt);
const photosOfBand = band => [...st.photos.values()].filter(p => band === 'all' || p.band === band).sort(byDateDesc);
function photosIn(fid, deep = true) {
  const ids = new Set([fid]);
  if (deep) childFolders(fid).forEach(c => ids.add(c.id));
  return [...st.photos.values()].filter(p => p.folderIds.some(x => ids.has(x))).sort(byDateDesc);
}
function folderCover(f) {
  const list = photosIn(f.id);
  if (f.coverPhotoId && list.some(p => p.id === f.coverPhotoId)) return f.coverPhotoId;
  return list[0] ? list[0].id : null;
}
function folderPathText(fid) {
  const f = st.folders.get(fid); if (!f) return '';
  const top = f.parentId ? st.folders.get(f.parentId) : null;
  return `${bandLabel(f.band)} › ${top ? esc(top.name) + ' › ' : ''}${esc(f.name)}`;
}
function ensureFolder(band, name, parentId = null, auto = false) {
  const n = name.trim();
  let f = [...st.folders.values()].find(x => x.band === band && (x.parentId || null) === (parentId || null) && x.name === n);
  if (!f) { f = { id: uid(), band, name: n, parentId: parentId || null, coverPhotoId: null, musicId: null, createdAt: Date.now(), auto }; saveFolder(f); }
  return f;
}
/* 나이대가 바뀐 사진은 같은 이름의 폴더로 옮겨 연결 */
function rebandPhoto(p, nb) {
  if (p.band === nb) return;
  p.folderIds = p.folderIds.map(fid => {
    const f = st.folders.get(fid); if (!f) return null;
    if (f.parentId) { const top = st.folders.get(f.parentId); const nt = ensureFolder(nb, top ? top.name : '기타'); return ensureFolder(nb, f.name, nt.id).id; }
    return ensureFolder(nb, f.name).id;
  }).filter(Boolean);
  p.band = nb;
  ensureBand(nb);
}
async function deletePhoto(id) {
  st.photos.delete(id);
  [st.thumbURL, st.fullURL].forEach(m => { if (m.has(id)) { URL.revokeObjectURL(m.get(id)); m.delete(id); } });
  await DB.del('photos', id); await DB.del('blobs', id);
}
async function deleteFolder(id) {
  const ids = [id, ...childFolders(id).map(c => c.id)];
  for (const p of st.photos.values()) {
    if (p.folderIds.some(x => ids.includes(x))) { p.folderIds = p.folderIds.filter(x => !ids.includes(x)); await savePhoto(p); }
  }
  for (const x of ids) { st.folders.delete(x); await DB.del('folders', x); }
}
function shareInfo(pid) {
  const out = { pub: [], shr: [] };
  st.shares.forEach(s => {
    if (s.incoming || !s.photoIds.includes(pid)) return;
    const names = s.groupIds.map(g => st.groups.get(g)).filter(Boolean).map(g => g.name);
    (s.type === 'public' ? out.pub : out.shr).push(...names);
  });
  out.pub = [...new Set(out.pub)]; out.shr = [...new Set(out.shr)];
  return out;
}

/* ── 사진 그림 불러오기 (화면에 보일 때만) ── */
async function thumbURL(id) {
  if (st.thumbURL.has(id)) return st.thumbURL.get(id);
  const r = await DB.get('blobs', id); if (!r) return '';
  const u = URL.createObjectURL(r.thumb); st.thumbURL.set(id, u); return u;
}
async function fullURL(id) {
  if (st.fullURL.has(id)) return st.fullURL.get(id);
  const r = await DB.get('blobs', id); if (!r) return '';
  const u = URL.createObjectURL(r.full); st.fullURL.set(id, u);
  if (st.fullURL.size > 30) { const [k, v] = st.fullURL.entries().next().value; URL.revokeObjectURL(v); st.fullURL.delete(k); }
  return u;
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const im = e.target; io.unobserve(im);
  if (!im.dataset.full) { thumbURL(im.dataset.th).then(u => { if (u) im.src = u; }); return; }
  /* 큰 그림: 작은 그림을 먼저 보여 주고, 선명한 그림이 준비되면 바꿉니다 */
  let sharp = false;
  thumbURL(im.dataset.full).then(u => { if (u && !sharp) im.src = u; });
  fullURL(im.dataset.full).then(u => { if (u) { sharp = true; im.src = u; } });
}), { rootMargin: '400px' });
/* 원본(없으면 화면용) 그림 주소 — 크게 보기용, 다 보면 해제 */
async function origURL(id) {
  const r = await DB.get('blobs', id); if (!r) return null;
  const b = r.orig || r.hi || r.full;
  return { url: URL.createObjectURL(b), kind: r.orig ? 'orig' : r.hi ? 'hi' : 'old' };
}
/* 이름 가나다순: 한글 → 영어 → 그 밖의 순서 */
const nameRank = s => /^[가-힣ㄱ-ㅎ]/.test(s) ? 0 : /^[A-Za-z]/.test(s) ? 1 : 2;
const byName = (a, b) => nameRank(a.name || '') - nameRank(b.name || '') || (a.name || '').localeCompare(b.name || '', 'ko');
/* 홈 화면 앱으로 열려 있는지 */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/* 유튜브 키: 내가 설정에 넣은 키 → 없으면 앱에 들어 있는 키 */
const ytKey = () => S.get().ytKey || (window.APP_CONFIG && window.APP_CONFIG.ytKey) || '';
const hydrate = root => root.querySelectorAll('img[data-th]:not([src]),img[data-full]:not([src])').forEach(im => io.observe(im));
const ph = (pid, extra = '') => pid ? `<span class="pic"${extra}><img data-th="${pid}" alt=""${imgStyle(st.photos.get(pid))}></span>` : `<span class="pic empty"${extra}></span>`;

/* ── 배경음악 ── */
const audio = new Audio(); audio.loop = true;
let audioId = null, audioURL = null;
async function playMusic(mid) {
  if (audioId === mid && !audio.paused) { audio.pause(); refreshWave(); return; }
  if (audioId !== mid) {
    const r = await DB.get('music', mid); if (!r) return toast('음악 파일을 찾을 수 없어요');
    if (audioURL) URL.revokeObjectURL(audioURL);
    audioURL = URL.createObjectURL(r.blob); audio.src = audioURL; audioId = mid;
  }
  try { await audio.play(); } catch (e) { toast('재생 버튼을 한 번 더 눌러 주세요'); }
  refreshWave();
}
function stopMusic() { audio.pause(); refreshWave(); }
function refreshWave() {
  document.querySelectorAll('[data-wave]').forEach(w => {
    const on = w.dataset.wave === audioId && !audio.paused;
    w.classList.toggle('on', on);
    const b = w.closest('.bgm')?.querySelector('.pl');
    if (b) b.innerHTML = on ? icoPlain('pause', 's', 'ph-fill') : icoPlain('play', 's', 'ph-fill');
  });
}
async function addMusicFile(file) {
  const m = { id: uid(), name: file.name.replace(/\.[^.]+$/, ''), blob: file };
  await DB.put('music', m); st.music.set(m.id, { id: m.id, name: m.name });
  return m.id;
}
const bgmBar = (mid, changeAct, ctxId) => {
  const m = mid && st.music.get(mid);
  if (!m) return `<label class="bgm" style="cursor:pointer">${icon('music-notes')}<span class="nm">배경음악 넣기 · 휴대폰 음악 파일</span>${icon('plus', 's')}
    <input type="file" accept="audio/*" hidden data-music="${changeAct}" data-id="${ctxId}"></label>`;
  return `<div class="bgm"><button class="pl plain" type="button" data-act="music" data-id="${m.id}" aria-label="재생/정지">${icoPlain('play', 's', 'ph-fill')}</button>
    <span class="wave" data-wave="${m.id}"><i></i><i></i><i></i><i></i><i></i></span><span class="nm">${esc(m.name)}</span>
    <label class="chip" style="height:30px;font-size:12.5px;cursor:pointer">바꾸기<input type="file" accept="audio/*" hidden data-music="${changeAct}" data-id="${ctxId}"></label></div>`;
};

/* ── 반짝임 색상 (골드 · 실버 · 컬러) ── */
const THEME_KEYS = ['gold', 'gold2', 'g', 'gl', 'gd', 'metal', 'metalText', 'metalBtn', 'btnInk', 'btnTs'];
const SILVER = {
  gold: '#c3c9d4', gold2: '#eef1f6', g: '196 204 218', gl: '236 240 247', gd: '60 66 80',
  metal: 'linear-gradient(135deg,#4d5462 0%,#f2f4f8 18%,#8f97a6 38%,#ffffff 52%,#6f7787 70%,#d7dce5 86%,#535a68 100%)',
  metalText: 'linear-gradient(180deg,#ffffff 0%,#e3e7ee 42%,#a3abb9 68%,#eef1f6 100%)',
  metalBtn: 'linear-gradient(180deg,#ffffff 0%,#e2e6ec 30%,#a9b0bd 62%,#7f8796 80%,#d4d9e1 100%)',
  btnInk: '#1c2230', btnTs: '0 1px 0 rgba(255,255,255,.7)'
};
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  return [Math.round(h), Math.round(s * 100)];
}
function hslRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `${f(0)} ${f(8)} ${f(4)}`;
}
function paletteFrom(hex) {
  const [h, s0] = hexToHsl(hex), s = Math.min(s0, 90);
  const c = (sf, l) => `hsl(${h} ${Math.round(s * sf)}% ${l}%)`;
  return {
    gold: c(.75, 68), gold2: c(.85, 85), g: hslRgb(h, s * .75, 68), gl: hslRgb(h, s * .85, 86), gd: hslRgb(h, s * .6, 20),
    metal: `linear-gradient(135deg,${c(.5, 24)} 0%,${c(.85, 88)} 18%,${c(.6, 50)} 38%,${c(.9, 95)} 52%,${c(.55, 40)} 70%,${c(.75, 74)} 86%,${c(.5, 28)} 100%)`,
    metalText: `linear-gradient(180deg,${c(.9, 95)} 0%,${c(.8, 80)} 42%,${c(.6, 58)} 68%,${c(.85, 86)} 100%)`,
    metalBtn: `linear-gradient(180deg,${c(.9, 93)} 0%,${c(.8, 76)} 30%,${c(.6, 56)} 62%,${c(.55, 42)} 80%,${c(.75, 68)} 100%)`,
    btnInk: c(.6, 13), btnTs: '0 1px 0 rgba(255,255,255,.55)'
  };
}
function applyTheme() {
  const t = S.get().theme || { t: 'gold' }, root = document.documentElement.style;
  const pal = t.t === 'silver' ? SILVER : t.t === 'color' ? paletteFrom(t.c || '#e7a6a0') : null;
  THEME_KEYS.forEach(k => pal ? root.setProperty('--' + k, pal[k]) : root.removeProperty('--' + k));
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = '#0a1330';
}

/* ── 알림·대화상자 ── */
let toastTimer;
function toast(msg, ms = 2600) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), ms);
}
function sheet(html, opt = {}) {
  const sc = document.createElement('div'); sc.className = 'scrim' + (opt.center ? ' mid' : '');
  sc.innerHTML = `<div class="sheet${opt.center ? ' center' : ''}" role="dialog" aria-modal="true">${opt.center ? '' : '<div class="grab"></div>'}${html}</div>`;
  document.body.appendChild(sc);
  let done;
  const closed = new Promise(r => { done = r; });
  const close = v => { sc.remove(); document.removeEventListener('keydown', onKey); done(v); };
  const onKey = e => { if (e.key === 'Escape') close(null); };
  document.addEventListener('keydown', onKey);
  sc.addEventListener('click', e => { if (e.target === sc) close(null); });
  hydrate(sc);
  return { el: sc.firstElementChild, close, closed };
}
function confirmBox(title, desc, ok = '확인', danger = false) {
  const s = sheet(`<h2>${esc(title)}</h2>${desc ? `<p class="d">${esc(desc)}</p>` : ''}
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">취소</button><button class="btn ${danger ? 'warn' : 'gold'}" type="button" data-x="1">${esc(ok)}</button></div>`, { center: true });
  s.el.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) s.close(b.dataset.x === '1'); });
  return s.closed.then(v => !!v);
}
function promptBox(title, label, value = '', ph2 = '', type = 'text') {
  const s = sheet(`<h2>${esc(title)}</h2><form><p class="d" style="margin-bottom:8px">${esc(label)}</p>
    <div class="field" style="margin-bottom:14px"><input type="${type}" value="${esc(value)}" placeholder="${esc(ph2)}" maxlength="40" aria-label="${esc(label)}"></div>
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">취소</button><button class="btn gold" type="submit">확인</button></div></form>`, { center: true });
  const inp = s.el.querySelector('input'); setTimeout(() => inp.focus(), 50);
  s.el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const v = inp.value.trim(); if (v) s.close(v); });
  s.el.querySelector('[data-x]').addEventListener('click', () => s.close(null));
  return s.closed;
}
/* 메뉴: items = [{k, icon, label, em, warn, off}] */
function actionMenu(headHtml, items, cols = 4) {
  const s = sheet(`${headHtml}<div class="acts" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${items.map(it =>
    `<button class="act${it.warn ? ' warn' : ''}" type="button" data-k="${it.k}"${it.off ? ' disabled' : ''}>${icon(it.icon)}${esc(it.label)}${it.em ? `<em>${esc(it.em)}</em>` : ''}</button>`).join('')}</div>
    <div style="margin-top:12px"><button class="btn full" type="button" data-k="">닫기</button></div>`);
  s.el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) s.close(b.dataset.k || null); });
  return s.closed;
}
function listPick(title, desc, options) {
  const s = sheet(`<h2>${esc(title)}</h2>${desc ? `<p class="d">${esc(desc)}</p>` : ''}<div class="list">${options.map(o =>
    `<button class="li" type="button" data-k="${esc(o.k)}">${o.icon ? icon(o.icon) : ''}<span class="f">${esc(o.label)}${o.small ? `<small>${esc(o.small)}</small>` : ''}</span></button>`).join('')}</div>
    <button class="btn full" type="button" data-k="">취소</button>`);
  s.el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) s.close(b.dataset.k || null); });
  return s.closed;
}

/* 폴더 고르기 (같은 나이대 안에서, 2단계) */
function folderPicker(band, title, exclude = []) {
  const draw = () => {
    const tops = topFolders(band);
    const rows = tops.map(t => [t, ...childFolders(t.id)]).flat().filter(f => !exclude.includes(f.id));
    return `<h2>${esc(title)}</h2><p class="d">${bandKo(band)} 폴더 · 사진은 1장 그대로, 폴더 연결만 바뀌어요</p>
      <div class="list">${rows.length ? rows.map(f => `<button class="li${f.parentId ? ' child' : ''}" type="button" data-f="${f.id}">${icon(f.parentId ? 'folder-simple' : 'folder')}<span class="f">${esc(f.name)}<small>${photosIn(f.id).length}장</small></span></button>`).join('')
        : '<p class="note" style="margin:0">아직 폴더가 없어요. 아래에서 새로 만드세요.</p>'}</div>
      <div class="btns" style="padding:0"><button class="btn" type="button" data-new="top">${icon('folder-plus')}새 폴더</button>
      ${tops.length ? `<button class="btn" type="button" data-new="sub">${icon('folder-simple-plus')}하위 폴더</button>` : '<button class="btn" type="button" data-f="">취소</button>'}</div>`;
  };
  const s = sheet(draw());
  s.el.addEventListener('click', async e => {
    const f = e.target.closest('[data-f]'); if (f) return s.close(f.dataset.f || null);
    const n = e.target.closest('[data-new]'); if (!n) return;
    if (n.dataset.new === 'top') {
      const name = await promptBox('새 폴더', `${bandKo(band)}에 만들 폴더 이름`, '', '예: 여행, 술모임, 기타모임_공연');
      if (name) s.close(ensureFolder(band, name).id);
    } else {
      const parent = await listPick('어느 폴더 안에 만들까요?', '', topFolders(band).map(t => ({ k: t.id, label: t.name, icon: 'folder' })));
      if (!parent) return;
      const name = await promptBox('하위 폴더', `‘${st.folders.get(parent).name}’ 안에 만들 폴더 이름`, '', '예: 해운대, 제주도');
      if (name) s.close(ensureFolder(band, name, parent).id);
    }
  });
  return s.closed;
}

/* 공개·공유 대상 고르기: 앱 친구(공개할 때, 실제로 보여요) + 연락처 친구·모임(시험 기능)
   돌려주는 값: { uids: [{uid,name}], gids: [...] } 또는 취소하면 null */
function targetPicker(type, opt = {}) {
  const gs = [...st.groups.values()];
  const cloudOk = type === 'public' && typeof cloudOn === 'function' && cloudOn();
  const me = cloudOk && typeof signedIn === 'function' && signedIn();
  const fr = me ? CS().following : [];
  if (!gs.length && !fr.length && !cloudOk) {
    return confirmBox('먼저 모임이나 친구를 만들어 주세요', '커뮤니티에서 모임·친구 폴더를 만든 뒤 공개·공유할 수 있어요.', '커뮤니티로').then(ok => { if (ok) go('#community'); return null; });
  }
  const cu = new Set(), cg = new Set(), pre = new Set(opt.already || []);
  const row = (k, id, name, small, on) => `<button class="li${on ? ' on' : ''}" type="button" data-${k}="${esc(id)}"><span class="cb">${icoPlain('check', 's')}</span><span class="f">${esc(name)}<small>${esc(small)}</small></span></button>`;
  const appSec = cloudOk ? `<h3 class="pto">${icoPlain('planet', 's')}앱 친구 <small>고른 사람만 볼 수 있어요</small></h3>
    ${!me ? '<p class="note">로그인하면 앱 친구에게 실제로 공개할 수 있어요.</p>'
      : fr.length ? `<div class="list">${fr.map(f => row('u', f.uid, f.name || '이름 없음', pre.has(f.uid) ? '이미 공개함' : '앱 친구', false)).join('')}</div>`
      : '<p class="note">아직 앱 친구가 없어요. 커뮤니티에서 ‘카톡으로 친구 초대하기’를 해 보세요.</p>'}` : '';
  const grpSec = gs.length ? `${cloudOk ? `<h3 class="pto">${icoPlain('address-book', 's')}연락처 친구·모임 <small>시험 기능 · 실제 전달 없음</small></h3>` : ''}
    <div class="list">${gs.map(g => row('g', g.id, g.name, g.kind === 'person' ? '연락처 친구' : '모임 · ' + g.members.length + '명', false)).join('')}</div>` : '';
  const s = sheet(`<h2>${type === 'public' ? '누구에게 공개할까요?' : '누구에게 공유할까요?'}</h2>
    <p class="d">${type === 'public' ? '공개: 고른 사람만 보고, 가져갈 수는 없어요.' : '공유: 고른 사람이 원하는 사진을 골라 가져갈 수 있어요.'}${cloudOk ? '' : ' <span class="tag fake">시험 기능 · 실제 전달 없음</span>'}</p>
    ${appSec}${grpSec}
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">취소</button><button class="btn gold" type="button" data-x="1">${type === 'public' ? '공개하기' : '공유하기'}</button></div>`);
  s.el.addEventListener('click', e => {
    const u = e.target.closest('[data-u]'), g = e.target.closest('[data-g]'), x = e.target.closest('[data-x]');
    if (u) { const k = u.dataset.u; cu.has(k) ? cu.delete(k) : cu.add(k); u.classList.toggle('on', cu.has(k)); }
    if (g) { const k = g.dataset.g; cg.has(k) ? cg.delete(k) : cg.add(k); g.classList.toggle('on', cg.has(k)); }
    if (x) {
      if (x.dataset.x === '1' && !cu.size && !cg.size) return toast('보여 줄 사람을 한 명 이상 골라 주세요');
      s.close(x.dataset.x === '1' ? { uids: fr.filter(f => cu.has(f.uid)).map(f => ({ uid: f.uid, name: f.name || '' })), gids: [...cg] } : null);
    }
  });
  return s.closed;
}
