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
    const k = await listPick(a.name, `${albumBandKo(a.band)} · 사진 ${a.items.length}/${ALBUM_MAX}장`, [{ k: 'ren', label: '이름 바꾸기', icon: 'pencil-simple' }, { k: 'band', label: '나이대 바꾸기', small: '지금 ' + (a.band === 'all' ? '모든 나이대' : bandLabel(a.band)), icon: 'calendar-blank' }, { k: 'del', label: '앨범 지우기', small: '앨범에 넣은 사진도 함께 지워져요 (갤러리 원본은 그대로)', icon: 'trash' }]);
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
    const k = await listPick(a.name, '', [{ k: 'view', label: '크게 보기', icon: 'magnifying-glass-plus' }, { k: 'first', label: '맨 앞으로', small: '앨범의 첫 사진이 돼요', icon: 'arrow-line-left' }, { k: 'del', label: '앨범에서 빼기', small: '앱에서 지워져요 (갤러리 원본은 그대로)', icon: 'trash' }]);
    if (k === 'view') openAlbumPhoto(id);
    if (k === 'first') { a.items = [id, ...a.items.filter(x => x !== id)]; saveAlbums(albums()); render(); }
    if (k === 'del') {
      a.items = a.items.filter(x => x !== id); saveAlbums(albums());
      await DB.del('blobs', id).catch(() => {}); dropAlbumURL(id); render(); toast('앨범에서 뺐어요');
    }
  }
});
function dropAlbumURL(id) {
  for (const m of [st.thumbURL, st.fullURL]) { const u = m.get(id); if (u) { URL.revokeObjectURL(u); m.delete(id); } }
}
