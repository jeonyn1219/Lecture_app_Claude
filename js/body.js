/* =========================================================
   체성분 분석실 (내 몸 기록)
   ① 결과지 등록: 촬영·갤러리·PDF·직접 입력 → 자동 인식 → 학생이 확인·수정
   ② 항목별 자동 분석  ③ 맞춤형 해설  ④ 측정일별 변화 비교
   - 사진과 수치는 이 기기 안에서만 처리·저장됩니다 (외부 전송 없음).
   ========================================================= */
(function () {
  const U = window.UI, esc = U.esc, K = window.BODY_CRITERIA;
  const RKEY = 'esa.body.records.v1';
  const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const r2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; };

  // 입력 항목: [키, 이름, 단위, 최솟값, 최댓값]
  const FIELDS = [
    ['weight', '체중', 'kg', 25, 250], ['smm', '골격근량', 'kg', 5, 70], ['fat', '체지방량', 'kg', 1, 150], ['pbf', '체지방률', '%', 2, 70],
    ['bmi', 'BMI', 'kg/m²', 10, 70], ['whr', '복부지방률(허리-엉덩이 비)', '', 0.5, 1.4], ['waist', '허리둘레', 'cm', 40, 180], ['vfl', '내장지방 레벨', '', 1, 30],
    ['bmr', '기초대사량', 'kcal', 700, 4000], ['ecw', '세포외수분비', '', 0.25, 0.5], ['pha', '위상각', '°', 1, 15],
    ['ra', '오른팔 근육량', 'kg', 0.3, 10], ['la', '왼팔 근육량', 'kg', 0.3, 10], ['tr', '몸통 근육량', 'kg', 5, 50], ['rl', '오른다리 근육량', 'kg', 2, 25], ['ll', '왼다리 근육량', 'kg', 2, 25]
  ];
  const FMAP = Object.fromEntries(FIELDS.map((f) => [f[0], f]));

  // ---------- 저장 ----------
  const loadRecs = () => { try { const a = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const saveRecs = (a) => { try { localStorage.setItem(RKEY, JSON.stringify(a)); } catch (e) { U.toast('저장 공간이 부족해요'); } };

  // ---------- 결과지 글자 인식 (기기 안에서 처리) ----------
  const base = new URL('./', document.baseURI).href;
  let tessLoading = null;
  function loadScript(src) {
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  async function getWorker(progress) {
    if (!window.Tesseract) { tessLoading = tessLoading || loadScript(base + 'lib/tesseract/tesseract.min.js'); await tessLoading; }
    return window.Tesseract.createWorker(['kor', 'eng'], 1, {
      workerPath: base + 'lib/tesseract/worker.min.js',
      corePath: base + 'lib/tesseract/core',
      langPath: base + 'lib/tesseract/lang',
      logger: (m) => { if (m.status === 'recognizing text') progress(Math.round(m.progress * 100)); }
    });
  }
  // 사진을 흑백·대비 보정하고 적당한 크기로 맞춤
  function prep(img) {
    const W = Math.min(2400, Math.max(1600, img.width));
    const sc = W / img.width;
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    let mn = 255, mx = 0;
    for (let i = 0; i < p.length; i += 16) { const y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; if (y < mn) mn = y; if (y > mx) mx = y; }
    const span = Math.max(40, mx - mn);
    for (let i = 0; i < p.length; i += 4) {
      let y = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2] - mn) * 255 / span;
      y = y < 0 ? 0 : y > 255 ? 255 : y;
      p[i] = p[i + 1] = p[i + 2] = y;
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  // 위쪽 일부(비율 r)를 잘라 가로 3200px 정도로 확대
  function zoomTop(src, r) {
    const sc = Math.max(1.5, 3200 / src.width);
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * sc); c.height = Math.round(src.height * r * sc);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, src.width, src.height * r, 0, 0, c.width, c.height);
    return c;
  }
  function fileToImage(file) {
    return new Promise((ok, no) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = no; im.src = u; });
  }
  async function pdfToSources(file) {
    const pdfjs = await import(base + 'lib/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = base + 'lib/pdfjs/pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pg = await doc.getPage(1);
    // 1) PDF 안에 글자가 들어 있으면 그대로 읽음
    const tc = await pg.getTextContent();
    const rows = {};
    tc.items.forEach((it) => { const y = Math.round(it.transform[5] / 4); (rows[y] = rows[y] || []).push([it.transform[4], it.str]); });
    const text = Object.keys(rows).sort((a, b) => b - a).map((y) => rows[y].sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(' ')).join('\n');
    if (text.replace(/\s/g, '').length > 80) return { text };
    // 2) 스캔한 PDF면 그림으로 바꿔서 인식
    const vp = pg.getViewport({ scale: 1 });
    const sc = Math.min(3, 2000 / vp.width);
    const v2 = pg.getViewport({ scale: sc });
    const c = document.createElement('canvas'); c.width = v2.width; c.height = v2.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: v2 }).promise;
    return { canvas: c };
  }

  // ---------- 인식된 글자에서 숫자 찾기 ----------
  const LABELS = {
    weight: [/(?<!(적\s*정|권\s*장|표\s*준|현\s*재)\s*)체\s*중(?!\s*(조\s*절|대\s*비|기\s*준))/, /(?<!ideal\s)weight(?!\s*control)/i],
    smm: [/[골굴클글]\s*격\s*근\s*량?(?!\s*[-·.ㆍ‧,]?\s*[지시]\s*방)/, /격\s*근\s*량/, /skeletal\s*muscle/i, /\bSMM\b/],
    fat: [/체\s*지\s*방\s*량/, /body\s*fat\s*mass/i],
    pbf: [/체\s*지\s*방\s*[률륭를율뮬]/, /percent\s*body\s*fat/i, /\bPBF\b/],
    bmi: [/B\.?\s*M\.?\s*I/i, /신체\s*질량\s*지수/],
    whr: [/복\s*부\s*(비\s*만\s*율|지\s*방\s*률)/, /허리\s*엉덩이/, /WHR/i],
    waist: [/허\s*리\s*둘\s*레/, /복\s*부\s*둘\s*레/],
    vfl: [/내\s*장\s*지\s*방\s*레\s*벨/, /visceral\s*fat\s*level/i],
    bmr: [/기\s*초\s*대\s*사\s*량/, /기\s*초\s*대\s*사/, /기\s*초(?=\s+\d{3,4}\b)/, /\bBMR\b/i],
    ecw: [/세\s*포\s*외\s*수\s*분\s*비/, /ECW/i],
    pha: [/위\s*상\s*각/, /phase\s*angle/i],
    ra: [/오\s*른\s*팔/, /right\s*arm/i], la: [/왼\s*팔/, /left\s*arm/i], tr: [/몸\s*통/, /trunk/i],
    rl: [/오\s*른\s*다\s*리/, /right\s*leg/i], ll: [/왼\s*다\s*리/, /left\s*leg/i]
  };
  // 항목별 소수 자릿수 (인식 중 'kg'가 숫자로 붙는 오류를 잘라냄)
  const DEC = { weight: 1, smm: 1, fat: 1, pbf: 1, bmi: 1, waist: 1, whr: 2, vfl: 0, bmr: 0, ecw: 3, pha: 1, ra: 2, la: 2, tr: 2, rl: 2, ll: 2 };
  function parseSheet(raw) {
    const text = raw.replace(/(\d)\s+\.\s*(\d)/g, '$1.$2').replace(/(\d)\.\s+(\d)/g, '$1.$2').replace(/[|ㅣ]/g, ' ');
    const lines = text.split(/\n/);
    const out = {};
    // 괄호 안(표준범위·부위별 체지방)은 제외
    const strip = (s) => s.replace(/[\(\[][^\)\]]*[\)\]]?/g, ' ').replace(/\d+(?:\.\d+)?\s*%/g, ' ');
    const nums = (s) => (s.match(/\d+(?:\.\d+)?/g) || []);
    const isScale = (s) => nums(s).length >= 5; // 눈금 줄(10 15 18.5 22 …)은 건너뜀
    const fix = (k, t) => { const d = DEC[k]; const m = t.match(/^(\d+)(?:\.(\d+))?$/); if (!m) return Number(t); return Number(m[1] + (d && m[2] ? '.' + m[2].slice(0, d) : '')); };
    Object.keys(LABELS).forEach((k) => {
      const [, , , lo, hi] = FMAP[k];
      for (let i = 0; i < lines.length && out[k] == null; i++) {
        const L = lines[i];
        for (const re of LABELS[k]) {
          const m = L.match(re);
          if (!m) continue;
          const pool = [strip(L.slice(m.index + m[0].length))];
          [lines[i + 1], lines[i - 1]].forEach((x) => { if (x && !isScale(strip(x))) pool.push(strip(x)); });
          let v = null;
          for (const seg of pool) {
            if (seg === pool[0] && isScale(seg)) continue;
            for (const t of nums(seg)) { const x = fix(k, t); if (x >= lo && x <= hi) { v = x; break; } }
            if (v != null) break;
          }
          if (v != null) { out[k] = v; break; }
        }
      }
    });
    // 키·나이·성별·측정일
    Object.assign(out, headerRow(text));
    if (out.height == null) { const h = text.match(/(?:신\s*장|키|height)[^\d\n]{0,12}(1[2-9]\d(?:\.\d)?)(?![\d.])/i); if (h) out.height = Number(h[1]); }
    if (out.age == null) { const a = text.match(/(?:연\s*령|나\s*이|\bage)[^\d\n]{0,8}(?<![\d.])([1-9]\d)(?![\d.])/i); if (a) out.age = Number(a[1]); }
    if (out.sex == null && /여\s*자|여\s*성|female/i.test(text)) out.sex = 'f'; else if (out.sex == null && /남\s*자|남\s*성|\bmale/i.test(text)) out.sex = 'm';
    const dt = text.match(/(20\d{2})[.\-\/]\s?(\d{1,2})[.\-\/]\s?(\d{1,2})/); if (dt) out.date = dt[1] + '-' + dt[2].padStart(2, '0') + '-' + dt[3].padStart(2, '0');
    return check(out);
  }
  // 결과지 맨 위 '회원번호 · 키 · 나이 · 성별 · 검사일' 줄: 항목 이름과 숫자가 다른 줄에 찍히는 경우가 많아
  // 성별(여성/남성) 글자가 있는 줄에서 그 앞의 숫자들을 순서대로 읽음
  function headerRow(text) {
    const o = {};
    const lines = text.split(/\n/);
    for (const L of lines) {
      const m = L.match(/(여\s*성|남\s*성|여\s*자|남\s*자|female|male)/i);
      if (!m) continue;
      const before = L.slice(0, m.index).replace(/(\d)\s+\.\s*(\d)/g, '$1.$2');
      const toks = before.match(/\d+(?:\.\d+)?\s*(?:cm|om|em|㎝)?|\d+/gi) || [];
      if (!toks.length) continue;
      o.sex = /여|female/i.test(m[1]) ? 'f' : 'm';
      const t = toks.map((x) => x.replace(/\s/g, ''));
      // 나이: 성별 바로 앞의 1~2자리 숫자
      const last = t[t.length - 1];
      if (/^\d{1,2}$/.test(last) && +last >= 10 && +last <= 99) o.age = +last;
      // 키: cm가 붙은 숫자 또는 120~219로 시작하는 숫자 (회원번호처럼 8자리 이상은 제외, 'cm'가 '00'으로 읽힌 경우 앞 3자리)
      for (let i = t.length - (o.age ? 2 : 1); i >= 0; i--) {
        const x = t[i].replace(/(cm|om|em|㎝)$/i, '');
        const cm = x !== t[i];
        let v = null;
        if (/^1[2-9]\d(\.\d)?$/.test(x)) v = +x;
        else if (/^1[2-9]\d(00|0)$/.test(x) || (cm && /^1[2-9]\d\d?$/.test(x))) v = +x.slice(0, 3);
        else if (cm && /^[2-9]\d$/.test(x)) { v = 100 + +x; o._guess = ['height']; } // 앞의 '1'이 지워져 '62cm'로 읽힌 경우
        if (v != null) { o.height = v; break; }
      }
      if (o.age || o.height) break;
    }
    return o;
  }
  // 서로 맞지 않는 값은 지움 (잘못 읽은 숫자가 그대로 저장되지 않도록)
  function check(o) {
    const W = o.weight, H = o.height ? o.height / 100 : null;
    if (W) {
      if (o.smm && !(o.smm < W * 0.65 && o.smm > W * 0.2)) delete o.smm;
      if (o.fat && !(o.fat < W * 0.7)) delete o.fat;
      if (o.fat && o.pbf && Math.abs(o.fat / W * 100 - o.pbf) > 3) delete o.pbf;
      if (o.fat && !o.pbf) o.pbf = Math.round(o.fat / W * 1000) / 10;
      ['ra', 'la', 'rl', 'll', 'tr'].forEach((k) => { if (o[k] && o[k] > W * 0.6) delete o[k]; });
      if (H) {
        const b = W / (H * H);
        if (o.bmi && Math.abs(o.bmi - b) > 1.5) delete o.bmi;
        if (!o.bmi) o.bmi = Math.round(b * 10) / 10;
      }
    }
    if (o.bmi && (o.bmi < 12 || o.bmi > 50)) delete o.bmi;
    // 키를 못 읽었지만 체중·BMI가 있으면 키를 거꾸로 계산 (BMI = 체중 ÷ 키²)
    if (!o.height && W && o.bmi) { const hc = Math.round(Math.sqrt(W / o.bmi) * 100); if (hc >= 120 && hc <= 219) { o.height = hc; o._calc = ['height']; } }
    if (o.age != null && (o.age < 10 || o.age > 99)) delete o.age;
    if (o.ra && o.la && Math.max(o.ra, o.la) / Math.min(o.ra, o.la) > 1.5) { delete o.ra; delete o.la; }
    if (o.rl && o.ll && Math.max(o.rl, o.ll) / Math.min(o.rl, o.ll) > 1.5) { delete o.rl; delete o.ll; }
    return o;
  }
  window.BodyParse = parseSheet; // 점검용

  // ---------- 분석 ----------
  const sexK = (s) => (s === 'm' ? 'm' : 'f');
  function analyze(r) {
    const s = sexK(r.sex), H = r.height ? r.height / 100 : null, age = r.age || 20;
    const A = {}, tag = (lv, label) => ({ lv, label });
    const W = r.weight;
    // 체중
    if (W && H) {
      const lo = 18.5 * H * H, hi = 22.9 * H * H;
      A.weight = { st: W < lo ? tag('b', '표준 이하') : W > hi ? tag('o', '표준 이상') : tag('g', '표준'), text: '키 ' + r.height + ' cm의 표준 체중 범위(BMI 18.5–22.9 기준)는 ' + r1(lo) + '–' + r1(hi) + ' kg입니다.', ref: 'ksso', kind: 'lit' };
    } else if (W) A.weight = { st: tag('n', '기록'), text: '키를 넣으면 표준 범위를 함께 보여 드려요.' };
    // 골격근량 · 사지근육량지수
    const limbs = [r.ra, r.la, r.rl, r.ll];
    if (r.smm) {
      let t = '골격근량은 체중의 ' + (W ? r1(r.smm / W * 100) + '%' : '–') + '입니다.';
      let st = tag('n', '기록');
      if (limbs.every((x) => x) && H) {
        const asm = limbs.reduce((a, b) => a + b, 0), asmi = asm / (H * H), cut = K.asmi[s];
        st = asmi < cut ? tag('o', '근육량 부족 의심') : tag('g', '적정');
        t += ' 팔·다리 근육량 합(' + r1(asm) + ' kg)을 키(m)²로 나눈 사지근육량지수는 ' + r2(asmi) + ' kg/m²로, 아시아 근감소증 기준(' + (s === 'm' ? '남' : '여') + ' ' + cut + ' 미만)' + (asmi < cut ? '보다 낮습니다.' : '보다 높습니다.') + ' 이 기준은 주로 노인 대상이므로 대학생에게는 참고로만 봅니다.';
        A.smm = { st, text: t, ref: 'awgs', kind: 'lit', muscleLow: asmi < cut };
      } else {
        A.smm = { st, text: t + ' 부위별 근육량을 넣으면 사지근육량지수로 근육량 수준을 판정해요.', muscleLow: null };
      }
    }
    // 체지방량 (FMI)
    if (r.fat && H) {
      const fmi = r.fat / (H * H), c = K.fmi[s];
      const st = fmi < c.normal[0] ? tag('b', '낮음') : fmi <= c.normal[1] ? tag('g', '적정') : fmi <= c.excess ? tag('y', '많음') : tag('r', '비만 수준');
      A.fat = { st, text: '체지방량지수(체지방량÷키²)는 ' + r2(fmi) + ' kg/m²입니다. 기준: ' + (s === 'm' ? '남성' : '여성') + ' 적정 ' + c.normal[0] + '–' + c.normal[1] + ', ' + c.excess + ' 초과는 비만 수준(DXA 자료 기반).', ref: 'kelly', kind: 'lit' };
    }
    // 체지방률 (Gallagher)
    if (r.pbf) {
      const T = K.pbf[s], row = T.find((x) => age >= x[0] && age <= x[1]) || (age < 20 ? T[0] : T[T.length - 1]);
      const [, , lo, hi, ob] = row;
      const st = r.pbf < lo ? tag('b', '낮음') : r.pbf < hi ? tag('g', '적정') : r.pbf < ob ? tag('y', '높음') : tag('r', '비만 수준');
      A.pbf = { st, fatHigh: r.pbf >= hi, fatLow: r.pbf < lo, text: (s === 'm' ? '남성' : '여성') + ' ' + row[0] + '–' + row[1] + '세 기준 적정 체지방률은 ' + lo + '–' + hi + '%, ' + ob + '% 이상은 비만 수준입니다.' + (age < 20 ? ' (20세 미만은 20–39세 기준을 참고로 적용)' : '') + ' 이 기준은 서양인 자료에서 나온 것으로, 아시아인은 같은 BMI에서 체지방률이 더 높은 경향이 있습니다.', ref: 'gallagher', kind: 'lit' };
    }
    // BMI
    const bmi = r.bmi || (W && H ? W / (H * H) : null);
    if (bmi) {
      const st = bmi < 18.5 ? tag('b', '저체중') : bmi < 23 ? tag('g', '정상') : bmi < 25 ? tag('y', '비만 전단계') : bmi < 30 ? tag('o', '1단계 비만') : tag('r', '2단계 이상 비만');
      A.bmi = { st, val: bmi, text: 'BMI ' + r1(bmi) + ' kg/m²입니다. BMI는 근육과 지방을 구분하지 못하므로, 근육이 많은 사람은 비만으로 잘못 분류될 수 있어 체지방률과 함께 해석해야 합니다.', ref: 'ksso', kind: 'lit' };
    }
    // 복부지방률·허리둘레
    if (r.whr) {
      const cut = K.whr[s];
      A.whr = { st: r.whr >= cut ? tag('o', '복부비만 위험') : tag('g', '정상'), text: '허리-엉덩이 둘레비 ' + r2(r.whr) + '. WHO 기준 ' + (s === 'm' ? '남성 0.90' : '여성 0.85') + ' 이상이면 대사질환 위험이 높아집니다. 복부지방이 많을수록 인슐린 저항성과 심혈관질환 위험이 커집니다.', ref: 'who_whr', kind: 'lit' };
    }
    if (r.waist) {
      const cut = K.waist[s];
      A.waist = { st: r.waist >= cut ? tag('o', '복부비만') : tag('g', '정상'), text: '허리둘레 ' + r.waist + ' cm. 한국인 복부비만 기준은 ' + (s === 'm' ? '남성 90' : '여성 85') + ' cm 이상입니다.', ref: 'ksso', kind: 'lit' };
    }
    // 내장지방
    if (r.vfl) A.vfl = { st: r.vfl >= K.vfl.high ? tag('o', '높음') : tag('g', '적정'), text: '내장지방 레벨 ' + r.vfl + '. 대부분의 기기는 10 이상을 높음으로 표시합니다. 내장지방은 피하지방보다 대사질환과 관련이 깊고, 유산소 운동에 비교적 잘 줄어듭니다.', ref: 'mfr', kind: 'mfr' };
    // 기초대사량
    if (r.bmr) {
      let t = '기초대사량 ' + Math.round(r.bmr) + ' kcal는 깨어 있는 안정 상태에서 생명 유지에 쓰는 최소 에너지로, 하루 총 에너지 소비의 약 60–70%를 차지합니다.';
      if (W && r.fat) { const ffm = W - r.fat, cu = 500 + 22 * ffm; t += ' 제지방량(' + r1(ffm) + ' kg)으로 계산한 Cunningham 추정값은 ' + Math.round(cu) + ' kcal입니다(500 + 22 × 제지방량). 제지방량, 특히 근육이 많을수록 기초대사량이 높습니다.'; }
      t += ' 하루 필요 에너지 추정: 거의 앉아서 생활 ×1.2 = ' + Math.round(r.bmr * 1.2) + ', 주 3–5회 운동 ×1.55 = ' + Math.round(r.bmr * 1.55) + ' kcal.';
      A.bmr = { st: tag('n', '참고'), text: t, ref: 'cunningham', kind: 'lit' };
    }
    // 부위별 균형
    if (r.ra && r.la && r.rl && r.ll) {
      const d = (a, b) => Math.abs(a - b) / Math.max(a, b) * 100;
      const up = d(r.ra, r.la), lo = d(r.rl, r.ll), lv = (x) => x < K.balance.ok ? '균형' : x < K.balance.mild ? '약간 차이' : '뚜렷한 차이';
      const worst = Math.max(up, lo);
      const ul = (r.ra + r.la) / (r.rl + r.ll);
      A.seg = { st: worst < K.balance.ok ? tag('g', '균형') : worst < K.balance.mild ? tag('y', '약간 불균형') : tag('o', '불균형'), text: '팔 좌우 차이 ' + r1(up) + '% (' + lv(up) + '), 다리 좌우 차이 ' + r1(lo) + '% (' + lv(lo) + '). 상체/하체 근육량 비율은 ' + r2(ul) + '입니다. 좌우 차이 기준(5%·10%)은 교육용 참고값으로, 기기마다 판정 기준이 다릅니다.', kind: 'edu' };
    }
    // 세포외수분비
    if (r.ecw) {
      const c = K.ecw;
      const st = r.ecw < c.lo ? tag('n', '기기 기준 확인') : r.ecw <= c.hi ? tag('g', '표준') : r.ecw < c.veryHigh ? tag('y', '약간 높음') : tag('o', '높음');
      A.ecw = { st, text: '세포외수분비 ' + r.ecw + '. 몸의 수분 중 세포 밖 수분의 비율로, 높으면 부종·염증·근육량 감소를, 균형이 맞으면 건강한 체수분 분포를 뜻합니다. InBody 계열은 0.360–0.390을 표준으로 보지만, 기기마다 계산 방식이 달라 결과지에 적힌 판정을 함께 확인하세요.', ref: 'mfr', kind: 'mfr' };
    }
    // 위상각
    if (r.pha) {
      const [lo, hi] = K.pha[s];
      A.pha = { st: r.pha < lo ? tag('y', '낮은 편') : r.pha > hi ? tag('g', '높은 편') : tag('g', '참고 범위'), text: '위상각 ' + r.pha + '°. 세포막이 전기를 저장하는 성질(리액턴스)과 저항의 관계로 계산하며, 높을수록 세포가 건강하고 근육이 많다는 뜻으로 해석합니다. 나이·성별·BMI에 따라 달라지고 기기마다 측정 주파수가 달라, 정해진 절단값 없이 같은 기기로 잰 변화를 보는 것이 좋습니다 (성인 대략 ' + lo + '–' + hi + '°).', ref: 'bosy', kind: 'lit' };
    }
    return A;
  }
  const ROWS = [['weight', '체중', '표준범위 및 변화 추이'], ['smm', '골격근량', '근육량 수준 및 변화'], ['fat', '체지방량', '체지방 축적 정도'], ['pbf', '체지방률', '성별·연령별 기준에 따른 해석'],
    ['bmi', 'BMI', '비만도 및 해석의 한계'], ['whr', '복부지방률', '복부비만 관련 해석'], ['waist', '허리둘레', '한국인 복부비만 기준'], ['vfl', '내장지방', '내장지방 수준 해석'], ['bmr', '기초대사량', '에너지 소비량의 의미'],
    ['seg', '부위별 근육량', '좌우·상하체 균형'], ['ecw', '세포외수분비', '체수분 분포 해석'], ['pha', '위상각', '생체전기적 특성 및 해석의 한계']];

  function comboKey(A) {
    const ml = A.smm && A.smm.muscleLow, fh = A.pbf && A.pbf.fatHigh, fl = A.pbf && A.pbf.fatLow;
    if (ml == null && !A.pbf) return null;
    return (ml ? 'muscleLow' : 'muscleOK') + '-' + (fh ? 'fatHigh' : fl ? 'fatLow' : 'fatOK');
  }

  // ---------- 그래프 ----------
  function line(recs, key, label, unit) {
    const pts = recs.filter((r) => r[key] != null).map((r) => [r.date, r[key]]);
    if (pts.length < 2) return '';
    const W = 320, H = 120, P = 28;
    const vs = pts.map((p) => p[1]), mn = Math.min(...vs), mx = Math.max(...vs), sp = mx - mn || 1;
    const x = (i) => P + i * (W - 2 * P) / (pts.length - 1), y = (v) => H - 22 - (v - mn) / sp * (H - 44);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
    return '<figure class="chart"><figcaption>' + esc(label) + ' (' + unit + ')</figcaption><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + ' 변화 그래프">' +
      '<path d="' + path + '" fill="none" stroke="#8C7BFF" stroke-width="3" stroke-linejoin="round"/>' +
      pts.map((p, i) => '<circle cx="' + x(i) + '" cy="' + y(p[1]) + '" r="4.5" fill="#fff" stroke="#23264A" stroke-width="2"/><text x="' + x(i) + '" y="' + (y(p[1]) - 9) + '" text-anchor="middle" font-size="11" fill="#23264A">' + p[1] + '</text>' +
        '<text x="' + x(i) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="10" fill="#5A5F8C">' + esc(p[0].slice(5)) + '</text>').join('') + '</svg></figure>';
  }

  // ---------- 화면 ----------
  function render(root) {
    let recs = loadRecs();
    let draft = { date: window.Progress ? window.Progress.dateKey() : new Date().toISOString().slice(0, 10), sex: '', age: '', height: '' };
    const last = recs[recs.length - 1];
    if (last) { draft.sex = last.sex; draft.age = last.age; draft.height = last.height; }
    let showId = last ? last.id : null;

    root.innerHTML =
      '<div class="note" style="border-color:#2EC4A0">' + (window.Cloud && window.Cloud.student() ? '사진은 이 휴대폰 안에서만 처리하고 저장하지 않아요. ' + esc(window.Cloud.where()) : '사진과 수치는 이 휴대폰 안에서만 처리·저장되고 외부로 보내지 않아요.') + '</div>' +
      '<section class="card"><h2 class="h2">① 체성분 결과지 등록</h2>' +
      '<div class="grid2 btns">' +
      '<label class="pill up"><input type="file" accept="image/*" capture="environment" data-up="img" hidden>📷 카메라로 촬영</label>' +
      '<label class="pill up"><input type="file" accept="image/*" data-up="img" hidden>🖼 갤러리에서 사진</label>' +
      '<label class="pill up"><input type="file" accept="application/pdf" data-up="pdf" hidden>📄 PDF 결과지</label>' +
      '<button type="button" class="pill" data-act="manual">✏️ 직접 입력</button></div>' +
      '<p class="hint">사진·PDF 자동 인식은 <b>시험 기능</b>이에요. 결과지 종류와 사진 상태에 따라 일부 숫자만 읽히거나 틀릴 수 있으니, 반드시 결과지와 비교해 확인해 주세요.</p>' +
      '<div id="ocrStat" class="hint" aria-live="polite"></div>' +
      '<div id="form" hidden></div></section>' +
      '<section id="result"></section><section id="history"></section>';
    const $ = (s) => root.querySelector(s);

    function formHtml(v, found) {
      const inp = (k, label, unit, step) => {
        const has = v[k] != null && v[k] !== '';
        return '<label class="field' + (found && has ? ' found' : '') + '"><span>' + label + (found && has && (v._calc || []).includes(k) ? ' <small>(체중·BMI로 계산)</small>' : found && has && (v._guess || []).includes(k) ? ' <small>(꼭 확인)</small>' : '') + '</span><span class="inp"><input data-k="' + k + '" type="' + (k === 'date' ? 'date' : 'number') + '" inputmode="decimal" step="' + (step || 'any') + '" value="' + esc(has ? v[k] : '') + '"><em>' + unit + '</em></span></label>';
      };
      return (found ? '<p class="hint">자동으로 읽은 값은 <span class="found-dot"></span> 표시가 있어요. 결과지와 하나씩 비교해 틀린 숫자를 고친 뒤 저장하세요. 인식이 어려운 칸은 비어 있습니다.</p>' : '') +
        inp('date', '측정일', '') +
        '<div class="field"><span>성별</span><div class="seg">' + [['f', '여'], ['m', '남']].map(([x, l]) => '<button type="button" class="pill' + (v.sex === x ? ' on' : '') + '" data-sex="' + x + '">' + l + '</button>').join('') + '</div></div>' +
        inp('age', '나이', '세', 1) + inp('height', '키', 'cm') +
        '<h3 class="h3">기본 항목</h3>' + ['weight', 'smm', 'fat', 'pbf', 'bmi'].map((k) => inp(k, FMAP[k][1], FMAP[k][2])).join('') +
        '<h3 class="h3">복부·내장지방</h3>' + ['whr', 'waist', 'vfl'].map((k) => inp(k, FMAP[k][1], FMAP[k][2])).join('') +
        '<h3 class="h3">에너지·체수분·위상각</h3>' + ['bmr', 'ecw', 'pha'].map((k) => inp(k, FMAP[k][1], FMAP[k][2])).join('') +
        '<h3 class="h3">부위별 근육량</h3>' + ['ra', 'la', 'tr', 'rl', 'll'].map((k) => inp(k, FMAP[k][1], FMAP[k][2])).join('') +
        '<p class="hint">결과지에 없는 항목은 비워 두세요. 기기마다 측정 항목이 달라요.</p>' +
        '<button type="button" class="big" style="margin:8px 0 0" data-act="save">저장하고 분석하기</button>';
    }
    function openForm(v, found) {
      // 사진·PDF로 새로 읽을 때는 지난 기록의 나이·키·성별이 남지 않게 새로 시작
      if (found) draft = { date: draft.date, sex: '', age: '', height: '', _calc: [], _guess: [] };
      draft = Object.assign({}, draft, v);
      $('#form').hidden = false;
      $('#form').innerHTML = formHtml(draft, found);
      $('#form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function readForm() {
      const r = { id: Date.now().toString(36), date: draft.date, sex: draft.sex };
      $('#form').querySelectorAll('[data-k]').forEach((el) => {
        const k = el.dataset.k;
        if (k === 'date') r.date = el.value || draft.date;
        else { const n = num(el.value); if (n != null) r[k] = n; }
      });
      return r;
    }

    async function runOCR(file, kind) {
      const stat = $('#ocrStat');
      showPhoto(file, kind);
      try {
        stat.textContent = '결과지를 읽을 준비를 하고 있어요… (처음 한 번은 인식 프로그램을 내려받느라 시간이 걸려요)';
        let src;
        if (kind === 'pdf') {
          const s = await pdfToSources(file);
          if (s.text) { stat.textContent = 'PDF 안의 글자를 읽었어요.'; openForm(parseSheet(s.text), true); return; }
          src = prep(s.canvas);
        } else {
          src = prep(await fileToImage(file));
        }
        const w = await getWorker((p) => { stat.textContent = '결과지 글자를 읽는 중… ' + p + '%'; });
        const { data } = await w.recognize(src);
        let v = parseSheet(data.text);
        // 키·나이·성별·골격근량을 못 읽었으면 결과지 윗부분을 크게 확대해 한 번 더 읽음
        if (src.width && (v.height == null || (v._calc || []).includes('height') || v.age == null || !v.sex)) {
          stat.textContent = '키·나이를 한 번 더 확인하는 중…';
          const { data: d2 } = await w.recognize(zoomTop(src, 0.14));
          const hd = headerRow(d2.text);
          if (hd.height && !(hd._guess && v.height && !(v._calc || []).includes('height'))) { v.height = hd.height; v._calc = (v._calc || []).filter((x) => x !== 'height'); if (hd._guess) v._guess = hd._guess; }
          if (hd.age) v.age = hd.age;
          if (hd.sex && !v.sex) v.sex = hd.sex;
          v = check(v);
        }
        await w.terminate();
        const n = Object.keys(v).filter((k) => FMAP[k]).length;
        stat.textContent = n ? n + '개 항목을 읽었어요. 아래에서 확인해 주세요.' : '숫자를 거의 읽지 못했어요. 결과지를 밝은 곳에서 평평하게 다시 찍거나 직접 입력해 주세요.';
        openForm(v, true);
      } catch (e) {
        stat.textContent = '읽는 중 문제가 생겼어요. 직접 입력으로 진행해 주세요.';
        openForm({}, false);
      }
    }

    // 올린 결과지를 입력 칸 위에 띄워 두고 보면서 확인·수정
    let photoUrl = null;
    function showPhoto(file, kind) {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = URL.createObjectURL(file);
      let box = $('#photo');
      if (!box) { box = document.createElement('div'); box.id = 'photo'; $('#form').before(box); }
      box.innerHTML = kind === 'pdf' ? '<p class="hint">PDF는 결과지 파일을 따로 열어 두고 비교해 주세요.</p>'
        : '<div class="photo"><img alt="올린 결과지" src="' + photoUrl + '"></div><p class="hint">사진을 두 손가락으로 확대해 숫자를 확인할 수 있어요. 사진은 저장되지 않습니다.</p>';
    }

    function showResult() {
      const r = recs.find((x) => x.id === showId);
      if (!r) { $('#result').innerHTML = ''; return; }
      const A = analyze(r);
      const rows = ROWS.filter(([k]) => A[k]);
      const valOf = (k) => k === 'seg' ? '팔 ' + r.ra + '/' + r.la + ' · 다리 ' + r.rl + '/' + r.ll + ' kg' : k === 'bmi' ? r1(A.bmi.val) + ' kg/m²' : r[k] + ' ' + (FMAP[k] ? FMAP[k][2] : '');
      const kindTag = (x) => x === 'mfr' ? '<span class="kt">제조사 기준</span>' : x === 'edu' ? '<span class="kt">교육용 기준</span>' : '';
      const ck = comboKey(A), C = ck && K.combos[ck];
      const usedRefs = [...new Set(rows.map(([k]) => A[k].ref).filter(Boolean))];
      $('#result').innerHTML = '<div class="card"><h2 class="h2">② 체성분 자동 분석 <small class="hint">' + esc(r.date) + '</small></h2>' +
        (rows.length ? rows.map(([k, n, sub]) => '<details class="arow"' + (k === 'smm' || k === 'pbf' ? ' open' : '') + '><summary><span><b>' + n + '</b><small>' + sub + '</small></span><span class="rv">' + esc(valOf(k)) + ' <span class="badge2 ' + A[k].st.lv + '">' + esc(A[k].st.label) + '</span></span></summary><p>' + esc(A[k].text) + ' ' + kindTag(A[k].kind) + '</p></details>').join('')
          : '<p class="hint">분석할 값이 없어요.</p>') + '</div>' +
        (C ? '<div class="card combo"><h2 class="h2">③ 맞춤형 결과 해설</h2><p><b>나의 체성분 분석 결과</b><br>' + esc(C.t) + '<br>' + esc(C.g) + '</p>' +
          '<div class="think"><b>💡 운동생리학으로 알아보기</b><br>' + esc(C.q) + '</div>' +
          '<div class="row"><a class="pill" href="#/calc/exercise">맞춤 운동 칼로리 계산</a><a class="pill" href="#/calc/food">식단 칼로리 계산</a></div>' +
          '<p class="hint">이 해설은 생성형 AI가 아니라, 앱에 등록된 기준표에 따라 자동으로 고른 문장입니다.</p></div>' : '') +
        '<details class="ref"><summary>근거 문헌</summary><ol>' + usedRefs.map((k) => '<li>' + esc(K.refs[k]) + '</li>').join('') + '</ol></details>' +
        '<p class="hint">이 분석은 교육용이며 의학적 진단이 아닙니다. 생체전기저항법(BIA)은 수분 상태·식사·운동 직후에 따라 값이 달라지므로, 같은 조건(아침 공복, 운동 전)에서 측정해 비교하세요.</p>';
    }

    function showHistory() {
      if (!recs.length) { $('#history').innerHTML = ''; return; }
      const sorted = recs.slice().sort((a, b) => a.date.localeCompare(b.date));
      const opts = (sel) => sorted.map((x) => '<option value="' + x.id + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.date) + '</option>').join('');
      const aId = $('#cmpA') ? $('#cmpA').value : sorted[0].id, bId = $('#cmpB') ? $('#cmpB').value : sorted[sorted.length - 1].id;
      const A = sorted.find((x) => x.id === aId) || sorted[0], B = sorted.find((x) => x.id === bId) || sorted[sorted.length - 1];
      const keys = [['weight', '체중', 'kg'], ['smm', '골격근량', 'kg'], ['fat', '체지방량', 'kg'], ['pbf', '체지방률', '%p'], ['bmi', 'BMI', ''], ['vfl', '내장지방 레벨', ''], ['bmr', '기초대사량', 'kcal']];
      const fmt = (x) => x == null ? '–' : (Math.round(x * 10) / 10);
      const rowsH = keys.filter(([k]) => A[k] != null || B[k] != null).map(([k, n, u]) => {
        const d = A[k] != null && B[k] != null ? B[k] - A[k] : null;
        const pct = d != null && A[k] ? ' (' + (d >= 0 ? '+' : '') + r1(d / A[k] * 100) + '%)' : '';
        return '<tr><td>' + n + '</td><td>' + fmt(A[k]) + '</td><td>' + fmt(B[k]) + '</td><td>' + (d == null ? '–' : (d >= 0 ? '+' : '') + r1(d) + (u ? ' ' + u : '') + (k === 'pbf' ? '' : pct)) + '</td></tr>';
      }).join('');
      $('#history').innerHTML = '<div class="card"><h2 class="h2">④ 체성분 변화 비교</h2>' +
        (sorted.length > 1 ? '<div class="row"><label>처음 <select id="cmpA">' + opts(A.id) + '</select></label><label>나중 <select id="cmpB">' + opts(B.id) + '</select></label></div>' +
          '<table class="tb num"><tr><th>항목</th><th>' + esc(A.date) + '</th><th>' + esc(B.date) + '</th><th>변화량</th></tr>' + rowsH + '</table>' +
          line(sorted, 'weight', '체중', 'kg') + line(sorted, 'smm', '골격근량', 'kg') + line(sorted, 'pbf', '체지방률', '%')
          : '<p class="hint">측정 기록이 2개 이상이면 학기 초·학기 말처럼 두 날짜를 골라 변화량과 변화율을 비교할 수 있어요.</p>') +
        '<h3 class="h3">측정 기록</h3><ul class="recs">' + sorted.slice().reverse().map((x) => '<li><button type="button" class="linkbtn" data-show="' + x.id + '">' + esc(x.date) + (x.weight ? ' · ' + x.weight + ' kg' : '') + (x.pbf ? ' · 체지방률 ' + x.pbf + '%' : '') + '</button><button type="button" class="x" data-delrec="' + x.id + '" aria-label="삭제">×</button></li>').join('') + '</ul>' +
        '<button type="button" class="pill" data-act="csv">엑셀(CSV)로 내려받기</button></div>';
    }

    root.addEventListener('change', (e) => {
      const up = e.target.closest('[data-up]');
      if (up && up.files && up.files[0]) { runOCR(up.files[0], up.dataset.up); up.value = ''; }
      if (e.target.id === 'cmpA' || e.target.id === 'cmpB') showHistory();
    });
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act],[data-sex],[data-show],[data-delrec]');
      if (!t) return;
      if (t.dataset.sex) { draft.sex = t.dataset.sex; t.parentNode.querySelectorAll('[data-sex]').forEach((b) => b.classList.toggle('on', b === t)); return; }
      if (t.dataset.show) { showId = t.dataset.show; showResult(); $('#result').scrollIntoView({ behavior: 'smooth' }); return; }
      if (t.dataset.delrec) { recs = recs.filter((x) => x.id !== t.dataset.delrec); saveRecs(recs); if (showId === t.dataset.delrec) showId = recs.length ? recs[recs.length - 1].id : null; showResult(); showHistory(); return; }
      const a = t.dataset.act;
      if (a === 'manual') openForm({}, false);
      if (a === 'save') {
        const r = readForm();
        if (!r.sex) { U.toast('성별을 골라 주세요'); return; }
        if (!r.weight && !r.pbf && !r.smm) { U.toast('체중·골격근량·체지방률 중 하나 이상 넣어 주세요'); return; }
        const bad = Object.keys(r).filter((k) => FMAP[k] && (r[k] < FMAP[k][3] || r[k] > FMAP[k][4]));
        if (bad.length) { U.toast(FMAP[bad[0]][1] + ' 값을 확인해 주세요'); return; }
        recs.push(r); saveRecs(recs); showId = r.id;
        if (window.Progress) window.Progress.award('body');
        $('#form').hidden = true; $('#ocrStat').textContent = '저장했어요.';
        showResult(); showHistory(); $('#result').scrollIntoView({ behavior: 'smooth' });
      }
      if (a === 'csv') {
        const cols = ['date', 'sex', 'age', 'height'].concat(FIELDS.map((f) => f[0]));
        const head = ['측정일', '성별', '나이', '키'].concat(FIELDS.map((f) => f[1] + (f[2] ? '(' + f[2] + ')' : '')));
        const csv = '\uFEFF' + [head].concat(recs.map((r) => cols.map((c) => r[c] == null ? '' : String(r[c])))).map((row) => row.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
        const aEl = document.createElement('a');
        aEl.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        aEl.download = '체성분기록.csv'; aEl.click();
        setTimeout(() => URL.revokeObjectURL(aEl.href), 2000);
      }
    });
    showResult(); showHistory();
  }

  window.Views = window.Views || {};
  window.Views.body = { title: '체성분 분석실', render: function (root) { U.subHeader('체성분 분석실', '#/home'); render(U.body()); } };
  window.BodyLine = line; // 교수자의 학생 기록 화면에서 함께 씀
  window.BodyAnalyze = analyze; // 점검용
})();
