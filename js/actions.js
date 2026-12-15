/* 화면 이동, 버튼 동작, 가져오기, 유튜브, 시작 */

/* ── 화면 이동 (주소 #뒤의 이름으로) ── */
const scrollMem = new Map();
let curHash = '';
function render() {
  const s = S.get();
  if (curHash) scrollMem.set(curHash, window.scrollY);
  const h = location.hash || '#home';
  const sameView = h === curHash;
  curHash = h;
  const [r, a, b] = h.slice(1).split('/');
  if (!sameView) { if (st.selKey && st.selKey !== h) { st.sel = null; st.selKey = ''; } }
  if (!['f', 'photo', 'edit'].includes(r)) stopMusic();
  if (r !== 'edit') st.edit = null;
  let html;
  if (!s.birthY) html = vOnboard();
  else switch (r) {
    case 'home': html = vHome(homeBand()); break;
    case 'band': html = vBandAll(a === 'all' ? 'all' : +a); break;
    case 'f': html = vFolder(a); break;
    case 'all': html = vAll(); break;
    case 'allf': html = vAllFolder(decodeURIComponent(a || '')); break;
    case 'search': html = vSearch(decodeURIComponent(a || '')); break;
    case 'import': html = vImport(); break;
    case 'photo': html = vPhoto(a, b); break;
    case 'edit': html = vEdit(a); break;
    case 'community': html = vCommunity(); if (st.comTab === 'media' && ytKey() && !st.yt[st.ytTab]) loadYT(st.ytTab); break;
    case 'map': html = vMap(); break;
    case 'geo': html = vGeo(); break;
    case 'me': {
      const vb = visibleBands();
      let band = a !== undefined && a !== '' ? +a : (vb.includes(curBand()) ? curBand() : vb[vb.length - 1]);
      if (band === undefined || isNaN(band)) band = curBand();
      st.homeCat = b ? decodeURIComponent(b) : '';
      html = vMe(band); break;
    }
    case 'pub': html = vPub(a); break;
    case 'album': html = vAlbum(a); break;
    case 'profile': html = vProfile(); break;
    case 'u': html = vUser(a); break;
    case 'chat': html = vChat(a); break;
    case 'group': {
      const g = st.groups.get(a);
      if (g && g.unseen) { g.unseen = 0; saveGroup(g); }
      html = vGroup(a); break;
    }
    case 'settings': html = vSettings(); break;
    default: html = vHome(homeBand());
  }
  app.innerHTML = html;
  hydrate(app);
  refreshWave();
  afterRender(r, a);
  window.scrollTo(0, sameView ? (scrollMem.get(h) || window.scrollY) : (scrollMem.get(h) || 0));
}
function afterRender(r, a) {
  armWatcher();
  socialAfter(r, a);
  if (r === 'settings') { showUsage(); showVersion(); }
  if (!S.get().birthY) previewBands();
}
/* 설정 › 만든 재료: 지금 쓰는 앱 판 (앱 파일 보관함 이름에서) */
async function showVersion() {
  try { const k = (await caches.keys()).find(x => /^chueok-v\d+$/.test(x)); const el = app.querySelector('[data-ver]'); if (k && el) el.textContent = '(' + k.replace('chueok-', '') + ')'; } catch (e) {}
}
/* 저장 공간: 사진(원본·화면용·목록용)과 앱 파일·AI 모델을 나눠 보여 줍니다 */
async function showUsage() {
  const mb = b => b >= 1073741824 ? (b / 1073741824).toFixed(1) + 'GB' : b >= 1048576 ? Math.round(b / 1048576) + 'MB' : Math.max(0.1, b / 1048576).toFixed(1) + 'MB';
  let photo = 0, orig = 0, nOrig = 0;
  try { (await DB.all('blobs')).forEach(b => { const o = b.orig?.size || 0; if (o) nOrig++; orig += o; photo += o + (b.hi?.size || 0) + (b.full?.size || 0) + (b.thumb?.size || 0); }); } catch (e) {}
  const a = app.querySelector('[data-usage]');
  if (a) a.textContent = `${st.photos.size}장 · 약 ${mb(photo)}${orig ? ` (그중 원본 ${nOrig}장 ${mb(orig)})` : ''}`;
  let cache = 0;
  try {
    const e = await navigator.storage.estimate();
    if (e.usageDetails && e.usageDetails.caches != null) cache = e.usageDetails.caches;
    else for (const k of await caches.keys()) for (const req of await (await caches.open(k)).keys()) { const res = await caches.match(req); if (res) cache += (await res.clone().blob()).size; }
  } catch (e) {}
  const b = app.querySelector('[data-usage-app]');
  if (b) b.textContent = `약 ${mb(cache)} · 화면 파일, 글꼴, 사진 분류 AI(처음 한 번 받아 둠)`;
}
window.addEventListener('hashchange', e => { tagIdx(); st.cameFromApp = true; st.prevHash = (e.oldURL.split('#')[1] || 'home'); render(); });
/* ── 뒤로가기 지킴이 ──
   홈 · 아카이빙 맵 · 커뮤니티 · 내 보관소 첫 화면에서는 뒤로가기를 눌러도 그 화면에 머물러요.
   다른 메뉴로는 아래 아이콘으로만 옮겨 가요. 홈에서 뒤로가기를 누르면 '앱을 닫을까요?'를 물어요.
   방법: 같은 주소의 '지킴이' 기록을 여러 개(GUARD_N) 쌓아 두고, 뒤로가기는 그걸 하나씩 꺼내요.
   주의: 휴대폰 크롬은 사람이 화면을 누르지 않은 때 쌓은 기록을 뒤로가기에서 건너뛰고,
   그때 보고 있던 화면까지 건너뛰어요. 그래서 지킴이는 '화면을 누른 직후'에만 채워요 (뒤로가기 처리 중에는 절대 안 쌓아요). */
const GUARD_N = 6;
const tabRoot = h => !h || /^#(home|map|community|me)(\/[^/]*)?$/.test(h);
const homeRoot = h => !h || /^#home(\/[^/]*)?$/.test(h);
/* 기록마다 순번(idx)을 달아 둬요: 앱을 닫을 때 맨 처음 기록으로 되감기 위해 */
function tagIdx() {
  const s = history.state || {};
  if (s.idx == null) history.replaceState({ ...s, idx: (st.navIdx == null ? -1 : st.navIdx) + 1 }, '', location.href);
  st.navIdx = history.state.idx;
}
tagIdx();
function topUpGuard() {
  if (st.exiting || !tabRoot(location.hash)) return;
  tagIdx();
  const s = history.state || {};
  if (s.viewer) return;
  let g = s.guard || 0, idx = s.idx || 0;
  if (st.cw) { try { st.cw.destroy(); } catch (e) {} st.cw = null; }
  while (g < GUARD_N) { g++; idx++; history.pushState({ guard: g, idx }, '', location.href); }
  st.navIdx = idx;
}
/* 아직 화면을 한 번도 안 눌러 지킴이가 없을 때: 안드로이드 크롬의 '닫기 감시(CloseWatcher)'로 뒤로가기를 한 번 받아요 */
function armWatcher() {
  if (!('CloseWatcher' in window) || st.cw || st.exiting || !tabRoot(location.hash) || (history.state && history.state.guard)) return;
  try {
    st.cw = new CloseWatcher();
    st.cw.onclose = () => { st.cw = null; if (homeRoot(location.hash)) askExit(); else armWatcher(); };
  } catch (e) { st.cw = null; }
}
let gTopT = null;
const afterTap = () => { if (st.exiting) st.exiting = false; clearTimeout(gTopT); gTopT = setTimeout(topUpGuard, 0); };
document.addEventListener('click', afterTap, true);
document.addEventListener('keydown', afterTap, true);
st.lastHash = location.hash;
window.addEventListener('popstate', () => {
  const was = st.lastHash; st.lastHash = location.hash;
  if (history.state && history.state.idx != null) st.navIdx = history.state.idx;
  if (st.exiting) return;
  if (!(history.state && history.state.guard)) armWatcher();
  /* 홈에 있다가 뒤로가기를 눌렀을 때만 (다른 화면에서 홈으로 돌아온 것은 제외) */
  if (homeRoot(location.hash) && homeRoot(was) && was === location.hash) askExit();
});
window.addEventListener('hashchange', () => { st.lastHash = location.hash; });
let exitSheet = null;
async function askExit() {
  if (exitSheet) { exitSheet.close(false); return; }   /* 물어보는 중에 또 누르면: 창만 닫기 */
  document.querySelectorAll('.scrim').forEach(x => x.remove());
  exitSheet = sheet(`<h2>은하수를 닫을까요?</h2><p class="d">닫아도 사진과 기록은 이 휴대폰에 그대로 있어요.</p>
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">계속 보기</button><button class="btn gold" type="button" data-x="1">앱 닫기</button></div>`, { center: true });
  exitSheet.el.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) exitSheet.close(x.dataset.x === '1'); });
  const yes = await exitSheet.closed; exitSheet = null;
  if (!yes) return;
  /* 닫기: 지킴이를 멈추고 맨 처음 기록으로 되감은 뒤 창 닫기를 시도해요.
     휴대폰이 스스로 닫기를 막으면, 뒤로가기를 한 번 더 누르면 닫혀요 */
  st.exiting = true;
  if (st.cw) { try { st.cw.destroy(); } catch (e) {} st.cw = null; }
  const n = (history.state && history.state.idx) || 0;
  if (n > 0) history.go(-n);
  setTimeout(() => { window.close(); setTimeout(() => toast('뒤로가기를 한 번 더 누르면 앱이 닫혀요', 4000), 300); }, 350);
}

/* ── 꾹 누르기 ── */
let lpTimer = null, lpStart = null, lpFired = false;
app.addEventListener('pointerdown', e => {
  lpFired = false;
  const el = e.target.closest('[data-lp]'); if (!el || e.button > 0) return;
  lpStart = [e.clientX, e.clientY];
  clearTimeout(lpTimer);
  lpTimer = setTimeout(() => { lpFired = true; navigator.vibrate?.(15); longPress(el.dataset.lp); }, 520);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => app.addEventListener(t, () => clearTimeout(lpTimer)));
app.addEventListener('pointermove', e => { if (lpStart && Math.hypot(e.clientX - lpStart[0], e.clientY - lpStart[1]) > 10) clearTimeout(lpTimer); });
app.addEventListener('contextmenu', e => { const el = e.target.closest('[data-lp]'); if (!el) return; e.preventDefault(); clearTimeout(lpTimer); lpFired = true; longPress(el.dataset.lp); });
function longPress(spec) {
  const [kind, id, ctx] = spec.split(':');
  if (kind === 'photo') photoMenu(id, ctx);
  if (kind === 'folder') folderMenu(id);
  if (kind === 'band') bandMenu(+id);
  if (kind === 'group') groupMenu(id);
  if (kind === 'cat') ACT.catEdit({ dataset: { band: id, c: decodeURIComponent(ctx || '') } });
}

/* ── 누르기 ── */
app.addEventListener('click', e => {
  if (lpFired) { lpFired = false; e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el, e); }
}, true);
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault(); const fn = FORM[f.dataset.form]; if (fn) fn(f);
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('[data-pick=photos]')) return pickPhotos(t.files);
  if (t.matches('[data-orig]')) { const f = t.files[0]; t.value = ''; if (f) addOriginal(t.dataset.orig, f); return; }
  if (t.matches('[data-music]')) {
    const file = t.files[0]; if (!file) return;
    const mid = await addMusicFile(file);
    if (t.dataset.music === 'folder') { const f = st.folders.get(t.dataset.id); f.musicId = mid; await saveFolder(f); }
    if (t.dataset.music === 'photo') { const p = st.photos.get(t.dataset.id); p.musicId = mid; await savePhoto(p); }
    if (t.dataset.music === 'edit') st.edit.musicId = mid;
    render(); toast('배경음악을 넣었어요. ▶ 를 누르면 재생돼요');
  }
  if (t.matches('[data-field]')) {
    const p = st.photos.get(location.hash.split('/')[1]); if (!p) return;
    p[t.dataset.field] = t.value.trim(); p.autoText = false; await savePhoto(p); toast('저장했어요', 1200);
  }
  if (t.matches('[data-set=home]')) { S.set({ home: t.value }); toast(t.value ? `사는 곳: ${t.value}` : '사는 곳을 지웠어요'); }
  if (t.matches('[data-theme-pick]')) { S.set({ theme: { t: 'color', c: t.value } }); applyTheme(); render(); }
  if (t.matches('#obY,#obM')) previewBands();
});
app.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-edit-b]')) {
    st.edit.b = +t.value; app.querySelector('[data-edit-bv]').textContent = t.value;
    const im = app.querySelector('[data-preview]'); if (im) im.style.filter = filterCss(st.edit);
  }
  if (t.matches('[data-theme-pick]')) { S.set({ theme: { t: 'color', c: t.value } }); applyTheme(); }
  if (t.closest('[data-form=gsearch]')) { st.gq = t.value; clearTimeout(st.gqT); st.gqT = setTimeout(() => { const pos = t.selectionStart; render(); const i = app.querySelector('[data-form=gsearch] input'); i.focus(); i.setSelectionRange(pos, pos); }, 250); }
});

const FORM = {
  search: f => { const q = f.q.value.trim(); if (q) go('#search/' + encodeURIComponent(q)); },
  gsearch: () => {},
  onboard: f => {
    const y = +f.y.value, m = +f.m.value; if (!y || !m) return toast('태어난 해와 달을 골라 주세요');
    S.set({ birthY: y, birthM: m, home: f.h.value, hidden: [] });
    const cb = curBand(); S.set({ bands: Array.from({ length: cb / 10 + 1 }, (_, i) => i * 10) });
    go('#home/' + cb);
  },
  birth: async f => {
    const y = +f.y.value, m = +f.m.value, s = S.get();
    if (y === s.birthY && m === s.birthM) return toast('바뀐 내용이 없어요');
    if (!await confirmBox('생년월을 바꿀까요?', '모든 사진의 나이대를 다시 계산해요. 나이대가 바뀐 사진은 같은 이름의 폴더로 옮겨져요.', '바꾸기')) return;
    S.set({ birthY: y, birthM: m });
    const cb = curBand(); for (let b = 0; b <= cb; b += 10) ensureBand(b);
    let moved = 0;
    for (const p of st.photos.values()) { const nb = bandOf(p.takenAt || p.createdAt); if (nb !== p.band) { rebandPhoto(p, nb); await savePhoto(p); moved++; } }
    toast(`바꿨어요. 나이대가 바뀐 사진 ${moved}장`); render();
  },
  yt: f => { S.set({ ytKey: f.k.value.trim() }); st.yt = {}; toast(f.k.value.trim() ? '저장했어요. 커뮤니티에서 영상을 볼 수 있어요' : '키를 지웠어요'); }
};

function previewBands() {
  const y = +(document.getElementById('obY')?.value), m = +(document.getElementById('obM')?.value);
  const box = app.querySelector('[data-prev]'), t = app.querySelector('[data-prev-t]'); if (!box) return;
  if (!y || !m) { box.innerHTML = ''; return; }
  const n = new Date(), age = n.getFullYear() - y - ((n.getMonth() + 1) < m ? 1 : 0), cb = Math.max(0, Math.floor(age / 10) * 10);
  box.innerHTML = Array.from({ length: cb / 10 + 1 }, (_, i) => `<span class="age${i * 10 === cb ? ' on' : ''}">${bandLabel(i * 10)}</span>`).join('');
  t.textContent = `만들어질 나이대 버튼 (지금 ${age}살 · ${bandKo(cb)})`;
}

/* ── 버튼 동작 모음 ── */
const ACT = {
  go: el => go(el.dataset.to),
  back: el => back(el.dataset.to),
  soon: el => toast(el.dataset.msg || '준비 중이에요'),
  newFolder: async el => {
    const b = +el.dataset.band;
    const name = await promptBox('새 폴더', `${bandKo(b)}에 만들 폴더 이름`, '', '예: 여행, 술모임, 기타모임_공연'); if (!name) return;
    const f = ensureFolder(b, name); toast(`‘${f.name}’ 폴더를 만들었어요`); render();
  },
  newSub: async el => {
    const top = st.folders.get(el.dataset.id);
    const name = await promptBox('하위 폴더', `‘${top.name}’ 안에 만들 폴더 이름`, '', '예: 해운대, 제주도'); if (!name) return;
    const f = ensureFolder(top.band, name, top.id); go('#f/' + f.id);
  },
  addBand: async () => {
    const s = S.get(), next = Math.max(...s.bands, -10) + 10;
    if (next > 120) return toast('더 만들 수 있는 나이대가 없어요');
    const hiddenOnes = s.hidden.filter(b => s.bands.includes(b));
    if (next > curBand()) {
      const ok = await confirmBox(`${bandLabel(next)} 버튼을 만들까요?`, `아직 ${bandKo(next)}가 아니에요. 미리 만들어 두면 그 나이가 됐을 때 찍은 사진이 여기로 들어와요.${hiddenOnes.length ? ` (숨긴 나이대 ${hiddenOnes.map(bandLabel).join(', ')}는 설정에서 다시 보이게 할 수 있어요)` : ''}`, '만들기');
      if (!ok) return;
    }
    ensureBand(next); toast(`${bandLabel(next)} 버튼을 만들었어요`); go((location.hash.startsWith('#home') ? '#home/' : '#me/') + next);
  },
  voice: el => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast('이 브라우저는 음성 검색을 지원하지 않아요 (크롬을 써 주세요)');
    const r = new SR(); r.lang = 'ko-KR'; r.interimResults = false; r.maxAlternatives = 1;
    el.classList.add('rec'); toast('말씀하세요… 예: “제주도 여행”', 4000);
    r.onresult = ev => { const q = ev.results[0][0].transcript.replace(/[.?!]$/, ''); go('#search/' + encodeURIComponent(q)); };
    r.onerror = ev => toast(ev.error === 'not-allowed' ? '마이크 사용을 허용해 주세요' : '잘 듣지 못했어요. 다시 눌러 주세요');
    r.onend = () => el.classList.remove('rec');
    try { r.start(); } catch (e) { el.classList.remove('rec'); }
  },
  music: el => playMusic(el.dataset.id),
  folderMenu: el => folderMenu(el.dataset.id),
  photoMenu: el => photoMenu(el.dataset.id, el.dataset.ctx),
  groupMenu: el => groupMenu(el.dataset.id),
  send: el => sendPhotos([el.dataset.id]),
  share: el => sharePhotos([el.dataset.id], el.dataset.type),
  reband: async el => {
    const p = st.photos.get(el.dataset.id);
    const k = await listPick('나이대 바꾸기', '촬영 날짜가 없거나 틀린 사진의 나이대를 직접 정해요.', S.get().bands.map(b => ({ k: String(b), label: `${bandLabel(b)} · ${bandRange(b)}`, icon: b === p.band ? 'check-circle' : 'circle' })));
    if (k === null) return;
    rebandPhoto(p, +k); p.dateSource = p.dateSource === 'file' ? 'manual' : p.dateSource; await savePhoto(p); toast(`${bandKo(+k)}로 옮겼어요`); render();
  },
  recompose: async el => {
    const p = st.photos.get(el.dataset.id);
    const t = AI.compose(p); p.title = t.title; p.content = t.content; p.autoText = true; await savePhoto(p); render(); toast('다시 만들었어요');
  },
  /* All 폴더: 고르기·분류 */
  unOnly: el => { st.onlyUn = el.dataset.v === '1'; st.onlyUnKey = location.hash; render(); },
  selStart: () => { st.sel = new Set(); st.selKey = location.hash; render(); toast('분류할 사진을 눌러 고르세요'); },
  selEnd: () => { st.sel = null; st.selKey = ''; render(); },
  pick: el => { const id = el.dataset.id; st.sel.has(id) ? st.sel.delete(id) : st.sel.add(id); el.classList.toggle('sel'); const h = app.querySelector('.row h2'); if (h) h.textContent = st.sel.size + '장 선택'; },
  selAll: () => { const b = location.hash.split('/')[1]; let l = photosOfBand(b === 'all' ? 'all' : +b); if (st.onlyUn && st.onlyUnKey === location.hash) l = l.filter(p => !p.folderIds.length); if (st.sel.size === l.length) st.sel.clear(); else l.forEach(p => st.sel.add(p.id)); render(); },
  selFolder: async () => {
    if (!st.sel.size) return toast('사진을 먼저 골라 주세요');
    const band = +location.hash.split('/')[1];
    const fid = await folderPicker(band, `${st.sel.size}장을 넣을 폴더`); if (!fid) return;
    for (const id of st.sel) { const p = st.photos.get(id); if (!p.folderIds.includes(fid)) { p.folderIds.push(fid); await savePhoto(p); } }
    toast(`‘${st.folders.get(fid).name}’에 넣었어요`); st.sel = null; st.selKey = ''; render();
  },
  selSend: () => { if (!st.sel.size) return toast('사진을 먼저 골라 주세요'); sendPhotos([...st.sel]); },
  selAuto: async () => {
    if (!st.sel.size) return toast('사진을 먼저 골라 주세요');
    const ids = [...st.sel];
    const s2 = sheet(`<h2>자동 분류 중</h2><p class="d" data-s>AI 준비 중…</p><div class="bar" style="margin:0 0 8px"><i data-b></i></div>`, { center: true });
    const set = (t, pc) => { s2.el.querySelector('[data-s]').textContent = t; if (pc != null) s2.el.querySelector('[data-b]').style.width = pc + '%'; };
    let aiFail = false;
    try { await AI.load(t => set(t)); } catch (e) { aiFail = true; }
    const counts = {};
    for (let i = 0; i < ids.length; i++) {
      set(`사진 분석 중 · ${i + 1} / ${ids.length}`, Math.round(i / ids.length * 100));
      const p = st.photos.get(ids[i]);
      const cv = await canvasFromThumb(p.id); if (!cv) continue;
      const reg = AI.region(p.lat, p.lng);
      const a = await AI.analyze(cv, { region: reg, away: isAway(reg) });
      Object.assign(p, { category: a.category, labelsKo: a.labelsKo, persons: a.persons });
      const fid = assignFolder(p, a);
      if (!p.folderIds.includes(fid)) p.folderIds.push(fid);
      if (!p.title && S.get().autoTxt) { const t = AI.compose(p); p.title = t.title; p.content = t.content; p.autoText = true; }
      await savePhoto(p);
      const name = folderPathText(fid).split(' › ').slice(1).join(' › '); counts[name] = (counts[name] || 0) + 1;
    }
    s2.close();
    st.sel = null; st.selKey = ''; render();
    toast((aiFail ? 'AI 없이 날짜·위치로만 정리했어요. ' : '') + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '), 4000);
  },
  /* 가져오기 */
  impOpt: el => { const k = el.dataset.k; st.imp[k] = !st.imp[k]; S.set({ [k]: st.imp[k] }); render(); },
  impRun: () => runImport(),
  /* 폴더(또는 그 카테고리)에서 '사진 가져오기' → 가져오기 화면, 넣을 폴더가 정해진 채로 */
  importTo: el => {
    const f = st.folders.get(el.dataset.id); if (!f) return;
    if (st.imp && (st.imp.done || st.imp.running === false && !st.imp.files.length)) st.imp = null;
    vImport(); st.imp.targetId = f.id; go('#import');
  },
  impTarget: async () => {
    const fs = [...st.folders.values()].sort((a, b) => a.band - b.band || folderPathText(a.id).localeCompare(folderPathText(b.id), 'ko'));
    const k = await listPick('어느 폴더에 넣을까요?', '고른 폴더에 그대로 들어가요.',
      [{ k: '__auto', label: '자동 분류', small: '사진 내용·장소를 보고 폴더를 골라요', icon: 'magic-wand' }, ...fs.map(f => ({ k: f.id, label: folderPathText(f.id), icon: f.parentId ? 'folder-simple-dashed' : 'folder-simple' })), { k: '__new', label: '새 폴더 만들기', icon: 'folder-simple-plus' }]);
    if (k == null) return;
    if (k === '__auto') st.imp.targetId = '';
    else if (k === '__new') {
      const b = await listPick('어느 나이대에 만들까요?', '', visibleBands().map(x => ({ k: String(x), label: bandLabel(x), small: bandRange(x), icon: 'calendar-blank' }))); if (b == null) return;
      const n = await promptBox('새 폴더', '폴더 이름', '', '예: 동호회'); if (!n) return;
      st.imp.targetId = ensureFolder(+b, n.trim()).id;
    } else st.imp.targetId = k;
    render();
  },
  placePhoto: el => { const p = st.photos.get(el.dataset.id); if (p) placeForPhotos([p], '이 사진'); },
  impReset: () => { (st.imp?.urls || []).forEach(u => URL.revokeObjectURL(u)); st.imp = null; render(); },
  viewer: el => openViewer(el.dataset.id),
  origDrop: el => dropOriginal(el.dataset.id),
  slim: el => slimStorage(el),
  /* 꾸미기 */
  editF: el => { st.edit.f = el.dataset.f; render(); },
  editNoMusic: () => { st.edit.musicId = null; stopMusic(); render(); },
  editSave: async () => {
    const p = st.photos.get(st.edit.id);
    p.edit = st.edit.f === 'none' && st.edit.b === 100 ? null : { f: st.edit.f, b: st.edit.b };
    p.musicId = st.edit.musicId; await savePhoto(p);
    toast('꾸민 모습을 저장했어요 (원본은 그대로)'); go('#photo/' + p.id);
  },
  /* 커뮤니티 */
  newGroup: async el => {
    const kind = (el && el.dataset.kind) || await listPick('무엇을 만들까요?', '', [{ k: 'group', label: '모임', small: '대학동창, 동호회처럼 여러 명', icon: 'users-three' }, { k: 'person', label: '개인', small: '친구 한 명', icon: 'user' }]);
    if (!kind) return;
    let name, members = [];
    if (kind === 'person') {
      const andr = /Android/.test(navigator.userAgent), noPick = !canPickContacts();
      let how = await listPick('친구를 어떻게 넣을까요?', noPick ? `${browserName()}은(는) 휴대폰 주소록 창을 열 수 없어요. 주소록에서 바로 고르려면 크롬으로 여세요.` : '', [
        ...(andr && noPick ? [{ k: 'chrome', label: '크롬으로 열어 주소록에서 고르기', small: '크롬은 삼성 주소록도 바로 열어요', icon: 'google-chrome-logo' }] : []),
        { k: 'book', label: noPick ? '연락처 파일로 불러오기' : '주소록에서 고르기', small: noPick ? '연락처 앱에서 .vcf 파일로 저장한 뒤 골라요' : '이름·번호를 그대로 가져와요', icon: 'address-book' },
        ...(andr ? [{ k: 'share', label: '연락처 앱에서 공유로 보내기', small: '연락처 앱 › 사람 › 공유 › 은하수', icon: 'share-network' }] : []),
        { k: 'type', label: '직접 입력', small: '이름과 전화번호를 적어요', icon: 'pencil-simple' }]);
      clog('고른 방법: ' + how + ' · ' + browserName() + (canPickContacts() ? ' (주소록 창 있음)' : ' (주소록 창 없음)'));
      if (!how) return;
      if (how === 'chrome') return openInChrome();
      if (how === 'share') return shareGuide();
      let list = null;
      if (how === 'book') {
        /* 주소록에서 돌아온 결과는 토스트가 아니라 창으로 꼭 알려 줘요 (그냥 빠져나온 것처럼 보이지 않게) */
        let err = '';
        try { list = await pickContacts(false); } catch (e) { err = e.message || String(e); clog('주소록 오류: ' + err); }
        clog('주소록 결과: ' + (list ? list.length + '명' : '없음') + (list && list[0] ? ` (이름 ${list[0].name ? '있음' : '없음'}, 번호 ${list[0].tel ? '있음' : '없음'})` : ''));
        if (!list || !list.length) {
          const k = await listPick(err ? '주소록을 열지 못했어요' : '주소록에서 받은 연락처가 없어요',
            `${err ? '오류: ' + err + ' · ' : ''}${browserName()} · ${canPickContacts() ? '주소록 창 지원' : '주소록 창 미지원'}. 직접 입력하면 바로 넣을 수 있어요.`,
            [{ k: 'type', label: '직접 입력하기', small: '이름과 전화번호', icon: 'pencil-simple' }, ...(/Android/.test(navigator.userAgent) && !canPickContacts() ? [{ k: 'chrome', label: '크롬으로 열기', small: '크롬은 주소록에서 바로 골라요', icon: 'google-chrome-logo' }] : []), { k: 'retry', label: '다시 하기', icon: 'address-book' }]);
          if (k === 'chrome') return openInChrome();
          if (k === 'retry') return ACT.newGroup({ dataset: { kind: 'person' } });
          if (k !== 'type') return;
          how = 'type';
        }
      }
      if (how === 'book') {
        let c = list[0];
        if (list.length > 1) {
          const k = await listPick('누구를 넣을까요?', '', list.slice(0, 50).map((x, i) => ({ k: String(i), label: x.name, small: x.tel, icon: 'user' }))); if (k == null) return;
          c = list[+k];
        }
        /* 이미 넣은 사람이면 그 화면으로 */
        const dup = [...st.groups.values()].find(g => g.kind === 'person' && g.members[0] && g.members[0].tel && c.tel && g.members[0].tel.replace(/\D/g, '') === c.tel.replace(/\D/g, ''));
        if (dup) { toast(`${dup.name} 님은 이미 연락처 친구에 있어요`); go('#group/' + dup.id); return; }
        name = c.name; members = [{ id: uid(), name: c.name, tel: c.tel }];
      }
      if (how === 'type') {
        name = await promptBox('친구 이름', '이름', '', '예: 김철수'); if (!name) return;
        const tel = await promptBox('전화번호 (선택)', '앱 친구로 초대할 때 문자로 보내요. 비워 둬도 돼요', '', '010-0000-0000', 'tel');
        members = [{ id: uid(), name, tel: tel || '' }];
      }
    }
    if (!name) name = await promptBox(kind === 'group' ? '모임 이름' : '친구 이름', kind === 'group' ? '예: 대학동창, 등산 동호회' : '예: 친구A', '');
    if (!name) return;
    /* 개인은 바로 저장 (알림 모양은 카톡 모양, 화면 메뉴에서 바꿀 수 있어요) */
    const ch = kind === 'person' ? 'kakao' : await listPick('새 소식 알림 모양', '공개·공유가 생기면 폴더에 이 아이콘과 숫자가 떠요.', [{ k: 'kakao', label: '카톡 모양', icon: 'chat-circle-dots' }, { k: 'sms', label: '문자 모양', icon: 'chat-text' }]);
    const g = { id: uid(), name, kind, channel: ch || 'kakao', members, unseen: 0, createdAt: Date.now() };
    await saveGroup(g); go('#group/' + g.id); if (kind === 'person') clog('저장 완료 → 친구 화면으로');
    if (kind === 'person') {
      toast(`${name} 님을 연락처 친구에 넣었어요`, 4000);
      /* 로그인돼 있으면 바로 '앱 친구로 초대' 단계로 */
      if (typeof signedIn === 'function' && signedIn()) setTimeout(() => ACT.inviteContact({ dataset: { tel: (members[0] && members[0].tel) || '', name } }), 400);
    }
  },
  addMember: async el => {
    const g = st.groups.get(el.dataset.id);
    const name = await promptBox('구성원 추가', '이름', '', '예: 서연'); if (!name) return;
    const tel = await promptBox('전화번호 (선택)', '번호를 적거나 비워 두세요', '', '010-0000-0000', 'tel');
    g.members.push({ id: uid(), name, tel: tel || '' }); await saveGroup(g); render();
  },
  addContact: async el => {
    const g = st.groups.get(el.dataset.id);
    const list = await pickContacts(true); if (!list || !list.length) return;
    const have = new Set(g.members.map(m => m.name + '|' + m.tel));
    const add = list.filter(c => !have.has(c.name + '|' + c.tel));
    add.forEach(c => g.members.push({ id: uid(), name: c.name, tel: c.tel }));
    await saveGroup(g); render(); toast(add.length ? `${add.length}명을 넣었어요` : '이미 들어 있는 사람이에요');
  },
  delMember: async el => {
    const g = st.groups.get(el.dataset.id), m = g.members.find(x => x.id === el.dataset.m);
    if (!await confirmBox(`${m.name} 님을 뺄까요?`, '', '빼기', true)) return;
    g.members = g.members.filter(x => x.id !== m.id); await saveGroup(g); render();
  },
  fakeIncoming: async el => {
    const g = st.groups.get(el.dataset.id);
    const mine = photosOfBand('all'); if (!mine.length) return toast('시험하려면 먼저 사진을 가져와 주세요');
    const pick = mine.sort(() => Math.random() - .5).slice(0, Math.min(4, mine.length)).map(p => p.id);
    const from = g.members.length ? g.members[Math.floor(Math.random() * g.members.length)].name : (g.kind === 'person' ? g.name : '친구');
    const sh = { id: uid(), type: Math.random() < .6 ? 'share' : 'public', photoIds: pick, groupIds: [g.id], at: Date.now(), incoming: true, from };
    st.shares.unshift(sh); await DB.put('shares', sh); g.unseen = (g.unseen || 0) + 1; await saveGroup(g);
    toast(`${from} 님이 사진을 ${sh.type === 'share' ? '공유' : '공개'}했어요 (시험). 커뮤니티 화면에서 알림 숫자를 확인해 보세요`, 4000); render();
  },
  ytTab: el => { st.ytTab = el.dataset.tab; render(); },
  ytReload: () => { delete st.yt[st.ytTab]; render(); },
  ytGuide: () => ytGuide(),
  ytPlay: el => {
    sheet(`<h2>${esc(el.dataset.t)}</h2><div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(el.dataset.id)}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="유튜브 영상"></iframe></div>
      <a class="btn full" href="https://www.youtube.com/watch?v=${encodeURIComponent(el.dataset.id)}" target="_blank" rel="noopener">${icon('youtube-logo')}유튜브 앱에서 보기</a>`);
  },
  /* 설정 */
  toggleBand: el => {
    const b = +el.dataset.b, s = S.get();
    let hidden = s.hidden.includes(b) ? s.hidden.filter(x => x !== b) : [...s.hidden, b];
    if (s.bands.every(x => hidden.includes(x))) return toast('나이대 버튼을 하나는 남겨 주세요');
    S.set({ hidden }); render();
  },
  theme: el => { const t = S.get().theme || {}; S.set({ theme: { t: el.dataset.t, c: el.dataset.c || t.c || '#e7a6a0' } }); applyTheme(); render(); },
  install: async () => {
    if (st.installEvt) {
      st.installEvt.prompt();
      const c = await st.installEvt.userChoice; st.installEvt = null;
      if (c.outcome === 'accepted') { markInstalled(true); toast('홈 화면에 은하수 아이콘을 만들었어요'); }
      render(); return;
    }
    /* 카카오톡 등 앱 안 브라우저: 안내 창 없이 바로 크롬(아이폰은 사파리)으로 넘깁니다 */
    const j = installJump();
    if (j && j.inApp) {
      location.href = j.url;
      setTimeout(() => { if (document.visibilityState === 'visible') installGuide(); }, 2500);
      return;
    }
    installGuide();
  },
  wipe: async () => {
    if (!await confirmBox('모든 사진과 설정을 지울까요?', '이 앱에 저장된 사진, 폴더, 모임, 음악, 설정이 모두 지워지고 되돌릴 수 없어요. 휴대폰 갤러리의 원본 사진은 그대로예요.', '모두 지우기', true)) return;
    await DB.clearAll(); S.reset(); location.hash = ''; location.reload();
  }
};

/* ── 메뉴들 ── */
async function photoMenu(id, ctx) {
  const p = st.photos.get(id); if (!p) return;
  const ctxF = ctx && st.folders.get(ctx);
  const head = `<div class="sel">${ph(id)}<div><b>${esc(p.title || '제목 없음')}</b><small>${ctxF ? folderPathText(ctxF.id) : bandLabel(p.band) + ' › All'} · ${fmtDate(p.takenAt)}</small></div></div>`;
  const k = await actionMenu(head, [
    { k: 'copy', icon: 'copy', label: '복사', em: '다른 폴더에도' }, { k: 'move', icon: 'arrow-square-out', label: '이동', em: '폴더 옮기기' },
    { k: 'del', icon: 'trash', label: '삭제', em: ctxF ? '폴더에서/완전히' : '완전히', warn: true }, { k: 'edit', icon: 'magic-wand', label: '꾸미기', em: '필터·음악' },
    { k: 'send', icon: 'paper-plane-tilt', label: '보내기', em: '카톡·문자·메일' }, { k: 'public', icon: 'eye', label: '공개', em: '보기만 허용' },
    { k: 'share', icon: 'users-three', label: '공유', em: '가져가기 허용' }, { k: 'cover', icon: 'star', label: '대표로', em: ctxF ? '폴더 표지' : '폴더 안에서', off: !ctxF }
  ]);
  if (!k) return;
  if (k === 'copy') {
    const fid = await folderPicker(p.band, '어느 폴더에도 보이게 할까요?', p.folderIds); if (!fid) return;
    p.folderIds.push(fid); await savePhoto(p); toast(`‘${st.folders.get(fid).name}’에도 보이게 했어요. 사진은 1장 그대로예요`); render();
  }
  if (k === 'move') {
    const fid = await folderPicker(p.band, '어느 폴더로 옮길까요?', ctxF ? [ctxF.id] : []); if (!fid) return;
    p.folderIds = ctxF ? p.folderIds.filter(x => x !== ctxF.id) : [];
    if (!p.folderIds.includes(fid)) p.folderIds.push(fid);
    await savePhoto(p); toast(`‘${st.folders.get(fid).name}’로 옮겼어요`);
    if (location.hash.startsWith('#photo/')) go(`#photo/${p.id}/${fid}`); else render();
  }
  if (k === 'del') {
    let how = 'all';
    if (ctxF) how = await listPick('어떻게 지울까요?', '', [{ k: 'out', label: `‘${ctxF.name}’에서만 빼기`, small: '사진은 다른 폴더와 All에 남아요', icon: 'folder-minus' }, { k: 'all', label: '사진 완전히 삭제', small: '이 앱에서 지워요 (휴대폰 갤러리 원본은 그대로)', icon: 'trash' }]);
    if (!how) return;
    if (how === 'out') { p.folderIds = p.folderIds.filter(x => x !== ctxF.id); await savePhoto(p); toast('폴더에서 뺐어요'); }
    else { if (!await confirmBox('사진을 완전히 지울까요?', '이 앱에서만 지워지고 휴대폰 갤러리의 원본은 그대로예요.', '지우기', true)) return; await deletePhoto(id); toast('지웠어요'); if (location.hash.startsWith('#photo/')) return back(ctxF ? '#f/' + ctxF.id : '#band/' + p.band); }
    render();
  }
  if (k === 'edit') go('#edit/' + id);
  if (k === 'send') sendPhotos([id]);
  if (k === 'public' || k === 'share') sharePhotos([id], k === 'share' ? 'share' : 'public');
  if (k === 'cover' && ctxF) { ctxF.coverPhotoId = id; await saveFolder(ctxF); toast(`‘${ctxF.name}’ 표지로 정했어요`); render(); }
}
async function folderMenu(id) {
  const f = st.folders.get(id); if (!f) return;
  const ps = photosIn(id);
  const head = `<div class="sel">${ph(folderCover(f))}<div><b>${esc(f.name)}</b><small>${folderPathText(id)} · ${ps.length}장</small></div></div>`;
  const k = await actionMenu(head, [
    { k: 'rename', icon: 'pencil-simple', label: '이름 바꾸기' }, { k: 'sub', icon: 'folder-simple-plus', label: '하위 폴더', em: f.parentId ? '2단계까지' : '안에 만들기', off: !!f.parentId },
    { k: 'music', icon: 'music-notes', label: '배경음악', em: f.musicId ? '바꾸기·빼기' : '넣기' }, { k: 'send', icon: 'paper-plane-tilt', label: '보내기', em: '사진 전체' },
    { k: 'public', icon: 'eye', label: '공개', em: '보기만 허용' }, { k: 'share', icon: 'users-three', label: '공유', em: '가져가기 허용' },
    { k: 'place', icon: 'map-pin', label: '장소 정하기', em: '아카이빙 맵' }, { k: 'del', icon: 'trash', label: '삭제', em: '폴더만 지움', warn: true }
  ]);
  if (!k) return;
  if (k === 'rename') { const n = await promptBox('이름 바꾸기', '새 폴더 이름', f.name); if (!n) return; f.name = n; await saveFolder(f); render(); }
  if (k === 'sub') { const n = await promptBox('하위 폴더', `‘${f.name}’ 안에 만들 폴더 이름`, '', '예: 해운대'); if (!n) return; const c = ensureFolder(f.band, n, f.id); go('#f/' + c.id); }
  if (k === 'music') {
    if (f.musicId) { const m = await listPick('배경음악', '', [{ k: 'change', label: '다른 음악으로 바꾸기', icon: 'music-notes' }, { k: 'remove', label: '음악 빼기', icon: 'x-circle' }]); if (!m) return; if (m === 'remove') { f.musicId = null; await saveFolder(f); stopMusic(); return render(); } }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*';
    inp.onchange = async () => { if (!inp.files[0]) return; f.musicId = await addMusicFile(inp.files[0]); await saveFolder(f); toast('배경음악을 넣었어요'); render(); };
    inp.click();
  }
  if (k === 'send') { if (!ps.length) return toast('보낼 사진이 없어요'); sendPhotos(ps.map(p => p.id)); }
  if (k === 'place') placeForPhotos(ps, f.name);
  if (k === 'public' || k === 'share') { if (!ps.length) return toast('폴더에 사진이 없어요'); sharePhotos(ps.map(p => p.id), k === 'share' ? 'share' : 'public', f.name); }
  if (k === 'del') {
    if (!await confirmBox(`‘${f.name}’ 폴더를 지울까요?`, `${childFolders(id).length ? '하위 폴더도 함께 지워져요. ' : ''}사진은 지워지지 않고 나이대 All 폴더에 남아요.`, '폴더 지우기', true)) return;
    await deleteFolder(id); toast('폴더를 지웠어요'); go('#me/' + f.band);
  }
}
async function bandMenu(b) {
  const k = await listPick(`${bandLabel(b)} · ${bandRange(b)}`, `${photosOfBand(b).length}장`, [{ k: 'open', label: '이 나이대 보기', icon: 'arrow-right' }, { k: 'hide', label: '버튼 숨기기', small: '사진은 그대로, All 탭엔 보여요 · 설정에서 다시 보이기', icon: 'eye-slash' }]);
  if (k === 'open') go('#me/' + b);
  if (k === 'hide') {
    const s = S.get(); if (visibleBands().length <= 1) return toast('나이대 버튼을 하나는 남겨 주세요');
    S.set({ hidden: [...s.hidden, b] }); toast(`${bandLabel(b)} 버튼을 숨겼어요 (설정에서 다시 보이기)`);
    go('#me/' + visibleBands().slice(-1)[0]);
  }
}
async function groupMenu(id) {
  const g = st.groups.get(id); if (!g) return;
  const k = await listPick(g.name, g.kind === 'person' ? '개인' : `모임 · ${g.members.length}명`, [
    { k: 'rename', label: '이름 바꾸기', icon: 'pencil-simple' }, { k: 'ch', label: `알림 모양: ${g.channel === 'sms' ? '문자' : '카톡'} → ${g.channel === 'sms' ? '카톡' : '문자'}로`, icon: 'bell' },
    { k: 'del', label: '지우기', small: '이 모임과 주고받은 기록도 지워져요', icon: 'trash' }]);
  if (k === 'rename') { const n = await promptBox('이름 바꾸기', '새 이름', g.name); if (!n) return; g.name = n; await saveGroup(g); render(); }
  if (k === 'ch') { g.channel = g.channel === 'sms' ? 'kakao' : 'sms'; await saveGroup(g); render(); }
  if (k === 'del') {
    if (!await confirmBox(`‘${g.name}’을(를) 지울까요?`, '', '지우기', true)) return;
    st.groups.delete(id); await DB.del('groups', id);
    for (const s of st.shares.filter(x => x.groupIds.includes(id))) { s.groupIds = s.groupIds.filter(x => x !== id); if (!s.groupIds.length) { await DB.del('shares', s.id); } else await DB.put('shares', s); }
    st.shares = st.shares.filter(s => s.groupIds.length);
    go('#community');
  }
}

/* ── 보내기: 휴대폰 공유창(카톡·문자·메일) ── */
async function sendPhotos(ids) {
  ids = ids.slice(0, 20);
  toast('보낼 사진을 준비하고 있어요…', 1500);
  try {
    const files = [];
    for (const id of ids) {
      const p = st.photos.get(id), r = await DB.get('blobs', id); if (!r) continue;
      const base = ((p.title || '추억') + '_' + fmtDate(p.takenAt).replace(/\./g, '')).replace(/[\\/:*?"<>|\s·]+/g, '_');
      /* 꾸미지 않은 사진은 원본 파일 그대로, 꾸민 사진은 효과를 입혀 보냅니다 */
      if (r.orig && !p.edit) files.push(new File([r.orig], base + (/png/.test(r.orig.type) ? '.png' : /webp/.test(r.orig.type) ? '.webp' : '.jpg'), { type: r.orig.type || 'image/jpeg' }));
      else files.push(await PhotoIO.bake(r.orig || r.hi || r.full, filterCss(p.edit), base + '.jpg'));
    }
    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({ files, title: '은하수' });
    } else {
      files.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); });
      toast('이 브라우저는 공유창이 없어 사진을 내려받았어요. 휴대폰 크롬·사파리에서는 카톡·문자로 바로 보낼 수 있어요', 4500);
    }
  } catch (e) { if (e.name !== 'AbortError') toast('보내지 못했어요: ' + e.message); }
}

/* ── 홈 화면에 앱 아이콘 만들기: 바로 설치가 안 되는 브라우저는 방법 안내 ── */
function installGuide() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua);
  const samsung = /SamsungBrowser/.test(ua), android = /Android/.test(ua), kakao = /KAKAOTALK/i.test(ua);
  /* 크롬·사파리로 넘어가면 ?install=1 을 보고 설치 창을 바로 띄웁니다 */
  const target = location.origin + location.pathname + '?install=1';
  /* 안드로이드: 크롬을 직접 여는 주소 / 아이폰 카카오톡: 카톡이 제공하는 '바깥 브라우저로 열기' 주소 */
  const jump = installJump();
  let title = '홈 화면에 앱 아이콘 만들기', steps;
  if (inApp) {
    title = kakao ? '카카오톡 안에서는 설치할 수 없어요' : '이 앱 안에서는 설치할 수 없어요';
    steps = jump ? [`아래 <b>${jump.label}</b>를 누르면 ${ios ? '사파리로' : '크롬으로'} 바로 넘어가요`, ios ? '사파리에서 <b>공유 → 홈 화면에 추가</b>를 눌러요' : '크롬에서 뜨는 <b>설치</b> 창의 <b>설치</b>를 눌러요']
      : [`화면 아래쪽의 <b>공유</b> 버튼을 눌러요`, '<b>사파리로 열기</b>를 골라요', '사파리에서 <b>공유 → 홈 화면에 추가</b>를 눌러요'];
  } else if (ios) steps = ['화면 아래(또는 주소창 옆)의 <b>공유</b> 버튼(네모에 위 화살표)을 눌러요', '목록을 내려 <b>홈 화면에 추가</b>를 눌러요', '오른쪽 위 <b>추가</b>를 누르면 홈 화면에 아이콘이 생겨요'];
  else if (samsung) steps = ['아래 <b>크롬에서 앱 설치하기</b>를 누르거나', '삼성 인터넷에서 바로: 주소창의 <b>설치(⬇)</b> 아이콘, 또는 메뉴 <b>≡</b> → <b>현재 페이지 추가</b> → <b>홈 화면</b>'];
  else if (android) steps = ['오른쪽 위 <b>⋮</b> 메뉴를 눌러요', '<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요', '이미 설치했다면 홈 화면의 <b>은하수</b> 아이콘으로 열어 주세요'];
  else steps = ['주소창 오른쪽의 <b>설치</b> 아이콘(모니터에 화살표)을 눌러요', '또는 브라우저 메뉴에서 <b>앱 설치</b> / <b>홈 화면에 추가</b>를 찾아요'];
  const s = sheet(`<h2>${title}</h2><p class="d">아이콘으로 열면 주소창 없이 일반 앱처럼 쓰고, 사진도 더 안전하게 보관돼요.</p>
    <ol class="guide">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
    ${jump ? `<a class="btn gold full" href="${esc(jump.url)}" data-jump style="margin-bottom:8px">${icoPlain(jump.icon, '', 'ph-bold')}${jump.label}</a>` : ''}
    ${inApp ? `<button class="btn full" type="button" data-copy style="margin-bottom:8px">${icoPlain('copy', '', 'ph-duotone')}앱 주소 복사하기</button>` : ''}
    <button class="btn ${jump || inApp ? '' : 'gold '}full" type="button" data-x>${jump || inApp ? '닫기' : '알겠어요'}</button>`);
  s.el.querySelector('[data-x]').addEventListener('click', () => s.close(null));
  const jb = s.el.querySelector('[data-jump]');
  /* 크롬이 없거나 넘어가지 못하면 잠시 뒤 안내 */
  if (jb) jb.addEventListener('click', () => setTimeout(() => { if (document.visibilityState === 'visible') toast('넘어가지 않으면 ‘앱 주소 복사하기’로 주소를 복사해 크롬·사파리에 붙여 넣어 주세요', 5000); }, 2500));
  const cp = s.el.querySelector('[data-copy]');
  if (cp) cp.addEventListener('click', async () => {
    const u = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(u); toast('주소를 복사했어요. 사파리·크롬 주소창에 붙여 넣으세요'); }
    catch (e) { toast(u, 6000); }
  });
}
/* 크롬(안드로이드)으로 바로 여는 주소 / 아이폰 카카오톡의 '바깥 브라우저로 열기' 주소 */
function installJump() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua), android = /Android/.test(ua);
  const target = location.origin + location.pathname + '?install=1';
  if (android && (inApp || /SamsungBrowser/.test(ua)))
    return { label: '크롬에서 앱 설치하기', icon: 'google-chrome-logo', inApp,
      url: `intent://${location.host}${location.pathname}?install=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(target)};end` };
  if (ios && /KAKAOTALK/i.test(ua)) return { label: '사파리에서 앱 설치하기', icon: 'compass', inApp, url: 'kakaotalk://web/openExternal?url=' + encodeURIComponent(target) };
  return null;
}
/* 설치했는지 기억: 설치하면 '앱 설치' 버튼을 숨기고 제목·버튼을 다시 정렬해요 */
const isInstalled = () => isStandalone() || localStorage.getItem('installed') === '1';
function markInstalled(v) { if (v) localStorage.setItem('installed', '1'); else localStorage.removeItem('installed'); }
window.addEventListener('appinstalled', () => { st.installEvt = null; markInstalled(true); toast('홈 화면에 은하수 아이콘을 만들었어요'); render(); });
/* 카카오톡에서 '크롬에서 앱 설치하기'로 넘어온 경우(?install=1): 설치 창을 띄울 준비가 되면 바로 물어봅니다.
   (설치 창은 손가락으로 누른 뒤에만 열 수 있어 '설치' 버튼 하나를 보여 줍니다) */
async function installFromLink() {
  if (!/[?&]install=1/.test(location.search)) return;
  history.replaceState(null, '', location.pathname + location.hash);
  if (isStandalone()) return;
  for (let i = 0; i < 30 && !st.installEvt; i++) await new Promise(r => setTimeout(r, 100));
  if (!st.installEvt) { installGuide(); return; }
  const s = sheet(`<div style="text-align:center"><img src="icons/icon-192.png" alt="" width="72" height="72" style="border-radius:18px;margin:4px auto 10px;display:block">
    <h2>은하수를 설치할까요?</h2><p class="d">홈 화면에 아이콘이 생겨 일반 앱처럼 열려요.</p></div>
    <button class="btn gold full" type="button" data-go style="margin-bottom:8px">${icoPlain('download-simple', '', 'ph-bold')}앱 설치</button>
    <button class="btn full" type="button" data-x>나중에</button>`, { center: true });
  s.el.querySelector('[data-x]').addEventListener('click', () => s.close(null));
  s.el.querySelector('[data-go]').addEventListener('click', () => { s.close(null); ACT.install(); });
}

/* ── 주소록 ──
   안드로이드 크롬: 휴대폰 주소록 창을 바로 엽니다.
   아이폰·삼성 인터넷·PC: 웹앱에 주소록 창이 없어, 연락처 앱에서 내보낸 연락처 파일(.vcf)을 읽습니다. */
const canPickContacts = () => 'contacts' in navigator && 'ContactsManager' in window;
/* 주소록 진단 기록: 휴대폰에만 남아요 (어디서 멈추는지 보려고) */
function clog(m) {
  try { const l = JSON.parse(localStorage.getItem('contactLog') || '[]'); l.push({ t: Date.now(), m: String(m).slice(0, 160) }); localStorage.setItem('contactLog', JSON.stringify(l.slice(-40))); localStorage.setItem('contactLogAt', String(Date.now())); } catch (e) {}
}
/* 주소록을 다루는 동안(1분) 생긴 오류는 화면에도 보여 줘요 */
const contactBusy = () => Date.now() - (+localStorage.getItem('contactLogAt') || 0) < 60000;
window.addEventListener('error', e => { if (contactBusy()) { clog('오류: ' + e.message); toast('오류: ' + e.message, 5000); } });
window.addEventListener('unhandledrejection', e => { if (contactBusy()) { const m = (e.reason && (e.reason.message || e.reason)) || ''; clog('오류: ' + m); toast('오류: ' + m, 5000); } });
ACT.contactDiag = async () => {
  const l = JSON.parse(localStorage.getItem('contactLog') || '[]');
  const t = d => { const x = new Date(d); return `${x.getMonth() + 1}/${x.getDate()} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}:${String(x.getSeconds()).padStart(2, '0')}`; };
  let props = ''; try { props = canPickContacts() ? (await navigator.contacts.getProperties()).join(', ') : '없음'; } catch (e) { props = '알 수 없음'; }
  const s = sheet(`<h2>주소록 진단</h2>
    <p class="d">${esc(browserName())} · ${matchMedia('(display-mode: standalone)').matches ? '홈 화면 앱' : '브라우저 탭'} · 주소록 창 ${canPickContacts() ? '있음' : '없음'} · 받을 수 있는 정보: ${esc(props)}</p>
    <div class="clog">${l.length ? l.slice().reverse().map(x => `<p><small>${t(x.t)}</small>${esc(x.m)}</p>`).join('') : '<p>아직 기록이 없어요. 커뮤니티 › 연락처 친구 › 추가 › 주소록에서 고르기를 한 번 해 보세요.</p>'}</div>
    <div class="btns" style="padding:0;margin-top:10px"><button class="btn" type="button" data-k="clear">기록 지우기</button>${canPickContacts() ? '<button class="btn gold" type="button" data-k="test">주소록 시험</button>' : ''}</div>
    <p class="note" style="margin:8px 0 0">‘주소록 시험’은 주소록 창만 열어 보고 아무것도 저장하지 않아요. 기록은 이 휴대폰에만 있어요.</p>
    <button class="btn full" type="button" data-k="" style="margin-top:8px">닫기</button>`);
  s.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    if (b.dataset.k === 'clear') { localStorage.removeItem('contactLog'); s.close(); toast('기록을 지웠어요'); }
    else if (b.dataset.k === 'test') {
      clog('시험: 주소록 창 열기');
      try { const r = await navigator.contacts.select(['name', 'tel'], { multiple: false }); clog(`시험 결과: ${r.length}명` + (r[0] ? ` · 이름 ${r[0].name && r[0].name.length ? '있음' : '없음'} · 번호 ${r[0].tel && r[0].tel.length ? r[0].tel.length + '개' : '없음'}` : '')); }
      catch (err) { clog('시험 오류: ' + err.name + ' ' + err.message); }
      s.close(); ACT.contactDiag();
    } else s.close();
  });
};
/* 크롬으로 이 앱 열기 (삼성 인터넷·카톡 안 브라우저는 주소록 창이 없어요) */
function openInChrome() {
  const url = location.origin + location.pathname;
  location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}
/* 연락처 앱 → 공유 → 은하수 (홈 화면에 설치한 앱이면 공유 목록에 은하수가 나와요) */
function shareGuide() {
  const inst = matchMedia('(display-mode: standalone)').matches;
  const s = sheet(`<h2>연락처 앱에서 공유로 보내기</h2>
    <ol class="guide"><li>휴대폰 <b>연락처</b> 앱에서 친구를 눌러요 (여러 명은 길게 눌러 고르기)</li><li>아래 <b>공유</b> → <b>은하수</b>를 골라요 (‘파일(VCF)’로 고르라고 하면 그걸로)</li><li>은하수가 열리면서 연락처 친구에 바로 들어가요</li></ol>
    <p class="note" style="margin:0 0 10px">${inst ? '공유 목록에 은하수가 없으면, 앱을 지웠다가 다시 설치하거나 하루쯤 뒤에 다시 보세요 (휴대폰이 새 기능을 늦게 알아요).' : '공유 목록에 은하수가 나오려면 먼저 이 앱을 <b>홈 화면에 설치</b>해야 해요 (위의 ‘앱 설치’ 버튼).'}</p>
    <button class="btn full" type="button" data-x>알겠어요</button>`);
  s.el.querySelector('[data-x]').addEventListener('click', () => s.close(null));
}
/* 연락처를 글로 보낸 경우: "홍길동\n010-1234-5678" */
function parseContactText(t) {
  const out = []; if (!t) return out;
  const lines = t.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/(\+?\d[\d\- ().]{7,}\d)/); if (!m) continue;
    const name = lines[i].replace(m[1], '').replace(/[:：\-–]\s*$/, '').replace(/(휴대폰|휴대전화|전화|mobile|tel)\s*[:：]?/ig, '').trim() || (i > 0 && !/\d{4}/.test(lines[i - 1]) ? lines[i - 1] : '');
    out.push({ name: name || m[1], tel: m[1].replace(/[^\d+]/g, '') });
  }
  return out;
}
/* 공유로 받은 연락처 → 연락처 친구로 */
async function addPersons(list) {
  let first = null, n = 0, dupN = 0;
  for (const c of list) {
    const dup = [...st.groups.values()].find(g => g.kind === 'person' && g.members[0] && g.members[0].tel && c.tel && g.members[0].tel.replace(/\D/g, '') === c.tel.replace(/\D/g, ''));
    if (dup) { dupN++; first = first || dup; continue; }
    const g = { id: uid(), name: c.name, kind: 'person', channel: 'kakao', members: [{ id: uid(), name: c.name, tel: c.tel }], unseen: 0, createdAt: Date.now() };
    await saveGroup(g); n++; first = first || g;
  }
  return { first, n, dupN };
}
setTimeout(async () => {
  if (new URLSearchParams(location.search).get('shared') !== 'contacts') return;
  history.replaceState(null, '', location.pathname + '#community');
  let txt = '';
  try { const c = await caches.open('chueok-share'); const r = await c.match('shared-contacts'); if (r) txt = await r.text(); await c.delete('shared-contacts'); } catch (e) {}
  let list = parseVCF(txt); if (!list.length) list = parseContactText(txt);
  if (!list.length) return listPick('공유로 받은 연락처를 읽지 못했어요', `받은 내용: ${txt.slice(0, 60).replace(/\s+/g, ' ') || '(비어 있음)'}`, [{ k: 'type', label: '직접 입력하기', icon: 'pencil-simple' }])
    .then(k => { if (k) ACT.newGroup({ dataset: { kind: 'person' } }); });
  if (list.length > 1) {
    const k = await listPick(`연락처 ${list.length}명을 받았어요`, '', [{ k: 'all', label: `모두 넣기 (${list.length}명)`, icon: 'users-three' }, ...list.slice(0, 50).map((x, i) => ({ k: String(i), label: x.name, small: x.tel, icon: 'user' }))]);
    if (!k) return; if (k !== 'all') list = [list[+k]];
  }
  const r = await addPersons(list);
  if (r.first) go('#group/' + r.first.id);
  toast(r.n ? `${r.n === 1 ? list[0].name + ' 님을' : r.n + '명을'} 연락처 친구에 넣었어요${r.dupN ? ` (이미 있는 ${r.dupN}명 제외)` : ''}` : '이미 연락처 친구에 있어요', 4000);
}, 900);
const browserName = () => { const u = navigator.userAgent;
  return /KAKAOTALK/i.test(u) ? '카카오톡 안 브라우저' : /SamsungBrowser/.test(u) ? '삼성 인터넷' : /NAVER/.test(u) ? '네이버 앱' : /; wv\)/.test(u) ? '앱 안 브라우저' : /iPhone|iPad/.test(u) ? '아이폰' : /Chrome/.test(u) ? '크롬' : '이 브라우저'; };
/* 주소록을 고르는 사이 앱이 다시 시작됐으면 (휴대폰 메모리가 모자라면 그래요) 알려 줘요 */
setTimeout(() => {
  const t = +localStorage.getItem('pickingContacts') || 0; localStorage.removeItem('pickingContacts');
  if (t) clog('앱이 다시 시작됨 (주소록 창을 연 지 ' + Math.round((Date.now() - t) / 1000) + '초)');
  if (t && Date.now() - t < 10 * 60000) listPick('주소록에서 돌아오는 사이 앱이 다시 시작됐어요', '휴대폰이 메모리를 아끼려고 앱을 닫았다 열어서 고른 연락처를 받지 못했어요. 직접 입력하면 바로 넣을 수 있어요.',
    [{ k: 'type', label: '직접 입력하기', icon: 'pencil-simple' }, { k: 'book', label: '주소록 다시 열기', icon: 'address-book' }]).then(k => { if (k) { go('#community'); ACT.newGroup({ dataset: { kind: 'person' } }); } });
}, 1200);
async function pickContacts(multiple) {
  if (canPickContacts()) {
    try {
      localStorage.setItem('pickingContacts', String(Date.now())); clog('주소록 창 열기');
      let l;
      try { l = await navigator.contacts.select(['name', 'tel'], { multiple }); clog('주소록 창 닫힘: ' + (l ? l.length : 0) + '명 받음'); }
      catch (e) { clog('주소록 창 오류: ' + (e && e.name) + ' ' + (e && e.message)); throw e; }
      finally { localStorage.removeItem('pickingContacts'); }
      return (l || []).map(c => ({ name: ((c.name && c.name[0]) || (c.tel && c.tel[0]) || '이름 없음').trim(), tel: (c.tel && c.tel[0]) || '' })).sort(byName);
    } catch (e) { if (e && e.name === 'InvalidStateError') throw new Error('주소록 창이 이미 열려 있어요'); clog('연락처 파일 방식으로 넘어감'); /* 막혔으면 파일로 */ }
  }
  const list = await contactsFromFile();
  if (list) list.sort(byName);
  if (!list || !list.length || !multiple || list.length === 1) return list;
  return chooseContacts(list);
}
function contactsFromFile() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const samsung = /SamsungBrowser/.test(ua), android = /Android/.test(ua);
  const why = ios ? '아이폰은 웹앱이 주소록을 직접 열 수 없게 막혀 있어요. 연락처를 파일로 저장한 뒤 불러오면 돼요.'
    : samsung ? '삼성 인터넷은 주소록 창을 지원하지 않아요. <b>크롬</b>으로 이 앱을 열면 주소록에서 바로 고를 수 있어요. 아니면 연락처를 파일로 불러오세요.'
    : android ? '이 브라우저는 주소록 창을 지원하지 않아요. <b>크롬</b>으로 열면 바로 고를 수 있어요. 아니면 연락처를 파일로 불러오세요.'
    : '컴퓨터에서는 주소록 창이 없어요. 연락처를 파일(.vcf)로 내보내 불러오세요.';
  const how = ios ? ['<b>연락처</b> 앱에서 사람을 눌러요', '아래 <b>연락처 공유</b> → <b>파일에 저장</b>', '여기서 <b>연락처 파일 고르기</b> → 저장한 파일 선택', '여러 명은 연락처 앱의 <b>목록</b>을 길게 눌러 <b>내보내기</b>로 한 번에 저장할 수 있어요']
    : ['<b>연락처</b> 앱에서 사람을 고르고 <b>공유</b>를 눌러요', '<b>파일(VCF)로 공유</b> 또는 <b>내 파일에 저장</b>을 골라요', '여기서 <b>연락처 파일 고르기</b> → 저장한 .vcf 파일 선택'];
  return new Promise(res => {
    const s = sheet(`<h2>주소록에서 불러오기</h2><p class="d">${why}</p>
      <ol class="guide">${how.map(x => `<li>${x}</li>`).join('')}</ol>
      <label class="btn gold full" style="cursor:pointer">${icoPlain('address-book', '', 'ph-duotone')}연락처 파일(.vcf) 고르기
        <input type="file" accept=".vcf,text/vcard,text/x-vcard,text/directory" multiple hidden data-vcf></label>
      <p class="note" data-vcfmsg style="margin:8px 0 0"></p>
      <button class="btn full" type="button" data-x style="margin-top:8px">닫기</button>`);
    s.el.querySelector('[data-x]').addEventListener('click', () => s.close(null));
    const vin = s.el.querySelector('[data-vcf]'); let got = false;
    vin.addEventListener('click', () => {
      got = false;
      window.addEventListener('focus', () => setTimeout(() => {
        if (got) return;
        const m = s.el.querySelector('[data-vcfmsg]');
        if (m) m.innerHTML = '연락처 파일을 받지 못했어요. 주소록 앱에서 ‘완료’를 누르면 파일이 오지 않는 경우가 있어요. 닫고 <b>직접 입력</b>을 써 주세요.';
        toast('연락처 파일을 받지 못했어요', 3500);
      }, 1500), { once: true });
    });
    vin.addEventListener('change', async e => {
      got = true;
      const fs = [...e.target.files];
      const txt = (await Promise.all(fs.map(f => f.text().catch(() => '')))).join('\n');
      const list = parseVCF(txt).concat(parseVCF(txt).length ? [] : parseContactText(txt));
      if (!list.length) {
        const m = s.el.querySelector('[data-vcfmsg]');
        if (m) m.textContent = `받은 파일에서 연락처를 찾지 못했어요 · ${fs.map(f => `${f.name || '이름 없음'} (${f.type || '종류 모름'}, ${f.size}바이트)`).join(', ') || '파일 없음'} · 앞부분: ${txt.slice(0, 40).replace(/\s+/g, ' ') || '(비어 있음)'}`;
        toast('파일에서 연락처를 찾지 못했어요', 3500); return;
      }
      s.close(list);
    });
    s.closed.then(res);
  });
}
/* 연락처 파일(vCard) 읽기: 이름(FN, 없으면 N)과 첫 번째 전화번호 */
function parseVCF(txt) {
  const qp = v => { const b = []; for (let i = 0; i < v.length; i++) { if (v[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(v.substr(i + 1, 2))) { b.push(parseInt(v.substr(i + 1, 2), 16)); i += 2; } else b.push(v.charCodeAt(i) & 255); } return new TextDecoder().decode(new Uint8Array(b)); };
  const raw = txt.replace(/\r\n?/g, '\n').split('\n'), lines = [];
  for (const ln of raw) {
    const prev = lines[lines.length - 1];
    if (prev != null && /^[ \t]/.test(ln)) lines[lines.length - 1] = prev + ln.slice(1);              /* 접힌 줄 잇기 */
    else if (prev != null && /QUOTED-PRINTABLE/i.test(prev.split(':')[0]) && prev.endsWith('=')) lines[lines.length - 1] = prev.slice(0, -1) + ln;
    else lines.push(ln);
  }
  const out = []; let cur = null;
  const unesc = v => v.replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ').trim();
  for (const ln of lines) {
    if (/^BEGIN:VCARD/i.test(ln)) { cur = { fn: '', n: '', tel: '' }; continue; }
    if (/^END:VCARD/i.test(ln)) { if (cur) { const name = cur.fn || cur.n; if (name || cur.tel) out.push({ name: name || cur.tel, tel: cur.tel }); } cur = null; continue; }
    if (!cur) continue;
    const i = ln.indexOf(':'); if (i < 0) continue;
    const key = ln.slice(0, i), K = key.toUpperCase().replace(/^ITEM\d+\./, ''), val0 = ln.slice(i + 1);
    const val = /QUOTED-PRINTABLE/i.test(key) ? qp(val0) : val0;
    if (/^FN([;:]|$)/.test(K)) cur.fn = unesc(val);
    else if (/^N([;:]|$)/.test(K)) {
      const [fam = '', giv = ''] = val.split(';').map(unesc);
      cur.n = /[가-힣]/.test(fam + giv) ? (fam + giv) : [giv, fam].filter(Boolean).join(' ');
    } else if (/^TEL([;:]|$)/.test(K) && !cur.tel) cur.tel = val.replace(/^tel:/i, '').trim();
  }
  return out;
}
/* 파일에 여러 명이 있으면 넣을 사람 고르기 */
function chooseContacts(list) {
  const s = sheet(`<h2>넣을 사람 고르기 <small style="font-size:13px;color:var(--mute)">${list.length}명</small></h2>
    <div class="field" style="margin:0 0 10px"><input type="search" placeholder="이름·번호로 찾기" data-q aria-label="연락처 찾기"></div>
    <div class="list" style="max-height:46vh;overflow:auto">${list.map((c, i) => `<label class="li" data-i="${i}"><input type="checkbox" value="${i}" style="width:20px;height:20px;accent-color:rgb(var(--g))"><span class="f">${esc(c.name)}<small>${esc(c.tel)}</small></span></label>`).join('')}</div>
    <div class="btns" style="padding:10px 0 0"><button class="btn" type="button" data-x="0">취소</button><button class="btn gold" type="button" data-x="1">넣기</button></div>`);
  s.el.querySelector('[data-q]').addEventListener('input', e => {
    const q = e.target.value.trim();
    s.el.querySelectorAll('[data-i]').forEach(l => { const c = list[+l.dataset.i]; l.style.display = !q || c.name.includes(q) || c.tel.includes(q) ? '' : 'none'; });
  });
  s.el.addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === '0') return s.close(null);
    const picked = [...s.el.querySelectorAll('input[type=checkbox]:checked')].map(x => list[+x.value]);
    if (!picked.length) return toast('한 명 이상 골라 주세요');
    s.close(picked);
  });
  return s.closed;
}

/* ── 원본 보관: 사진마다 원본 넣기·빼기, 설정의 '공간 줄이기' ── */
const sizeText = b => b >= 1073741824 ? (b / 1073741824).toFixed(1) + 'GB' : b >= 1048576 ? Math.round(b / 1048576) + 'MB' : Math.max(0.1, b / 1048576).toFixed(1) + 'MB';
const dropURLs = id => [st.thumbURL, st.fullURL].forEach(m => { if (m.has(id)) { URL.revokeObjectURL(m.get(id)); m.delete(id); } });

/* 원본 넣기: 갤러리에서 같은 사진을 다시 고르면 크기·촬영 날짜로 같은 사진인지 확인하고 원본을 보관 */
async function addOriginal(id, file) {
  const p = st.photos.get(id); if (!p) return;
  let im, url = URL.createObjectURL(file);
  try { im = await PhotoIO.loadImg(url); } catch (e) { toast('이 파일은 열 수 없어요'); return; } finally { URL.revokeObjectURL(url); }
  const ex = await PhotoIO.readExif(file);
  const sameSize = im.naturalWidth === p.w && im.naturalHeight === p.h;
  const sameDate = !ex.date || p.dateSource !== 'exif' || Math.abs(ex.date - p.takenAt) < 60000;
  if (!(sameSize && sameDate) && !await confirmBox('다른 사진 같아요', `고른 사진은 ${im.naturalWidth} × ${im.naturalHeight}${ex.date ? ' · ' + fmtDate(ex.date) : ''}, 이 사진은 ${p.w} × ${p.h} · ${fmtDate(p.takenAt)}이에요. 그래도 원본으로 넣을까요?`, '그래도 넣기')) return;
  const r = await DB.get('blobs', id) || { id };
  r.orig = file;
  await DB.put('blobs', r);
  p.keepOrig = true; await savePhoto(p);
  toast(`원본을 보관했어요 (${sizeText(file.size)}). 크게 보기·보내기에 원본 화질이 쓰여요`); render();
}

/* 원본 빼기: 고화질 보관본만 남기기 (보관본이 없던 예전 사진은 먼저 만들어 둠) */
async function dropOriginal(id) {
  const p = st.photos.get(id); if (!p) return;
  const r = await DB.get('blobs', id);
  if (!r || !r.orig) { p.keepOrig = false; await savePhoto(p); render(); return; }
  if (!await confirmBox('원본을 뺄까요?', `고화질 보관본(긴 변 ${PhotoIO.HI_EDGE})만 남겨 ${sizeText(r.orig.size)} 정도를 비워요. 휴대폰 갤러리의 원본은 그대로예요.`, '원본 빼기')) return;
  await slimOne(r);
  p.keepOrig = false; await savePhoto(p);
  toast('원본을 뺐어요. 고화질 보관본으로 보여요'); render();
}

/* 보관 파일 1개를 새 방식(고화질·화면용·목록용)으로 바꾸고 원본은 지우기. 줄어든 바이트 수를 돌려줌 */
async function slimOne(r) {
  const before = (r.orig?.size || 0) + (r.hi?.size || 0) + (r.full?.size || 0) + (r.thumb?.size || 0);
  let nr;
  if (r.hi) nr = { id: r.id, hi: r.hi, full: r.full, thumb: r.thumb };   /* 보관본이 이미 있으면 원본만 지움 */
  else { const s = await PhotoIO.shrink(r.orig || r.full); nr = { id: r.id, hi: s.hi, full: s.full, thumb: s.thumb }; }
  const after = nr.hi.size + nr.full.size + nr.thumb.size;
  if (!r.orig && after >= before) return 0;   /* 예전 방식 파일이 오히려 커지면 그대로 둠 */
  await DB.put('blobs', nr); dropURLs(r.id);
  return Math.max(0, before - after);
}

/* 공간 줄이기: '원본 보관'을 고르지 않은 사진의 원본을 고화질 보관본으로 바꾸기 */
async function slimStorage(btn) {
  if (btn.disabled) return;
  const todo = (await DB.all('blobs')).filter(r => { const p = st.photos.get(r.id); return p && !p.keepOrig && r.orig; });
  if (!todo.length) { toast('줄일 사진이 없어요. 이미 가볍게 보관 중이에요'); return; }
  const origBytes = todo.reduce((a, r) => a + (r.orig?.size || 0), 0);
  if (!await confirmBox(`${todo.length}장을 가볍게 바꿀까요?`, `원본${origBytes ? `(약 ${sizeText(origBytes)})` : ''}을 고화질 보관본(긴 변 ${PhotoIO.HI_EDGE})으로 바꿔요. 화면에서는 거의 차이가 없어요. ‘원본 보관’을 고른 사진은 그대로 둬요.`, '줄이기')) return;
  btn.disabled = true;
  let saved = 0, done = 0;
  for (const r of todo) {
    btn.textContent = `${++done}/${todo.length}`;
    try { saved += await slimOne(r); } catch (e) { console.warn('공간 줄이기 실패', r.id, e); }
  }
  btn.disabled = false; btn.textContent = '줄이기';
  toast(`${sizeText(saved)}를 비웠어요`); showUsage();
}

/* ── 사진 크게 보기: 원본 크기, 두 손가락 확대·이동, 두 번 톡 확대 ── */
async function openViewer(id) {
  const p = st.photos.get(id), o = await origURL(id); if (!p || !o) return;
  const v = document.createElement('div');
  v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', '사진 크게 보기');
  const fc = filterCss(p.edit);
  v.innerHTML = `<img alt="${esc(p.title || '사진')}" src="${o.url}" draggable="false"${fc && fc !== 'none' ? ` style="filter:${fc}"` : ''}>
    <div class="vtop"><span>${o.kind === 'orig' ? `원본 ${p.w} × ${p.h}` : o.kind === 'hi' ? `고화질 보관본 (원본 ${p.w} × ${p.h})` : '예전에 가져온 사진이라 줄인 크기로 보여요'}</span>
      <button class="ib" type="button" data-x aria-label="닫기">${icoPlain('x', '', 'ph-bold')}</button></div>
    <p class="vhint">두 손가락으로 벌려 확대 · 두 번 톡 하면 확대/원래대로</p>`;
  document.body.appendChild(v);
  const img = v.querySelector('img');
  let s = 1, tx = 0, ty = 0, start = null, lastTap = 0;
  const pts = new Map();
  const apply = anim => { img.style.transition = anim ? 'transform .22s ease' : 'none'; img.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; };
  const center = () => [v.clientWidth / 2, v.clientHeight / 2];
  /* 손가락 위치(x,y)에 있는 그림 지점이 그대로 손가락 아래에 머물도록 배율 ns로 바꾸기 */
  const zoomAt = (x, y, ns, from) => { const [cx, cy] = center(); const ix = (x - cx - from.tx) / from.s, iy = (y - cy - from.ty) / from.s; s = ns; tx = x - cx - ix * ns; ty = y - cy - iy * ns; };
  const clampPan = () => {
    const w = img.offsetWidth * s, h = img.offsetHeight * s, mx = Math.max(0, (w - v.clientWidth) / 2), my = Math.max(0, (h - v.clientHeight) / 2);
    tx = Math.min(mx, Math.max(-mx, tx)); ty = Math.min(my, Math.max(-my, ty));
  };
  const begin = () => {
    const a = [...pts.values()];
    start = { s, tx, ty, a: a.map(q => ({ ...q })) };
    if (a.length === 2) { start.d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; start.c = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }
  };
  v.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-x]')) return;
    v.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin();
    if (pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 300) { if (s > 1) { s = 1; tx = 0; ty = 0; } else { zoomAt(e.clientX, e.clientY, 2.5, { s, tx, ty }); clampPan(); } apply(true); lastTap = 0; }
      else lastTap = now;
    }
  });
  v.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const a = [...pts.values()];
    if (a.length === 2 && start.a.length === 2) {
      const ns = Math.min(8, Math.max(1, start.s * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / start.d));
      const c = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
      zoomAt(start.c.x, start.c.y, ns, start); tx += c.x - start.c.x; ty += c.y - start.c.y;
    } else if (a.length === 1 && start.a.length === 1 && s > 1) {
      tx = start.tx + a[0].x - start.a[0].x; ty = start.ty + a[0].y - start.a[0].y;
    } else return;
    clampPan(); apply(false);
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (s < 1.05) { s = 1; tx = 0; ty = 0; apply(true); } begin(); };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  /* PC: 마우스 휠로 확대 */
  v.addEventListener('wheel', e => { e.preventDefault(); const ns = Math.min(8, Math.max(1, s * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); zoomAt(e.clientX, e.clientY, ns, { s, tx, ty }); if (s === 1) { tx = 0; ty = 0; } clampPan(); apply(false); }, { passive: false });
  /* 닫기: X 버튼, Esc, 휴대폰 뒤로가기 */
  let shut = false;
  const close = () => { if (shut) return; shut = true; v.remove(); URL.revokeObjectURL(o.url); document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', close); };
  const onKey = e => { if (e.key === 'Escape') history.back(); };
  history.pushState({ viewer: 1 }, '', location.href);
  window.addEventListener('popstate', close);
  document.addEventListener('keydown', onKey);
  v.querySelector('[data-x]').addEventListener('click', () => history.back());
}

/* ── 공개·공유 (시험: 기록과 알림 표시만) ── */
async function sharePhotos(ids, type, folderName) {
  const pick = await targetPicker(type, { already: ids.length === 1 ? ((st.photos.get(ids[0]) || {}).pubTo || []).map(f => f.uid) : [] });
  if (!pick) return;
  /* 앱 친구: 고른 사람만 실제로 볼 수 있게 서버에 공개 */
  if (pick.uids.length) await publishToArchive(ids, pick.uids);
  const gids = pick.gids; if (!gids.length) return;
  const sh = { id: uid(), type, photoIds: ids, groupIds: gids, at: Date.now(), incoming: false, folderName: folderName || '' };
  st.shares.unshift(sh); await DB.put('shares', sh);
  for (const g of gids.map(x => st.groups.get(x))) { g.unseen = (g.unseen || 0) + 1; await saveGroup(g); }
  const names = gids.map(x => st.groups.get(x).name);
  toast(`${names.slice(0, 2).join(', ')}${names.length > 2 ? ` 외 ${names.length - 2}곳` : ''}에 ${type === 'share' ? '공유' : '공개'}했어요 (시험 기능 · 실제 전달 없음)`, 3800);
  render();
}

/* ── 가져오기 ── */
function pickPhotos(fileList) {
  const im = st.imp; (im.urls || []).forEach(u => URL.revokeObjectURL(u));
  im.files = [...fileList].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
  im.urls = im.files.slice(0, 7).map(f => URL.createObjectURL(f)); im.status = ''; im.prog = 0;
  render();
}
function inferredArea() {
  const c = {};
  st.photos.forEach(p => { const a = p.region && AI.areaOf(p.region); if (a && a !== '해외') c[a] = (c[a] || 0) + 1; });
  const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] >= 5 ? top[0] : '';
}
function isAway(reg) {
  if (!reg) return false;
  if (reg.area === '해외') return true;
  const home = S.get().home ? AI.areaOf(S.get().home) : inferredArea();
  return !!home && reg.area !== home;
}
function assignFolder(p, a) {
  const top = ensureFolder(p.band, a.category, null, true);
  return a.sub ? ensureFolder(p.band, a.sub, top.id, true).id : top.id;
}
async function canvasFromThumb(id) {
  const u = await thumbURL(id); if (!u) return null;
  const im = await PhotoIO.loadImg(u);
  const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  cv.getContext('2d').drawImage(im, 0, 0); return cv;
}
async function runImport() {
  const im = st.imp; if (im.running || !im.files.length) return;
  im.running = true; im.status = '준비 중…'; im.prog = 0; render();
  const upd = (t, pc) => {
    im.status = t; if (pc != null) im.prog = pc;
    const a = app.querySelector('[data-imp-status]'), b = app.querySelector('[data-imp-bar]');
    if (a) a.textContent = t; if (b) b.style.width = im.prog + '%';
  };
  let aiFail = false;
  const useAI = (im.autoCls && !im.targetId) || im.autoTxt;
  if (useAI) {
    try { await AI.load(t => upd(t + ' (처음 한 번, 약 10MB)')); } catch (e) { aiFail = true; }
  }
  const bands = {}, folders = {}; let noDate = 0, n = 0, failed = 0, geo = 0;
  for (let i = 0; i < im.files.length; i++) {
    const file = im.files[i];
    upd(`사진 정리 중 · ${i + 1} / ${im.files.length}`, Math.round(i / im.files.length * 100));
    try {
      const ex = await PhotoIO.readExif(file);
      const prep = await PhotoIO.prepare(file, im.keepOrig);
      const takenAt = ex.date || file.lastModified || Date.now();
      const band = bandOf(takenAt); ensureBand(band);
      const reg = AI.region(ex.lat, ex.lng);
      const p = { id: uid(), createdAt: Date.now(), takenAt, dateSource: ex.date ? 'exif' : 'file', band, folderIds: [], title: '', content: '', autoText: false,
        labelsKo: [], category: '', persons: 0, region: reg ? reg.name : '', lat: ex.lat, lng: ex.lng, w: prep.w, h: prep.h, edit: null, musicId: null, fileName: file.name };
      if (useAI && !aiFail) {
        const a = await AI.analyze(prep.thumbCv, { region: reg, away: isAway(reg) });
        Object.assign(p, { category: a.category, labelsKo: a.labelsKo, persons: a.persons });
        if (im.autoCls && !im.targetId) { const fid = assignFolder(p, a); p.folderIds = [fid]; const nm = folderPathText(fid).split(' › ').slice(1).join(' › '); folders[nm] = (folders[nm] || 0) + 1; }
        if (im.autoTxt) { const t = AI.compose(p); p.title = t.title; p.content = t.content; p.autoText = true; }
      }
      const tf = im.targetId && st.folders.get(im.targetId);
      if (tf) { p.folderIds = [tf.id]; folders[tf.name] = (folders[tf.name] || 0) + 1; }
      if (p.lat != null) geo++;
      await DB.put('blobs', { id: p.id, orig: prep.orig, hi: prep.hi, full: prep.full, thumb: prep.thumb });
      p.keepOrig = !!prep.orig;
      await savePhoto(p);
      bands[band] = (bands[band] || 0) + 1; if (!ex.date) noDate++; n++;
    } catch (e) { failed++; console.warn(file.name, e); }
  }
  const bl = Object.entries(bands).map(([b, c]) => [+b, c]).sort((a, b) => a[0] - b[0]);
  const goBand = (bl.slice().sort((a, b) => b[1] - a[1])[0] || [curBand()])[0];
  (im.urls || []).forEach(u => URL.revokeObjectURL(u));
  st.imp = { files: [], urls: [], running: false, status: '', prog: 0, autoCls: im.autoCls, autoTxt: im.autoTxt, keepOrig: im.keepOrig, targetId: '',
    done: { count: n, bands: bl, folders: Object.entries(folders).sort((a, b) => b[1] - a[1]), noDate, aiFail, goBand, geo, targetId: im.targetId && st.folders.has(im.targetId) ? im.targetId : '' } };
  render();
  if (failed) toast(`${failed}장은 열 수 없는 형식이라 건너뛰었어요`, 4000);
}

/* ── 장소 정하기: 위치 정보가 없는 사진에 지역을 정해 아카이빙 맵에 핀이 꽂히게 ──
   (안드로이드 사진 선택 창은 사진의 위치 정보를 지우고 보내는 경우가 있어요) */
const REGION_OPTS = () => AI.REGIONS.filter(r => !['해운대', '광안리'].includes(r.name));
async function placeForPhotos(ps, label) {
  if (!ps.length) return toast('사진이 없어요');
  const none = ps.filter(p => p.lat == null);
  let target = none.length ? none : ps;
  if (none.length && none.length < ps.length) {
    const w = await listPick('어느 사진에 정할까요?', '', [{ k: 'none', label: `위치가 없는 사진만 (${none.length}장)`, icon: 'map-pin' }, { k: 'all', label: `모든 사진 (${ps.length}장)`, small: '이미 있는 위치도 바꿔요', icon: 'images' }]);
    if (!w) return; if (w === 'all') target = ps;
  }
  const p0 = target.find(p => p.lat != null);
  const pos = await pickPlace(`‘${label}’ 찍은 곳 정하기`, p0 ? { lat: p0.lat, lng: p0.lng, name: p0.placeName || p0.region } : null);
  if (pos === null && typeof L === 'undefined' && !(typeof gmOn === 'function' && gmOn())) return placeByRegion(target);   /* 지도를 못 불러오면 지역 목록으로 */
  if (!pos) return;
  const reg = AI.region(pos.lat, pos.lng);
  /* 구글 검색으로 고른 곳은 장소 번호(placeId)도 저장해, 좌표·이름을 30일 안에 다시 받아 새로 고쳐요 (구글 약관) */
  for (const p of target) { p.lat = pos.lat; p.lng = pos.lng; p.placeName = pos.name || ''; p.region = pos.name || (reg ? reg.name : '') || p.region; p.geoManual = true;
    p.placeId = pos.placeId || ''; p.geoAt = Date.now(); await savePhoto(p); }
  toast(`${target.length}장의 찍은 곳을 ${pos.name ? `‘${pos.name}’으로 ` : ''}정했어요. 아카이빙 맵에 핀이 꽂혀요`, 3200); render();
}
async function placeByRegion(target) {
  const area = await listPick('지역 고르기', '지도를 불러오지 못해 지역으로 정해요', [{ k: 'kr', label: '국내', icon: 'map-trifold' }, { k: 'world', label: '해외', icon: 'globe-hemisphere-east' }]); if (!area) return;
  const opts = REGION_OPTS().filter(r => area === 'kr' ? r.area !== '해외' : r.area === '해외');
  const k = await listPick('어디에서 찍었나요?', '', opts.map(r => ({ k: r.name, label: r.name, small: r.area, icon: 'map-pin' }))); if (!k) return;
  const r = AI.REGIONS.find(x => x.name === k), b0 = r.boxes[0], lat = (b0[0] + b0[1]) / 2, lng = (b0[2] + b0[3]) / 2;
  for (const p of target) { p.lat = lat; p.lng = lng; p.region = r.name; p.placeName = ''; p.geoManual = true; await savePhoto(p); }
  toast(`${target.length}장을 ‘${r.name}’으로 정했어요`, 3200); render();
}

/* ── 유튜브 (무료 키) ── */
async function loadYT(tab) {
  const key = ytKey(); if (!key) return;
  const cacheKey = 'yt-' + tab;
  try { const c = JSON.parse(sessionStorage.getItem(cacheKey) || 'null'); if (c && Date.now() - c.at < 30 * 60000) { st.yt[tab] = c; return; } } catch (e) {}
  st.yt[tab] = { loading: true };
  const base = 'https://www.googleapis.com/youtube/v3/';
  const url = tab === 'popular'
    ? `${base}videos?part=snippet,statistics&chart=mostPopular&regionCode=KR&maxResults=12&key=${encodeURIComponent(key)}`
    : `${base}search?part=snippet&type=video&regionCode=KR&relevanceLanguage=ko&maxResults=12&key=${encodeURIComponent(key)}&` +
      (tab === 'shorts' ? `q=${encodeURIComponent('#shorts')}&videoDuration=short&order=viewCount` : `q=${encodeURIComponent('여행 브이로그|일상 브이로그')}&order=date`);
  try {
    const r = await fetch(url), j = await r.json();
    if (j.error) throw new Error(j.error.errors?.[0]?.reason === 'quotaExceeded' ? '오늘 무료 사용량을 다 썼어요' : (j.error.message || '키를 확인해 주세요'));
    const fmtN = n => n >= 1e8 ? (n / 1e8).toFixed(1) + '억' : n >= 1e4 ? Math.round(n / 1e4) + '만' : String(n);
    const dec = s => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
    const items = (j.items || []).map(v => ({
      id: typeof v.id === 'string' ? v.id : v.id.videoId, title: dec(v.snippet.title), channel: v.snippet.channelTitle,
      thumb: (v.snippet.thumbnails.medium || v.snippet.thumbnails.default).url, views: v.statistics ? fmtN(+v.statistics.viewCount) : ''
    })).filter(v => v.id);
    st.yt[tab] = { items, at: Date.now() };
    try { sessionStorage.setItem(cacheKey, JSON.stringify(st.yt[tab])); } catch (e) {}
  } catch (e) { st.yt[tab] = { err: e.message }; }
  if (location.hash === '#community') render();
}
function ytGuide() {
  const g = sheet(`<h2>무료 YouTube 키 발급 방법</h2><p class="d">구글 계정만 있으면 무료예요. 결제 정보는 넣지 않아도 돼요.</p>
  <ol class="guide">
    <li><a href="https://console.cloud.google.com/" target="_blank" rel="noopener">Google Cloud 콘솔</a>에 구글 계정으로 들어가요.</li>
    <li>위쪽에서 <b>새 프로젝트</b>를 만들어요 (이름 예: 은하수).</li>
    <li>메뉴 <b>API 및 서비스 → 라이브러리</b>에서 <b>YouTube Data API v3</b>를 찾아 <b>사용</b>을 눌러요.</li>
    <li><b>API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → API 키</b>를 눌러요.</li>
    <li>만들어진 키를 복사해 이 앱 <b>설정 → 유튜브 연결</b>에 붙여 넣고 저장해요.</li>
    <li>(권장) 키 설정에서 <b>애플리케이션 제한 → 웹사이트</b>로 이 앱 주소만 허용하면 남이 키를 쓰지 못해요.</li>
  </ol><p class="d">무료 사용량: 하루 10,000점. 인기순 1번 = 1점, 최신순·쇼츠 1번 = 100점이라 하루 수십 번 볼 수 있어요. 한 번 본 목록은 30분 동안 다시 쓰지 않고 기억해요.</p>
  <button class="btn gold full" type="button" data-x>알겠어요</button>`);
  g.el.querySelector('[data-x]').addEventListener('click', () => g.close(null));
}

/* ── 시작 ── */
/* 설치 창을 띄울 수 있다 = 아직 설치 안 됨(지웠을 수도) → 버튼 다시 보이기 */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); st.installEvt = e; if (localStorage.getItem('installed')) { markInstalled(false); render(); } });
/* 크롬(안드로이드)은 이미 설치된 앱인지 알려 줘요 */
if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(l => { if (l.length && !isInstalled()) { markInstalled(true); render(); } }).catch(() => {});
(async () => {
  applyTheme();
  try { Sky.paint(); } catch (e) { /* 배경을 못 그려도 앱은 그대로 */ }
  try { await loadAll(); }
  catch (e) { app.innerHTML = `<section class="view nodock">${emptyCard('저장 공간을 열 수 없어요', '사생활 보호(시크릿) 모드에서는 사진을 저장할 수 없어요. 일반 창에서 열어 주세요.')}</section>`; return; }
  render();
  installFromLink();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    /* 새 판이 올라오면: 앱으로 돌아올 때마다 확인하고, 새 판이 자리 잡으면 화면을 새로 불러와요
       (홈 화면 앱은 껐다 켜지 않고 뒤에 두었다 다시 열면 옛 화면이 그대로 남아 있었어요) */
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    /* 새 판이 자리 잡으면 바로 새로고침하지 않고 위에 안내 띠만 (주소록·사진을 고르고 돌아오는 순간 새로고침되면 고른 것이 사라졌어요) */
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || document.querySelector('.updbar')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'updbar';
      b.innerHTML = `${icoPlain('arrow-clockwise', 's', 'ph-bold')}새 버전이 준비됐어요 · 눌러서 새로 고침`;
      b.addEventListener('click', () => location.reload());
      document.body.appendChild(b);
    });
  }
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
})();
