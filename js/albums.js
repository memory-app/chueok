/* ── 홈 › 다시보는 추억 앨범 ──
   앨범 목록(이름·사진 번호)은 설정(S.albums)에, 사진 파일은 blobs 보관함에 'al_…' 번호로 저장해요.
   폴더 사진과 따로 보관돼서 나이대·폴더에는 섞이지 않아요. 앨범 1개에 사진 10장까지. */
const ALBUM_MAX = 10;
const ALBUM_DEFAULT = ['가족', '여행', '친구', '일상', '특별한 날'];
function albums() {
  let l = S.get().albums;
  if (!Array.isArray(l)) { l = ALBUM_DEFAULT.map(name => ({ id: uid(), name, items: [] })); S.set({ albums: l }); }
  return l;
}
const saveAlbums = l => S.set({ albums: l });
const albumOf = id => albums().find(a => a.id === id);

function albumSection() {
  const l = albums();
  return `<div class="row"><h2>다시보는 추억 <small>앨범 ${l.length}개</small></h2>
      <button class="chip goldf" type="button" data-act="albumAdd">${icoPlain('plus', 's')}앨범 추가</button></div>
    <div class="albums">${l.map(a => `<div class="album">
      <div class="ahd"><b>${esc(a.name)}</b><small>${a.items.length}/${ALBUM_MAX}</small>
        <button class="ib sm" type="button" data-act="albumMenu" data-id="${a.id}" aria-label="${esc(a.name)} 앨범 메뉴">${icon('dots-three')}</button></div>
      <div class="astrip">${a.items.map(pid => `<button class="aslot" type="button" data-act="albumItem" data-al="${a.id}" data-id="${pid}" aria-label="사진 보기">${ph(pid)}</button>`).join('')}
        ${a.items.length < ALBUM_MAX ? `<label class="aslot add" aria-label="${esc(a.name)} 앨범에 사진 넣기">${icoPlain('plus', '', 'ph-bold')}
          <input type="file" accept="image/*" multiple hidden data-album="${a.id}"></label>` : ''}</div></div>`).join('')}</div>`;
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
  let ok = 0;
  for (const f of files.slice(0, room)) {
    try {
      const p = await PhotoIO.prepare(f, false), id = 'al_' + uid();
      await DB.put('blobs', { id, hi: p.hi, full: p.full, thumb: p.thumb });
      a.items.push(id); ok++;
      saveAlbums(albums()); render();
    } catch (err) { toast('열 수 없는 사진이 있어요'); }
  }
  if (ok) toast(`‘${a.name}’에 ${ok}장을 넣었어요`);
});

/* 앨범 사진 크게 보기 */
async function openAlbumPhoto(id) {
  const r = await DB.get('blobs', id); if (!r) return;
  const url = URL.createObjectURL(r.hi || r.full);
  const v = document.createElement('div');
  v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', '사진 크게 보기');
  v.innerHTML = `<img alt="" src="${url}" draggable="false" style="touch-action:pinch-zoom">
    <div class="vtop"><span>다시보는 추억</span><button class="ib" type="button" data-x aria-label="닫기">${icoPlain('x', '', 'ph-bold')}</button></div>`;
  document.body.appendChild(v);
  const close = () => { v.remove(); URL.revokeObjectURL(url); };
  v.querySelector('[data-x]').addEventListener('click', close);
  v.addEventListener('click', e => { if (e.target === v) close(); });
}

Object.assign(ACT, {
  albumAdd: async () => {
    const name = await promptBox('앨범 추가', '앨범 이름', '', '예: 졸업식, 제주 여행'); if (!name) return;
    const l = albums(); l.push({ id: uid(), name: name.trim().slice(0, 20), items: [] }); saveAlbums(l);
    render(); toast('앨범을 만들었어요. + 를 눌러 사진을 넣어 보세요');
  },
  albumMenu: async el => {
    const a = albumOf(el.dataset.id); if (!a) return;
    const k = await listPick(a.name, `사진 ${a.items.length}/${ALBUM_MAX}장`, [{ k: 'ren', label: '이름 바꾸기', icon: 'pencil-simple' }, { k: 'del', label: '앨범 지우기', small: '앨범에 넣은 사진도 함께 지워져요 (갤러리 원본은 그대로)', icon: 'trash' }]);
    if (k === 'ren') {
      const n = await promptBox('앨범 이름 바꾸기', '앨범 이름', a.name); if (!n) return;
      a.name = n.trim().slice(0, 20); saveAlbums(albums()); render();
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
