/* 무료 자동 분류: 휴대폰 안에서 도는 이미지 인식(TensorFlow.js MobileNet + COCO-SSD),
   사진 위치(GPS) → 지역 이름(앱 안의 지역표, 외부로 위치를 보내지 않음), 촬영 날짜 → 제목·내용 문장 */
window.AI = (() => {
  const LIBS = [
    'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
    'https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js',
    'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'
  ];
  let ready = null, net = null, det = null;

  const addScript = src => new Promise((res, rej) => {
    if ([...document.scripts].some(s => s.src === src)) return res();
    const s = document.createElement('script');
    s.src = src; s.async = false; s.crossOrigin = 'anonymous';
    s.onload = res; s.onerror = () => rej(new Error('불러오기 실패: ' + src));
    document.head.appendChild(s);
  });

  /* 처음 한 번만 AI 모델을 내려받습니다(약 10MB). 이후엔 브라우저가 기억합니다. */
  function load(onStep) {
    if (ready) return ready;
    ready = (async () => {
      for (const src of LIBS) await addScript(src);
      onStep && onStep('사진 인식 모델 준비 중');
      net = await window.mobilenet.load({ version: 2, alpha: 0.75 });
      onStep && onStep('사람·물건 인식 모델 준비 중');
      det = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      return true;
    })().catch(e => { ready = null; throw e; });
    return ready;
  }

  /* ── 지역표: 작은 곳부터 확인 (위도 최소, 최대, 경도 최소, 최대) ── */
  const R = (name, area, boxes) => ({ name, area, boxes });
  const REGIONS = [
    R('해운대', '경상', [[35.150, 35.175, 129.13, 129.18]]),
    R('광안리', '경상', [[35.145, 35.160, 129.11, 129.125]]),
    R('제주도', '제주', [[33.10, 33.60, 126.10, 127.00]]),
    R('울릉도', '울릉', [[37.43, 37.56, 130.78, 130.93]]),
    R('강릉', '강원', [[37.65, 37.90, 128.75, 129.05]]),
    R('속초', '강원', [[38.13, 38.25, 128.50, 128.65]]),
    R('경주', '경상', [[35.75, 35.92, 129.10, 129.35]]),
    R('여수', '전라', [[34.60, 34.85, 127.55, 127.80]]),
    R('전주', '전라', [[35.78, 35.88, 127.05, 127.20]]),
    R('부산', '경상', [[35.00, 35.40, 128.75, 129.30]]),
    R('서울', '수도권', [[37.42, 37.70, 126.76, 127.19]]),
    R('인천', '수도권', [[37.20, 37.65, 126.35, 126.76]]),
    R('대구', '경상', [[35.75, 36.00, 128.45, 128.75]]),
    R('대전', '충청', [[36.20, 36.50, 127.25, 127.55]]),
    R('광주', '전라', [[35.05, 35.25, 126.70, 127.00]]),
    R('울산', '경상', [[35.40, 35.70, 129.00, 129.45]]),
    R('경기도', '수도권', [[36.90, 38.30, 126.40, 127.85]]),
    R('강원도', '강원', [[37.00, 38.62, 127.08, 129.40]]),
    R('충청도', '충청', [[35.95, 37.20, 125.90, 128.60]]),
    R('전라도', '전라', [[34.00, 36.10, 125.05, 127.95]]),
    R('경상도', '경상', [[34.50, 37.10, 127.55, 129.60]]),
    R('홍콩', '해외', [[22.15, 22.56, 113.83, 114.45]]),
    R('마카오', '해외', [[22.10, 22.22, 113.52, 113.60]]),
    R('싱가포르', '해외', [[1.15, 1.48, 103.60, 104.10]]),
    R('발리', '해외', [[-8.90, -8.05, 114.40, 115.75]]),
    R('괌', '해외', [[13.20, 13.70, 144.60, 145.00]]),
    R('사이판', '해외', [[14.90, 15.30, 145.60, 145.90]]),
    R('하와이', '해외', [[18.90, 22.30, -160.30, -154.80]]),
    R('대만', '해외', [[21.80, 25.40, 119.90, 122.10]]),
    R('일본', '해외', [[30.90, 41.60, 129.30, 142.10], [41.30, 45.60, 139.30, 146.00], [24.00, 30.00, 122.90, 131.50]]),
    R('베트남', '해외', [[8.40, 23.40, 102.10, 109.50]]),
    R('태국', '해외', [[5.60, 20.50, 97.30, 105.70]]),
    R('필리핀', '해외', [[4.50, 21.20, 116.90, 126.60]]),
    R('말레이시아', '해외', [[0.85, 7.40, 99.60, 119.30]]),
    R('인도네시아', '해외', [[-11.0, 6.00, 95.00, 141.00]]),
    R('스위스', '해외', [[45.80, 47.80, 5.90, 10.50]]),
    R('영국', '해외', [[49.90, 58.70, -8.20, 1.80]]),
    R('프랑스', '해외', [[42.30, 51.10, -4.80, 8.20]]),
    R('스페인', '해외', [[36.00, 43.80, -9.30, 3.30]]),
    R('이탈리아', '해외', [[36.60, 47.10, 6.60, 18.50]]),
    R('독일', '해외', [[47.30, 55.10, 5.90, 15.00]]),
    R('그리스', '해외', [[34.80, 41.80, 19.40, 28.30]]),
    R('튀르키예', '해외', [[36.00, 42.10, 26.00, 44.80]]),
    R('중국', '해외', [[18.00, 53.60, 73.50, 135.00]]),
    R('호주', '해외', [[-44.0, -10.0, 112.0, 154.0]]),
    R('뉴질랜드', '해외', [[-47.5, -34.0, 166.0, 179.0]]),
    R('미국', '해외', [[24.50, 49.40, -125.0, -66.9]]),
    R('캐나다', '해외', [[49.00, 70.00, -141.0, -52.0]]),
    R('멕시코', '해외', [[14.50, 32.70, -118.4, -86.7]])
  ];
  const HOMES = REGIONS.filter(r => r.area !== '해외' && !['해운대', '광안리'].includes(r.name)).map(r => r.name);

  function region(lat, lng) {
    if (lat == null || lng == null) return null;
    for (const r of REGIONS) for (const b of r.boxes) if (lat >= b[0] && lat <= b[1] && lng >= b[2] && lng <= b[3]) return r;
    return null;
  }
  const areaOf = name => (REGIONS.find(r => r.name === name) || {}).area || '';

  /* ── 인식 결과 → 한국어 낱말 ── */
  const KO = [
    ['seashore', '바닷가'], ['sandbar', '모래사장'], ['lakeside', '호숫가'], ['coral reef', '산호초'], ['promontory', '곶'], ['cliff', '절벽'],
    ['alp', '높은 산'], ['valley', '계곡'], ['volcano', '화산'], ['geyser', '간헐천'], ['breakwater', '방파제'], ['pier', '부두'], ['dock', '선착장'],
    ['boathouse', '물가 집'], ['beacon', '등대'], ['palace', '궁전'], ['church', '교회'], ['monastery', '사찰·수도원'], ['mosque', '사원'],
    ['stupa', '탑'], ['castle', '성'], ['triumphal arch', '개선문'], ['obelisk', '기념탑'], ['suspension bridge', '다리'], ['steel arch bridge', '다리'],
    ['airliner', '비행기'], ['passenger car', '기차'], ['streetcar', '전차'], ['mountain tent', '텐트'], ['ski', '스키'],
    ['pizza', '피자'], ['hotdog', '핫도그'], ['cheeseburger', '햄버거'], ['plate', '음식 접시'], ['soup bowl', '국'], ['consomme', '국물 요리'],
    ['hot pot', '전골'], ['carbonara', '파스타'], ['ice cream', '아이스크림'], ['espresso', '커피'], ['coffee mug', '머그잔'], ['cup', '잔'],
    ['red wine', '와인'], ['beer glass', '맥주'], ['wine bottle', '와인병'], ['bakery', '빵집'], ['french loaf', '빵'], ['bagel', '베이글'],
    ['trifle', '디저트'], ['chocolate sauce', '초콜릿'], ['strawberry', '딸기'], ['orange', '오렌지'], ['banana', '바나나'], ['pineapple', '파인애플'],
    ['broccoli', '채소'], ['mushroom', '버섯'], ['restaurant', '식당'], ['menu', '메뉴판'], ['wok', '볶음 요리'], ['frying pan', '부침 요리'],
    ['sunglasses', '선글라스'], ['swimming trunks', '수영복'], ['sandal', '샌들'], ['backpack', '배낭'], ['umbrella', '우산'], ['balloon', '풍선'],
    ['candle', '촛불'], ['groom', '결혼식'], ['gown', '드레스'], ['academic gown', '졸업 가운'], ['mortarboard', '학사모'], ['park bench', '벤치'],
    ['fountain', '분수'], ['carousel', '회전목마'], ['stage', '무대'], ['library', '도서관'], ['bookshop', '서점'], ['daisy', '꽃'], ['pot, flowerpot', '화분'],
    ['web site', '화면 캡처'], ['monitor', '모니터'], ['laptop', '노트북'], ['cellular telephone', '휴대폰'], ['book jacket', '책'], ['envelope', '봉투'],
    ['tabby', '고양이'], ['tiger cat', '고양이'], ['persian cat', '고양이'], ['siamese cat', '고양이'], ['egyptian cat', '고양이']
  ];
  const COCO_KO = { person: '사람', dog: '강아지', cat: '고양이', bird: '새', cake: '케이크', pizza: '피자', donut: '도넛', sandwich: '샌드위치',
    'hot dog': '핫도그', broccoli: '채소', carrot: '당근', bowl: '그릇', cup: '잔', 'wine glass': '와인잔', bottle: '병', 'dining table': '식탁',
    car: '자동차', bicycle: '자전거', boat: '배', airplane: '비행기', train: '기차', umbrella: '우산', 'teddy bear': '인형', horse: '말' };

  const has = (labels, words) => labels.some(l => words.some(w => l.name.includes(w)));
  const score = (labels, words) => labels.filter(l => words.some(w => l.name.includes(w))).reduce((a, l) => a + l.p, 0);
  const W = {
    food: ['pizza', 'hotdog', 'burger', 'plate', 'soup', 'consomme', 'hot pot', 'carbonara', 'guacamole', 'ice cream', 'bagel', 'pretzel', 'meat loaf',
      'potpie', 'espresso', 'trifle', 'chocolate sauce', 'dough', 'mashed potato', 'french loaf', 'strawberry', 'pineapple', 'pomegranate', 'fig', 'red wine',
      'eggnog', 'wok', 'frying pan', 'restaurant', 'bakery', 'menu', 'burrito', 'cup', 'coffee mug', 'beer glass', 'broccoli', 'cauliflower', 'mushroom', 'spaghetti'],
    mount: ['alp', 'valley', 'volcano', 'cliff', 'mountain tent', 'ski', 'mountain bike'],
    sea: ['seashore', 'sandbar', 'lakeside', 'coral reef', 'promontory', 'breakwater', 'pier', 'dock', 'boathouse', 'beacon', 'catamaran', 'snorkel', 'swimming trunks', 'speedboat'],
    land: ['palace', 'church', 'monastery', 'mosque', 'stupa', 'castle', 'triumphal arch', 'obelisk', 'suspension bridge', 'steel arch bridge', 'airliner', 'bell cote', 'dome'],
    doc: ['web site', 'menu', 'envelope', 'book jacket', 'comic book', 'crossword', 'monitor', 'screen', 'scoreboard', 'notebook'],
    cat: ['tabby', 'tiger cat', 'persian cat', 'siamese cat', 'egyptian cat'],
    party: ['groom', 'gown', 'academic gown', 'mortarboard', 'balloon', 'candle', 'stage', 'theater curtain']
  };
  const FOOD_COCO = ['pizza', 'cake', 'donut', 'sandwich', 'hot dog', 'broccoli', 'carrot', 'banana', 'apple', 'orange'];

  function brightness(cv) {
    try {
      const c = cv.getContext('2d'), s = 32, tmp = document.createElement('canvas');
      tmp.width = s; tmp.height = s; const t = tmp.getContext('2d'); t.drawImage(cv, 0, 0, s, s);
      const d = t.getImageData(0, 0, s, s).data; let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
      return sum / (s * s);
    } catch (e) { return 128; }
  }

  /* 사진 1장 분석 → { category, sub, labelsKo, persons } */
  async function analyze(cv, info) {
    let labels = [], objs = [];
    if (net && det) {
      try {
        labels = (await net.classify(cv, 5)).map(x => ({ name: x.className.toLowerCase(), p: x.probability }));
        objs = (await det.detect(cv, 20)).filter(o => o.score > .5);
      } catch (e) { /* 인식 실패 시 위치·날짜만으로 분류 */ }
    }
    const persons = objs.filter(o => o.class === 'person').length;
    const cocoSet = new Set(objs.map(o => o.class));
    const lum = brightness(cv);
    const reg = info.region;

    let cat = '기타', sub = '';
    const isFood = score(labels, W.food) >= .25 || FOOD_COCO.some(k => cocoSet.has(k)) || (cocoSet.has('dining table') && (cocoSet.has('bowl') || cocoSet.has('cup')) && persons < 3);
    if (reg && info.away) { cat = '여행'; sub = reg.name; }
    else if (isFood) cat = '음식';
    else if (cocoSet.has('dog') || cocoSet.has('cat') || has(labels, W.cat)) cat = '반려동물';
    else if (persons >= 3 || has(labels, W.party)) cat = '모임';
    else if (has(labels, W.mount)) cat = '등산';
    else if (has(labels, W.sea) || has(labels, W.land)) { cat = '여행'; sub = reg ? reg.name : ''; }
    else if (lum < 62) cat = '야경';
    else if (has(labels, W.doc)) cat = '기타';
    else if (persons >= 1) cat = '일상';
    else if (labels.length && labels[0].p >= .2) cat = '일상';

    const ko = [];
    labels.forEach(l => { const hit = KO.find(k => l.name.includes(k[0])); if (hit && l.p > .08 && !ko.includes(hit[1])) ko.push(hit[1]); });
    cocoSet.forEach(k => { const w = COCO_KO[k]; if (w && w !== '사람' && !ko.includes(w)) ko.push(w); });
    return { category: cat, sub, labelsKo: ko.slice(0, 4), persons, lum: Math.round(lum) };
  }

  /* 제목·내용 문장 만들기 (무료: 날짜·장소·인식 낱말을 조합) */
  function compose(p) {
    const d = p.takenAt ? new Date(p.takenAt) : null;
    const md = d ? ` · ${d.getMonth() + 1}월 ${d.getDate()}일` : '';
    const r = p.region || '';
    const n = p.persons || 0;
    const T = {
      '여행': (r ? r + ' ' : '') + '여행', '음식': (r ? r + '에서 ' : '') + '맛있는 한 끼', '모임': n >= 2 ? `${n}명이 함께` : '함께한 자리',
      '등산': (r ? r + ' ' : '') + '산에서', '야경': (r ? r + ' ' : '') + '밤 풍경', '반려동물': '우리 집 귀염둥이', '일상': '평범한 하루', '기타': '그날의 기록'
    };
    const title = (T[p.category] || '그날의 기록') + md;
    let content = d ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일${r ? ', ' + r + '에서' : ''} 찍은 사진이에요.` : (r ? `${r}에서 찍은 사진이에요.` : '언제 찍었는지 기록이 없는 사진이에요.');
    const bits = [];
    if (p.labelsKo && p.labelsKo.length) bits.push('사진 속: ' + p.labelsKo.join(', '));
    if (n) bits.push(`사람 ${n}명`);
    if (bits.length) content += '\n' + bits.join(' · ');
    return { title, content };
  }

  return { load, analyze, compose, region, areaOf, HOMES, REGIONS, isReady: () => !!(net && det) };
})();
