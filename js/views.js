/* 화면들: 각 함수가 HTML 문자열을 돌려주고, render()가 #app에 넣습니다 */

/* 앱 이름 (홈·All 상단): 좁은 화면에선 부제가 통째로 다음 줄로 내려가요 */
const BRAND = '<span class="brand" aria-label="은하수: 기억 아카이빙"><b>은하수</b><span>:</span><span class="tagline">기억 아카이빙</span></span>';
const header = (title, opt = {}) => `<header class="hd">
  ${opt.back ? `<button class="ib" type="button" data-act="back" data-to="${opt.back}" aria-label="뒤로">${icon('caret-left')}</button>` : ''}
  <h1 class="gt">${title}${opt.sub ? `<span class="sub">${opt.sub}</span>` : ''}</h1>${opt.right || ''}</header>`;

const agesBar = (active, base = 'me') => `<nav class="ages" aria-label="나이대">
  <div class="rail">${visibleBands().map(b => `<button class="age${active === b ? ' on' : ''}" type="button" data-act="go" data-to="#${base}/${b}" data-lp="band:${b}" aria-label="${bandKo(b)}">${bandLabel(b)}</button>`).join('')}</div>
  <div class="fix"><button class="age${active === 'all' ? ' on' : ''}" type="button" data-act="go" data-to="${base === 'home' ? '#home/all' : '#all'}" aria-label="모든 나이대">All</button>
  <button class="age plus" type="button" data-act="addBand" aria-label="나이대 추가">${icon('plus')}</button></div></nav>`;

const searchBox = (v = '') => `<form class="search" data-form="search" role="search">${icon('magnifying-glass')}
  <input type="search" name="q" value="${esc(v)}" placeholder="글자나 음성으로 찾기" aria-label="검색" enterkeyhint="search">
  <button class="mic" type="button" data-act="voice" aria-label="음성으로 찾기">${icon('microphone')}</button></form>`;

/* 아래 메뉴 5칸: 홈 · 아카이빙 맵 · (가운데) 가져오기 · 커뮤니티 · 내 보관소 */
const TABS = [['home', 'house', '홈', '#home'], ['map', 'map-trifold', '아카이빙 맵', '#map'], ['import', 'plus', '가져오기', '#import'],
  ['community', 'users-three', '커뮤니티', '#community'], ['me', 'user-circle', '내 보관소', '#me']];
const tabOf = r => ({ home: 'home', band: 'me', f: 'me', all: 'me', allf: 'me', search: 'home', photo: 'me', pub: 'me', settings: 'me', album: 'home', map: 'map', geo: 'map', community: 'community', group: 'community', u: 'community', chat: 'community', me: 'me', profile: 'me' })[r] || 'home';
const dock = () => {
  const cur = tabOf((location.hash || '#home').slice(1).split('/')[0]), badge = unseenTotal() + (st.cloud ? st.cloud.unread || 0 : 0);
  return `<nav class="tabbar" aria-label="메뉴">${TABS.map(([k, ic, label, to]) => k === 'import'
    ? `<button class="tb plus" type="button" ${impCtx() ? `data-act="importTo" data-id="${impCtx()}"` : `data-act="go" data-to="${to}"`}><span class="pl">${icoPlain('plus', '', 'ph-bold')}</span>${label}</button>`
    : `<button class="tb${cur === k ? ' on' : ''}" type="button" data-act="go" data-to="${to}"${cur === k ? ' aria-current="page"' : ''}>${cur === k ? icoPlain(ic, '', 'ph-fill') : icon(ic)}${label}${k === 'community' && badge ? `<span class="nb">${badge}</span>` : ''}</button>`).join('')}</nav>`;
};
/* 지금 보고 있는 폴더 (폴더 화면, 또는 내 보관소에서 폴더 카테고리를 고른 상태) → 가져오기를 그 폴더로 */
function impCtx() {
  const [r, a] = (location.hash || '').slice(1).split('/');
  if (r === 'f' && st.folders.has(a)) return a;
  if (r === 'me' && st.homeCat) { const b = a ? +a : curBand(), f = topFolders(b).find(x => x.name === st.homeCat); if (f) return f.id; }
  return '';
}
const unseenTotal = () => [...st.groups.values()].reduce((a, g) => a + (g.unseen || 0), 0);

/* 내 프로필 (이 휴대폰에 저장, 테스트 서버에 로그인하면 함께 올라가요) */
const myProfile = () => Object.assign({ name: '', status: '', avatar: '', visible: true }, S.get().profile || {});
const avatarIn = (pf, fallback = '나') => pf && pf.avatar ? `<img src="${esc(pf.avatar)}" alt="">` : `<b>${esc(((pf && pf.name) || fallback).slice(0, 1))}</b>`;

/* 홈 머리: 내 프로필 원 · 앱 이름 · (설치 전에만) 앱 설치 · 설정
   설치하면 '앱 설치'가 사라지고 제목이 그 자리까지 한 줄로 넓어져요 */
function homeHeader() {
  const inst = isInstalled() ? '' : `<button class="chip goldf inst" type="button" data-act="install">${icoPlain('download-simple', 's')}앱 설치</button>`;
  return `<header class="hd home${inst ? ' has-inst' : ''}"><button class="hav" type="button" data-act="go" data-to="#me" aria-label="내 보관소">${avatarIn(myProfile())}</button>
    <h1 class="gt">${BRAND}</h1>${inst}<button class="ib" type="button" data-act="go" data-to="#settings" aria-label="설정">${icon('gear-six')}</button></header>`;
}

/* 카테고리 줄: 미리 만들어 둔 카테고리 중에서 폴더 이름·사진 분류와 맞는 것만 나와요.
   예) 폴더 ‘제주 여행’ → 여행, ‘할머니댁’ → 가족. 어디에도 안 맞는 폴더는 폴더 이름 그대로 카테고리가 돼요.
   (앞에 있을수록 먼저 맞춰 봐요: ‘수학여행’은 여행보다 학교) */
const CATS = [
  ['학교', 'graduation-cap', ['학교', '졸업', '입학', '수학여행', '대학', '캠퍼스', '학창', '유치원', '초등', '중학', '고등', '동아리', 'mt']],
  ['기념일', 'cake', ['생일', '기념일', '백일', '돌잔치', '생신', '환갑', '칠순', '결혼', '웨딩', '크리스마스']],
  ['여행', 'airplane-tilt', ['여행', '휴가', '해외', '제주', '부산', '강릉', '바다', '해변', '캠핑', '투어', 'trip', 'travel']],
  ['가족', 'house-line', ['가족', '엄마', '아빠', '부모', '할머니', '할아버지', '외갓집', '친정', '시댁', '명절', '설날', '추석', '형제', '자매']],
  ['아이', 'baby', ['아기', '아이', '육아', '아들', '딸', '손주', '조카']],
  ['친구', 'users-three', ['친구', '동창', '동기', '절친', '우정']],
  ['모임', 'confetti', ['모임', '동호회', '파티', '회식', '송년', '신년', '행사', '축제', '공연', '콘서트']],
  ['회사', 'briefcase', ['회사', '직장', '출장', '업무', '워크샵', '사무실']],
  ['음식', 'fork-knife', ['음식', '맛집', '요리', '카페', '디저트', '식당', '빵', '커피']],
  ['반려동물', 'paw-print', ['반려', '강아지', '고양이', '댕댕', '냥', '펫', '멍멍']],
  ['등산', 'mountains', ['등산', '산행', '트레킹', '하이킹', '둘레길']],
  ['운동', 'barbell', ['운동', '헬스', '축구', '야구', '골프', '테니스', '수영', '자전거', '마라톤', '러닝', '요가']],
  ['자연', 'tree', ['자연', '풍경', '꽃', '숲', '단풍', '벚꽃', '노을', '하늘', '공원']],
  ['야경', 'moon-stars', ['야경', '밤', '불꽃']],
  ['일상', 'coffee', ['일상', '데일리', '하루', '오늘']],
  ['기타', 'dots-three-circle', ['기타']]
];
const CAT_ICON = Object.fromEntries(CATS.map(([k, ic]) => [k, ic]));
/* 카테고리 아이콘: 이름이 미리 정한 카테고리와 맞으면 그 아이콘 (예: ‘동호회’ → 모임 아이콘, ‘할머니댁’ → 가족 아이콘) */
const catIconCache = new Map();
function catIcon(name) {
  if (catIconCache.has(name)) return catIconCache.get(name);
  const n = name.toLowerCase().replace(/\s+/g, '');
  const hit = CATS.find(([k, , kw]) => n === k || kw.some(w => n.includes(w)));
  const ic = hit ? hit[1] : 'folder-simple'; catIconCache.set(name, ic); return ic;
}
/* 사진 1장의 카테고리들: 사진 분류(AI) + 들어 있는 폴더(위 폴더)의 이름 */
function photoCats(p) {
  const out = new Set(); if (p.category) out.add(p.category);
  (p.folderIds || []).forEach(fid => { let f = st.folders.get(fid), guard = 0; while (f && f.parentId && guard++ < 4) f = st.folders.get(f.parentId); if (f) out.add(f.name); });
  return out;
}
/* 지운 카테고리: 지운 뒤에 같은 이름 폴더를 새로 만들면 다시 보여요 */
function catHidden(c, band) {
  const t = (S.get().hiddenCats || {})[c]; if (!t) return false;
  return !(band != null && topFolders(band).some(f => f.name === c && f.createdAt > t));
}
/* 폴더를 만들면 (아직 비어 있어도) 그 이름으로 카테고리 버튼이 생겨요 */
function catRow(list, cur, band) {
  const m = new Map(); list.forEach(p => photoCats(p).forEach(c => m.set(c, (m.get(c) || 0) + 1)));
  if (band != null && band !== 'all') topFolders(band).forEach(f => { if (!m.has(f.name)) m.set(f.name, 0); });
  [...m.keys()].forEach(c => { if (c !== cur && catHidden(c, band)) m.delete(c); });
  const order = c => { const i = CATS.findIndex(x => x[0] === c); return i < 0 ? 99 : i; };
  const cats = [...m.entries()].sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0]));
  if (!cats.length) return '';
  return `<div class="cats">${[['', list.length], ...cats].map(([c, n]) => `<button class="cat${cur === c ? ' on' : ''}" type="button" data-act="homeCat" data-c="${esc(c)}"${c && band != null && band !== 'all' ? ` data-lp="cat:${band}:${encodeURIComponent(c)}"` : ''}>
    <span class="ic">${icon(c ? catIcon(c) : 'squares-four')}</span>${esc(c || '전체')}<small>${n}</small></button>`).join('')}
    ${band != null && band !== 'all' ? `<button class="cat edit" type="button" data-act="catEdit" data-band="${band}"><span class="ic">${icon('pencil-simple')}</span>편집<small>지우기</small></button>` : ''}</div>`;
}

/* 오늘의 추억: 몇 해 전 오늘(없으면 이맘때, 그것도 없으면 지난 사진 몇 장) */
function todayMemories(band = 'all') {
  const t = today(), y = t.getFullYear(), ps = [...st.photos.values()].filter(p => p.takenAt && (band === 'all' || p.band === band));
  const past = p => new Date(p.takenAt).getFullYear() < y;
  let list = ps.filter(p => { const d = new Date(p.takenAt); return past(p) && d.getMonth() === t.getMonth() && d.getDate() === t.getDate(); }), kind = 'day';
  if (!list.length) { list = ps.filter(p => { const d = new Date(p.takenAt); d.setFullYear(y); return past(p) && Math.abs(d - t) < 10 * 864e5; }); kind = 'near'; }
  if (!list.length && ps.length) {   /* 날마다 다른 사진이 나오도록 날짜로 고르기 */
    const sorted = ps.sort(byDateDesc), k = (y * 400 + t.getMonth() * 31 + t.getDate()) % sorted.length;
    list = [...sorted.slice(k), ...sorted.slice(0, k)].slice(0, 4); kind = 'any';
  }
  return { list: list.sort(byDateDesc).slice(0, 5), kind };
}
const FRAME_CN = '<svg class="cn tl"><use href="#cn"/></svg><svg class="cn tr"><use href="#cn"/></svg><svg class="cn bl"><use href="#cn"/></svg><svg class="cn br"><use href="#cn"/></svg>';
function todayCard(band = 'all', ctrl = '') {
  const { list, kind } = todayMemories(band); if (!list.length) return '';
  const y = today().getFullYear();
  const cap = p => { const n = y - new Date(p.takenAt).getFullYear(); return kind === 'day' ? `${n}년 전 오늘` : kind === 'near' ? `${n}년 전 이맘때` : fmtDate(p.takenAt); };
  return `<div class="frame today${ctrl ? ' alb a2' : ''}">${FRAME_CN}
    <div class="lbl">${icoPlain('sparkle', 's', 'ph-fill')}${kind === 'any' ? '지난 추억' : '오늘의 추억'}${icoPlain('sparkle', 's', 'ph-fill')}</div>${ctrl}
    <div class="slides" data-slides>${list.map(p => `<button class="slide" type="button" data-act="go" data-to="#photo/${p.id}">
      <img data-full="${p.id}" alt=""${imgStyle(p)}><span class="ov"><b>${cap(p)}${p.region ? ' · ' + esc(p.region) : ''}</b>${esc(p.title || '')}${p.title ? ' · ' : ''}${bandKo(p.band)}</span></button>`).join('')}</div>
    ${list.length > 1 ? `<div class="dots">${list.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>`;
}
function statLine() {
  const n = st.photos.size; if (!n) return '';
  const last = Math.max(...[...st.photos.values()].map(p => p.createdAt || 0));
  return `<p class="stat">보관한 기억 <b>${n}장</b> · 폴더 <b>${[...st.folders.values()].filter(f => !f.parentId).length}개</b>${last ? ` · 마지막 보관 ${fmtAgo(last)}` : ''}</p>`;
}

const emptyCard = (title, desc, btn) => `<div class="empty-card"><div class="orb">${icon('sparkle')}</div><h3>${title}</h3><p>${desc}</p>${btn || ''}</div>`;

/* ── 처음 설정 ── */
function vOnboard() {
  const y = today().getFullYear();
  const years = Array.from({ length: y - 1929 }, (_, i) => y - i);
  return `<section class="view nodock">
  <div class="hero"><h1 class="gt">추억을<br>나이대별로 담아요</h1>
  <p>태어난 해와 달을 알려 주세요. 사진을 찍은 날짜로 그때 나이를 계산해 나이대별로 정리합니다.</p></div>
  <form class="ob" data-form="onboard">
    <div class="two">
      <div><label for="obY">태어난 해</label><div class="field"><select id="obY" name="y" required><option value="">선택</option>${years.map(v => `<option>${v}</option>`).join('')}</select></div></div>
      <div><label for="obM">태어난 달</label><div class="field"><select id="obM" name="m" required><option value="">선택</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}월</option>`).join('')}</select></div></div>
    </div>
    <div><label for="obH">사는 곳 (선택 · 여행 사진 구분에 써요)</label><div class="field"><select id="obH" name="h"><option value="">선택 안 함</option>${AI.HOMES.map(h => `<option>${h}</option>`).join('')}</select></div></div>
    <div class="prev" style="margin:4px 0 0"><p data-prev-t>태어난 해와 달을 고르면 나이대 버튼이 만들어져요</p><div class="ages"><div class="rail" data-prev></div></div>
      <p style="margin:10px 0 0">버튼은 나중에 설정에서 숨길 수 있어요. 사진은 이 휴대폰 안에만 저장돼요.</p></div>
    <button class="btn gold full" type="submit" style="margin-top:8px">시작하기</button>
  </form></section>`;
}

/* ── 홈: 검색 · 오늘의 추억 · 다시보는 추억 앨범 ── */
function vHome(b) {
  return `<section class="view">${homeHeader()}
  ${agesBar(b, 'home')}${searchBox()}
  ${albumSection(b)}</section>${dock()}`;
}
/* 지금 홈에서 고른 나이대 (#home/30 · #home/all · 없으면 지금 나이대) */
function homeBand() {
  const [r, a] = (location.hash || '#home').slice(1).split('/');
  if (r === 'home' && a === 'all') return 'all';
  const vb = visibleBands(); let b = r === 'home' && a ? +a : (vb.includes(curBand()) ? curBand() : vb[vb.length - 1]);
  if (b === undefined || isNaN(b)) b = curBand();
  return b;
}

/* 내 보관소 아래쪽: 나이대 · 카테고리 · 00대의 기록(폴더) — 예전 홈에 있던 것 */
function archiveSection(b) {
  const tops = topFolders(b), all = photosOfBand(b);
  const tiles = all.length || tops.length ? `<div class="folders">
    <button class="fold" type="button" data-act="go" data-to="#band/${b}">${ph(all[0]?.id)}<p>All</p><small>${all.length}장 · 날짜순</small></button>
    ${tops.map(f => `<button class="fold" type="button" data-act="go" data-to="#f/${f.id}" data-lp="folder:${f.id}">${ph(folderCover(f))}<p>${esc(f.name)}</p><small>${photosIn(f.id).length}장</small></button>`).join('')}
    <button class="fold add" type="button" data-act="newFolder" data-band="${b}">${icon('plus')}새 폴더</button></div>`
    : emptyCard(`아직 ${bandKo(b)}의 사진이 없어요`, `${bandRange(b)}에 찍은 사진을 가져오면 날짜를 보고 여기로 모아요.`, `<button class="btn gold" type="button" data-act="go" data-to="#import" style="margin:0 auto">${icoPlain('images', '', 'ph-duotone')}사진 가져오기</button>`);
  const catNames = new Set(topFolders(b).map(f => f.name));
  const cat = st.homeCat && (catNames.has(st.homeCat) || all.some(p => photoCats(p).has(st.homeCat))) ? st.homeCat : '';
  const inCat = cat ? all.filter(p => photoCats(p).has(cat)) : [];
  const catFolder = cat ? topFolders(b).find(f => f.name === cat) : null;
  return `${catRow(all, cat, b)}${statLine()}
  ${cat ? `<div class="row"><h2>${bandKo(b)} · ${esc(cat)} <small>${inCat.length}장</small></h2><span style="display:flex;gap:6px">${catFolder ? `<button class="chip goldf" type="button" data-act="importTo" data-id="${catFolder.id}">${icoPlain('plus', 's')}사진 넣기</button>` : ''}<button class="chip" type="button" data-act="homeCat" data-c="">전체 보기</button></span></div>
    ${inCat.length ? photoGrid(inCat, false) : `<p class="note" style="margin:0 18px 14px">아직 ‘${esc(cat)}’ 폴더에 사진이 없어요. ‘사진 넣기’로 갤러리에서 바로 넣거나, 다른 사진을 꾹 눌러 ‘복사’로 넣을 수 있어요.</p>`}`
    : `<div class="row"><h2>${bandKo(b)}의 기록 <small>${all.length}장</small></h2><button class="chip goldf" type="button" data-act="newFolder" data-band="${b}">${icoPlain('plus', 's')}폴더 추가</button></div>
  ${tiles}`}`;
}

/* ── 나이대 All 폴더 / 모든 사진 ── */
function photoGrid(list, selecting) {
  let last = '', out = '';
  list.forEach(p => {
    const m = p.takenAt ? fmtMonth(p.takenAt) : '날짜 없음';
    if (m !== last) { out += `<div class="dhead">${m}</div>`; last = m; }
    const si = shareInfo(p.id);
    const marks = [p.dateSource === 'file' ? `<span>${icoPlain('calendar-x', 's', 'ph')}날짜?</span>` : '', si.pub.length || si.shr.length ? `<span>${icoPlain(si.shr.length ? 'users-three' : 'eye', 's', 'ph')}</span>` : '', !p.folderIds.length ? '<span>미분류</span>' : ''].join('');
    out += `<button class="cell${selecting && st.sel.has(p.id) ? ' sel' : ''}" type="button" data-act="${selecting ? 'pick' : 'go'}" data-id="${p.id}" data-to="#photo/${p.id}" data-lp="photo:${p.id}">
      ${ph(p.id)}${selecting ? `<span class="ck">${icoPlain('check', 's')}</span>` : ''}<span class="mk">${marks}</span></button>`;
  });
  return `<div class="grid">${out}</div>`;
}
function vBandAll(b) {
  const isAll = b === 'all';
  let list = photosOfBand(b);
  const key = '#band/' + b;
  const selecting = st.sel && st.selKey === key;
  const onlyUn = st.onlyUn && st.onlyUnKey === key;
  if (onlyUn) list = list.filter(p => !p.folderIds.length);
  const title = isAll ? 'All › 모든 사진' : `${bandLabel(b)} › All`;
  const top = selecting
    ? `<div class="row"><h2>${st.sel.size}장 선택</h2><span style="display:flex;gap:6px"><button class="chip" type="button" data-act="selAll">전체 선택</button><button class="chip" type="button" data-act="selEnd">취소</button></span></div>`
    : `<div class="chips"><button class="chip${onlyUn ? '' : ' on'}" type="button" data-act="unOnly" data-v="0">전체 ${photosOfBand(b).length}</button>
       <button class="chip${onlyUn ? ' on' : ''}" type="button" data-act="unOnly" data-v="1">미분류 ${photosOfBand(b).filter(p => !p.folderIds.length).length}</button>
       ${isAll ? '' : `<button class="chip goldf" type="button" data-act="selStart">${icoPlain('check-square-offset', 's', 'ph-bold')}분류</button>`}</div>`;
  const body = list.length ? photoGrid(list, selecting) : emptyCard(onlyUn ? '미분류 사진이 없어요' : '사진이 없어요', onlyUn ? '모든 사진이 폴더에 들어가 있어요.' : '가져오기로 사진을 추가해 보세요.');
  const selDock = `<div class="dock" style="grid-template-columns:1fr 1fr 1fr">
    <button class="btn gold" type="button" data-act="selAuto">${icoPlain('magic-wand', '', 'ph-duotone')}자동 분류</button>
    <button class="btn" type="button" data-act="selFolder">${icon('folder-simple-plus')}폴더로</button>
    <button class="btn" type="button" data-act="selSend">${icon('paper-plane-tilt')}보내기</button></div>`;
  return `<section class="view">${header(title, { back: isAll ? '#all' : '#me/' + b, right: `<span class="chip">${list.length}장</span>` })}
    ${top}${!isAll && !selecting ? '<p class="note" style="margin-top:-4px">‘분류’를 누르고 사진을 고른 뒤 자동 분류하거나 폴더로 보낼 수 있어요.</p>' : ''}${body}</section>${selecting ? selDock : dock()}`;
}

/* ── 폴더 안 ── */
function memCard(p, ctx) {
  const si = shareInfo(p.id);
  return `<button class="mem" type="button" data-act="go" data-to="#photo/${p.id}/${ctx}" data-lp="photo:${p.id}:${ctx}">
    <span class="pic"><img data-full="${p.id}" alt=""${imgStyle(p)}></span>
    <span class="bd" style="display:block"><h3>${p.title ? esc(p.title) : '<span style="opacity:.6">제목 없음</span>'}${p.autoText ? '<span class="tag fake">자동 생성</span>' : ''}</h3>
    ${p.content ? `<p>${esc(p.content)}</p>` : ''}
    <span class="meta">${p.region ? `<span>${icon('map-pin', 's')}${esc(p.region)}</span>` : ''}<span>${icon('calendar-blank', 's')}${fmtDate(p.takenAt)}</span><span class="sp"></span>
    ${si.pub.length ? `<span>${icon('eye', 's')}공개</span>` : ''}${si.shr.length ? `<span>${icon('users-three', 's')}${esc(si.shr[0])}${si.shr.length > 1 ? ' 외' : ''}</span>` : ''}
    ${p.musicId ? `<span>${icon('music-notes', 's')}</span>` : ''}</span></span></button>`;
}
function vFolder(id) {
  const f = st.folders.get(id);
  if (!f) return vMissing('폴더를 찾을 수 없어요');
  const top = f.parentId ? st.folders.get(f.parentId) : f;
  const subs = childFolders(top.id);
  const list = photosIn(f.id, !f.parentId);
  const chips = `<div class="chips">
    <button class="chip${!f.parentId ? ' on' : ''}" type="button" data-act="go" data-to="#f/${top.id}">전체 ${photosIn(top.id).length}</button>
    ${subs.map(s => `<button class="chip${s.id === f.id ? ' on' : ''}" type="button" data-act="go" data-to="#f/${s.id}" data-lp="folder:${s.id}">${esc(s.name)} ${photosIn(s.id).length}</button>`).join('')}
    <button class="chip" type="button" data-act="newSub" data-id="${top.id}">${icoPlain('plus', 's', 'ph')}하위 폴더</button></div>`;
  const title = `${bandLabel(f.band)} › ${f.parentId ? esc(top.name) + ' › ' : ''}${esc(f.name)}`;
  return `<section class="view">${header(title, { back: '#me/' + f.band, right: `<button class="ib" type="button" data-act="folderMenu" data-id="${f.id}" aria-label="폴더 메뉴">${icon('dots-three-outline')}</button>` })}
    ${bgmBar(f.musicId, 'folder', f.id)}${chips}
    <div style="padding:0 16px 10px"><button class="btn full" type="button" data-act="importTo" data-id="${f.id}">${icoPlain('images', '', 'ph-duotone')}갤러리에서 이 폴더로 사진 가져오기</button></div>
    ${list.length ? list.map(p => memCard(p, f.id)).join('') : emptyCard('이 폴더에 사진이 없어요', '위 버튼으로 갤러리에서 바로 넣거나, 다른 사진을 꾹 눌러 ‘복사’나 ‘이동’으로 넣을 수 있어요.<br>복사해도 사진은 1장 그대로예요.')}</section>${dock()}`;
}

/* ── All 탭: 같은 이름 폴더 합쳐 보기 ── */
function mergedNames() {
  const m = new Map();
  [...st.folders.values()].filter(f => !f.parentId).forEach(f => {
    const e = m.get(f.name) || { name: f.name, ids: [], n: 0, cover: null, coverT: 0 };
    e.ids.push(f.id);
    const ps = photosIn(f.id); e.n += ps.length;
    const c = folderCover(f), cp = c && st.photos.get(c);
    if (cp && (cp.takenAt || 0) >= e.coverT) { e.cover = c; e.coverT = cp.takenAt || 0; }
    m.set(f.name, e);
  });
  return [...m.values()].sort((a, b) => b.n - a.n);
}
function vAll() {
  const all = photosOfBand('all'), names = mergedNames();
  return `<section class="view">${homeHeader()}
  ${searchBox()}${agesBar('all')}
  <div class="row"><h2>모든 나이대 <small>${all.length}장</small></h2></div>
  ${all.length ? `<div class="folders"><button class="fold" type="button" data-act="go" data-to="#band/all">${ph(all[0]?.id)}<p>모든 사진</p><small>${all.length}장 · 날짜순</small></button>
    ${names.map(n => `<button class="fold" type="button" data-act="go" data-to="#allf/${encodeURIComponent(n.name)}">${ph(n.cover)}<p>${esc(n.name)}</p><small>${n.n}장 · ${n.ids.length}개 나이대</small></button>`).join('')}</div>
    <p class="note">나이대마다 있는 같은 이름의 폴더를 하나로 합쳐 보여 줘요.</p>`
    : emptyCard('아직 사진이 없어요', '가져오기로 사진을 추가하면 모든 나이대를 여기서 한꺼번에 볼 수 있어요.', `<button class="btn gold" type="button" data-act="go" data-to="#import" style="margin:0 auto">${icoPlain('images', '', 'ph-duotone')}사진 가져오기</button>`)}
  </section>${dock()}`;
}
function vAllFolder(name) {
  const tops = [...st.folders.values()].filter(f => !f.parentId && f.name === name).sort((a, b) => a.band - b.band);
  const total = tops.reduce((a, f) => a + photosIn(f.id).length, 0);
  return `<section class="view">${header('All › ' + esc(name), { back: '#all', right: `<span class="chip">${total}장</span>` })}
  ${tops.map(f => { const ps = photosIn(f.id); return `<div class="sec"><h3><button type="button" data-act="go" data-to="#f/${f.id}">${bandKo(f.band)} ${icon('caret-right', 's')}</button><small>${ps.length}장</small></h3>
    ${ps.length ? `<div class="strip">${ps.slice(0, 14).map(p => `<button type="button" data-act="go" data-to="#photo/${p.id}/${f.id}" aria-label="사진 보기">${ph(p.id)}</button>`).join('')}</div>` : '<p class="note" style="margin:0">사진 없음</p>'}
    ${childFolders(f.id).length ? `<div class="sub">${childFolders(f.id).map(c => `<button class="chip" type="button" data-act="go" data-to="#f/${c.id}">${esc(c.name)} ${photosIn(c.id).length}</button>`).join('')}</div>` : ''}</div>`; }).join('') || emptyCard('폴더가 없어요', '')}
  </section>${dock()}`;
}

/* ── 검색 ── */
function vSearch(q) {
  const k = q.trim().toLowerCase();
  const hit = s => (s || '').toLowerCase().includes(k);
  const folders = k ? [...st.folders.values()].filter(f => hit(f.name)) : [];
  const photos = k ? photosOfBand('all').filter(p => {
    const d = p.takenAt ? new Date(p.takenAt) : null;
    const ds = d ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getFullYear()} ${d.getMonth() + 1}월` : '';
    return hit(p.title) || hit(p.content) || hit(p.region) || hit(p.category) || (p.labelsKo || []).some(hit) || hit(ds) || hit(bandKo(p.band)) ||
      p.folderIds.some(fid => hit(st.folders.get(fid)?.name));
  }) : [];
  return `<section class="view">${header('찾기', { back: '#home' })}${searchBox(q)}
    ${k ? `<div class="row"><h2>“${esc(q)}” <small>폴더 ${folders.length} · 사진 ${photos.length}장</small></h2></div>` : ''}
    ${folders.length ? `<div class="chips" style="flex-wrap:wrap">${folders.map(f => `<button class="chip" type="button" data-act="go" data-to="#f/${f.id}">${icon('folder', 's')}${folderPathText(f.id)}</button>`).join('')}</div>` : ''}
    ${photos.length ? photoGrid(photos, false) : k ? emptyCard('찾은 사진이 없어요', '장소(예: 제주도), 날짜(예: 2026년 4월), 폴더 이름, 사진 속 낱말(예: 바닷가)로 찾아보세요.') : emptyCard('무엇을 찾을까요?', '장소, 날짜, 폴더 이름, 제목·내용으로 찾을 수 있어요. 마이크를 누르면 말로 찾아요.')}
  </section>${dock()}`;
}

/* ── 가져오기 ──
   폴더 화면(또는 폴더 카테고리)에서 들어오면 그 폴더로 바로 들어가요.
   가장 중요한 버튼(가져오기·보러 가기)은 화면 가운데에 크게 */
function vImport() {
  const s = S.get(), im = st.imp || (st.imp = { files: [], urls: [], running: false, done: null, status: '', prog: 0, autoCls: s.autoCls, autoTxt: s.autoTxt, keepOrig: !!s.keepOrig, targetId: '' });
  const tf = im.targetId ? st.folders.get(im.targetId) : null;
  if (im.done) {
    const d = im.done, df = d.targetId ? st.folders.get(d.targetId) : null;
    return `<section class="view nodock">${header('가져오기 완료')}
      <div class="empty-card" style="border-style:solid"><div class="orb">${icon('check-circle')}</div><h3>${d.count}장을 가져왔어요</h3>
      <p>${df ? `‘${esc(folderPathText(df.id))}’ 폴더에 넣었어요` : d.bands.map(([b, n]) => `${bandKo(b)} ${n}장`).join(' · ')}</p>
      <div class="cbtns"><button class="btn gold big" type="button" data-act="go" data-to="${df ? '#f/' + df.id : '#me/' + d.goBand}">${icoPlain(df ? 'folder-open' : 'images', '', 'ph-bold')}${df ? `‘${esc(df.name)}’ 폴더 보기` : '보러 가기'}</button>
        <button class="btn" type="button" data-act="impReset">더 가져오기</button></div></div>
      ${!df && d.folders.length ? `<div class="res">만들어지거나 채워진 폴더<br>${d.folders.map(([n, c]) => `<b>${esc(n)}</b> ${c}장`).join(', ')}</div>` : ''}
      <p class="note">${icon('map-pin', 's')} 위치 정보가 있는 사진 <b>${d.geo || 0}장</b> / ${d.count}장${d.count && !d.geo ? ` · 위치가 없어 아카이빙 맵에 핀이 꽂히지 않아요. 안드로이드 휴대폰은 웹앱에 사진을 줄 때 <b>위치 정보를 지우고</b> 보내요. 위치까지 가져오려면 컴퓨터 브라우저에서 가져오세요. 지금 가져온 사진은 폴더 메뉴(⋯)의 ‘장소 정하기’로 정할 수 있어요.` : ''}</p>
      ${d.noDate ? `<p class="note">${icon('calendar-x', 's')} 촬영 날짜가 없는 사진 ${d.noDate}장은 파일 날짜로 나이대를 정했어요. 사진을 열어 ‘나이대 바꾸기’로 고칠 수 있어요.</p>` : ''}
      ${d.aiFail ? '<p class="note">AI 모델을 불러오지 못해 날짜·위치로만 정리했어요. 인터넷 연결 후 각 나이대 All 폴더의 ‘분류’로 다시 할 수 있어요.</p>' : ''}</section>`;
  }
  const n = im.files.length, dis = im.running ? ' disabled' : '';
  const pick = `<div class="pickrow"><label class="btn ${n ? '' : 'gold '}" style="cursor:pointer">${icoPlain('images', '', 'ph-duotone')}${n ? '다시 고르기' : '갤러리에서 고르기'}
      <input type="file" accept="image/*" multiple hidden data-pick="photos"${dis}></label>
    <label class="btn" style="cursor:pointer">${icoPlain('folder-open', '', 'ph-duotone')}파일에서 고르기<small>내 파일 · 다운로드 폴더</small>
      <input type="file" multiple hidden data-pick="photos"${dis}></label></div>`;
  return `<section class="view nodock">${header(tf ? `‘${esc(tf.name)}’에 가져오기` : '가져오기', { back: tf ? '#f/' + tf.id : '#home', right: n ? `<span class="chip">${n}장 선택</span>` : '' })}
    ${n ? `<div class="thumbs">${im.urls.slice(0, 7).map(u => `<div class="t"><img src="${u}" alt=""></div>`).join('')}${n > 7 ? `<div class="t more">+${n - 7}</div>` : ''}</div>` : ''}
    <div style="padding:0 16px 10px">${pick}</div>
    ${n ? `<div class="cbtns" style="padding:4px 16px 14px"><button class="btn gold big" type="button" data-act="impRun"${dis}>${im.running ? '가져오는 중…' : `${icoPlain('download-simple', '', 'ph-bold')}${n}장 ${tf ? `‘${esc(tf.name)}’에 ` : ''}가져오기`}</button></div>` : ''}
    ${im.running || im.status ? `<p class="note" data-imp-status>${esc(im.status)}</p><div class="bar"><i data-imp-bar style="width:${im.prog}%"></i></div>` : ''}
    ${n ? '' : '<p class="note">안드로이드 휴대폰은 웹앱에 사진을 줄 때 <b>위치 정보를 지우고</b> 보내요. 위치까지 가져오려면 사진을 <b>컴퓨터</b>로 옮겨 컴퓨터 브라우저에서 가져오세요. 휴대폰에서 가져온 사진은 ‘장소 정하기’로 찍은 곳을 정할 수 있어요.</p>'}
    <button class="opt" type="button" data-act="impTarget"${dis}><span>넣을 폴더<small>${tf ? `‘${esc(folderPathText(tf.id))}’ 폴더에 넣어요` : '자동 분류 (사진 내용·장소를 보고 폴더를 골라요)'}</small></span><span class="chip${tf ? ' goldf' : ''}">${tf ? esc(tf.name) : '자동'}</span></button>
    ${tf ? '' : `<button class="opt" type="button" data-act="impOpt" data-k="autoCls"${dis}><span>폴더 자동 분류<small>사진 내용·장소를 보고 폴더를 만들어 넣어요 (무료 AI, 휴대폰 안에서 처리)</small></span><i class="tg" role="switch" aria-checked="${im.autoCls}"></i></button>`}
    <button class="opt" type="button" data-act="impOpt" data-k="autoTxt"${dis}><span>제목·내용 자동 생성<small>날짜·장소·사진 속 낱말로 문장을 만들어요</small></span><i class="tg" role="switch" aria-checked="${im.autoTxt}"></i></button>
    <button class="opt" type="button" data-act="impOpt" data-k="keepOrig"${dis}><span>원본도 함께 보관<small>${im.keepOrig ? '사진 1장당 3~5MB를 더 써요' : '끄면 고화질 1장만 보관해 공간을 약 1/7만 써요. 아끼는 사진은 나중에 원본을 따로 넣을 수 있어요'}</small></span><i class="tg" role="switch" aria-checked="${!!im.keepOrig}"></i></button>
    ${!s.home && im.autoCls && !tf ? '<p class="note">설정에서 ‘사는 곳’을 정하면 다른 지역에서 찍은 사진을 여행으로 더 잘 구분해요.</p>' : ''}
  </section>`;
}

/* ── 사진 보기 ── */
function vPhoto(id, ctx) {
  const p = st.photos.get(id); if (!p) return vMissing('사진을 찾을 수 없어요');
  const ctxF = ctx && st.folders.get(ctx);
  const mid = p.musicId || (ctxF && ctxF.musicId) || (ctxF && ctxF.parentId && st.folders.get(ctxF.parentId)?.musicId);
  const si = shareInfo(p.id);
  const backTo = ctxF ? '#f/' + ctxF.id : '#band/' + p.band;
  return `<section class="view nodock">${header(bandLabel(p.band) + (ctxF ? ' › ' + esc(ctxF.name) : ''), { back: backTo, right: `<button class="ib" type="button" data-act="photoMenu" data-id="${p.id}" data-ctx="${ctx || ''}" aria-label="사진 메뉴">${icon('dots-three-outline')}</button>` })}
    <div class="big" data-act="viewer" data-id="${p.id}" role="button" tabindex="0" aria-label="사진 크게 보기"><img data-full="${p.id}" alt="${esc(p.title || '사진')}"${imgStyle(p)}>
      <span class="zoom">${icoPlain('arrows-out', 's')}크게 보기</span></div>
    ${mid ? bgmBar(mid, p.musicId ? 'photo' : 'folder', p.musicId ? p.id : ctxF.id) : ''}
    <div class="pv">
      <div class="lbl">제목 ${p.autoText ? '<span class="tag fake">자동 생성</span>' : ''}</div>
      <div class="field tt"><input data-field="title" value="${esc(p.title)}" placeholder="제목을 적어 보세요" maxlength="60" aria-label="제목"></div>
      <div class="lbl">내용</div>
      <div class="field ta"><textarea data-field="content" placeholder="이날의 이야기" maxlength="1000" aria-label="내용">${esc(p.content)}</textarea></div>
      <div class="kv"><span>${icon('calendar-blank', 's')}${fmtDate(p.takenAt)}${p.dateSource === 'file' ? ' <span class="tag warn">촬영 날짜 없음</span>' : ''}</span>
        <button class="chip" type="button" data-act="placePhoto" data-id="${p.id}">${icon('map-pin', 's')}${p.lat != null ? esc(p.placeName || p.region || '찍은 곳') + ' · 바꾸기' : '위치 없음 · 장소 정하기'}</button>
        ${p.lat != null ? `<button class="chip goldf" type="button" data-act="mapPhoto" data-id="${p.id}">${icon('map-trifold', 's')}지도에서 보기</button>` : ''}
        <span>${icon('hourglass-medium', 's')}${bandKo(p.band)} (${ageAt(p.takenAt || Date.now())}살 무렵)</span></div>
      <div class="sub" style="margin-bottom:10px">${p.folderIds.map(fid => st.folders.get(fid) ? `<button class="chip" type="button" data-act="go" data-to="#f/${fid}">${icon('folder', 's')}${folderPathText(fid)}</button>` : '').join('') || '<span class="tag soon">폴더 없음 · 미분류</span>'}
        <button class="chip" type="button" data-act="reband" data-id="${p.id}">${icon('arrows-left-right', 's')}나이대 바꾸기</button>
        ${p.keepOrig ? `<button class="chip" type="button" data-act="origDrop" data-id="${p.id}">${icon('file-image', 's')}원본 보관 중 · 빼기</button>`
          : `<label class="chip" style="cursor:pointer">${icon('file-plus', 's')}원본 넣기<input type="file" accept="image/*" hidden data-orig="${p.id}"></label>`}</div>
      ${p.pubCloud ? `<p class="note" style="margin:0 0 10px;display:flex;align-items:center;gap:8px">${icon('planet', 's')} ${p.pubTo && p.pubTo.length ? `앱 친구 ${esc(p.pubTo.map(f => f.name || '친구').join(', '))}에게 공개 중` : '예전 방식 공개 · 지금은 아무에게도 안 보여요'} <button class="chip" type="button" data-act="unpub" data-id="${p.id}" style="margin-left:auto">공개 취소</button></p>` : ''}
      ${si.pub.length || si.shr.length ? `<p class="note" style="margin:0 0 10px">${si.pub.length ? `${icon('eye', 's')} 공개: ${esc(si.pub.join(', '))} ` : ''}${si.shr.length ? `${icon('users-three', 's')} 공유: ${esc(si.shr.join(', '))}` : ''}</p>` : ''}
      <div class="acts" style="margin-bottom:12px">
        <button class="act" type="button" data-act="go" data-to="#edit/${p.id}">${icon('magic-wand')}꾸미기<em>필터·음악</em></button>
        <button class="act" type="button" data-act="send" data-id="${p.id}">${icon('paper-plane-tilt')}보내기<em>카톡·문자·메일</em></button>
        <button class="act" type="button" data-act="share" data-type="public" data-id="${p.id}">${icon('eye')}공개<em>보기만 허용</em></button>
        <button class="act" type="button" data-act="share" data-type="share" data-id="${p.id}">${icon('users-three')}공유<em>가져가기 허용</em></button></div>
      <button class="btn full" type="button" data-act="recompose" data-id="${p.id}">${icon('text-aa')}제목·내용 다시 만들기 (무료)</button>
      <p class="note" style="margin:8px 0 0">${icon('lock-simple', 's')} 더 자연스러운 AI 글쓰기는 유료 AI 연결이 필요해 <span class="tag soon">준비 중</span></p>
    </div></section>`;
}

/* ── 꾸미기 ── */
function vEdit(id) {
  const p = st.photos.get(id); if (!p) return vMissing('사진을 찾을 수 없어요');
  if (!st.edit || st.edit.id !== id) st.edit = { id, f: p.edit?.f || 'none', b: p.edit?.b || 100, musicId: p.musicId || null };
  const e = st.edit, css = filterCss(e);
  return `<section class="view nodock">${header('꾸미기', { back: '#photo/' + id, right: `<button class="chip goldf" type="button" data-act="editSave">저장</button>` })}
    <div class="big"><img data-full="${p.id}" alt="" data-preview${css ? ` style="filter:${css}"` : ''}></div>
    <div class="chips">${FILTERS.map(f => `<button class="chip${e.f === f[0] ? ' on' : ''}" type="button" data-act="editF" data-f="${f[0]}">${f[1]}</button>`).join('')}</div>
    <label class="slider">밝기<input type="range" min="50" max="150" value="${e.b}" data-edit-b aria-label="밝기"><b data-edit-bv>${e.b}</b></label>
    ${e.musicId && st.music.get(e.musicId) ? `<div class="bgm"><button class="pl plain" type="button" data-act="music" data-id="${e.musicId}" aria-label="재생/정지">${icoPlain('play', 's', 'ph-fill')}</button>
      <span class="wave" data-wave="${e.musicId}"><i></i><i></i><i></i><i></i><i></i></span><span class="nm">${esc(st.music.get(e.musicId).name)}</span>
      <label class="chip" style="height:30px;font-size:12.5px;cursor:pointer">바꾸기<input type="file" accept="audio/*" hidden data-music="edit"></label>
      <button class="chip" style="height:30px;font-size:12.5px" type="button" data-act="editNoMusic">빼기</button></div>`
      : `<label class="bgm" style="cursor:pointer">${icon('music-notes')}<span class="nm">배경음악 · 휴대폰 음악에서 고르기</span>${icon('plus', 's')}<input type="file" accept="audio/*" hidden data-music="edit"></label>`}
    <p class="note" style="margin-top:-4px">이 사진을 볼 때 고른 음악이 흘러나와요.</p>
    <button class="opt off" type="button" data-act="soon" data-msg="음악 넣은 영상 만들기는 준비 중이에요">${icon('film-strip', 's')}<span>음악 넣은 영상 만들기<small>사진을 넘기며 음악이 나오는 영상</small></span><span class="tag soon">준비 중</span></button>
  </section>`;
}

/* ── 커뮤니티: 친구 · 가족실(모임) · 대화 · 영상 ── */
function vCommunity() {
  const tab = st.comTab || 'friends';
  const T = [['friends', '친구'], ['groups', '가족실'], ['chats', '대화'], ['media', '영상']];
  const unread = st.cloud ? st.cloud.unread || 0 : 0;
  const body = tab === 'groups' ? comGroups() : tab === 'chats' ? comChats() : tab === 'media' ? vMedia() : comFriends();
  return `<section class="view">${header('커뮤니티', { right: `<button class="ib" type="button" data-act="findFriend" aria-label="친구 찾기">${icon('user-plus')}</button><button class="ib" type="button" data-act="go" data-to="#settings" aria-label="설정">${icon('gear-six')}</button>` })}
    <div class="seg" role="tablist">${T.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" type="button" role="tab" aria-selected="${tab === k}" data-act="comTab" data-t="${k}">${l}${k === 'chats' && unread ? `<span class="nb">${unread}</span>` : ''}${k === 'groups' && unseenTotal() ? `<span class="nb">${unseenTotal()}</span>` : ''}</button>`).join('')}</div>
    ${body}</section>${dock()}`;
}
const grpBtn = g => `<button class="grp" type="button" data-act="go" data-to="#group/${g.id}" data-lp="group:${g.id}">
  <span class="av">${esc((g.name || '?').slice(0, 1))}</span><span><b>${esc(g.name)}</b><small>${g.kind === 'person' ? '연락처 친구' + (g.members[0] && g.members[0].tel ? ' · ' + esc(g.members[0].tel) : '') : '모임 · ' + g.members.length + '명'}</small></span>
  ${g.unseen ? `<span class="bdg ${g.channel === 'sms' ? 'sms' : 'kakao'}">${icoPlain(g.channel === 'sms' ? 'chat-text' : 'chat-circle-dots', '', 'ph-fill')}${g.unseen}</span>` : ''}</button>`;
function comGroups() {
  const gs = [...st.groups.values()].filter(g => g.kind !== 'person').sort((a, b) => (b.unseen || 0) - (a.unseen || 0) || a.createdAt - b.createdAt);
  const q = (st.gq || '').trim();
  const shown = q ? gs.filter(g => g.name.includes(q) || g.members.some(m => (m.name || '').includes(q))) : gs;
  return `<div class="row"><h2>가족실·모임 <small>${gs.length}개</small></h2><button class="chip goldf" type="button" data-act="newGroup" data-kind="group">${icoPlain('plus', 's')}모임 추가</button></div>
    ${gs.length > 4 ? `<form class="search" data-form="gsearch" role="search">${icon('magnifying-glass')}<input type="search" name="q" value="${esc(q)}" placeholder="모임·구성원 찾기" aria-label="모임 찾기"></form>` : ''}
    ${gs.length ? `<div class="groups">${shown.map(grpBtn).join('')}</div>`
      : emptyCard('가족실이나 모임을 만들어 보세요', '우리 가족, 대학동창, 동호회처럼 만들고 주소록에서 사람을 넣을 수 있어요.<br>모임 공개·공유는 아직 시험 기능이라 실제로 전달되지는 않아요.', `<button class="btn gold" type="button" data-act="newGroup" data-kind="group" style="margin:0 auto">${icoPlain('plus', '', 'ph-bold')}모임 추가</button>`)}`;
}
/* 유튜브 바로 가기: 키 없이, 내 유튜브 계정(앱)으로 열려서 시청 기록·구독까지 그대로 보여요 */
const YT_LINKS = [['fire', '인기', 'https://www.youtube.com/feed/trending'], ['house', '추천', 'https://www.youtube.com/'], ['play-circle', '쇼츠', 'https://www.youtube.com/shorts'],
  ['users-three', '구독 최신', 'https://www.youtube.com/feed/subscriptions'], ['clock-counter-clockwise', '내가 본 영상', 'https://www.youtube.com/feed/history'], ['bookmark-simple', '나중에 볼', 'https://www.youtube.com/playlist?list=WL']];
function vMedia() {
  const key = ytKey(), tab = st.ytTab, data = st.yt[tab];
  const links = `<p class="mh">내 유튜브 계정으로 보기 <small>키 없이 · 유튜브 앱에서 열려요</small></p>
    <div class="ylinks">${YT_LINKS.map(([i, l, u]) => `<a class="ylink" href="${u}" target="_blank" rel="noopener">${icon(i)}<span>${l}</span></a>`).join('')}
    <button class="ylink off" type="button" data-act="soon" data-msg="인스타 릴스는 공식 연결 방법이 없어 준비 중이에요">${icon('lock-simple')}<span>릴스</span></button></div>`;
  if (!key) return `<div class="media"><h3>즐길 거리</h3>${links}
    <p class="note" style="margin:12px 0 0">앱 안에서 목록으로 보는 기능은 배포하는 사람이 무료 키를 한 번 넣으면 켜져요. 테스터는 아무것도 넣지 않아도 돼요.</p></div>`;
  const tabs = `<p class="mh" style="margin-top:16px">여기서 바로 보기</p><div class="tabs">${[['popular', '인기순'], ['latest', '최신순'], ['shorts', '쇼츠']].map(([k, l]) => `<button class="chip${tab === k ? ' on' : ''}" type="button" data-act="ytTab" data-tab="${k}">${l}</button>`).join('')}</div>`;
  let body;
  if (!data || data.loading) body = '<p class="note" style="margin:0">영상을 불러오는 중…</p>';
  else if (data.err) body = `<p class="note" style="margin:0 0 10px">영상을 불러오지 못했어요: ${esc(data.err)}</p><button class="btn full" type="button" data-act="ytReload">다시 시도</button>`;
  else body = data.items.map(v => `<button class="vid" type="button" data-act="ytPlay" data-id="${esc(v.id)}" data-t="${esc(v.title)}">
      <span class="th"><img src="${esc(v.thumb)}" alt="" loading="lazy"><span class="pb">${icoPlain('play-circle', '', 'ph-fill')}</span></span>
      <span><b>${esc(v.title)}</b><small>${esc(v.channel)}${v.views ? ' · 조회수 ' + esc(v.views) : ''}</small></span></button>`).join('') || '<p class="note" style="margin:0">영상이 없어요</p>';
  return `<div class="media"><h3>즐길 거리</h3>${links}${tabs}${body}</div>`;
}
function vGroup(id) {
  const g = st.groups.get(id); if (!g) return vMissing('모임을 찾을 수 없어요');
  const feed = st.shares.filter(s => s.groupIds.includes(id));
  const pc = 'contacts' in navigator && 'ContactsManager' in window;
  const tel = g.kind === 'person' && g.members[0] && g.members[0].tel;
  return `<section class="view">${header(esc(g.name), { back: '#community', sub: g.kind === 'person' ? '개인' + (tel ? ' · ' + esc(tel) : '') : g.members.length + '명', right: `<button class="ib" type="button" data-act="groupMenu" data-id="${g.id}" aria-label="모임 메뉴">${icon('dots-three-outline')}</button>` })}
    ${feed.map(s => { const ps = s.photoIds.filter(x => st.photos.has(x)); return `<div class="feed">
      <p>${s.incoming ? `<span class="bdg ${g.channel === 'sms' ? 'sms' : 'kakao'}" style="position:static">${icoPlain(g.channel === 'sms' ? 'chat-text' : 'chat-circle-dots', '', 'ph-fill')}새 소식</span>${esc(s.from)} 님이 사진 ${ps.length}장을 ${s.type === 'share' ? '공유' : '공개'}했어요`
        : `${icon(s.type === 'share' ? 'users-three' : 'eye', 's')}내가 사진 ${ps.length}장을 ${s.type === 'share' ? '공유' : '공개'}했어요`}<span class="when">${fmtAgo(s.at)}</span></p>
      <div class="strip">${ps.slice(0, 10).map(x => `<button type="button" data-act="go" data-to="#photo/${x}" aria-label="사진 보기">${ph(x)}</button>`).join('')}</div>
      <p style="margin:8px 0 0">${s.type === 'share' ? '<span class="tag real">공유 · 골라서 가져가기 가능</span>' : '<span class="tag fake">공개 · 보기만</span>'}
        ${s.incoming && s.type === 'share' ? `<button class="chip" type="button" data-act="soon" data-msg="시험 기능이에요. 실제 서비스에서는 고른 사진이 내 갤러리로 들어와요" style="margin-left:auto">가져가기</button>` : ''}</p></div>`; }).join('')
      || '<p class="note">아직 이 모임과 주고받은 사진이 없어요. 사진을 꾹 눌러 공개·공유해 보세요.</p>'}
    ${g.kind === 'person' && typeof cloudOn === 'function' && cloudOn() ? `<div class="invcard"><b>${icoPlain('user-plus', '', 'ph-bold')}앱 친구로 연결하기</b>
      <p>이 연락처는 이 휴대폰에만 저장돼 있어요. 초대 링크를 보내면 ${esc(g.name)} 님이 앱을 열고 로그인한 뒤 친구 등록을 할 수 있어요.</p>
      <button class="btn gold full" type="button" data-act="inviteContact" data-tel="${esc(tel || '')}" data-name="${esc(g.name)}">${icoPlain('paper-plane-tilt', '', 'ph-fill')}앱 친구로 초대하기</button></div>` : ''}
    <button class="opt" type="button" data-act="fakeIncoming" data-id="${g.id}"><span>친구가 공유한 것처럼 보기<small>알림 숫자와 받은 사진 화면을 시험해 봐요</small></span><span class="tag fake">시험</span></button>
    ${g.kind === 'person' ? '' : `<div class="row" style="padding-top:8px"><h2>구성원</h2><span style="display:flex;gap:6px">
      <button class="chip goldf" type="button" data-act="addContact" data-id="${g.id}">${icoPlain('address-book', 's')}주소록에서</button>
      <button class="chip" type="button" data-act="addMember" data-id="${g.id}">직접 입력</button></span></div>
    ${!pc ? '<p class="note" style="margin-top:-4px">이 휴대폰은 주소록 창을 바로 열 수 없어, 연락처 파일로 불러와요. ‘주소록에서’를 누르면 방법이 나와요.</p>' : ''}
    ${[...g.members].sort(byName).map(m => `<div class="mbr"><span class="ini">${esc((m.name || '?').slice(0, 1))}</span><span class="f">${esc(m.name)}<small>${esc(m.tel || '')}</small></span>
      <button class="chip" type="button" data-act="delMember" data-id="${g.id}" data-m="${m.id}">빼기</button></div>`).join('') || '<p class="note">구성원이 없어요.</p>'}`}
  </section>${dock('community')}`;
}

/* ── 설정 ── */
function vSettings() {
  const s = S.get(), y = today().getFullYear(), t = s.theme || { t: 'gold' };
  const dots = ['#e7a6a0', '#7fb0ff', '#6fd6ab', '#b9a2ff', '#ff9e70'];
  return `<section class="view nodock">${header('설정', { back: '#home' })}
    <div class="set"><h3>나</h3>
      <button class="sr srbtn" type="button" data-act="go" data-to="#profile"><span class="av sm">${avatarIn(myProfile())}</span><span class="f">프로필 설정<small>사진 · 닉네임 · 상태 메시지 · 내 보관소 보이기</small></span></button>
      <form class="sr" data-form="birth"><span class="f">생년월<small>나이대 계산 기준</small></span>
        <div class="field" style="flex:none;width:92px"><select name="y" aria-label="태어난 해">${Array.from({ length: y - 1929 }, (_, i) => y - i).map(v => `<option${v === s.birthY ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field" style="flex:none;width:72px"><select name="m" aria-label="태어난 달">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${i + 1 === s.birthM ? ' selected' : ''}>${i + 1}월</option>`).join('')}</select></div>
        <button class="chip" type="submit">변경</button></form>
      <div class="sr"><span class="f">사는 곳<small>다른 지역 사진을 ‘여행’으로 구분</small></span>
        <div class="field" style="flex:none;width:130px"><select data-set="home" aria-label="사는 곳"><option value="">선택 안 함</option>${AI.HOMES.map(h => `<option${h === s.home ? ' selected' : ''}>${h}</option>`).join('')}</select></div></div></div>
    <div class="set"><h3>나이대 버튼 보이기</h3>
      ${[...s.bands].sort((a, b) => a - b).map(b => { const hid = s.hidden.includes(b); return `<div class="sr${hid ? ' hid' : ''}"><span class="age${b === curBand() ? ' on' : ''}">${bandLabel(b)}</span>
        <span class="f">${bandRange(b)}${b === curBand() ? ' · 지금' : ''}<small>${hid ? '숨김 · 사진은 그대로, All 탭엔 보여요' : photosOfBand(b).length + '장'}</small></span>
        <button class="tg" type="button" role="switch" aria-checked="${!hid}" aria-label="${bandLabel(b)} 보이기" data-act="toggleBand" data-b="${b}"></button></div>`; }).join('')}
      <p class="note" style="margin:6px 14px 12px">나이대 버튼을 꾹 눌러도 숨길 수 있어요.</p></div>
    <div class="set"><h3>반짝임 색상</h3>
      <div class="sr" style="flex-wrap:wrap"><span style="display:flex;gap:6px">${[['gold', '골드'], ['silver', '실버'], ['color', '컬러']].map(([k, l]) => `<button class="chip${t.t === k ? ' on' : ''}" type="button" data-act="theme" data-t="${k}">${l}</button>`).join('')}</span>
        <label class="chip" style="cursor:pointer">색 고르기<input type="color" value="${esc(t.c || '#e7a6a0')}" data-theme-pick style="width:26px;height:22px;border:0;padding:0;background:none" aria-label="원하는 색"></label>
        <span style="display:flex;gap:6px;margin-left:auto">${dots.map(c => `<button type="button" data-act="theme" data-t="color" data-c="${c}" aria-label="색 ${c}" style="width:26px;height:26px;border-radius:50%;border:2px solid rgba(255,255,255,.3);background:${c};padding:0"></button>`).join('')}</span></div></div>
    <div class="set"><h3>유튜브 연결 <small style="font-weight:400;color:var(--mute)">선택</small></h3>
      <p class="note" style="margin:0 14px 8px">${window.APP_CONFIG && window.APP_CONFIG.ytKey ? '앱에 기본 키가 들어 있어 따로 넣지 않아도 돼요.' : '키가 없어도 ‘내 유튜브 계정으로 보기’ 버튼은 동작해요. 키를 넣으면 앱 안에서 목록으로도 볼 수 있어요.'}</p>
      <form class="sr" data-form="yt"><div class="field"><input name="k" value="${esc(s.ytKey)}" placeholder="내 키 (선택)" autocomplete="off" spellcheck="false" aria-label="YouTube 키"></div>
        <button class="chip" type="submit">저장</button></form>
      <div class="sr"><span class="f"><small>여기 넣은 키는 이 휴대폰에만 저장돼요.</small></span><button class="chip" type="button" data-act="ytGuide">발급 방법</button></div></div>
    <div class="set"><h3>테스트 서버 <small style="font-weight:400;color:var(--mute)">친구·대화·공개</small></h3>
      ${!Cloud.configured() ? '<p class="note" style="margin:0 14px 12px">아직 연결되지 않았어요. 배포하는 사람이 js/config.js 에 Firebase 설정을 넣으면 켜져요 (서버_설정_안내.md).</p>'
        : !Cloud.state.ready ? '<p class="note" style="margin:0 14px 12px">연결하는 중…</p>'
        : Cloud.state.user ? `<div class="sr"><span class="f">${Cloud.state.user.anon ? '테스트 계정' : esc(Cloud.state.user.email || '구글 계정')}<small>친구 코드 ${esc((Cloud.state.me && Cloud.state.me.code) || '')} · ${esc((Cloud.state.me && Cloud.state.me.name) || '')}</small></span><button class="chip" type="button" data-act="cloudOut">로그아웃</button></div>`
        : `<div class="sr"><span class="f">로그인 안 됨<small>로그인하면 친구 등록·대화를 써 볼 수 있어요</small></span><button class="chip goldf" type="button" data-act="cloudGoogle">구글 로그인</button></div>`}
      <div class="sr"><span class="f">주소록 진단<small>주소록에서 친구가 안 들어갈 때, 어디서 멈췄는지 기록을 봐요</small></span><button class="chip" type="button" data-act="contactDiag">기록 보기</button></div>
      ${Cloud.state.error ? `<p class="note" style="margin:0 14px 12px;color:var(--warn)">${esc(Cloud.state.error)}</p>` : ''}</div>
    <div class="set"><h3>앱 설치</h3>
      <div class="sr"><span class="f">홈 화면에 앱 아이콘 만들기<small>${isStandalone() ? '이미 앱으로 열려 있어요' : isInstalled() ? '설치했어요. 홈 화면의 은하수 아이콘으로 열어 주세요' : '누르면 설치하거나, 휴대폰에 맞는 방법을 알려 줘요'}</small></span>
        ${isStandalone() ? '' : `<button class="chip${isInstalled() ? '' : ' goldf'}" type="button" data-act="install">${isInstalled() ? '다시 설치' : '설치'}</button>`}</div></div>
    <div class="set"><h3>저장 공간</h3>
      <div class="sr"><span class="f">앱에 보관한 사진<small data-usage>${st.photos.size}장 · 계산 중…</small></span>
        <button class="chip" type="button" data-act="wipe" style="color:var(--warn)">전체 지우기</button></div>
      <div class="sr"><span class="f">공간 줄이기<small>원본으로 보관 중인 사진을 고화질 보관본으로 바꿔요. ‘원본 보관’을 고른 사진은 그대로 둬요.</small></span>
        <button class="chip goldf" type="button" data-act="slim">줄이기</button></div>
      <div class="sr"><span class="f">앱 파일·AI 모델<small data-usage-app>계산 중…</small></span></div>
      <p class="note" style="margin:0 14px 12px">웹앱은 갤러리 사진을 나중에 다시 열 수 없어서, 가져올 때 앱 안에 고화질 보관본 한 부(긴 변 ${PhotoIO.HI_EDGE}, 1장 약 1MB)를 둬요. 폴더에 넣거나 복사해도 사진은 늘지 않아요. 원본 그대로가 필요한 사진은 사진 화면의 ‘원본 넣기’로 따로 넣을 수 있어요.</p>
      <p class="note" style="margin:0 14px 12px">사진은 서버로 보내지 않고 이 브라우저 안에만 저장돼요. 브라우저 데이터를 지우면 사진도 지워지니, 원본은 갤러리에 남겨 두세요.</p></div>
    <div class="set"><h3>만든 재료</h3>
      <p class="note" style="margin:0 14px 12px">테스트 버전 0.1 <span data-ver></span> · 아이콘 Phosphor Icons (MIT) · 사진 인식 TensorFlow.js (Apache 2.0) · 글꼴 Pretendard, Gowun Batang, Noto Sans KR (OFL)</p></div>
  </section>`;
}

const vMissing = msg => `<section class="view nodock">${header('알림', { back: '#home' })}${emptyCard(msg, '지워졌거나 주소가 바뀌었어요.', `<button class="btn gold" type="button" data-act="go" data-to="#home" style="margin:0 auto">처음으로</button>`)}</section>`;
