/* 아카이빙 맵 · 내 보관소 · 프로필 설정 · 친구 보관소 · 대화 · 친구 찾기
   (친구·대화·공개는 테스트 서버(js/cloud.js)가 연결돼 있을 때 동작해요) */

const CS = () => Cloud.state;
const cloudOn = () => Cloud.configured();
const signedIn = () => cloudOn() && !!CS().user;
st.cloud = CS();
st.users = {};          /* 친구 보관소 불러온 것: uid → { loading, u, mem, err } */
st.myMem = null;        /* 내가 공개한 기억 (서버) */
st.mapView = '';        /* 'world' | 'korea' ('' = 사진 위치에 맞춰 자동) */
st.mapBand = 'all';

/* ── 프로필 테두리 (그림: img/ring-gems.webp · img/ring-stars.webp, 원본 프로필테두리_1·2를 다듬은 것) ──
   사진은 테두리 그림 아래에 깔고, 테두리 가운데 구멍으로 보이게 해요.
   gems: 보석 고리 + 리본 + 사진기 (프로필 설정) / 아니면 별자리 고리만 (내 보관소·친구 보관소) */
const ringImg = gems => `<img class="ringimg" src="img/ring-${gems ? 'gems' : 'stars'}.webp" alt="" aria-hidden="true" draggable="false">`;
const sparkle = (x, y, k) => `<path d="M${x} ${y - k * 2.2}Q${x + k * .3} ${y - k * .3} ${x + k * 2.2} ${y}Q${x + k * .3} ${y + k * .3} ${x} ${y + k * 2.2}Q${x - k * .3} ${y + k * .3} ${x - k * 2.2} ${y}Q${x - k * .3} ${y - k * .3} ${x} ${y - k * 2.2}z" fill="#fff3cf" opacity=".95"/>`;
function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

/* 내 보관소 프로필 뒤 별자리 배경 (왼쪽·오른쪽 별자리 + 반짝이는 별) */
function constellationBg() {
  const L = [[38, 92], [62, 70], [80, 84], [104, 62], [96, 112], [70, 126], [52, 150]], Rr = [[296, 58], [322, 82], [312, 112], [340, 128], [356, 100], [334, 156], [302, 168]];
  const line = ps => `<polyline points="${ps.map(p => p.join(',')).join(' ')}" fill="none" stroke="url(#gmGold)" stroke-width=".9" opacity=".7"/>` + ps.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i % 2 ? 1.6 : 2.3}" fill="#fff4d2"/>`).join('');
  const rnd = seeded(5), dots = Array.from({ length: 46 }, () => `<circle cx="${(rnd() * 390).toFixed(0)}" cy="${(rnd() * 230).toFixed(0)}" r="${(.4 + rnd() * 1.1).toFixed(1)}" fill="#ffe9b8" opacity="${(.35 + rnd() * .6).toFixed(2)}"/>`).join('');
  return `<svg class="cbg" viewBox="0 0 390 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="cbgGlow" cx="50%" cy="48%" r="45%"><stop offset="0" stop-color="#f6d58f" stop-opacity=".22"/><stop offset="1" stop-color="#f6d58f" stop-opacity="0"/></radialGradient></defs>
    <rect width="390" height="230" fill="url(#cbgGlow)"/>${dots}${line(L)}${line(Rr)}
    ${sparkle(120, 40, 3.2)}${sparkle(270, 30, 2.6)}${sparkle(30, 190, 2.4)}${sparkle(364, 196, 3)}${sparkle(150, 200, 1.8)}${sparkle(250, 186, 2.2)}</svg>`;
}
const bigAvatar = (pf, opt = {}) => `<div class="pfring${opt.gems ? ' gems' : ''}"><span class="pfimg">${avatarIn(pf)}</span>${ringImg(!!opt.gems)}${opt.camera || ''}</div>`;

/* ── 커뮤니티 · 친구 탭 ── */
function loginCard(why) {
  const kakao = /KAKAOTALK/i.test(navigator.userAgent);
  return `<div class="logincard"><div class="orb">${icon('planet')}</div>
    <h3>테스트 서버에 로그인</h3><p>${why || '로그인하면 친구를 등록하고, 내 보관소의 공개한 기억을 친구가 보고, 대화를 나눌 수 있어요.'}</p>
    <button class="btn gold full" type="button" data-act="cloudGoogle">${icoPlain('google-logo', '', 'ph-bold')}구글 계정으로 로그인</button>
    ${kakao ? '<p class="note" style="margin:8px 0 0">카카오톡 안에서는 구글 로그인이 막혀 있어요. 아래 버튼으로 크롬(아이폰은 사파리)에서 열어 로그인해 주세요.</p><button class="btn full" type="button" data-act="openOutside" style="margin-top:8px">' + icon('arrow-square-out') + '바깥 브라우저로 열기</button>' : ''}</div>`;
}
const notConfigured = () => `<div class="logincard"><div class="orb">${icon('plugs')}</div><h3>테스트 서버가 아직 연결되지 않았어요</h3>
  <p>친구 등록·대화·공개한 기억 보기는 무료 테스트 서버(Firebase)를 연결하면 켜져요. 연결 방법은 <b>서버_설정_안내.md</b>에 있어요.</p></div>`;
function userRow(u, extra = '') {
  return `<button class="pp" type="button" data-act="go" data-to="#u/${esc(u.uid)}"><span class="av">${avatarIn(u, '?')}</span>
    <span class="f"><b>${esc(u.name || '이름 없음')}</b><small>${esc(u.status || (u.code ? '친구 코드 ' + u.code : ''))}</small></span>${extra}</button>`;
}
function comFriends() {
  const people = [...st.groups.values()].filter(g => g.kind === 'person').sort(byName);
  let cloud;
  if (!cloudOn()) cloud = notConfigured();
  else if (!CS().ready) cloud = '<p class="note">테스트 서버에 연결하는 중…</p>';
  else if (!CS().user) cloud = loginCard();
  else {
    const me = CS().me || {}, f = st.ffind || null;
    cloud = `<div class="invitebox"><button class="btn gold full big" type="button" data-act="inviteFriend">${icoPlain('chat-circle-dots', '', 'ph-fill')}카톡으로 친구 초대하기</button>
        <p class="note">카톡 친구 목록에서 골라 보내세요. 친구가 링크를 열고 로그인하면 <b>바로 서로 친구</b>가 돼요.</p></div>
      <form class="search" data-form="ffind" role="search">${icon('magnifying-glass')}<input type="search" name="q" value="${esc(f ? f.q : '')}" placeholder="이름이나 친구 코드로 찾기" aria-label="친구 찾기" enterkeyhint="search"><button class="mic" type="submit" aria-label="찾기">${icoPlain('arrow-right', '', 'ph-bold')}</button></form>
      ${f ? `<div class="row"><h2>찾은 사람 <small>${f.loading ? '찾는 중…' : f.list.length + '명'}</small></h2><button class="chip" type="button" data-act="ffClear">닫기</button></div>
        <div class="ppl">${f.err ? `<p class="note">${esc(f.err)}</p>` : (f.list || []).map(u => userRow(u, Cloud.isFollowing(u.uid) ? '<span class="chip">등록됨</span>' : `<span class="chip goldf" data-act="follow" data-uid="${esc(u.uid)}" data-name="${esc(u.name || '')}">등록</span>`)).join('') || (f.loading ? '' : '<p class="note">찾는 사람이 없어요. 친구에게 초대 링크를 보내 보세요.</p>')}</div>` : ''}
      <div class="mycode"><span>내 친구 코드 <b>${esc(me.code || '')}</b></span><button class="chip" type="button" data-act="inviteCopy">${icoPlain('copy', 's')}초대 링크 복사</button></div>
      ${(() => { const back = (CS().followerList || []).filter(u => !Cloud.isFollowing(u.uid)); return back.length ? `<div class="row"><h2>나를 등록한 친구 <small>${back.length}명 · 나도 등록하면 서로 친구</small></h2></div>
        <div class="ppl">${back.map(u => userRow(u, `<span class="chip goldf" data-act="follow" data-uid="${esc(u.uid)}" data-name="${esc(u.name || '')}">나도 등록</span>`)).join('')}</div>` : ''; })()}
      <div class="row"><h2>친구 <small>내가 등록 ${CS().following.length} · 나를 등록 ${CS().followers}</small></h2></div>
      <div class="ppl">${CS().following.map(u => userRow(u, `<span class="chip" data-act="chatWith" data-uid="${esc(u.uid)}" data-name="${esc(u.name || '')}">${icoPlain('chat-circle-dots', 's')}대화</span>`)).join('') || '<p class="note">아직 친구가 없어요. 위의 ‘카톡으로 친구 초대하기’를 눌러 보세요.</p>'}</div>`;
  }
  return `${cloud}
    <div class="row" style="margin-top:6px"><h2>연락처 친구 <small>이 휴대폰에만 · 앱 친구 아님</small></h2><button class="chip" type="button" data-act="newGroup" data-kind="person">${icoPlain('address-book', 's')}추가</button></div>
    ${people.length ? `<div class="groups">${people.map(grpBtn).join('')}</div>` : '<p class="note">주소록에서 친구를 넣어 두면 사진을 보낼 때 골라 쓸 수 있어요.</p>'}
    ${people.length && cloudOn() ? '<p class="note">연락처 친구는 이 휴대폰에만 저장돼서 친구 숫자에 들어가지 않아요. 연락처 친구를 눌러 <b>앱 친구로 초대</b>를 보내면, 친구가 링크를 열고 로그인한 뒤 서로 등록할 수 있어요.</p>' : ''}`;
}
function comChats() {
  if (!cloudOn()) return notConfigured();
  if (!CS().ready) return '<p class="note">테스트 서버에 연결하는 중…</p>';
  if (!CS().user) return loginCard('로그인하면 등록한 친구와 1:1 대화를 나눌 수 있어요.');
  const me = CS().user.uid;
  return `<div class="ppl">${CS().chats.map(c => {
    const o = c.members.find(x => x !== me), unread = c.last && c.last.from !== me && (c.last.at || 0) > ((c.read && c.read[me]) || 0);
    return `<button class="pp" type="button" data-act="go" data-to="#chat/${esc(o)}"><span class="av"><b>${esc(((c.names && c.names[o]) || '?').slice(0, 1))}</b></span>
      <span class="f"><b>${esc((c.names && c.names[o]) || '친구')}</b><small>${c.last ? esc((c.last.from === me ? '나: ' : '') + c.last.text) : '대화를 시작해 보세요'}</small></span>
      ${c.last ? `<small class="when">${fmtAgo(c.last.at)}</small>` : ''}${unread ? '<span class="new"></span>' : ''}</button>`; }).join('') || '<p class="note">아직 대화가 없어요. 친구 보관소에서 ‘메시지 보내기’를 눌러 보세요.</p>'}</div>`;
}

/* ── 내 보관소: 프로필 · 숫자 · 공유 공개 · 나이대/카테고리/폴더 ── */
function vMe(b) {
  const pf = signedIn() && CS().me ? { ...myProfile(), ...CS().me } : myProfile();
  const name = pf.name || '나';
  const n = (v, l) => `<div class="num"><b>${v}</b><small>${l}</small></div>`;
  const fol = signedIn() ? CS().following.length : '–', fer = signedIn() ? CS().followers : '–';
  return `<section class="view">${header('내 보관소', { right: `<button class="ib" type="button" data-act="go" data-to="#settings" aria-label="설정">${icon('gear-six')}</button>` })}
    ${agesBar(b)}
    <div class="pfhead">${constellationBg()}${bigAvatar(pf)}
      <h2 class="pfname">${esc(name)}의 기억보관소</h2><p class="pfst">${esc(pf.status || '상태 메시지를 적어 보세요')}</p></div>
    <div class="nums">${n(st.photos.size, '보관한 기억')}${n(fol, '내가 등록한 친구')}${n(fer, '나를 등록한 친구')}</div>
    <div class="row2"><button class="btn gold" type="button" data-act="go" data-to="#pub">${icoPlain('globe-hemisphere-east', '', 'ph-bold')}공유 공개</button>
      <button class="btn" type="button" data-act="inviteFriend">${icon('share-network')}내 보관소 알리기</button></div>
    ${archiveSection(b)}
  </section>${dock()}`;
}

/* ── 공유 공개: '공개' 폴더와 '공유' 폴더로 나눠 보여 줘요 ── */
/* 사진마다 누구에게 공개·공유했는지 모아요: pid → { pub: [...], shr: [...] } */
function pubLog() {
  const m = new Map();
  const add = (pid, k, e) => { if (!m.has(pid)) m.set(pid, { pub: [], shr: [] }); m.get(pid)[k].push(e); };
  st.photos.forEach(p => {
    if (!p.pubCloud) return;
    if (p.pubTo && p.pubTo.length) p.pubTo.forEach(f => add(p.id, 'pub', { name: f.name || '친구', sub: '앱 친구 · 이 사람만 볼 수 있어요', at: f.at || p.pubAt || 0, cloud: true, uid: f.uid }));
    else add(p.id, 'pub', { name: '예전 방식으로 공개한 것', sub: '지금은 아무에게도 보이지 않아요. 취소한 뒤 볼 사람을 골라 다시 공개해 주세요', at: p.pubAt || 0, cloud: true, legacy: true });
  });
  st.shares.forEach(s => {
    if (s.incoming) return;
    s.photoIds.forEach(pid => { if (!st.photos.has(pid)) return;
      s.groupIds.forEach(gid => { const g = st.groups.get(gid); if (g) add(pid, s.type === 'public' ? 'pub' : 'shr', { name: g.name, sub: g.kind === 'person' ? '연락처 친구' : '가족실·모임', at: s.at, sid: s.id, gid }); }); });
  });
  return m;
}
const PUBK = { open: { k: 'pub', name: '공개', icon: 'eye', what: '보기만 허용' }, share: { k: 'shr', name: '공유', icon: 'users-three', what: '가져가기 허용' } };
function pubList(kind) {
  const k = PUBK[kind].k, out = [];
  pubLog().forEach((v, pid) => { if (v[k].length) out.push({ pid, to: v[k], at: Math.max(...v[k].map(e => e.at || 0)) }); });
  return out.sort((a, b) => b.at - a.at);
}
function vPub(kind) {
  if (!PUBK[kind]) kind = '';
  const lists = { open: pubList('open'), share: pubList('share') };
  if (!kind) {
    const tile = k => `<button class="fold" type="button" data-act="go" data-to="#pub/${k}">${ph(lists[k][0] && lists[k][0].pid)}<p>${icoPlain(PUBK[k].icon, 's')}${PUBK[k].name}</p><small>${lists[k].length}장 · ${PUBK[k].what}</small></button>`;
    return `<section class="view">${header('공유 공개', { back: '#me' })}
      <p class="note" style="margin:0 18px 12px">공개한 사진과 공유한 사진이 따로 모여 있어요. 사진을 누르면 누구에게 했는지 볼 수 있어요.</p>
      <div class="folders">${tile('open')}${tile('share')}</div></section>${dock()}`;
  }
  const L = lists[kind], P = PUBK[kind];
  const grid = L.length ? `<div class="mgrid">${L.map(x => { const p = st.photos.get(x.pid);
    return `<button class="mm" type="button" data-act="pubInfo" data-id="${x.pid}" data-k="${kind}">${ph(x.pid)}<b>${esc(p.title || '제목 없음')}</b><small class="to">${icoPlain(P.icon, 's')}${esc(x.to.map(e => e.name).join(', '))}</small></button>`; }).join('')}</div>`
    : emptyCard(`아직 ${P.name}한 사진이 없어요`, `사진 화면에서 ‘${P.name}’를 누르면 여기에 모여요.`);
  /* 다른 기기에서 내 보관소에 공개한 것 (이 휴대폰에는 사진이 없음) */
  let more = '';
  if (kind === 'open' && signedIn()) {
    if (!st.myMem) { st.myMem = { loading: true, list: [] }; Cloud.memories(CS().user.uid).then(l => { st.myMem = { list: l }; if (location.hash.startsWith('#pub')) render(); }).catch(e => { st.myMem = { list: [], err: Cloud.errText(e) }; if (location.hash.startsWith('#pub')) render(); }); }
    const far = (st.myMem.list || []).filter(m => !st.photos.has(m.pid));
    if (far.length) more = `<div class="row"><h2>다른 기기에서 공개한 기억 <small>${far.length}개 · 내 보관소</small></h2></div>${memGrid(far, false)}`;
  }
  return `<section class="view">${header(`${P.name} 폴더`, { back: '#pub', sub: `${L.length}장 · ${P.what}` })}
    <p class="note" style="margin:0 18px 12px">사진을 누르면 누구에게 ${P.name}했는지, 언제 했는지 보여요. 거기서 취소할 수도 있어요.</p>
    ${grid}${more}</section>${dock()}`;
}
/* 사진을 누르면: 누구에게 공개·공유했는지 주석 */
async function pubInfo(pid, kind) {
  const p = st.photos.get(pid); if (!p) return;
  const P = PUBK[kind] || PUBK.open, to = (pubLog().get(pid) || { pub: [], shr: [] })[P.k];
  const s = sheet(`<div class="pinfo">${ph(pid)}<div><h2>${esc(p.title || '제목 없음')}</h2><p class="d">${fmtDate(p.takenAt)}</p></div></div>
    <h3 class="pto">${icoPlain(P.icon, 's')}${P.name}한 곳 <small>${to.length}곳 · ${P.what}</small></h3>
    <div class="list">${to.map((e, i) => `<div class="li">${icon(e.cloud ? 'planet' : 'user-circle')}<span class="f">${esc(e.name)}<small>${esc(e.sub)}${e.at ? ' · ' + fmtDate(e.at) : ''}</small></span><button class="chip" type="button" data-i="${i}">취소</button></div>`).join('') || '<p class="note">없어요</p>'}</div>
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">닫기</button><button class="btn gold" type="button" data-x="1">사진 보기</button></div>`);
  s.el.querySelector('[data-x="0"]').addEventListener('click', () => s.close(null));
  s.el.querySelector('[data-x="1"]').addEventListener('click', () => { s.close(null); go('#photo/' + pid); });
  s.el.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', async () => {
    const e = to[+b.dataset.i];
    if (!await confirmBox(e.legacy ? '예전 공개를 취소할까요?' : `${e.name}에게 한 ${P.name}를 취소할까요?`, e.cloud && !e.legacy ? `${e.name} 님의 화면에서 이 사진이 사라져요.` : '', `${P.name} 취소`)) return;
    s.close(null);
    try { await unshareOne(pid, e); toast(`${e.name} ${P.name}를 취소했어요`); } catch (err) { toast('취소하지 못했어요: ' + Cloud.errText(err), 4000); }
    render();
  }));
}
async function unshareOne(pid, e) {
  const p = st.photos.get(pid);
  if (e.cloud) {
    if (!signedIn()) throw new Error('먼저 로그인해 주세요');
    const rest = (p.pubTo || []).filter(f => f.uid !== e.uid);
    if (e.legacy || !rest.length) { await Cloud.unpublish(pid); p.pubCloud = false; p.pubTo = []; }
    else { await Cloud.setMemTo(pid, rest.map(f => f.uid)); p.pubTo = rest; }
    await savePhoto(p); st.myMem = null; return;
  }
  const sh = st.shares.find(x => x.id === e.sid); if (!sh) return;
  if (sh.groupIds.length > 1) {   /* 여러 곳에 함께 보낸 기록: 이 곳만 떼어 내고, 이 곳에 남은 사진은 따로 기록 */
    sh.groupIds = sh.groupIds.filter(g => g !== e.gid);
    const rest = sh.photoIds.filter(x => x !== pid);
    if (rest.length) { const n = { ...sh, id: uid(), groupIds: [e.gid], photoIds: rest }; st.shares.push(n); await DB.put('shares', n); }
  } else sh.photoIds = sh.photoIds.filter(x => x !== pid);
  if (!sh.photoIds.length || !sh.groupIds.length) { st.shares = st.shares.filter(x => x !== sh); await DB.del('shares', sh.id); }
  else await DB.put('shares', sh);
  st.shares.sort((a, b) => b.at - a.at);
}
function memGrid(list, mine) {
  if (!list.length) return '';
  return `<div class="mgrid">${list.map(m => `<button class="mm" type="button" data-act="${mine && st.photos.has(m.pid) ? 'go' : 'showMem'}" data-to="#photo/${esc(m.pid)}" data-id="${esc(m.id)}">
    <span class="pic"><img src="${esc(m.img)}" alt="" loading="lazy"></span><b>${esc(m.title || '제목 없음')}</b><small>${fmtDate(m.takenAt)}</small></button>`).join('')}</div>`;
}

/* ── 프로필 설정 ── */
function vProfile() {
  const e = st.profEdit || (st.profEdit = { ...myProfile(), ...(signedIn() && CS().me ? { name: CS().me.name, status: CS().me.status, avatar: CS().me.avatar || myProfile().avatar, visible: CS().me.visible !== false } : {}) });
  const cam = `<label class="cam" aria-label="사진 고르기"><input type="file" accept="image/*" hidden data-avatar></label>`;  /* 사진기 그림은 테두리에 있어요 */
  return `<section class="view nodock">${header('프로필 설정', { back: '#settings' })}
    <div class="pfedit">${bigAvatar(e, { gems: true, ribbon: true, camera: cam })}
      <p class="note" style="margin:6px 0 0;text-align:center">사진기 버튼을 눌러 사진을 고르세요${e.avatar ? ` · <button class="lnk" type="button" data-act="avatarDel">사진 빼기</button>` : ''}</p></div>
    <form class="pform" data-form="prof">
      <label class="lbl" for="pfN">닉네임</label><div class="field tt"><input id="pfN" name="name" value="${esc(e.name)}" maxlength="20" placeholder="예: 승한" data-pf="name"></div>
      <p class="note" style="margin:4px 2px 12px">‘${esc(e.name || '닉네임')}의 기억보관소’로 보여요</p>
      <label class="lbl" for="pfS">상태 메시지</label><div class="field ta"><textarea id="pfS" name="status" maxlength="80" rows="3" placeholder="예: 소중한 기억을 기록합니다" data-pf="status">${esc(e.status)}</textarea></div>
      <button class="opt" type="button" data-act="pfVis" style="margin:12px 0"><span>친구에게 내 보관소 보이기<small>${cloudOn() ? '끄면 공개한 기억도 나만 봐요' : '테스트 서버를 연결하면 적용돼요'}</small></span><i class="tg" role="switch" aria-checked="${e.visible !== false}"></i></button>
      <button class="btn gold full" type="submit">저장하기</button>
      <button class="btn full" type="button" data-act="pfCancel" style="margin-top:8px">취소</button>
    </form></section>`;
}
/* 고른 사진 → 가운데를 정사각형으로 잘라 작게 (서버에도 올라가니 약 20~40KB) */
async function avatarFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await PhotoIO.loadImg(url), k = Math.min(im.naturalWidth, im.naturalHeight), S2 = 320;
    const cv = document.createElement('canvas'); cv.width = cv.height = S2;
    cv.getContext('2d').drawImage(im, (im.naturalWidth - k) / 2, (im.naturalHeight - k) / 2, k, k, 0, 0, S2, S2);
    const w = cv.toDataURL('image/webp', .82);
    return w.startsWith('data:image/webp') ? w : cv.toDataURL('image/jpeg', .84);
  } finally { URL.revokeObjectURL(url); }
}

/* ── 친구 보관소 ── */
function vUser(uid) {
  const back = '#community';
  if (!cloudOn()) return `<section class="view">${header('친구 보관소', { back })}${notConfigured()}</section>${dock()}`;
  if (!CS().ready) return `<section class="view">${header('친구 보관소', { back })}<p class="note">테스트 서버에 연결하는 중…</p></section>${dock()}`;
  if (!CS().user) { const inv = (() => { try { return localStorage.getItem('inviteFrom') === uid; } catch (e) { return false; } })();
    return `<section class="view">${header('친구 보관소', { back })}${loginCard(inv ? '초대를 받았어요. 로그인하면 초대한 친구와 <b>바로 서로 친구</b>가 돼요.' : '로그인하면 친구의 보관소를 보고 친구로 등록할 수 있어요.')}</section>${dock()}`; }
  if (uid === CS().user.uid) { setTimeout(() => go('#me')); return ''; }
  let c = st.users[uid];
  if (!c) {
    c = st.users[uid] = { loading: true };
    Promise.all([Cloud.getUser(uid), Cloud.memories(uid)]).then(([u, mem]) => { st.users[uid] = { u, mem }; if (location.hash === '#u/' + uid) render(); })
      .catch(e => { st.users[uid] = { err: Cloud.errText(e) }; if (location.hash === '#u/' + uid) render(); });
  }
  if (c.loading) return `<section class="view">${header('친구 보관소', { back })}<p class="note">불러오는 중…</p></section>${dock()}`;
  if (c.err || !c.u) return `<section class="view">${header('친구 보관소', { back })}${emptyCard('보관소를 열 수 없어요', esc(c.err || '없는 사용자이거나 주소가 바뀌었어요.'))}</section>${dock()}`;
  const u = c.u, fol = Cloud.isFollowing(uid), n = (v, l) => `<div class="num"><b>${v}</b><small>${l}</small></div>`;
  return `<section class="view">${header(esc(u.name || '친구') + '의 기억보관소', { back, right: `<button class="ib" type="button" data-act="userReload" data-uid="${esc(uid)}" aria-label="새로고침">${icon('arrow-clockwise')}</button>` })}
    <div class="pfhead">${constellationBg()}${bigAvatar(u)}<h2 class="pfname">${esc(u.name || '친구')}</h2><p class="pfst">${esc(u.status || '')}</p></div>
    <div class="nums">${n(c.mem.length, '공개한 기억')}${n(u.following, '등록한 친구')}${n(u.followers, '등록한 사람')}</div>
    <div class="row2">${fol ? `<button class="btn two" type="button" data-act="unfollow" data-uid="${esc(uid)}"><span>${icoPlain('check', '', 'ph-bold')} 친구 등록됨</span><small>누르면 등록 취소</small></button>`
      : `<button class="btn gold two" type="button" data-act="follow" data-uid="${esc(uid)}" data-name="${esc(u.name || '')}">친구 등록하기<small>FOLLOW</small></button>`}
      <button class="btn two" type="button" data-act="chatWith" data-uid="${esc(uid)}" data-name="${esc(u.name || '')}">메시지 보내기<small>MESSAGE</small></button></div>
    <div class="row"><h2>공개한 기억들 <small>최근 순</small></h2></div>
    ${u.visible === false ? emptyCard('보관소를 비공개로 해 두었어요', '') : memGrid(c.mem, false) || emptyCard('아직 공개한 기억이 없어요', '')}
  </section>${dock()}`;
}
/* 서버에 있는 공개한 기억 크게 보기 */
function showMem(id) {
  const all = [...(st.myMem && st.myMem.list || []), ...Object.values(st.users).flatMap(c => c.mem || [])];
  const m = all.find(x => x.id === id); if (!m) return;
  const v = document.createElement('div');
  v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
  v.innerHTML = `<img alt="" src="${esc(m.img)}"><div class="vtop"><span>${esc(m.title || '')}</span><button class="ib" type="button" data-x aria-label="닫기">${icoPlain('x', '', 'ph-bold')}</button></div>
    <p class="vhint" style="text-align:left;padding:0 18px">${fmtDate(m.takenAt)}${m.region ? ' · ' + esc(m.region) : ''}${m.content ? '<br>' + esc(m.content) : ''}</p>`;
  document.body.appendChild(v);
  v.querySelector('[data-x]').addEventListener('click', () => v.remove());
}

/* ── 대화 ── */
function vChat(uid) {
  const back = '#community';
  if (!signedIn()) return `<section class="view nodock">${header('대화', { back })}${cloudOn() ? loginCard() : notConfigured()}</section>`;
  const f = CS().following.find(x => x.uid === uid), c = CS().chats.find(x => x.members.includes(uid));
  const name = (st.users[uid] && st.users[uid].u && st.users[uid].u.name) || (f && f.name) || (c && c.names && c.names[uid]) || '친구';
  return `<section class="view nodock chatv">${header(esc(name), { back, right: `<button class="ib" type="button" data-act="go" data-to="#u/${esc(uid)}" aria-label="보관소 보기">${icon('user-circle')}</button>` })}
    <div class="msgs" data-msgs><p class="note">대화를 불러오는 중…</p></div>
    <form class="chatbar" data-form="chat"><div class="field"><input name="t" placeholder="메시지 보내기" autocomplete="off" maxlength="500" aria-label="메시지"></div>
      <button class="ib send" type="submit" aria-label="보내기">${icoPlain('paper-plane-right', '', 'ph-fill')}</button></form></section>`;
}
function paintMsgs(list, err) {
  const box = app.querySelector('[data-msgs]'); if (!box) return;
  if (err) { box.innerHTML = `<p class="note">${esc(err)}</p>`; return; }
  const me = CS().user && CS().user.uid;
  let last = '';
  box.innerHTML = list.map(m => { const d = fmtDate(m.at), head = d !== last ? `<p class="mday">${d}</p>` : ''; last = d;
    const t = new Date(m.at || Date.now()); return `${head}<div class="msg${m.from === me ? ' me' : ''}"><span>${esc(m.text)}</span><small>${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}</small></div>`; }).join('')
    || '<p class="note" style="text-align:center">첫 메시지를 보내 보세요</p>';
  box.scrollTop = box.scrollHeight; window.scrollTo(0, document.body.scrollHeight);
}
async function startChat(uid) {
  stopChat();
  const ch = st.chat = { uid, id: null, unsub: null };
  try {
    const other = (st.users[uid] && st.users[uid].u) || CS().following.find(x => x.uid === uid) || { uid, name: '' };
    ch.id = await Cloud.openChat({ uid, name: other.name });
    if (st.chat !== ch) return;
    ch.unsub = Cloud.listen(ch.id, (list, err) => { paintMsgs(list || [], err); if (list) Cloud.markRead(ch.id); });
  } catch (e) { paintMsgs([], Cloud.errText(e)); }
}
function stopChat() { if (st.chat && st.chat.unsub) st.chat.unsub(); st.chat = null; }

/* ── 아카이빙 맵 ── */
function mapPlaces(band) {
  const m = new Map();
  [...st.photos.values()].filter(p => p.lat != null && p.lng != null && (band === 'all' || p.band === band)).forEach(p => {
    const key = p.region || `${Math.round(p.lat * 4) / 4},${Math.round(p.lng * 4) / 4}`;
    let e = m.get(key);
    if (!e) m.set(key, e = { name: p.region || '이름 없는 곳', n: 0, lat: 0, lng: 0, first: Infinity, cover: p.id, band: p.band, abroad: AI.areaOf(p.region) === '해외' });
    e.n++; e.lat += p.lat; e.lng += p.lng;
    if ((p.takenAt || Infinity) < e.first) { e.first = p.takenAt || Infinity; e.band = p.band; e.cover = p.id; }
  });
  return [...m.values()].map(e => ({ ...e, lat: e.lat / e.n, lng: e.lng / e.n })).sort((a, b) => a.first - b.first);
}
const inKorea = p => p.lat > 32.8 && p.lat < 39 && p.lng > 124 && p.lng < 132;
const topFoldersAll = () => [...st.folders.values()].filter(f => !f.parentId).sort((a, b) => a.band - b.band || a.createdAt - b.createdAt);
const inFolderDeep = (p, f) => p.folderIds.some(id => id === f.id || st.folders.get(id)?.parentId === f.id);
/* 위치가 있는 사진 / 없는 사진 (아카이빙 맵의 ‘위치가 있는 사진’ 칸을 누르면) */
function vGeo() {
  const band = st.mapBand, all = [...st.photos.values()].filter(p => band === 'all' || p.band === band).sort(byDateDesc);
  const yes = all.filter(p => p.lat != null), no = all.filter(p => p.lat == null);
  return `<section class="view">${header('사진 위치', { back: '#map', sub: band === 'all' ? '모든 나이대' : bandLabel(band) })}
    <div class="row"><h2>${icon('map-pin', 's')} 위치가 있는 사진 <small>${yes.length}장</small></h2></div>
    ${yes.length ? photoGrid(yes, false) : '<p class="note" style="margin:0 18px 14px">아직 없어요.</p>'}
    <div class="row"><h2>위치가 없는 사진 <small>${no.length}장</small></h2>${no.length ? `<button class="chip goldf" type="button" data-act="placeMany">${icoPlain('map-pin', 's')}한꺼번에 장소 정하기</button>` : ''}</div>
    ${no.length ? `<p class="note" style="margin:0 18px 10px">안드로이드의 <b>갤러리 고르기 창은 사진의 위치 정보를 지우고</b> 보내요. 그래서 위치 태그를 켜고 찍었어도 여기에 들어올 수 있어요.<br>· 사진을 눌러 <b>‘위치 없음 · 장소 정하기’</b>로 한 장씩, 또는 위 버튼으로 여러 장을 한꺼번에 정해요.<br>· 위치까지 가져오려면 사진을 컴퓨터로 옮겨 컴퓨터 브라우저에서 가져오세요.</p>${photoGrid(no, false)}` : ''}
  </section>${dock()}`;
}
function vMap() {
  const band = st.mapBand, places = mapPlaces(band), all = mapPlaces('all');
  const withLoc = [...st.photos.values()].filter(p => p.lat != null && (band === 'all' || p.band === band)).length;
  const view = st.mapView || 'fit';
  const bands = [...new Set(all.map(p => p.band))].sort((a, b) => a - b);
  return `<section class="view">${header('아카이빙 맵', { right: `<button class="ib" type="button" data-act="go" data-to="#settings" aria-label="설정">${icon('gear-six')}</button>` })}
    ${searchBox()}
    <div class="map" data-map data-view="${view}"><div class="leaf" data-leaf></div>
      <div class="mapsw"><button type="button" data-act="mapView" data-v="fit" class="${view === 'fit' ? 'on' : ''}">사진 모두</button><button type="button" data-act="mapView" data-v="korea" class="${view === 'korea' ? 'on' : ''}">한국</button><button type="button" data-act="mapView" data-v="world" class="${view === 'world' ? 'on' : ''}">세계</button></div>
      <p class="maploading" data-maploading>지도를 불러오는 중…</p></div>
    <nav class="ages" aria-label="나이대"><div class="rail">${bands.map(b => `<button class="age${band === b ? ' on' : ''}" type="button" data-act="mapBand" data-b="${b}">${bandLabel(b)}</button>`).join('')}
      <button class="age all${band === 'all' ? ' on' : ''}" type="button" data-act="mapBand" data-b="all">All</button></div></nav>
    <div class="sum"><button class="box" type="button" data-act="${places.length ? 'mapPlaces' : 'go'}" data-to="#geo"><b>${places.length}곳</b><small>추억이 있는 곳${places.some(p => p.abroad) ? ` · 해외 ${places.filter(p => p.abroad).length}곳` : ''}</small><i class="more">${icoPlain('caret-right', 's', 'ph-bold')}</i></button>
      <button class="box" type="button" data-act="go" data-to="#geo"><b>${withLoc}장</b><small>위치가 있는 사진 · 전체 ${band === 'all' ? st.photos.size : photosOfBand(band).length}장</small><i class="more">${icoPlain('caret-right', 's', 'ph-bold')}</i></button></div>
    ${places.length ? `<div class="row"><h2>다녀온 순서 <small>점선 = 이동 경로</small></h2></div>
      <div class="plist">${places.map(p => `<button class="place" type="button" data-act="mapFocus" data-name="${esc(p.name)}">${ph(p.cover)}
        <span class="f"><b>${esc(p.name)}</b><small>${p.first < Infinity ? fmtMonth(p.first) : '날짜 없음'} · 사진 ${p.n}장</small></span><span class="tag real">${bandLabel(p.band)}</span></button>`).join('')}</div>`
      : emptyCard('위치가 있는 사진이 아직 없어요', `휴대폰 카메라의 ‘위치 태그’를 켜고 찍은 사진을 가져오면, 찍은 곳에 금색 핀이 자동으로 꽂혀요.${st.photos.size ? '<br><br>위치 태그를 켜고 찍었는데도 안 나오면: 안드로이드 사진 선택 창이 위치 정보를 지우고 보내는 경우가 있어요. <b>내 보관소 › 폴더 › 메뉴(⋯) › 장소 정하기</b>로 찍은 곳을 직접 정하면 핀이 꽂혀요.' : ''}`)}
  </section>${dock()}`;
}
/* ── 지도: 오픈스트리트맵(무료) + Leaflet ──
   사진마다 찍은 자리에 핀. 가까운 사진은 멀리서 보면 숫자로 묶이고, 확대하면 한 장씩 나뉘어요. */
let leafP = null;
const loadScript = u => new Promise((res, rej) => { if (document.querySelector(`script[src="${u}"]`)) return res(); const sc = document.createElement('script'); sc.src = u; sc.crossOrigin = 'anonymous'; sc.onload = res; sc.onerror = () => rej(new Error('지도 파일을 불러오지 못했어요')); document.head.appendChild(sc); });
const loadCss = u => { if (!document.querySelector(`link[href="${u}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = u; l.crossOrigin = 'anonymous'; document.head.appendChild(l); } };
function loadLeaflet() {
  return leafP || (leafP = (async () => {
    loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'); loadCss('https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css');
    await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
    await loadScript('https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js');
  })().catch(e => { leafP = null; throw e; }));
}
function osmLayer() {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' });
}
async function drawArchiveMap() {
  const box = app.querySelector('[data-map]'); if (!box) return;
  if (typeof gmOn === 'function' && gmOn()) return drawGoogleMap(box);
  try { await loadLeaflet(); } catch (e) { const l = box.querySelector('[data-maploading]'); if (l) l.textContent = '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요'; return; }
  if (!box.isConnected) return;
  box.querySelector('[data-maploading]')?.remove();
  if (st.leaf) { try { st.leaf.remove(); } catch (e) {} st.leaf = null; }
  const m = L.map(box.querySelector('[data-leaf]'), { worldCopyJump: true, minZoom: 1, maxZoom: 19, zoomSnap: .5 });
  st.leaf = m; osmLayer().addTo(m);
  const band = st.mapBand, ps = [...st.photos.values()].filter(p => p.lat != null && p.lng != null && (band === 'all' || p.band === band));
  await Promise.all(ps.map(p => thumbURL(p.id).catch(() => '')));
  if (!box.isConnected) return;
  const cl = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 46, spiderfyOnMaxZoom: true,
    iconCreateFunction: c => { const first = c.getAllChildMarkers()[0]; const u = first && st.thumbURL.get(first.options.pid);
      return L.divIcon({ className: 'mcl', html: `${u ? `<img src="${u}" alt="">` : ''}<b>${c.getChildCount()}</b>`, iconSize: [48, 48], iconAnchor: [24, 24] }); } });
  const byId = new Map();
  ps.forEach(p => {
    const u = st.thumbURL.get(p.id);
    const mk = L.marker([p.lat, p.lng], { pid: p.id, icon: L.divIcon({ className: 'mph', html: u ? `<img src="${u}" alt="">` : icoPlain('image', '', 'ph-fill'), iconSize: [44, 44], iconAnchor: [22, 50], popupAnchor: [0, -46] }) });
    const pop = document.createElement('div'); pop.className = 'mpop';
    pop.innerHTML = `${u ? `<img src="${u}" alt="">` : ''}<b>${esc(p.placeName || p.region || '찍은 곳')}</b><small>${fmtDate(p.takenAt)} · ${bandKo(p.band)}</small><button type="button" class="btn gold">사진 보기</button>`;
    pop.querySelector('button').addEventListener('click', () => go('#photo/' + p.id));
    mk.bindPopup(pop, { closeButton: false, maxWidth: 220 });
    cl.addLayer(mk); byId.set(p.id, mk);
  });
  m.addLayer(cl);
  st.mapCtl = { focus: pts => { const bd = L.latLngBounds(pts); if (bd.getNorthEast().distanceTo(bd.getSouthWest()) < 50) m.setView(bd.getCenter(), 17); else m.fitBounds(bd, { padding: [40, 40], maxZoom: 17 }); } };
  /* 다녀온 순서 점선 */
  const places = mapPlaces(band);
  if (places.length > 1) L.polyline(places.map(p => [p.lat, p.lng]), { color: '#f6dca2', weight: 2, dashArray: '6 6', opacity: .85, interactive: false }).addTo(m);
  const view = st.mapView || 'fit', focus = st.mapFocus; st.mapFocus = null;
  if (focus && focus.pid && byId.has(focus.pid)) { const fp = st.photos.get(focus.pid); m.setView([fp.lat, fp.lng], 18); setTimeout(() => { if (st.leaf !== m || !box.isConnected) return; try { cl.zoomToShowLayer(byId.get(focus.pid), () => byId.get(focus.pid).openPopup()); } catch (e) {} }, 300); }
  else if (focus && focus.bounds) m.fitBounds(focus.bounds, { padding: [40, 40], maxZoom: 17 });
  else if (view === 'korea') m.setView([36.2, 127.8], 6.5);
  else if (view === 'world' || !ps.length) m.setView([25, 60], 2);
  else if (ps.length === 1) m.setView([ps[0].lat, ps[0].lng], 16);
  else m.fitBounds(L.latLngBounds(ps.map(p => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 17 });
  setTimeout(() => m.invalidateSize(), 200);
}

/* 장소 고르기 창: 주소·장소 이름 검색(오픈스트리트맵 무료 검색) 또는 지도를 눌러 직접 찍기 */
async function pickPlace(title, init) {
  if (typeof gmOn === 'function' && gmOn()) return pickPlaceGoogle(title, init);
  try { await loadLeaflet(); } catch (e) { return null; }
  const s = sheet(`<h2>${esc(title)}</h2>
    <form class="psearch" data-psearch><div class="field"><input type="search" placeholder="주소나 장소 이름 (예: 해운대 해수욕장)" aria-label="주소나 장소 이름" enterkeyhint="search"></div><button class="btn gold" type="submit">찾기</button></form>
    <div class="list presults" data-presults></div>
    <div class="pmap" data-pmap></div>
    <p class="note" data-pnote style="margin:6px 0 10px">찾기로 고르거나, 지도를 눌러 찍은 곳에 핀을 꽂으세요. 핀은 끌어서 옮길 수 있어요.</p>
    <div class="btns" style="padding:0"><button class="btn" type="button" data-x="0">취소</button><button class="btn gold" type="button" data-x="1" disabled>여기로 정하기</button></div>`);
  const m = L.map(s.el.querySelector('[data-pmap]'), { zoomSnap: .5 }); osmLayer().addTo(m);
  if (init) m.setView([init.lat, init.lng], 15); else m.setView([36.2, 127.8], 6.5);
  setTimeout(() => m.invalidateSize(), 250);
  let pos = null, mk = null, label = '';
  const ok = s.el.querySelector('[data-x="1"]'), note = s.el.querySelector('[data-pnote]');
  const setPos = (lat, lng, name) => {
    pos = { lat, lng }; label = name || '';
    if (!mk) { mk = L.marker([lat, lng], { draggable: true, icon: L.divIcon({ className: 'mpin', html: icoPlain('map-pin', '', 'ph-fill'), iconSize: [34, 34], iconAnchor: [17, 32] }) }).addTo(m);
      mk.on('dragend', () => { const q = mk.getLatLng(); setPos(q.lat, q.lng, ''); }); }
    else mk.setLatLng([lat, lng]);
    ok.disabled = false; note.textContent = label ? `‘${label}’` : `지도에서 고른 곳 (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  };
  if (init) setPos(init.lat, init.lng, init.name || '');
  m.on('click', e => setPos(e.latlng.lat, e.latlng.lng, ''));
  const res = s.el.querySelector('[data-presults]');
  /* 국내에서 먼저 찾고, 없으면(또는 ‘해외까지’를 누르면) 전 세계에서 */
  const find = async (q, world) => {
    res.innerHTML = '<p class="note" style="margin:4px 0">찾는 중…</p>';
    try {
      let r = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=ko${world ? '' : '&countrycodes=kr'}&q=${encodeURIComponent(q)}`)).json();
      if (!r.length && !world) { await new Promise(t => setTimeout(t, 1100)); return find(q, true); }
      if (!r.length) { res.innerHTML = '<p class="note" style="margin:4px 0">찾지 못했어요. 더 짧게(예: 해운대) 적거나, 지도를 눌러 직접 찍어 주세요.</p>'; return; }
      res.innerHTML = r.map((x, i) => `<button class="li" type="button" data-i="${i}">${icon('map-pin')}<span class="f">${esc(x.name || x.display_name.split(',')[0])}<small>${esc(x.display_name)}</small></span></button>`).join('')
        + (world ? '' : `<button class="chip" type="button" data-world style="margin:6px 0">${icoPlain('globe-hemisphere-east', 's')}해외에서 찾기</button>`);
      res.querySelector('[data-world]')?.addEventListener('click', () => find(q, true));
      res.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
        const x = r[+b.dataset.i]; setPos(+x.lat, +x.lon, x.name || x.display_name.split(',')[0].trim());
        m.setView([+x.lat, +x.lon], 16); res.innerHTML = '';
      }));
    } catch (err) { res.innerHTML = '<p class="note" style="margin:4px 0">검색하지 못했어요. 인터넷 연결을 확인하거나 지도를 눌러 직접 찍어 주세요.</p>'; }
  };
  s.el.querySelector('[data-psearch]').addEventListener('submit', e => {
    e.preventDefault(); const q = e.target.querySelector('input').value.trim(); if (q) find(q, false);
  });
  s.el.querySelector('[data-x="0"]').addEventListener('click', () => s.close(null));
  ok.addEventListener('click', async () => {
    if (!pos) return;
    ok.disabled = true; ok.textContent = '저장 중…';
    if (!label) {   /* 지도에서 찍은 곳은 동네 이름을 한 번만 물어봐요 */
      try {
        const r = await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=ko&lat=${pos.lat}&lon=${pos.lng}`)).json(), d = r.address || {};
        label = d.tourism || d.amenity || d.leisure || d.neighbourhood || d.quarter || d.suburb || d.village || d.town || d.city_district || d.borough || d.city || d.county || d.state || '';
      } catch (e) {}
    }
    s.close({ ...pos, name: label });
  });
  const out = await s.closed; try { m.remove(); } catch (e) {} return out;
}

/* ── 공개: 내 보관소에 올리기 (사진을 긴 변 960으로 줄여 데이터베이스에) ── */
async function memoryImage(id) {
  const r = await DB.get('blobs', id); if (!r) throw new Error('사진 파일이 없어요');
  const p = st.photos.get(id), url = URL.createObjectURL(r.full || r.hi || r.orig);
  try {
    const im = await PhotoIO.loadImg(url), k = Math.min(1, 960 / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    const c = cv.getContext('2d'), f = filterCss(p && p.edit); if (f && f !== 'none') c.filter = f;
    c.drawImage(im, 0, 0, cv.width, cv.height);
    for (const q of [.78, .66, .52]) { let d = cv.toDataURL('image/webp', q); if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', q); if (d.length < 700000) return { img: d, w: cv.width, h: cv.height }; }
    throw new Error('사진이 너무 커요');
  } finally { URL.revokeObjectURL(url); }
}
/* who: [{uid,name}] 고른 앱 친구. 이미 공개한 사진이면 볼 사람만 더해요 */
async function publishToArchive(ids, who) {
  if (!signedIn()) { toast('먼저 테스트 서버에 로그인해 주세요'); go('#me'); return; }
  let ok = 0; const now = Date.now();
  for (const id of ids) {
    const p = st.photos.get(id); if (!p) continue;
    const to = [...(p.pubTo || [])];
    who.forEach(w => { if (!to.some(x => x.uid === w.uid)) to.push({ ...w, at: now }); });
    try {
      const m = await memoryImage(id);
      await Cloud.publish({ pid: id, title: p.title || '', content: p.content || '', takenAt: p.takenAt || null, region: p.region || '', band: p.band, ...m }, to.map(x => x.uid));
      p.pubCloud = true; p.pubTo = to; p.pubAt = now; await savePhoto(p); ok++;
    } catch (e) { toast('공개하지 못했어요: ' + Cloud.errText(e), 4000); }
  }
  st.myMem = null;
  const names = who.map(w => w.name || '친구');
  if (ok) toast(`${names.slice(0, 2).join(', ')}${names.length > 2 ? ` 외 ${names.length - 2}명` : ''}에게 ${ok}장을 공개했어요. 고른 사람만 볼 수 있어요`, 3600);
  render();
}

/* ── 다시 그리기: 서버 소식이 오면 해당 화면만 (입력 중이면 끝난 뒤에) ── */
let pendingRender = false;
function cloudRefresh() {
  const r = (location.hash || '#home').slice(1).split('/')[0];
  if (['community', 'me', 'pub', 'u', 'settings'].includes(r)) {
    const a = document.activeElement;
    if (a && app.contains(a) && /INPUT|TEXTAREA/.test(a.tagName)) { if (!pendingRender) { pendingRender = true; a.addEventListener('blur', () => { pendingRender = false; render(); }, { once: true }); } return; }
    render();
  } else { const nav = app.querySelector('.tabbar'); if (nav) nav.outerHTML = dock(); }
}
let lastUid;
Cloud.on(s => {
  const uid = s.user ? s.user.uid : null;
  if (uid !== lastUid) { lastUid = uid; st.myMem = null; st.users = {}; st.ffind = null; if (location.hash.startsWith('#chat/')) { render(); return; } }
  if (!location.hash.startsWith('#chat/')) cloudRefresh();
});

/* render() 뒤에 화면별로 할 일 */
function socialAfter(r, a) {
  if (r !== 'chat') stopChat();
  if (r !== 'profile') st.profEdit = null;
  if (r === 'map') drawArchiveMap();
  if (r === 'chat' && signedIn() && (!st.chat || st.chat.uid !== a)) startChat(a);
  /* 오늘의 추억: 넘길 때 아래 점 표시 */
  app.querySelectorAll('[data-slides]').forEach(sl => sl.addEventListener('scroll', () => { const i = Math.round(sl.scrollLeft / sl.clientWidth); sl.parentElement.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true }));
}

/* ── 버튼 동작 ── */
Object.assign(ACT, {
  /* 카테고리는 주소로 (#me/30/동호회): 폴더에 들어갔다 뒤로 오면 그 카테고리, 한 번 더 뒤로면 내 보관소 */
  homeCat: el => {
    const band = (location.hash.split('/')[1] || curBand()), c = el.dataset.c;
    if (!c && st.homeCat && st.cameFromApp && history.length > 1) return history.back();
    go(`#me/${band}${c ? '/' + encodeURIComponent(c) : ''}`);
  },
  catEdit: async el => {
    const band = +el.dataset.band, hid = S.get().hiddenCats || {};
    const all = photosOfBand(band), m = new Map();
    all.forEach(p => photoCats(p).forEach(c => m.set(c, (m.get(c) || 0) + 1)));
    topFolders(band).forEach(f => { if (!m.has(f.name)) m.set(f.name, 0); });
    const shown = [...m.keys()].filter(c => !catHidden(c, band)), hidden = Object.keys(hid);
    const k = el.dataset.c ? 'h:' + el.dataset.c : await listPick('카테고리 편집', '지울 카테고리를 고르세요. 사진은 지워지지 않아요.', [
      ...shown.map(c => ({ k: 'h:' + c, label: c, small: `${m.get(c)}장${topFolders(band).some(f => f.name === c) ? ' · 폴더 있음' : ''}`, icon: 'minus-circle' })),
      ...hidden.map(c => ({ k: 's:' + c, label: c + ' (지운 카테고리)', small: '눌러서 다시 보이기', icon: 'arrow-counter-clockwise' }))]);
    if (!k) return;
    const c = k.slice(2), S2 = { ...(S.get().hiddenCats || {}) };
    if (k[0] === 's') { delete S2[c]; S.set({ hiddenCats: S2 }); toast(`‘${c}’ 카테고리를 다시 보여요`); return render(); }
    const f = topFolders(band).find(x => x.name === c);
    let how = 'hide';
    if (f || el.dataset.c) {
      how = await listPick(`‘${c}’ 카테고리 지우기`, '사진은 지워지지 않아요. 지운 카테고리는 ‘편집’에서 다시 보이게 할 수 있어요.', [{ k: 'hide', label: '카테고리 버튼 지우기', small: f ? '사진·폴더는 그대로' : '사진은 그대로', icon: 'eye-slash' },
        ...(f ? [{ k: 'folder', label: '폴더도 지우기', small: `폴더 속 사진 ${photosIn(f.id).length}장은 All에 그대로 남아요`, icon: 'trash' }] : [])]);
      if (!how) return;
      if (how === 'folder' && !await confirmBox(`‘${f.name}’ 폴더를 지울까요?`, '폴더만 지워지고 사진은 나이대 All에 그대로 남아요.', '폴더 지우기', true)) return;
    }
    S2[c] = Date.now(); S.set({ hiddenCats: S2 });
    if (how === 'folder') await deleteFolder(f.id);
    toast(`‘${c}’ 카테고리를 지웠어요${how === 'folder' ? ' (폴더도)' : ''}`);
    if (st.homeCat === c) go('#me/' + band); else render();
  },
  comTab: el => { st.comTab = el.dataset.t; if (el.dataset.t === 'media' && ytKey() && !st.yt[st.ytTab]) loadYT(st.ytTab); render(); },
  mapFocus: el => {
    const nm = el.dataset.name, band = st.mapBand;
    const pts = [...st.photos.values()].filter(p => p.lat != null && (band === 'all' || p.band === band) && (p.region || '이름 없는 곳') === nm).map(p => [p.lat, p.lng]);
    if (!pts.length || !st.mapCtl) return;
    st.mapCtl.focus(pts);
    app.querySelector('[data-map]').scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  mapPhoto: el => { st.mapFocus = { pid: el.dataset.id }; st.mapView = ''; st.mapBand = 'all'; go('#map'); },
  mapPlaces: () => { const l = app.querySelector('.plist'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  placeMany: async () => {
    const band = st.mapBand, no = [...st.photos.values()].filter(p => p.lat == null && (band === 'all' || p.band === band)).sort(byDateDesc);
    const k = await listPick('어떤 사진에 정할까요?', '', [{ k: 'all', label: `위치 없는 사진 모두 (${no.length}장)`, icon: 'images' },
      ...topFoldersAll().filter(f => no.some(p => inFolderDeep(p, f))).map(f => ({ k: f.id, label: folderPathText(f.id), small: no.filter(p => inFolderDeep(p, f)).length + '장', icon: 'folder-simple' }))]);
    if (!k) return;
    const f = k === 'all' ? null : st.folders.get(k);
    placeForPhotos(f ? no.filter(p => inFolderDeep(p, f)) : no, f ? f.name : '위치 없는 사진');
  },
  mapView: el => { st.mapView = el.dataset.v; render(); },
  mapBand: el => { st.mapBand = el.dataset.b === 'all' ? 'all' : +el.dataset.b; render(); },
  findFriend: () => { st.comTab = 'friends'; go('#community'); setTimeout(() => app.querySelector('[data-form=ffind] input')?.focus(), 80); },
  ffClear: () => { st.ffind = null; render(); },
  cloudGoogle: async () => { try { await Cloud.signInGoogle(); toast('로그인했어요'); } catch (e) { toast('로그인하지 못했어요: ' + Cloud.errText(e), 4500); } },
  cloudOut: async () => { if (!await confirmBox('로그아웃할까요?', CS().user && CS().user.anon ? '테스트 계정은 로그아웃하면 다시 들어올 수 없어요. 친구 목록과 공개한 기억도 다시 볼 수 없어요.' : '이 휴대폰의 사진은 그대로예요.', '로그아웃', !!(CS().user && CS().user.anon))) return; await Cloud.signOut(); toast('로그아웃했어요'); },
  follow: async el => {
    try { await Cloud.follow({ uid: el.dataset.uid, name: el.dataset.name }); toast(`${el.dataset.name || '친구'} 님을 친구로 등록했어요`);
      const c = st.users[el.dataset.uid]; if (c && c.u) c.u.followers++; render(); }
    catch (e) { toast('등록하지 못했어요: ' + Cloud.errText(e), 4000); }
  },
  unfollow: async el => {
    if (!await confirmBox('친구 등록을 취소할까요?', '', '등록 취소')) return;
    try { await Cloud.unfollow(el.dataset.uid); const c = st.users[el.dataset.uid]; if (c && c.u) c.u.followers = Math.max(0, c.u.followers - 1); render(); }
    catch (e) { toast('취소하지 못했어요: ' + Cloud.errText(e), 4000); }
  },
  chatWith: el => { if (!st.users[el.dataset.uid] && el.dataset.name) st.users[el.dataset.uid] = { u: { uid: el.dataset.uid, name: el.dataset.name }, mem: [], partial: true }; go('#chat/' + el.dataset.uid); },
  userReload: el => { delete st.users[el.dataset.uid]; render(); },
  showMem: el => showMem(el.dataset.id),
  pubInfo: el => pubInfo(el.dataset.id, el.dataset.k),
  unpub: async el => {
    const p = st.photos.get(el.dataset.id); if (!p) return;
    if (!await confirmBox('공개를 취소할까요?', '친구들의 화면에서 이 사진이 사라져요.', '공개 취소')) return;
    try { if (signedIn()) await Cloud.unpublish(p.id); p.pubCloud = false; p.pubTo = []; await savePhoto(p); st.myMem = null; toast('공개를 취소했어요'); render(); }
    catch (e) { toast('취소하지 못했어요: ' + Cloud.errText(e), 4000); }
  },
  /* 초대 링크: 받은 사람이 열면 내 보관소가 바로 열려요 */
  inviteFriend: async () => {
    if (!signedIn()) { if (cloudOn()) { toast('먼저 로그인해 주세요'); if (!location.hash.startsWith('#me')) go('#me'); } else toast('테스트 서버를 연결하면 친구를 초대할 수 있어요'); return; }
    const { text, url } = inviteMsg();
    try { if (navigator.share) { await navigator.share({ title: '은하수', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('초대 링크를 복사했어요. 카톡에 붙여 넣어 보내세요', 4000); } catch (e) { toast(url, 6000); }
  },
  inviteCopy: async () => {
    if (!signedIn()) return toast('먼저 로그인해 주세요');
    const { text, url } = inviteMsg();
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('초대 링크를 복사했어요. 문자나 카톡에 붙여 넣어 보내세요', 4000); } catch (e) { toast(url, 6000); }
  },
  /* 연락처 친구를 앱 친구로: 문자(또는 공유)로 초대 링크 보내기 */
  inviteContact: async el => {
    if (!signedIn()) { if (cloudOn()) { toast('먼저 커뮤니티 › 친구에서 로그인해 주세요'); go('#community'); } else toast('테스트 서버를 연결하면 친구를 초대할 수 있어요'); return; }
    const tel = (el.dataset.tel || '').replace(/[^0-9+]/g, ''), name = el.dataset.name || '';
    const m = inviteMsg(name), text = m.text + '\n' + m.url;
    const how = await listPick('어떻게 보낼까요?', '친구가 링크를 열고 로그인하면 바로 서로 친구가 돼요.',
      [...(tel ? [{ k: 'sms', label: '문자로 보내기', small: tel, icon: 'chat-text' }] : []), { k: 'share', label: '카톡 등으로 보내기', small: '공유 창이 열려요', icon: 'share-network' }]);
    if (!how) return;
    if (how === 'sms') { const ios = /iPhone|iPad|iPod/.test(navigator.userAgent); location.href = `sms:${tel}${ios ? '&' : '?'}body=${encodeURIComponent(text)}`; return; }
    try { if (navigator.share) { await navigator.share({ title: '은하수', text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('초대 글을 복사했어요. 카톡에 붙여 넣어 보내세요'); } catch (e) { toast(url, 6000); }
  },
  pfVis: () => { st.profEdit.visible = st.profEdit.visible === false; render(); },
  avatarDel: () => { st.profEdit.avatar = ''; render(); },
  pfCancel: () => { st.profEdit = null; back('#settings'); },
  /* 카카오톡 안 → 크롬(안드로이드)·사파리(아이폰)로 지금 화면 열기 */
  openOutside: () => {
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua);
    /* 초대 링크로 들어왔으면 초대 표를 그대로 들고 가요 (바깥 브라우저는 저장한 것을 못 봐요) */
    let q = ''; try { const f = localStorage.getItem('inviteFrom'), t = localStorage.getItem('inviteTok'); if (f) q = '?u=' + f + (t ? '&t=' + t : ''); } catch (e) {}
    const here = location.origin + location.pathname + q;
    location.href = ios ? 'kakaotalk://web/openExternal?url=' + encodeURIComponent(here)
      : `intent://${location.host}${location.pathname}${q}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(here)};end`;
  }
});
Object.assign(FORM, {
  ffind: async f => {
    const q = f.q.value.trim(); if (!q) return;
    st.ffind = { q, loading: true, list: [] }; render();
    try { st.ffind = { q, list: await Cloud.findUsers(q) }; } catch (e) { st.ffind = { q, list: [], err: Cloud.errText(e) }; }
    render();
  },
  prof: async f => {
    const e = st.profEdit, pf = { name: f.name.value.trim(), status: f.status.value.trim(), avatar: e.avatar || '', visible: e.visible !== false };
    S.set({ profile: pf });
    if (signedIn()) { try { await Cloud.saveProfile(pf); } catch (err) { toast('서버에 저장하지 못했어요: ' + Cloud.errText(err), 4000); } }
    st.profEdit = null; toast('프로필을 저장했어요'); go('#me');
  },
  chat: async f => {
    const t = f.t.value.trim(); if (!t || !st.chat || !st.chat.id) return;
    f.t.value = ''; f.t.focus();
    try { await Cloud.send(st.chat.id, t); } catch (e) { toast('보내지 못했어요: ' + Cloud.errText(e), 4000); f.t.value = t; }
  }
});
/* 프로필 설정: 입력한 글자를 기억 (사진을 바꿔 화면을 다시 그려도 그대로) */
app.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.pf; if (k && st.profEdit) st.profEdit[k] = e.target.value; });
app.addEventListener('change', async e => {
  if (!e.target.matches('[data-avatar]')) return;
  const file = e.target.files[0]; if (!file) return;
  try { st.profEdit.avatar = await avatarFromFile(file); render(); } catch (err) { toast('사진을 열 수 없어요'); }
});

/* 초대 표: 초대할 때마다 새로 만들어 이 기기에 30일 기억해요.
   받은 친구가 로그인하면 표를 붙여 나를 등록하고, 내 앱은 그 표를 알아보고 자동으로 나도 등록해요 → 바로 서로 친구 */
const inviteToks = () => { try { return JSON.parse(localStorage.getItem('inviteToks') || '[]').filter(x => Date.now() - x.at < 30 * 864e5); } catch (e) { return []; } };
function newInviteTok() {
  const t = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  localStorage.setItem('inviteToks', JSON.stringify([...inviteToks(), { t, at: Date.now() }].slice(-30)));
  return t;
}
function inviteMsg(name) {
  const me = CS().me || {}, url = location.origin + location.pathname + '?u=' + CS().user.uid + '&t=' + newInviteTok();
  return { url, text: `${name ? name + '님, ' : ''}${me.name || '친구'}님이 은하수 친구로 초대했어요. 링크를 열고 구글로 로그인하면 바로 서로 친구가 돼요 (친구 코드 ${me.code || ''})` };
}
/* 초대 링크(?u=…&t=…)로 들어오면 그 사람의 보관소로 */
(() => {
  const m = /[?&]u=([A-Za-z0-9]+)/.exec(location.search), t = /[?&]t=([a-z0-9]+)/.exec(location.search);
  if (!m) return;
  try { localStorage.setItem('inviteFrom', m[1]); if (t) localStorage.setItem('inviteTok', t[1]); else localStorage.removeItem('inviteTok'); } catch (e) {}
  history.replaceState(null, '', location.pathname + '#u/' + m[1]);
})();
let inviteDone = false;
const backing = new Set();
Cloud.on(async s => {
  if (!s.ready || !s.user || !s.me) return;
  /* ① 초대받은 사람: 로그인하면 묻지 않고 바로 초대한 친구를 등록 (표를 붙여서) */
  let from = null, tok = null; try { from = localStorage.getItem('inviteFrom'); tok = localStorage.getItem('inviteTok'); } catch (e) {}
  if (from && !inviteDone) {
    inviteDone = true;
    try { localStorage.removeItem('inviteFrom'); localStorage.removeItem('inviteTok'); } catch (e) {}
    if (from !== s.user.uid && !Cloud.isFollowing(from)) {
      let u = null; try { u = await Cloud.getUser(from); } catch (e) {}
      if (u) try { await Cloud.follow({ uid: from, name: u.name || '' }, tok || ''); toast(`${u.name || '친구'} 님과 친구가 됐어요. 대화도 나눌 수 있어요`, 4000); render(); } catch (e) { toast('친구로 등록하지 못했어요: ' + Cloud.errText(e), 4000); }
    }
  }
  /* ② 초대한 사람: 내 초대 표를 들고 나를 등록한 친구는 자동으로 나도 등록 */
  const mine = new Set(inviteToks().map(x => x.t));
  for (const f of s.followerList || []) {
    if (!f.t || !mine.has(f.t) || backing.has(f.uid) || Cloud.isFollowing(f.uid)) continue;
    backing.add(f.uid);
    try { await Cloud.follow({ uid: f.uid, name: f.name || '' }); toast(`${f.name || '친구'} 님이 초대를 받고 들어와 서로 친구가 됐어요`, 4000); render(); } catch (e) { backing.delete(f.uid); }
  }
});
if (cloudOn()) Cloud.boot();
