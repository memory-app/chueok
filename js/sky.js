/* 배경 은하수: 사진 파일 없이 화면에 직접 그립니다 (어느 화면 크기에서도 선명, 저장 공간 0).
   매번 같은 모양이 나오도록 정해진 씨앗값으로 그려요. */
(() => {
  const cv = document.createElement('canvas');
  cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true');

  /* 같은 씨앗 → 같은 난수 */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  function paint() {
    const box = cv.getBoundingClientRect();
    const W = Math.max(1, Math.round(box.width)), H = Math.max(1, Math.round(box.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = rng(20261208);

    /* 은하수 띠: 왼쪽 아래에서 오른쪽 위로 비스듬히 */
    const cx = W * .52, cy = H * .46, ang = -1.05, dx = Math.cos(ang), dy = Math.sin(ang);
    const L = Math.hypot(W, H) * .62, band = Math.min(W, H) * .4;
    const at = (t, off) => [cx + dx * t - dy * off, cy + dy * t + dx * off];

    c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    /* 1) 뿌연 빛 구름 */
    const tints = [[150, 170, 255], [205, 215, 255], [255, 222, 196], [176, 140, 240], [120, 190, 255]];
    for (let i = 0; i < 420; i++) {
      const t = (r() * 2 - 1) * L, off = gauss(r) * band * .42 * (1 - Math.abs(t) / L * .35);
      const [x, y] = at(t, off), rad = band * (.18 + r() * .55);
      const core = Math.exp(-Math.pow((t - L * .18) / (L * .32), 2));       /* 은하 중심부는 더 밝고 따뜻하게 */
      const col = core > .55 && r() < .6 ? tints[2] : tints[Math.floor(r() * tints.length)];
      const a = (.0035 + r() * .0045) * (1 - core * .4);  /* 흰 띠가 보이지 않을 만큼 아주 옅게: 은은한 남색 결만 남김 */
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    /* 2) 띠 안의 촘촘한 별 */
    for (let i = 0; i < 2200; i++) {
      const t = (r() * 2 - 1) * L, off = gauss(r) * band * .3, keep = r() < .45;  /* 띠 안 별은 절반만, 더 어둡게 */
      if (!keep) continue;
      const [x, y] = at(t, off), s = r() < .96 ? .35 + r() * .55 : .9 + r() * .7;
      c.fillStyle = `rgba(230,236,255,${(.06 + r() * .2) * (1 - Math.exp(-Math.pow((t - L * .18) / (L * .32), 2)) * .4)})`;
      c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
    }
    /* 2-1) 띠 한가운데에 어두운 막을 한 겹 덮어 눈부심을 줄임 */
    c.globalCompositeOperation = 'source-over';
    { const [mx, my] = at(L * .18, 0), mr = band * 1.6;
      const g = c.createRadialGradient(mx, my, 0, mx, my, mr);
      g.addColorStop(0, 'rgba(6,10,30,.12)'); g.addColorStop(.55, 'rgba(6,10,30,.06)'); g.addColorStop(1, 'rgba(6,10,30,0)');
      c.fillStyle = g; c.fillRect(mx - mr, my - mr, mr * 2, mr * 2); }
    /* 3) 어두운 먼지 띠 (띠 한가운데를 따라 갈라지는 무늬) */
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 70; i++) {
      const t = (r() * 1.7 - .85) * L, off = Math.sin(t / L * 5) * band * .07 + gauss(r) * band * .05;
      const [x, y] = at(t, off), rx = band * (.12 + r() * .3), ry = rx * (.18 + r() * .25);
      c.save(); c.translate(x, y); c.rotate(ang + (r() - .5) * .5); c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(6,9,26,${.025 + r() * .03})`); g.addColorStop(1, 'rgba(6,9,26,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill(); c.restore();
    }
    /* 4) 하늘 전체의 별 + 반짝이는 큰 별 몇 개 */
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 420; i++) {
      const x = r() * W, y = r() * H, s = .3 + r() * .8;
      c.fillStyle = `rgba(${r() < .2 ? "255,236,214" : r() < .3 ? "206,222,255" : "255,255,255"},${.1 + r() * .4})`;
      c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
    }
    for (let i = 0; i < 6; i++) {
      const x = r() * W, y = r() * H, rad = 4 + r() * 6;
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.12, 'rgba(220,230,255,.16)'); g.addColorStop(1, 'rgba(200,215,255,0)');
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x - rad * 1.4, y - .4, rad * 2.8, .8); c.fillRect(x - .4, y - rad * 1.4, .8, rad * 2.8);
    }
    c.globalCompositeOperation = 'source-over';
  }

  let timer = 0, lastW = 0;
  /* 앱 화면(#app)은 이동할 때마다 새로 그려지므로, 은하수는 그 바깥(body 맨 앞)에 둡니다 */
  const go = () => { if (!cv.isConnected) document.body.prepend(cv); paint(); lastW = innerWidth; };
  window.addEventListener('resize', () => {
    /* 휴대폰은 스크롤할 때 주소창 때문에 높이만 살짝 바뀌어요 → 폭이 바뀔 때만 다시 그림 */
    if (innerWidth === lastW) return;
    clearTimeout(timer); timer = setTimeout(paint, 200);
  });
  window.Sky = { paint: go };
})();
