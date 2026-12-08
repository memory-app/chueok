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
    case 'home': {
      const vb = visibleBands();
      let band = a !== undefined && a !== '' ? +a : (vb.includes(curBand()) ? curBand() : vb[vb.length - 1]);
      if (band === undefined || isNaN(band)) band = curBand();
      html = vHome(band); break;
    }
    case 'band': html = vBandAll(a === 'all' ? 'all' : +a); break;
    case 'f': html = vFolder(a); break;
    case 'all': html = vAll(); break;
    case 'allf': html = vAllFolder(decodeURIComponent(a || '')); break;
    case 'search': html = vSearch(decodeURIComponent(a || '')); break;
    case 'import': html = vImport(); break;
    case 'photo': html = vPhoto(a, b); break;
    case 'edit': html = vEdit(a); break;
    case 'community': html = vCommunity(); if (S.get().ytKey && !st.yt[st.ytTab]) loadYT(st.ytTab); break;
    case 'group': {
      const g = st.groups.get(a);
      if (g && g.unseen) { g.unseen = 0; saveGroup(g); }
      html = vGroup(a); break;
    }
    case 'settings': html = vSettings(); break;
    default: html = vHome(curBand());
  }
  app.innerHTML = html;
  hydrate(app);
  refreshWave();
  afterRender(r);
  window.scrollTo(0, sameView ? (scrollMem.get(h) || window.scrollY) : (scrollMem.get(h) || 0));
}
function afterRender(r) {
  if (r === 'settings' && navigator.storage?.estimate) {
    navigator.storage.estimate().then(e => { const el = app.querySelector('[data-usage]'); if (el) el.textContent = `${st.photos.size}장 · 약 ${Math.round((e.usage || 0) / 1048576)}MB 사용`; });
  }
  if (!S.get().birthY) previewBands();
}
window.addEventListener('hashchange', () => { st.cameFromApp = true; render(); });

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
    ensureBand(next); toast(`${bandLabel(next)} 버튼을 만들었어요`); go('#home/' + next);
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
  impReset: () => { (st.imp?.urls || []).forEach(u => URL.revokeObjectURL(u)); st.imp = null; render(); },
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
  newGroup: async () => {
    const kind = await listPick('무엇을 만들까요?', '', [{ k: 'group', label: '모임', small: '대학동창, 동호회처럼 여러 명', icon: 'users-three' }, { k: 'person', label: '개인', small: '친구 한 명', icon: 'user' }]);
    if (!kind) return;
    const name = await promptBox(kind === 'group' ? '모임 이름' : '친구 이름', kind === 'group' ? '예: 대학동창, 등산 동호회' : '예: 친구A', ''); if (!name) return;
    const ch = await listPick('새 소식 알림 모양', '공개·공유가 생기면 폴더에 이 아이콘과 숫자가 떠요.', [{ k: 'kakao', label: '카톡 모양', icon: 'chat-circle-dots' }, { k: 'sms', label: '문자 모양', icon: 'chat-text' }]);
    const g = { id: uid(), name, kind, channel: ch || 'kakao', members: [], unseen: 0, createdAt: Date.now() };
    await saveGroup(g); go('#group/' + g.id);
  },
  addMember: async el => {
    const g = st.groups.get(el.dataset.id);
    const name = await promptBox('구성원 추가', '이름', '', '예: 서연'); if (!name) return;
    const tel = await promptBox('전화번호 (선택)', '번호를 적거나 비워 두세요', '', '010-0000-0000', 'tel');
    g.members.push({ id: uid(), name, tel: tel || '' }); await saveGroup(g); render();
  },
  addContact: async el => {
    const g = st.groups.get(el.dataset.id);
    try {
      const list = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      list.forEach(c => g.members.push({ id: uid(), name: (c.name && c.name[0]) || '이름 없음', tel: (c.tel && c.tel[0]) || '' }));
      await saveGroup(g); render(); if (list.length) toast(`${list.length}명을 넣었어요`);
    } catch (e) { toast('주소록을 열 수 없어요. 직접 입력해 주세요'); }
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
  install: async () => { if (!st.installEvt) return; st.installEvt.prompt(); await st.installEvt.userChoice; st.installEvt = null; render(); },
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
    { k: 'del', icon: 'trash', label: '삭제', em: '폴더만 지움', warn: true }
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
  if (k === 'public' || k === 'share') { if (!ps.length) return toast('폴더에 사진이 없어요'); sharePhotos(ps.map(p => p.id), k === 'share' ? 'share' : 'public', f.name); }
  if (k === 'del') {
    if (!await confirmBox(`‘${f.name}’ 폴더를 지울까요?`, `${childFolders(id).length ? '하위 폴더도 함께 지워져요. ' : ''}사진은 지워지지 않고 나이대 All 폴더에 남아요.`, '폴더 지우기', true)) return;
    await deleteFolder(id); toast('폴더를 지웠어요'); go('#home/' + f.band);
  }
}
async function bandMenu(b) {
  const k = await listPick(`${bandLabel(b)} · ${bandRange(b)}`, `${photosOfBand(b).length}장`, [{ k: 'open', label: '이 나이대 보기', icon: 'arrow-right' }, { k: 'hide', label: '버튼 숨기기', small: '사진은 그대로, All 탭엔 보여요 · 설정에서 다시 보이기', icon: 'eye-slash' }]);
  if (k === 'open') go('#home/' + b);
  if (k === 'hide') {
    const s = S.get(); if (visibleBands().length <= 1) return toast('나이대 버튼을 하나는 남겨 주세요');
    S.set({ hidden: [...s.hidden, b] }); toast(`${bandLabel(b)} 버튼을 숨겼어요 (설정에서 다시 보이기)`);
    go('#home/' + visibleBands().slice(-1)[0]);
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
      const nm = ((p.title || '추억') + '_' + fmtDate(p.takenAt).replace(/\./g, '')).replace(/[\\/:*?"<>|\s·]+/g, '_') + '.jpg';
      files.push(await PhotoIO.bake(r.full, filterCss(p.edit), nm));
    }
    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({ files, title: '추억 갤러리' });
    } else {
      files.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); });
      toast('이 브라우저는 공유창이 없어 사진을 내려받았어요. 휴대폰 크롬·사파리에서는 카톡·문자로 바로 보낼 수 있어요', 4500);
    }
  } catch (e) { if (e.name !== 'AbortError') toast('보내지 못했어요: ' + e.message); }
}

/* ── 공개·공유 (시험: 기록과 알림 표시만) ── */
async function sharePhotos(ids, type, folderName) {
  const gids = await targetPicker(type); if (!gids) return;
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
  if (im.autoCls || im.autoTxt) {
    try { await AI.load(t => upd(t + ' (처음 한 번, 약 10MB)')); } catch (e) { aiFail = true; }
  }
  const bands = {}, folders = {}; let noDate = 0, n = 0, failed = 0;
  for (let i = 0; i < im.files.length; i++) {
    const file = im.files[i];
    upd(`사진 정리 중 · ${i + 1} / ${im.files.length}`, Math.round(i / im.files.length * 100));
    try {
      const ex = await PhotoIO.readExif(file);
      const prep = await PhotoIO.prepare(file);
      const takenAt = ex.date || file.lastModified || Date.now();
      const band = bandOf(takenAt); ensureBand(band);
      const reg = AI.region(ex.lat, ex.lng);
      const p = { id: uid(), createdAt: Date.now(), takenAt, dateSource: ex.date ? 'exif' : 'file', band, folderIds: [], title: '', content: '', autoText: false,
        labelsKo: [], category: '', persons: 0, region: reg ? reg.name : '', lat: ex.lat, lng: ex.lng, w: prep.w, h: prep.h, edit: null, musicId: null, fileName: file.name };
      if (im.autoCls || im.autoTxt) {
        const a = await AI.analyze(prep.thumbCv, { region: reg, away: isAway(reg) });
        Object.assign(p, { category: a.category, labelsKo: a.labelsKo, persons: a.persons });
        if (im.autoCls) { const fid = assignFolder(p, a); p.folderIds = [fid]; const nm = folderPathText(fid).split(' › ').slice(1).join(' › '); folders[nm] = (folders[nm] || 0) + 1; }
        if (im.autoTxt) { const t = AI.compose(p); p.title = t.title; p.content = t.content; p.autoText = true; }
      }
      await DB.put('blobs', { id: p.id, full: prep.full, thumb: prep.thumb });
      await savePhoto(p);
      bands[band] = (bands[band] || 0) + 1; if (!ex.date) noDate++; n++;
    } catch (e) { failed++; console.warn(file.name, e); }
  }
  const bl = Object.entries(bands).map(([b, c]) => [+b, c]).sort((a, b) => a[0] - b[0]);
  const goBand = (bl.slice().sort((a, b) => b[1] - a[1])[0] || [curBand()])[0];
  (im.urls || []).forEach(u => URL.revokeObjectURL(u));
  st.imp = { files: [], urls: [], running: false, status: '', prog: 0, autoCls: im.autoCls, autoTxt: im.autoTxt,
    done: { count: n, bands: bl, folders: Object.entries(folders).sort((a, b) => b[1] - a[1]), noDate, aiFail, goBand } };
  render();
  if (failed) toast(`${failed}장은 열 수 없는 형식이라 건너뛰었어요`, 4000);
}

/* ── 유튜브 (무료 키) ── */
async function loadYT(tab) {
  const key = S.get().ytKey; if (!key) return;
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
    <li>위쪽에서 <b>새 프로젝트</b>를 만들어요 (이름 예: 추억갤러리).</li>
    <li>메뉴 <b>API 및 서비스 → 라이브러리</b>에서 <b>YouTube Data API v3</b>를 찾아 <b>사용</b>을 눌러요.</li>
    <li><b>API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → API 키</b>를 눌러요.</li>
    <li>만들어진 키를 복사해 이 앱 <b>설정 → 유튜브 연결</b>에 붙여 넣고 저장해요.</li>
    <li>(권장) 키 설정에서 <b>애플리케이션 제한 → 웹사이트</b>로 이 앱 주소만 허용하면 남이 키를 쓰지 못해요.</li>
  </ol><p class="d">무료 사용량: 하루 10,000점. 인기순 1번 = 1점, 최신순·쇼츠 1번 = 100점이라 하루 수십 번 볼 수 있어요. 한 번 본 목록은 30분 동안 다시 쓰지 않고 기억해요.</p>
  <button class="btn gold full" type="button" data-x>알겠어요</button>`);
  g.el.querySelector('[data-x]').addEventListener('click', () => g.close(null));
}

/* ── 시작 ── */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); st.installEvt = e; });
(async () => {
  applyTheme();
  try { await loadAll(); }
  catch (e) { app.innerHTML = `<section class="view nodock">${emptyCard('저장 공간을 열 수 없어요', '사생활 보호(시크릿) 모드에서는 사진을 저장할 수 없어요. 일반 창에서 열어 주세요.')}</section>`; return; }
  render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
})();
