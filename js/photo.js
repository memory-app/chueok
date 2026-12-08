/* 사진 파일 처리: 촬영 정보(EXIF)에서 날짜·위치 읽기, 크기 줄여 저장용 이미지 만들기 */
window.PhotoIO = (() => {

  /* JPEG 안의 EXIF에서 촬영 날짜(DateTimeOriginal)와 GPS 좌표를 읽습니다. 없으면 null. */
  async function readExif(file) {
    const out = { date: null, lat: null, lng: null };
    try {
      const buf = await file.slice(0, 256 * 1024).arrayBuffer();
      const v = new DataView(buf);
      if (v.getUint16(0) !== 0xFFD8) return out;
      let p = 2;
      while (p + 4 < v.byteLength) {
        const mk = v.getUint16(p), len = v.getUint16(p + 2);
        if (mk === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) { parseTiff(v, p + 10, out); break; }
        if ((mk & 0xFF00) !== 0xFF00) break;
        p += 2 + len;
      }
    } catch (e) { /* 정보가 깨진 파일은 날짜 없이 진행 */ }
    return out;
  }

  function parseTiff(v, t, out) {
    const le = v.getUint16(t) === 0x4949;
    const u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
    const ifd = (o, fn) => {
      if (!o || t + o + 2 > v.byteLength) return;
      const n = u16(o);
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12;
        if (t + e + 12 > v.byteLength) return;
        fn(u16(e), u16(e + 2), u32(e + 4), e + 8);
      }
    };
    const str = (off, n) => { let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(t + off + i)); return s; };
    const rat = (off, k) => { const a = []; for (let i = 0; i < k; i++) a.push(u32(off + i * 8) / (u32(off + i * 8 + 4) || 1)); return a; };
    let exifP = 0, gpsP = 0, dt = '', dt0 = '';
    ifd(u32(4), (tag, type, cnt, vo) => {
      if (tag === 0x8769) exifP = u32(vo);
      if (tag === 0x8825) gpsP = u32(vo);
      if (tag === 0x0132) dt0 = str(u32(vo), cnt);
    });
    ifd(exifP, (tag, type, cnt, vo) => { if (tag === 0x9003) dt = str(u32(vo), cnt); });
    const d = parseDT(dt || dt0);
    if (d) out.date = d;
    let latR = 'N', lngR = 'E', lat = null, lng = null;
    ifd(gpsP, (tag, type, cnt, vo) => {
      if (tag === 1) latR = String.fromCharCode(v.getUint8(t + vo));
      if (tag === 3) lngR = String.fromCharCode(v.getUint8(t + vo));
      if (tag === 2) { const a = rat(u32(vo), 3); lat = a[0] + a[1] / 60 + a[2] / 3600; }
      if (tag === 4) { const a = rat(u32(vo), 3); lng = a[0] + a[1] / 60 + a[2] / 3600; }
    });
    if (lat !== null && lng !== null && !(lat === 0 && lng === 0)) {
      out.lat = latR === 'S' ? -lat : lat;
      out.lng = lngR === 'W' ? -lng : lng;
    }
  }

  function parseDT(s) {
    const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(s || '');
    if (!m || m[1] === '0000') return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    return isNaN(d) ? null : d.getTime();
  }

  /* 이미지 불러오기 (휴대폰 회전 정보는 브라우저가 자동 반영) */
  const loadImg = src => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('이미지를 열 수 없어요'));
    im.src = src;
  });

  /* 보관 형식: 되는 브라우저는 WebP(같은 화질에 JPEG보다 약 30% 작음), 아니면 JPEG */
  let fmt = '';
  const imgType = () => fmt || (fmt = (() => {
    try { const c = document.createElement('canvas'); c.width = c.height = 2; return c.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'; }
    catch (e) { return 'image/jpeg'; }
  })());
  const toBlob = (cv, q, type) => new Promise(res => cv.toBlob(res, type || imgType(), q));
  /* 고화질 보관본의 긴 변. 화면에서 원본과 구별이 어렵고 2배 확대까지 선명.
     흐릿하게 느껴지면 3840으로 올리면 3배 확대까지 선명해져요(용량 약 2배). */
  const HI_EDGE = 2560;

  function draw(im, max, filter) {
    const w0 = im.naturalWidth, h0 = im.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
    const cv = document.createElement('canvas');
    cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
    const c = cv.getContext('2d');
    if (filter) c.filter = filter;
    c.drawImage(im, 0, 0, cv.width, cv.height);
    return cv;
  }

  /* 사진 1장을 세 가지로 보관합니다 (원본은 '원본도 보관'을 고른 사진만)
     고화질(hi, 긴 변 2560): 크게 보기·보내기 / 화면용(full, 1280): 카드·사진 화면 / 목록용(thumb, 640): 바둑판·폴더 표지 */
  async function sizes(im) {
    const hi = await toBlob(draw(im, HI_EDGE), .85);
    const full = await toBlob(draw(im, 1280), .82);
    const thumbCv = draw(im, 640);
    const thumb = await toBlob(thumbCv, .8);
    return { hi, full, thumb, thumbCv };
  }
  async function prepare(file, keepOrig) {
    const url = URL.createObjectURL(file);
    try {
      const im = await loadImg(url);
      const s = await sizes(im);
      return { orig: keepOrig ? file : null, ...s, w: im.naturalWidth, h: im.naturalHeight, img: im };
    } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
  }
  /* 보관된 원본(또는 큰 그림)을 새 방식(고화질·화면용·목록용)으로 줄이기 — '공간 줄이기'용 */
  async function shrink(blob) {
    const url = URL.createObjectURL(blob);
    try { const im = await loadImg(url); const s = await sizes(im); delete s.thumbCv; return { ...s, w: im.naturalWidth, h: im.naturalHeight }; }
    finally { URL.revokeObjectURL(url); }
  }

  /* 꾸미기(필터·밝기)를 실제 사진에 입혀서 파일로 만들기 — 보내기용 */
  async function bake(blob, filterCss, name) {
    const url = URL.createObjectURL(blob);
    try {
      const im = await loadImg(url);
      const cv = draw(im, 4096, filterCss && filterCss !== 'none' ? filterCss : '');
      const b = await toBlob(cv, .92, 'image/jpeg');   /* 보내는 사진은 어디서나 열리는 JPEG */
      return new File([b], name, { type: 'image/jpeg' });
    } finally { URL.revokeObjectURL(url); }
  }

  return { readExif, prepare, shrink, bake, loadImg, HI_EDGE };
})();
