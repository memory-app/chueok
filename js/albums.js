/* ── 홈 › 나이대별 추억 앨범 ──
   앨범 목록(이름·나이대·사진 번호)은 설정(S.albums)에, 사진 파일은 blobs 보관함에 'al_…' 번호로 저장해요.
   폴더 사진과 따로 보관돼서 나이대·폴더에는 섞이지 않아요. 앨범 1개에 사진 10장까지.
   앨범은 '앨범 추가'를 눌렀을 때만 만들어지고, 위·아래 버튼으로 순서를 바꿔요. */
const ALBUM_MAX = 10;
function albums() {
  let l = S.get().albums;
  if (!Array.isArray(l)) l = [];
  /* 예전 판: 처음부터 만들어 두던 빈 앨범 5개는 지우고, 사진이 든 앨범엔 나이대를 붙여요 (한 번만) */
  if (!S.get().albumsV2) {
    l = l.filter(a => a.items && a.items.length).map(a => ({ ...a, band: a.band ?? curBand() }));
    S.set({ albums: l, albumsV2: true });
  }
  /* 기본 앨범 '지난 추억': 다른 앨범과 똑같은 보통 앨범 (+ 로 직접 넣어요). 모든 나이대에 보여요 */
  if (!S.get().albumsV3) {
    const t = l.find(a => a.id === '__today');
    if (t) Object.assign(t, { id: PAST_ID, name: '지난 추억', band: 'all', items: [] });
    else if (!l.some(a => a.id === PAST_ID)) l.unshift({ id: PAST_ID, name: '지난 추억', band: 'all', items: [] });
    S.set({ albums: l, albumsV3: true });
  }
  return l;
}
const PAST_ID = 'past';
const albumBandKo = b => b === 'all' ? '모든 나이대' : bandKo(b);
const saveAlbums = l => S.set({ albums: l });
const albumOf = id => albums().find(a => a.id === id);
const albumsOfBand = b => albums().filter(a => a.band === 'all' || b === 'all' || a.band === b);
const moveBtns = (id, i, n) => `<button class="ib sm" type="button" data-act="albumMove" data-id="${id}" data-d="-1" aria-label="위로"${i === 0 ? ' disabled' : ''}>${icoPlain('caret-up', '', 'ph-bold')}</button>
      <button class="ib sm" type="button" data-act="albumMove" data-id="${id}" data-d="1" aria-label="아래로"${i === n - 1 ? ' disabled' : ''}>${icoPlain('caret-down', '', 'ph-bold')}</button>`;

/* 홈: '00대의 추억' 줄(오른쪽 위 앨범 추가) · 지난 추억 · 내가 만든 앨범들 (모두 같은 액자 모양) */
function albumSection(b) {
  const l = albumsOfBand(b);
  return `<div class="row"><h2>${albumBandKo(b)}의 추억 <small>${l.length ? '앨범 ' + l.length + '개' : ''}</small></h2>
      <button class="chip goldf" type="button" data-act="albumAdd" data-band="${b}">${icoPlain('plus', 's')}앨범 추가</button></div>
    ${l.map((a, i) => albumCard(a, i, l.length)).join('')}
    ${l.length ? '' : `<p class="note" style="margin:10px 18px 14px">‘앨범 추가’를 누르면 ${b === 'all' ? '' : bandKo(b) + ' '}앨범이 생겨요. 앨범마다 사진을 ${ALBUM_MAX}장까지 넣을 수 있어요.</p>`}`;
}
function albumCard(a, i, n) {
  const add = a.items.length < ALBUM_MAX ? `<label class="slide aadd" aria-label="${esc(a.name)} 앨범에 사진 넣기">
      <span class="pl">${icoPlain('plus', '', 'ph-bold')}</span><b>사진 넣기</b><small>${a.items.length}/${ALBUM_MAX}장 · 여러 장 골라도 돼요</small>
      <input type="file" accept="image/*" multiple hidden data-album="${a.id}"></label>` : '';
  const total = a.items.length + (add ? 1 : 0);
  return `<div class="frame today alb">${FRAME_CN}
    <div class="lbl">${icoPlain('sparkle', 's', 'ph-fill')}${esc(a.name)}${icoPlain('sparkle', 's', 'ph-fill')}</div>
    <div class="actl">
      ${moveBtns(a.id, i, n)}
      <button class="ib sm" type="button" data-act="go" data-to="#album/${a.id}" aria-label="${esc(a.name)} 앨범 사진 넣기·빼기·순서 바꾸기">${icoPlain('pencil-simple', '', 'ph-bold')}</button>
      <button class="ib sm" type="button" data-act="albumMenu" data-id="${a.id}" aria-label="${esc(a.name)} 앨범 메뉴">${icon('dots-three')}</button></div>
    <div class="slides" data-slides>${a.items.map((pid, k) => `<button class="slide" type="button" data-act="albumItem" data-al="${a.id}" data-id="${pid}">
      <img data-full="${pid}" alt=""><span class="ov"><b>${k + 1} / ${a.items.length}</b>${esc(albumBandKo(a.band))} · ${esc(a.name)}</span></button>`).join('')}${add}</div>
    ${total > 1 ? `<div class="dots">${Array.from({ length: total }, (_, k) => `<i${k ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>`;
}

/* 갤러리에서 고른 사진 → 고화질·화면용·목록용으로 줄여 보관 */
app.addEventListener('change', async e => {
  const inp = e.target; if (!inp.matches('[data-album]')) return;
  const a = albumOf(inp.dataset.album); if (!a) return;
  const room = ALBUM_MAX - a.items.length;
  const files = [...inp.files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(f.name));
  inp.value = '';
  if (!files.length) return;
  if (files.length > room) toast(`앨범에는 ${ALBUM_MAX}장까지 넣을 수 있어 앞의 ${room}장만 넣을게요`, 3200);
  toast('사진을 넣는 중…', 8000);
  let ok = 0;
  for (const f of files.slice(0, room)) {
    try {
      const p = await PhotoIO.prepare(f, false), id = 'al_' + uid();
      await DB.put('blobs', { id, hi: p.hi, full: p.full, thumb: p.thumb });
      const l = albums(), cur = l.find(x => x.id === a.id); if (!cur) break;
      cur.items.push(id); saveAlbums(l); ok++;
    } catch (err) { toast('열 수 없는 사진이 있어요'); }
  }
  render();
  if (ok) {
    toast(`‘${a.name}’에 ${ok}장을 넣었어요`);
    /* 방금 넣은 사진이 보이게 그 앨범을 그 사진 칸으로 */
    const card = app.querySelector(`[data-album="${a.id}"]`)?.closest('.alb') || [...app.querySelectorAll('.alb')].find(c => c.querySelector(`[data-al="${a.id}"]`));
    const sl = card && card.querySelector('[data-slides]');
    if (sl) { const n = albumOf(a.id).items.length; sl.scrollLeft = sl.clientWidth * (n - 1); }
  }
});

/* 앨범 사진 크게 보기 */
async function openAlbumPhoto(id) {
  const r = await DB.get('blobs', id); if (!r) return;
  const url = URL.createObjectURL(r.hi || r.full);
  const v = document.createElement('div');
  v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', '사진 크게 보기');
  v.innerHTML = `<img alt="" src="${url}" draggable="false" style="touch-action:pinch-zoom">
    <div class="vtop"><span>추억 앨범</span><button class="ib" type="button" data-x aria-label="닫기">${icoPlain('x', '', 'ph-bold')}</button></div>`;
  document.body.appendChild(v);
  const close = () => { v.remove(); URL.revokeObjectURL(url); };
  v.querySelector('[data-x]').addEventListener('click', close);
  v.addEventListener('click', e => { if (e.target === v) close(); });
}
const bandOptions = () => [{ k: 'all', label: '모든 나이대', small: '어느 나이대를 눌러도 보여요', icon: 'squares-four' }, ...visibleBands().map(b => ({ k: String(b), label: bandLabel(b), small: bandRange(b), icon: 'calendar-blank' }))];
const toBand = k => k === 'all' ? 'all' : +k;

Object.assign(ACT, {
  albumAdd: async el => {
    let band = el.dataset.band === 'all' ? null : +el.dataset.band;
    if (band == null) { const k = await listPick('어느 나이대 앨범인가요?', '', bandOptions()); if (k == null) return; band = toBand(k); }
    const name = await promptBox(`${albumBandKo(band)} 앨범 추가`, '앨범 이름', '', '예: 졸업식, 제주 여행'); if (!name) return;
    const l = albums(); l.push({ id: uid(), name: name.trim().slice(0, 20), band, items: [] }); saveAlbums(l);
    render(); toast('앨범을 만들었어요. + 칸을 눌러 사진을 넣어 보세요');
  },
  /* 위·아래로: 지금 보이는 나이대의 앨범끼리 자리를 바꿔요 */
  albumMove: el => {
    const l = albums(), b = homeBand(), vis = l.filter(a => a.band === 'all' || b === 'all' || a.band === b);
    const i = vis.findIndex(a => a.id === el.dataset.id), j = i + (+el.dataset.d);
    if (i < 0 || j < 0 || j >= vis.length) return;
    const gi = l.indexOf(vis[i]), gj = l.indexOf(vis[j]);
    [l[gi], l[gj]] = [l[gj], l[gi]]; saveAlbums(l); render();
  },
  albumMenu: async el => {
    const a = albumOf(el.dataset.id); if (!a) return;
    const k = await listPick(a.name, `${albumBandKo(a.band)} · 사진 ${a.items.length}/${ALBUM_MAX}장`, [{ k: 'edit', label: '사진 넣기·빼기·순서 바꾸기', icon: 'images' }, { k: 'ren', label: '이름 바꾸기', icon: 'pencil-simple' }, { k: 'band', label: '나이대 바꾸기', small: '지금 ' + (a.band === 'all' ? '모든 나이대' : bandLabel(a.band)), icon: 'calendar-blank' }, { k: 'del', label: '앨범 지우기', small: '앨범에 넣은 사진도 함께 지워져요 (갤러리 원본은 그대로)', icon: 'trash' }]);
    if (k === 'edit') return go('#album/' + a.id);
    if (k === 'ren') {
      const n = await promptBox('앨범 이름 바꾸기', '앨범 이름', a.name); if (!n) return;
      a.name = n.trim().slice(0, 20); saveAlbums(albums()); render();
    }
    if (k === 'band') {
      const nb = await listPick('어느 나이대로 옮길까요?', '', bandOptions()); if (nb == null) return;
      a.band = toBand(nb); saveAlbums(albums()); toast(`${a.band === 'all' ? '모든 나이대' : bandLabel(a.band)}로 옮겼어요`); render();
    }
    if (k === 'del') {
      if (!await confirmBox(`‘${a.name}’ 앨범을 지울까요?`, `앨범에 넣은 사진 ${a.items.length}장도 앱에서 지워지고 되돌릴 수 없어요. 휴대폰 갤러리의 원본은 그대로예요.`, '앨범 지우기', true)) return;
      for (const id of a.items) { await DB.del('blobs', id).catch(() => {}); dropAlbumURL(id); }
      saveAlbums(albums().filter(x => x.id !== a.id)); render(); toast('앨범을 지웠어요');
    }
  },
  albumItem: async el => {
    const a = albumOf(el.dataset.al), id = el.dataset.id; if (!a) return;
    const k = await listPick(a.name, '', [{ k: 'view', label: '크게 보기', icon: 'magnifying-glass-plus' }, { k: 'first', label: '맨 앞으로', small: '앨범의 첫 사진이 돼요', icon: 'arrow-line-left' }, { k: 'edit', label: '순서 바꾸기·넣기·빼기', small: '앨범 편집 화면으로', icon: 'images' }, { k: 'del', label: '앨범에서 빼기', small: '앱에서 지워져요 (갤러리 원본은 그대로)', icon: 'trash' }]);
    if (k === 'view') openAlbumPhoto(id);
    if (k === 'first') { a.items = [id, ...a.items.filter(x => x !== id)]; saveAlbums(albums()); render(); }
    if (k === 'edit') go('#album/' + a.id);
    if (k === 'del') {
      a.items = a.items.filter(x => x !== id); saveAlbums(albums());
      await DB.del('blobs', id).catch(() => {}); dropAlbumURL(id); render(); toast('앨범에서 뺐어요');
    }
  }
});
/* ── 앨범 편집 화면: 사진 넣기(갤러리·내 보관소) · 빼기 · 순서 바꾸기 ── */
function vAlbum(id) {
  const a = albumOf(id); if (!a) return vMissing('앨범을 찾을 수 없어요');
  const n = a.items.length, room = ALBUM_MAX - n;
  const cells = a.items.map((pid, k) => `<div class="aitem">
      <button class="apic" type="button" data-act="albumView" data-id="${pid}" aria-label="${k + 1}번째 사진 크게 보기">${ph(pid)}<span class="num">${k + 1}</span></button>
      <div class="aops">
        <button class="ib sm" type="button" data-act="albumShift" data-al="${a.id}" data-id="${pid}" data-d="-1" aria-label="앞으로"${k === 0 ? ' disabled' : ''}>${icoPlain('caret-left', '', 'ph-bold')}</button>
        <button class="ib sm warn" type="button" data-act="albumDrop" data-al="${a.id}" data-id="${pid}" aria-label="앨범에서 빼기">${icoPlain('x', '', 'ph-bold')}</button>
        <button class="ib sm" type="button" data-act="albumShift" data-al="${a.id}" data-id="${pid}" data-d="1" aria-label="뒤로"${k === n - 1 ? ' disabled' : ''}>${icoPlain('caret-right', '', 'ph-bold')}</button></div></div>`).join('');
  return `<section class="view">${header(esc(a.name), { back: '#home', sub: `${esc(albumBandKo(a.band))} · ${n}/${ALBUM_MAX}장` })}
    <p class="note" style="margin:0 18px 12px">${n ? '◀ ▶ 로 순서를 바꾸고, ✕ 로 앨범에서 빼요. 사진을 누르면 크게 보여요.' : '아직 사진이 없어요. 아래에서 사진을 넣어 보세요.'}</p>
    ${n ? `<div class="agrid">${cells}</div>` : ''}
    ${room > 0 ? `<div class="cbtns">
      <label class="btn gold big">${icoPlain('images', '', 'ph-fill')}갤러리에서 넣기<input type="file" accept="image/*" multiple hidden data-album="${a.id}"></label>
      <button class="btn big" type="button" data-act="albumFromArchive" data-al="${a.id}">${icon('archive')}내 보관소 사진에서 넣기</button>
      <p class="note" style="text-align:center;margin:2px 0 0">${room}장 더 넣을 수 있어요 (앨범 하나에 ${ALBUM_MAX}장까지)</p></div>`
      : `<p class="note" style="margin:6px 18px;text-align:center">앨범이 가득 찼어요 (${ALBUM_MAX}장). 넣으려면 먼저 한 장을 빼 주세요.</p>`}
  </section>${dock()}`;
}
/* 내 보관소 사진 고르기 → 앨범용으로 복사 (원래 사진은 그대로) */
async function albumFromArchive(alId) {
  const a = albumOf(alId); if (!a) return;
  const room = ALBUM_MAX - a.items.length; if (room <= 0) return toast('앨범이 가득 찼어요');
  const ps = [...st.photos.values()].filter(p => a.band === 'all' || p.band === a.band).sort((x, y) => (y.takenAt || 0) - (x.takenAt || 0));
  if (!ps.length) return toast(a.band === 'all' ? '내 보관소에 사진이 없어요' : `${bandKo(a.band)} 사진이 내 보관소에 없어요`);
  const chosen = [];
  const s = sheet(`<h2>내 보관소에서 넣기</h2><p class="d">${esc(albumBandKo(a.band))} 사진 ${ps.length}장 · <b data-cnt>0</b>/${room}장 골랐어요</p>
    <div class="apick">${ps.slice(0, 300).map(p => `<button type="button" data-p="${p.id}" aria-label="${esc(p.title || '사진')}">${ph(p.id)}<i class="ck">${icoPlain('check', 's', 'ph-bold')}</i></button>`).join('')}</div>
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">취소</button><button class="btn gold" type="button" data-x="1" disabled>넣기</button></div>`);
  const ok = s.el.querySelector('[data-x="1"]'), cnt = s.el.querySelector('[data-cnt]');
  s.el.addEventListener('click', e => {
    const b = e.target.closest('[data-p]'), x = e.target.closest('[data-x]');
    if (b) {
      const i = chosen.indexOf(b.dataset.p);
      if (i >= 0) chosen.splice(i, 1); else { if (chosen.length >= room) return toast(`${room}장까지 고를 수 있어요`); chosen.push(b.dataset.p); }
      s.el.querySelectorAll('[data-p]').forEach(z => { const k = chosen.indexOf(z.dataset.p); z.classList.toggle('on', k >= 0); z.querySelector('.ck').dataset.n = k >= 0 ? k + 1 : ''; });
      cnt.textContent = chosen.length; ok.disabled = !chosen.length;
    }
    if (x) s.close(x.dataset.x === '1' ? chosen.slice() : null);
  });
  const pick = await s.closed; if (!pick || !pick.length) return;
  let n = 0;
  for (const pid of pick) {
    const r = await DB.get('blobs', pid); if (!r || !r.thumb) continue;
    const id = 'al_' + uid();
    await DB.put('blobs', { id, hi: r.hi || r.full, full: r.full, thumb: r.thumb });
    const l = albums(), cur = l.find(x => x.id === a.id); if (!cur || cur.items.length >= ALBUM_MAX) break;
    cur.items.push(id); saveAlbums(l); n++;
  }
  render(); if (n) toast(`‘${a.name}’에 ${n}장을 넣었어요`);
}
Object.assign(ACT, {
  albumView: el => openAlbumPhoto(el.dataset.id),
  albumShift: el => {
    const l = albums(), a = l.find(x => x.id === el.dataset.al); if (!a) return;
    const i = a.items.indexOf(el.dataset.id), j = i + (+el.dataset.d);
    if (i < 0 || j < 0 || j >= a.items.length) return;
    [a.items[i], a.items[j]] = [a.items[j], a.items[i]]; saveAlbums(l); render();
  },
  albumDrop: async el => {
    const l = albums(), a = l.find(x => x.id === el.dataset.al); if (!a) return;
    if (!await confirmBox('이 사진을 앨범에서 뺄까요?', '앨범에 넣은 사진만 지워져요. 내 보관소와 휴대폰 갤러리의 사진은 그대로예요.', '빼기', true)) return;
    a.items = a.items.filter(x => x !== el.dataset.id); saveAlbums(l);
    await DB.del('blobs', el.dataset.id).catch(() => {}); dropAlbumURL(el.dataset.id); render(); toast('앨범에서 뺐어요');
  },
  albumFromArchive: el => albumFromArchive(el.dataset.al)
});
function dropAlbumURL(id) {
  for (const m of [st.thumbURL, st.fullURL]) { const u = m.get(id); if (u) { URL.revokeObjectURL(u); m.delete(id); } }
}
