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

  const toBlob = (cv, q) => new Promise(res => cv.toBlob(res, 'image/jpeg', q));

  function draw(im, max, filter) {
    const w0 = im.naturalWidth, h0 = im.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
    const cv = document.createElement('canvas');
    cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
    const c = cv.getContext('2d');
    if (filter) c.filter = filter;
    c.drawImage(im, 0, 0, cv.width, cv.height);
    return cv;
  }

  /* 원본은 그대로 두고, 화면용(긴 변 1600px)과 목록용(긴 변 640px)을 따로 만듭니다.
     원본: 사진을 눌러 크게 볼 때·보낼 때 / 화면용: 카드·사진 화면 / 목록용: 바둑판·폴더 표지 */
  async function prepare(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await loadImg(url);
      const full = await toBlob(draw(im, 1600), .9);
      const thumbCv = draw(im, 640);
      const thumb = await toBlob(thumbCv, .82);
      return { orig: file, full, thumb, w: im.naturalWidth, h: im.naturalHeight, img: im, thumbCv };
    } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
  }

  /* 꾸미기(필터·밝기)를 실제 사진에 입혀서 파일로 만들기 — 보내기용 */
  async function bake(blob, filterCss, name) {
    const url = URL.createObjectURL(blob);
    try {
      const im = await loadImg(url);
      const cv = draw(im, 4096, filterCss && filterCss !== 'none' ? filterCss : '');
      const b = await toBlob(cv, .92);
      return new File([b], name, { type: 'image/jpeg' });
    } finally { URL.revokeObjectURL(url); }
  }

  return { readExif, prepare, bake, loadImg };
})();
