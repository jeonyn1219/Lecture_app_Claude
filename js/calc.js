/* =========================================================
   계산기 공방 (v0.2.0)
   - 모든 계산기는 공식·단위·계산 과정·결과 해석·근거를 함께 보여 줍니다.
   - 공식과 판정 기준은 아래 CALC_REF 한 곳에서 관리합니다.
   ========================================================= */
(function () {
  const U = window.UI;
  const esc = U.esc;
  const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const r0 = (x) => String(Math.round(x));
  const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; };

  // ---------- 근거 문헌 ----------
  const REF = {
    ksso: '대한비만학회. 비만 진료지침 2022 (8판). 성인 BMI 23–24.9 비만 전단계, 25 이상 비만.',
    who_bmi: 'WHO. Obesity: preventing and managing the global epidemic. WHO Technical Report Series 894, 2000.',
    tanaka: 'Tanaka H, Monahan KD, Seals DR. Age-predicted maximal heart rate revisited. J Am Coll Cardiol 2001;37(1):153-156. doi:10.1016/S0735-1097(00)01054-8',
    gellish: 'Gellish RL, et al. Longitudinal modeling of the relationship between age and maximal heart rate. Med Sci Sports Exerc 2007;39(5):822-829.',
    karvonen: 'Karvonen MJ, Kentala E, Mustala O. The effects of training on heart rate; a longitudinal study. Ann Med Exp Biol Fenn 1957;35(3):307-315.',
    acsm: 'American College of Sports Medicine. ACSM’s Guidelines for Exercise Testing and Prescription, 11th ed. Wolters Kluwer; 2021. (운동 강도 분류표)',
    epley: 'Epley B. Poundage chart. Boyd Epley Workout. Lincoln, NE: Body Enterprises; 1985.',
    brzycki: 'Brzycki M. Strength testing—predicting a one-rep max from reps-to-fatigue. J Phys Educ Recreat Dance 1993;64(1):88-90.',
    compendium: 'Herrmann SD, et al. 2024 Adult Compendium of Physical Activities. J Sport Health Sci 2024;13(1):6-12. doi:10.1016/j.jshs.2023.10.010',
    tl2011: 'Tudor-Locke C, et al. How many steps/day are enough? for adults. Int J Behav Nutr Phys Act 2011;8:79. doi:10.1186/1479-5868-8-79',
    tl2019: 'Tudor-Locke C, et al. Walking cadence (steps/min) and intensity in 21–40 year olds: CADENCE-adults. Int J Behav Nutr Phys Act 2019;16:8. doi:10.1186/s12966-019-0769-6',
    mfds: '식품의약품안전처. 전국통합식품영양성분정보(음식) 표준데이터. 공공데이터포털(data.go.kr/data/15100070).'
  };
  window.CALC_REF = REF;

  const refBox = (keys) => '<details class="ref"><summary>근거 문헌</summary><ol>' + keys.map((k) => '<li>' + esc(REF[k]) + '</li>').join('') + '</ol></details>';
  const field = (id, label, unit, attrs) => '<label class="field"><span>' + label + '</span><span class="inp"><input id="' + id + '" type="number" inputmode="decimal" ' + (attrs || '') + '><em>' + unit + '</em></span></label>';
  const seg = (name, opts, cur) => '<div class="seg" role="radiogroup">' + opts.map(([v, l]) => '<button type="button" role="radio" aria-checked="' + (v === cur) + '" class="pill' + (v === cur ? ' on' : '') + '" data-seg="' + name + '" data-v="' + v + '">' + l + '</button>').join('') + '</div>';
  const val = (root, id) => num(root.querySelector('#' + id).value);

  // 학생 정보(나이·성별·체중)는 계산기끼리 공유해서 다시 입력하지 않게 함
  const PKEY = 'esa.calc.person.v1';
  const person = Object.assign({ age: '', sex: 'f', weight: '', height: '' }, (() => { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { return {}; } })());
  const savePerson = () => { try { localStorage.setItem(PKEY, JSON.stringify(person)); } catch (e) { /* 무시 */ } };
  function bindPerson(root, ids) {
    ids.forEach(([id, key]) => {
      const el = root.querySelector('#' + id);
      if (!el) return;
      const shared = person[key] === '' && window.Coach ? window.Coach.person(window.Coach.today())[key] : person[key];
      if (shared) el.value = shared;
      el.addEventListener('input', () => { person[key] = el.value; savePerson(); });
    });
  }
  function bindSeg(root, state, onChange) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-seg]');
      if (!b) return;
      state[b.dataset.seg] = b.dataset.v;
      root.querySelectorAll('[data-seg="' + b.dataset.seg + '"]').forEach((x) => {
        const on = x.dataset.v === b.dataset.v;
        x.classList.toggle('on', on); x.setAttribute('aria-checked', on);
      });
      onChange();
    });
  }

  // ---------- 1. BMI ----------
  function bmi(root) {
    root.innerHTML = '<div class="card">' +
      field('h', '키', 'cm', 'min="100" max="230" step="0.1"') + field('w', '체중', 'kg', 'min="20" max="250" step="0.1"') + '</div>' +
      '<div id="out"></div>' +
      '<div class="card formula"><b>공식</b><div class="eq">BMI = 체중(kg) ÷ 키(m)²</div></div>' +
      '<div class="card"><b>판정 기준 (대한비만학회 2022)</b><table class="tb"><tr><th>BMI</th><th>판정</th></tr>' +
      [['18.5 미만', '저체중'], ['18.5–22.9', '정상'], ['23.0–24.9', '비만 전단계'], ['25.0–29.9', '1단계 비만'], ['30.0–34.9', '2단계 비만'], ['35.0 이상', '3단계 비만']].map(([a, b]) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>').join('') +
      '</table><p class="hint">WHO 국제 기준은 25 이상 과체중, 30 이상 비만입니다. 한국인은 같은 BMI에서 대사질환 위험이 더 높아 기준이 낮습니다.</p>' +
      '<p class="hint"><b>한계:</b> BMI는 근육과 지방을 구분하지 못합니다. 근육량이 많은 운동선수는 비만으로 잘못 분류될 수 있어 체성분 분석과 함께 해석해야 합니다.</p></div>' +
      refBox(['ksso', 'who_bmi']);
    bindPerson(root, [['h', 'height'], ['w', 'weight']]);
    const out = root.querySelector('#out');
    const calc = () => {
      const h = val(root, 'h'), w = val(root, 'w');
      if (!(h > 0 && w > 0)) { out.innerHTML = U.empty('키와 체중을 넣으면 바로 계산돼요.'); return; }
      const m = h / 100, b = w / (m * m);
      const cls = b < 18.5 ? ['저체중', 'b'] : b < 23 ? ['정상', 'g'] : b < 25 ? ['비만 전단계', 'y'] : b < 30 ? ['1단계 비만', 'o'] : b < 35 ? ['2단계 비만', 'r'] : ['3단계 비만', 'r'];
      const lo = 18.5 * m * m, hi = 22.9 * m * m;
      out.innerHTML = '<div class="card result"><div class="big-num">' + r1(b) + '<small> kg/m²</small></div><span class="badge2 ' + cls[1] + '">' + cls[0] + '</span>' +
        '<div class="calc-steps"><b>계산 과정</b><br>키 ' + h + ' cm = ' + m.toFixed(2) + ' m<br>' + w + ' ÷ (' + m.toFixed(2) + ' × ' + m.toFixed(2) + ') = ' + w + ' ÷ ' + (m * m).toFixed(3) + ' = <b>' + r1(b) + '</b></div>' +
        '<p>이 키에서 정상 BMI(18.5–22.9)에 해당하는 체중은 <b>' + r1(lo) + '–' + r1(hi) + ' kg</b>입니다.</p></div>';
    };
    root.addEventListener('input', calc); calc();
  }

  // ---------- 2. 최대·목표심박수 ----------
  const ZONES_HRMAX = [['매우 가벼움', 0, 57], ['가벼움', 57, 64], ['중강도', 64, 77], ['고강도', 77, 96], ['최대에 가까움', 96, 100]];
  const ZONES_HRR = [['매우 가벼움', 0, 30], ['가벼움', 30, 40], ['중강도', 40, 60], ['고강도', 60, 90], ['최대에 가까움', 90, 100]];
  function hrmax(root) {
    const st = { f: 'tanaka' };
    root.innerHTML = '<div class="card">' + field('age', '나이', '세', 'min="10" max="100"') +
      '<div class="field"><span>공식</span>' + seg('f', [['tanaka', 'Tanaka'], ['fox', '220−나이'], ['gellish', 'Gellish']], st.f) + '</div>' +
      field('lo', '목표 강도 하한', '%HRmax', 'value="64" min="30" max="100"') + field('hi', '목표 강도 상한', '%HRmax', 'value="76" min="30" max="100"') + '</div>' +
      '<div id="out"></div>' +
      '<div class="card formula"><b>공식</b><div class="eq">Tanaka: HRmax = 208 − 0.7 × 나이</div><div class="eq">Fox: HRmax = 220 − 나이</div><div class="eq">Gellish: HRmax = 207 − 0.7 × 나이</div><div class="eq">목표심박수 = HRmax × 강도(%)</div>' +
      '<p class="hint">220−나이 공식은 간단하지만 40세 이후에는 실제보다 낮게 추정하는 경향이 있어, Tanaka 공식을 기본으로 합니다. 어떤 공식이든 개인 오차가 ±10–12회/분 정도 있으므로 가능하면 운동부하검사로 실측한 값을 씁니다.</p></div>' +
      '<div class="card"><b>강도 분류 (ACSM)</b><table class="tb"><tr><th>강도</th><th>%HRmax</th></tr>' + ZONES_HRMAX.map(([n, a, b]) => '<tr><td>' + n + '</td><td>' + (a ? a : '<') + (a ? '–' : '') + (b === 100 ? '' : b - 1) + (b === 100 ? ' 이상' : '') + '</td></tr>').join('') + '</table></div>' +
      refBox(['tanaka', 'gellish', 'acsm']);
    bindPerson(root, [['age', 'age']]);
    const out = root.querySelector('#out');
    const calc = () => {
      const a = val(root, 'age'), lo = val(root, 'lo'), hi = val(root, 'hi');
      if (!(a > 0)) { out.innerHTML = U.empty('나이를 넣으면 바로 계산돼요.'); return; }
      const F = { tanaka: [208 - 0.7 * a, '208 − 0.7 × ' + a], fox: [220 - a, '220 − ' + a], gellish: [207 - 0.7 * a, '207 − 0.7 × ' + a] };
      const [hm, expr] = F[st.f];
      const tl = hm * lo / 100, th = hm * hi / 100;
      out.innerHTML = '<div class="card result"><div class="lbl2">추정 최대심박수</div><div class="big-num">' + r0(hm) + '<small> 회/분</small></div>' +
        '<div class="lbl2">목표심박수 (' + lo + '–' + hi + '% HRmax)</div><div class="big-num s">' + r0(tl) + '–' + r0(th) + '<small> 회/분</small></div>' +
        '<div class="calc-steps"><b>계산 과정</b><br>HRmax = ' + expr + ' = ' + r1(hm) + '<br>' + r1(hm) + ' × ' + lo + '% = ' + r1(tl) + '<br>' + r1(hm) + ' × ' + hi + '% = ' + r1(th) + '</div>' +
        U.zoneBar(ZONES_HRMAX, lo, hi) +
        '<p class="hint">같은 나이 비교: Tanaka ' + r0(F.tanaka[0]) + ' · Fox ' + r0(F.fox[0]) + ' · Gellish ' + r0(F.gellish[0]) + ' 회/분</p></div>';
    };
    bindSeg(root, st, calc);
    root.addEventListener('input', calc); calc();
  }

  // ---------- 3. 여유심박수(HRR, Karvonen) ----------
  function hrr(root) {
    const st = { f: 'tanaka' };
    root.innerHTML = '<div class="card">' + field('age', '나이', '세', 'min="10" max="100"') + field('rest', '안정 시 심박수', '회/분', 'min="30" max="120"') +
      '<div class="field"><span>HRmax</span>' + seg('f', [['tanaka', 'Tanaka'], ['fox', '220−나이'], ['meas', '실측값']], st.f) + '</div>' +
      '<div id="measWrap" hidden>' + field('meas', '실측 최대심박수', '회/분', 'min="100" max="230"') + '</div>' +
      field('lo', '목표 강도 하한', '%HRR', 'value="40" min="20" max="100"') + field('hi', '목표 강도 상한', '%HRR', 'value="59" min="20" max="100"') + '</div>' +
      '<div id="out"></div>' +
      '<div class="card formula"><b>공식 (Karvonen 방법)</b><div class="eq">HRR = HRmax − 안정 시 심박수</div><div class="eq">목표심박수 = HRR × 강도(%) + 안정 시 심박수</div>' +
      '<p class="hint">안정 시 심박수는 아침에 일어나 누운 상태에서 1분간 잰 값이 가장 정확합니다. %HRR는 산소섭취 여유량(%VO₂R)과 거의 같은 비율로 움직여, ACSM이 유산소 운동 강도 처방에 권장하는 방식입니다.</p></div>' +
      '<div class="card"><b>강도 분류 (ACSM)</b><table class="tb"><tr><th>강도</th><th>%HRR</th></tr>' + ZONES_HRR.map(([n, a, b]) => '<tr><td>' + n + '</td><td>' + (a ? a + '–' + (b === 100 ? '' : b - 1) : '30 미만') + (b === 100 ? ' 이상' : '') + '</td></tr>').join('') + '</table></div>' +
      refBox(['karvonen', 'acsm', 'tanaka']);
    bindPerson(root, [['age', 'age']]);
    const out = root.querySelector('#out');
    const calc = () => {
      root.querySelector('#measWrap').hidden = st.f !== 'meas';
      const a = val(root, 'age'), rest = val(root, 'rest'), lo = val(root, 'lo'), hi = val(root, 'hi');
      let hm = st.f === 'tanaka' ? 208 - 0.7 * a : st.f === 'fox' ? 220 - a : val(root, 'meas');
      if (!(rest > 0) || !(hm > 0) || (st.f !== 'meas' && !(a > 0))) { out.innerHTML = U.empty('나이와 안정 시 심박수를 넣어 주세요.'); return; }
      if (rest >= hm) { out.innerHTML = U.empty('안정 시 심박수가 최대심박수보다 클 수 없어요. 값을 확인해 주세요.'); return; }
      const R = hm - rest, tl = R * lo / 100 + rest, th = R * hi / 100 + rest;
      out.innerHTML = '<div class="card result"><div class="lbl2">목표심박수 (' + lo + '–' + hi + '% HRR)</div><div class="big-num">' + r0(tl) + '–' + r0(th) + '<small> 회/분</small></div>' +
        '<div class="calc-steps"><b>계산 과정</b><br>HRmax = ' + r1(hm) + '<br>HRR = ' + r1(hm) + ' − ' + rest + ' = ' + r1(R) + '<br>하한 = ' + r1(R) + ' × ' + lo + '% + ' + rest + ' = ' + r1(tl) + '<br>상한 = ' + r1(R) + ' × ' + hi + '% + ' + rest + ' = ' + r1(th) + '</div>' +
        U.zoneBar(ZONES_HRR, lo, hi) + '</div>';
    };
    bindSeg(root, st, calc);
    root.addEventListener('input', calc); calc();
  }

  // ---------- 4. 1RM 추정 ----------
  function orm(root) {
    root.innerHTML = '<div class="card">' + field('w', '들어 올린 무게', 'kg', 'min="1" max="500" step="0.5"') + field('r', '반복 횟수(최대)', '회', 'min="1" max="20"') + '</div>' +
      '<div id="out"></div>' +
      '<div class="card formula"><b>공식</b><div class="eq">Epley: 1RM = 무게 × (1 + 반복 ÷ 30)</div><div class="eq">Brzycki: 1RM = 무게 × 36 ÷ (37 − 반복)</div>' +
      '<p class="hint">반복 횟수가 10회 이하일 때 추정이 가장 정확하고, 그 이상은 오차가 커집니다. 두 공식은 약 10회에서 거의 같은 값을 냅니다. 운동 경험이 적은 사람은 실제 1RM 측정보다 이 추정법이 더 안전합니다.</p></div>' +
      refBox(['epley', 'brzycki', 'acsm']);
    const out = root.querySelector('#out');
    const calc = () => {
      const w = val(root, 'w'), r = Math.round(val(root, 'r'));
      if (!(w > 0 && r >= 1)) { out.innerHTML = U.empty('무게와 반복 횟수를 넣어 주세요.'); return; }
      if (r >= 37) { out.innerHTML = U.empty('반복 횟수가 너무 많아요.'); return; }
      const e = r === 1 ? w : w * (1 + r / 30), b = w * 36 / (37 - r), m = (e + b) / 2;
      const pct = [[95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15], [60, 20]];
      out.innerHTML = '<div class="card result"><div class="lbl2">추정 1RM (두 공식 평균)</div><div class="big-num">' + r1(m) + '<small> kg</small></div>' +
        '<div class="calc-steps"><b>계산 과정</b><br>Epley = ' + w + ' × (1 + ' + r + ' ÷ 30) = <b>' + r1(e) + '</b>' + (r === 1 ? ' (1회는 그대로)' : '') + '<br>Brzycki = ' + w + ' × 36 ÷ (37 − ' + r + ') = <b>' + r1(b) + '</b></div>' +
        (r > 10 ? '<p class="warn">반복이 10회를 넘어 추정 오차가 커요. 더 무거운 무게로 10회 이하가 되게 측정해 보세요.</p>' : '') +
        '<b>%1RM별 무게 (참고)</b><table class="tb"><tr><th>%1RM</th><th>무게</th><th>대략 반복 가능 횟수</th></tr>' +
        pct.map(([p, n]) => '<tr><td>' + p + '%</td><td>' + r1(m * p / 100) + ' kg</td><td>약 ' + n + '회</td></tr>').join('') + '</table>' +
        '<p class="hint">ACSM은 초보자 근력 향상에 1RM의 60–70%로 8–12회 반복을 권장합니다. 반복 가능 횟수는 개인과 종목에 따라 다릅니다.</p></div>';
    };
    root.addEventListener('input', calc); calc();
  }

  // ---------- 검색 도우미: 초성·비슷한 말·오타 ----------
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const norm = (s) => String(s).toLowerCase().replace(/[\s·,()\-–/_.]/g, '');
  const cho = (s) => Array.from(s).map((c) => { const k = c.charCodeAt(0) - 0xAC00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
  const jamo = (s) => Array.from(s).map((c) => { const k = c.charCodeAt(0) - 0xAC00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] + JUNG[Math.floor((k % 588) / 28)] + JONG[k % 28] : c; }).join('');
  const isCho = (s) => /^[ㄱ-ㅎ]+$/.test(s);
  // 비슷한 말: 왼쪽 낱말로 찾으면 오른쪽 낱말도 함께 찾음
  const SYN = {
    '런닝': '달리기', '러닝': '달리기', '뛰기': '달리기', '조깅': '조깅', '마라톤': '마라톤', '런닝머신': '트레드밀', '러닝머신': '트레드밀',
    '헬스': '웨이트', '근력운동': '웨이트', '근력': '웨이트', '저항운동': '웨이트', '웨이트트레이닝': '웨이트', '홈트': '홈트레이닝', '스쿼트': '스쿼트', '팔굽혀펴기': '팔굽혀펴기', '푸시업': '팔굽혀펴기', '플랭크': '플랭크',
    '사이클': '자전거', '바이크': '자전거', '싸이클': '자전거', '스피닝': '스피닝', '따릉이': '자전거',
    '산책': '걷기', '워킹': '걷기', '걸음': '걷기', '파워워킹': '빠르게', '등산': '언덕오르기', '하이킹': '하이킹', '트래킹': '하이킹', '트레킹': '하이킹',
    '핑퐁': '탁구', '배드민턴': '배드민턴', '베드민턴': '배드민턴', '풋볼': '축구', '야구': '야구', '농구': '농구', '배구': '배구', '클라이밍': '암벽', '볼더링': '볼더링',
    '수영': '수영', '자유형': '자유형', '아쿠아': '아쿠아', '물놀이': '수영', '요가': '요가', '필라테스': '필라테스', '스트레칭': '스트레칭', '에어로빅': '에어로빅', '줌바': '줌바', '줄넘기': '줄넘기', '태권도': '태권도', '복싱': '복싱', '권투': '복싱',
    '청소기': '진공청소기', '설거지': '설거지', '빨래': '빨래', '공부': '공부', '수업': '수업', '게임': '게임',
    '돈까스': '돈가스', '돈카츠': '돈가스', '짜장': '자장', '짜장면': '자장면', '라테': '라떼', '까페라떼': '카페라떼', '치킨': '치킨', '닭튀김': '치킨', '떡볶기': '떡볶이', '떡뽁이': '떡볶이', '김치찌게': '김치찌개', '된장찌게': '된장찌개', '찌게': '찌개',
    '쥬스': '주스', '콜라': '콜라', '햄버거': '버거', '버거': '버거', '샐러드': '샐러드', '샌드위치': '샌드위치', '쌀밥': '밥', '공기밥': '쌀밥', '라면': '라면', '컵라면': '라면', '순대국': '순댓국', '김밥': '김밥', '삼각김밥': '김밥', '닭가슴살': '닭가슴살', '프로틴': '단백질', '고구마': '고구마'
  };
  const expand = (p) => { const out = [p]; if (SYN[p] && SYN[p] !== p) out.push(norm(SYN[p])); Object.keys(SYN).forEach((k) => { if (norm(SYN[k]) === p && k !== p) out.push(norm(k)); }); return out; };
  const SLANG = { '아아': '아메리카노아이스', '뜨아': '아메리카노핫' }; // 줄임말은 원래 말로만 찾음
  // 자모 단위 근사 부분 문자열 거리 (Sellers 알고리즘): 오타 1~2개 허용
  function approxDist(p, t) {
    const m = p.length; let prev = new Array(m + 1), cur = new Array(m + 1), best = m;
    for (let i = 0; i <= m; i++) prev[i] = i;
    for (let j = 1; j <= t.length; j++) {
      cur[0] = 0;
      for (let i = 1; i <= m; i++) cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (p[i - 1] === t[j - 1] ? 0 : 1));
      if (cur[m] < best) best = cur[m];
      const tmp = prev; prev = cur; cur = tmp;
    }
    return best;
  }
  const cache = new WeakMap();
  const keyOf = (it, getText) => { let c = cache.get(it); if (!c) { const n = norm(getText(it)); c = { n, c: cho(n) }; cache.set(it, c); } return c; };
  function searchList(items, q, getText, limit) {
    const parts = q.trim().toLowerCase().split(/\s+/).map(norm).filter(Boolean).map((p) => SLANG[p] || p);
    if (!parts.length) return [];
    const hits = [];
    items.forEach((it, order) => {
      const k = keyOf(it, getText);
      let score = 0;
      for (const p of parts) {
        let pos = -1;
        if (isCho(p)) pos = k.c.indexOf(p);
        else for (const x of expand(p)) { const i = k.n.indexOf(x); if (i >= 0 && (pos < 0 || i < pos)) pos = i; }
        if (pos < 0) return;
        score += pos; // 앞쪽(이름 첫머리)에 있을수록 먼저
      }
      hits.push([score, order, it]);
    });
    if (hits.length) {
      hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      return hits.slice(0, limit).map((x) => x[2]);
    }
    if (parts.some(isCho)) return [];
    // 찾는 말이 없으면 자모 단위로 오타를 허용해 찾음
    const qj = jamo(parts.join(''));
    if (qj.length < 4) return [];
    const tol = qj.length >= 10 ? 2 : 1;
    const sc = [];
    items.forEach((it, order) => {
      const k = keyOf(it, getText);
      if (!k.j) k.j = jamo(k.n);
      const d = approxDist(qj, k.j);
      if (d <= tol) sc.push([d, order, it]);
    });
    sc.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return sc.slice(0, Math.min(limit, 40)).map((x) => x[2]);
  }

  // 다른 화면(건강 코칭 센터 등)에서도 쓰는 음식·운동 찾기
  let foodLoading = null;
  function loadFoods() {
    if (window.FOODS && window.FOODS.length) return Promise.resolve(window.FOODS);
    foodLoading = foodLoading || new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = './js/data/foods.js';
      s.onload = () => ok(window.FOODS); s.onerror = () => { foodLoading = null; s.remove(); no(new Error('foods')); };
      document.head.appendChild(s);
    });
    return foodLoading;
  }
  const foodItem = (x) => ({ name: x[0], co: x[8] || '', db: true, amt: x[3] || 100, u: x[7] ? 'mL' : 'g', base: 100, ratio: 1, src: 'search', est: false, per: { kcal: x[2], c: x[4], p: x[5], f: x[6], sg: x[9], fb: x[10], na: x[11], sf: x[12] } });
  window.FoodSearch = { load: loadFoods, search: (q, n, cat) => searchList(cat >= 0 ? window.FOODS.filter((x) => x[1] === cat) : window.FOODS || [], q, (x) => x[0] + ' ' + x[8] + ' ' + ((window.FOOD_CATS || [])[x[1]] || ''), n || 60), toItem: foodItem };
  window.ExSearch = { search: (q, n) => searchList(window.EXERCISES || [], q, (x) => x[3] + ' ' + x[4] + ' ' + window.EXERCISE_CATS[x[2]], n || 60) };

  // 오늘 목록 저장(운동·식단)
  // 휴대폰 시간 기준 날짜 (예전 UTC 기준은 한국 오전 9시 전에 하루가 어긋났음)
  const listKey = (k) => { const d = new Date(); return 'esa.' + k + '.' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const PG = () => window.Progress || { award() {}, afterExercise() {} };

  const loadList = (k) => { try { return JSON.parse(localStorage.getItem(listKey(k)) || '[]'); } catch (e) { return []; } };
  const saveList = (k, l) => { try { localStorage.setItem(listKey(k), JSON.stringify(l)); } catch (e) { /* 무시 */ } };

  // ---------- 걸음 수 기록 ----------
  function steps(root) {
    const GOAL = 7000;
    const key = () => listKey('steps');
    const load = () => { const n = parseInt(localStorage.getItem(key()) || '', 10); return isFinite(n) ? n : ''; };
    root.innerHTML = '<div class="card"><label class="field"><span>오늘 걸음 수</span><span class="inp"><input id="st" type="number" inputmode="numeric" min="0" max="100000" step="1" value="' + load() + '"><em>보</em></span></label>' +
      '<p class="hint" style="margin:0">휴대폰 건강 앱(삼성 헬스, 아이폰 건강 등)에서 오늘 걸음 수를 확인해 그대로 적어 주세요.</p>' +
      '<button type="button" class="pill on" data-save="1">오늘 걸음 수 저장</button></div>' +
      '<div id="sr"></div><div id="sweek"></div>' +
      '<div class="card formula"><b>걸음 수 해석 기준</b>' +
      '<p class="hint">성인이 평지를 <b>분당 100보 이상</b>으로 걸으면 대체로 중강도(약 3 METs), <b>분당 130보 이상</b>이면 고강도(약 6 METs)에 해당합니다(21–40세 대상 연구). 따라서 평소 걸음에 더해 <b>분당 100보로 30분, 약 3,000보</b>를 걸으면 하루 30분 중강도 걷기에 가깝습니다.</p>' +
      '<p class="hint">하루 약 <b>7,000–8,000보</b>는 중강도 신체활동 권고량을 채우는 사람들의 걸음 수와 대체로 비슷합니다. 다만 걸음 수에는 천천히 걸은 걸음도 섞여 있으므로, 걸음 수만으로 운동 강도와 시간을 정확히 알 수는 없습니다.</p></div>' +
      refBox(['tl2019', 'tl2011']);
    const $ = (s) => root.querySelector(s);
    const draw = () => {
      const n = load();
      if (n === '') { $('#sr').innerHTML = U.empty('걸음 수를 넣고 저장해 주세요.'); }
      else {
        const pct = Math.min(100, Math.round(n / GOAL * 100));
        $('#sr').innerHTML = '<div class="card result"><div class="big-num">' + n.toLocaleString() + '<small> 보</small></div>' +
          '<div class="xp"><i style="width:' + pct + '%"></i></div>' +
          '<p class="hint" style="margin:0">' + (n >= GOAL ? '오늘 목표 ' + GOAL.toLocaleString() + '보를 넘겼어요!' : '목표 ' + GOAL.toLocaleString() + '보까지 ' + (GOAL - n).toLocaleString() + '보 남았어요.') + '</p></div>';
      }
      // 최근 7일
      const days = [];
      for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = 'esa.steps.' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); days.push([d, parseInt(localStorage.getItem(k) || '0', 10) || 0]); }
      const mx = Math.max(GOAL, ...days.map((x) => x[1]));
      $('#sweek').innerHTML = '<div class="card"><b>최근 7일</b><div class="sbars">' + days.map(([d, v]) =>
        '<div><i style="height:' + Math.round(v / mx * 100) + '%;background:' + (v >= GOAL ? 'var(--mint)' : '#C9CDE6') + '"></i><span>' + ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] + '</span></div>').join('') +
        '<b class="sgoal" style="bottom:' + Math.round(GOAL / mx * 100) + '%"></b></div><p class="hint" style="margin:0">점선: 목표 ' + GOAL.toLocaleString() + '보</p></div>';
    };
    root.addEventListener('click', (e) => {
      if (!e.target.closest('[data-save]')) return;
      const n = Math.round(num($('#st').value));
      if (!(n >= 0 && n <= 100000)) { U.toast('0–100,000 사이로 넣어 주세요'); return; }
      try { localStorage.setItem(key(), String(n)); } catch (err) { /* 무시 */ }
      draw(); U.toast('저장했어요');
      if (n >= GOAL) PG().award('steps');
    });
    draw();
  }

  // ---------- 5. 운동 칼로리 (METs) ----------
  function exercise(root) {
    const EX = window.EXERCISES || [], CATS = window.EXERCISE_CATS || [];
    let pick = null, cat = -1;
    let today = loadList('exlog');
    root.innerHTML = '<div class="card">' + field('w', '체중', 'kg', 'min="20" max="250" step="0.1"') + '</div>' +
      '<div class="card"><label class="field"><span>운동 찾기</span><input id="q" type="search" placeholder="예: 농구, ㄴㄱ, 런닝, 수영 자유형" autocomplete="off"></label>' +
      '<div class="chips" id="cats"><button type="button" class="chip2 on" data-cat="-1">전체</button>' + CATS.map((c, i) => EX.some((x) => x[2] === i) ? '<button type="button" class="chip2" data-cat="' + i + '">' + esc(c) + '</button>' : '').join('') + '</div>' +
      '<div id="list" class="list"></div><p class="hint">2024 Compendium의 ' + EX.length + '가지 활동을 한글로 옮겼습니다. 초성(ㄴㄱ)·비슷한 말(런닝→달리기)·영어로도 찾을 수 있어요.</p></div>' +
      '<div id="sel"></div><div id="today"></div>' +
      '<div class="card formula"><b>공식</b><div class="eq">소비 칼로리(kcal) = MET × 3.5 × 체중(kg) ÷ 200 × 시간(분)</div>' +
      '<p class="hint">1 MET은 조용히 앉아 있을 때의 산소섭취량(3.5 mL/kg/분)이고, 산소 1 L당 약 5 kcal를 쓴다고 보고 계산합니다. 순수하게 운동으로 더 쓴 양은 (MET − 1)로 계산합니다. MET 값은 집단 평균이라 개인의 체력·기술·환경에 따라 실제 소비량은 달라집니다.</p></div>' +
      refBox(['compendium', 'acsm']);
    bindPerson(root, [['w', 'weight']]);
    const $ = (s) => root.querySelector(s);
    const draw = () => {
      const q = $('#q').value;
      let rows = q.trim() ? searchList(EX, q, (x) => x[3] + ' ' + x[4] + ' ' + CATS[x[2]], 60) : EX.filter((x) => cat >= 0 && x[2] === cat).slice(0, 200);
      if (cat >= 0 && q.trim()) rows = rows.filter((x) => x[2] === cat);
      $('#list').innerHTML = rows.length ? rows.map((x) => '<button type="button" class="item" data-code="' + x[0] + '"><span>' + esc(x[3]) + '<small>' + esc(CATS[x[2]]) + ' · ' + x[0] + '</small></span><b>' + x[1] + ' MET</b></button>').join('')
        : (q.trim() ? '<p class="hint">검색 결과가 없어요. 다른 낱말로 찾아보세요 (예: "자전거" → "실내자전거").</p>' : '<p class="hint">찾을 운동을 입력하거나 분류를 눌러 보세요.</p>');
    };
    const drawSel = () => {
      if (!pick) { $('#sel').innerHTML = ''; return; }
      const w = val(root, 'w');
      const minEl = $('#min');
      const min = minEl ? num(minEl.value) : 30;
      const html = '<div class="card result" id="selCard"><div class="lbl2">' + esc(CATS[pick[2]]) + ' · 코드 ' + pick[0] + '</div><div class="j" style="font-size:20px">' + esc(pick[3]) + '</div><div class="hint">' + esc(pick[4]) + '</div>' +
        '<div class="big-num s">' + pick[1] + '<small> MET · ' + U.metLevel(pick[1]) + '</small></div>' +
        field('min', '운동 시간', '분', 'min="1" max="600" value="' + (isFinite(min) ? min : 30) + '"') + '<div id="kc"></div></div>';
      if (!$('#selCard') || $('#selCard').dataset.code !== pick[0]) { $('#sel').innerHTML = html; $('#selCard').dataset.code = pick[0]; }
      const m = num($('#min').value);
      if (!(w > 0 && m > 0)) { $('#kc').innerHTML = U.empty('체중과 시간을 넣어 주세요.'); return; }
      const perMin = pick[1] * 3.5 * w / 200, tot = perMin * m, net = (pick[1] - 1) * 3.5 * w / 200 * m;
      $('#kc').innerHTML = '<div class="big-num">' + r0(tot) + '<small> kcal</small></div>' +
        '<div class="calc-steps"><b>계산 과정</b><br>' + pick[1] + ' × 3.5 × ' + w + ' ÷ 200 = ' + r1(perMin) + ' kcal/분<br>' + r1(perMin) + ' × ' + m + '분 = <b>' + r0(tot) + ' kcal</b><br>순수 운동 소비량 (MET − 1): ' + r0(net) + ' kcal</div>' +
        '<p class="hint">MET×분 = ' + r0(pick[1] * m) + ' MET-분. WHO는 성인에게 주 150–300분 중강도(약 3–6 MET) 또는 75–150분 고강도 신체활동을 권장합니다.</p>' +
        '<button type="button" class="pill on" data-add="1">오늘 운동 기록에 추가</button>';
    };
    const drawToday = () => {
      if (!today.length) { $('#today').innerHTML = ''; return; }
      const sum = today.reduce((a, x) => a + x.kcal, 0), mm = today.reduce((a, x) => a + x.min, 0);
      $('#today').innerHTML = '<div class="card"><b>오늘 운동 기록</b><table class="tb">' + today.map((x, i) => '<tr><td>' + esc(x.name) + '</td><td>' + x.min + '분</td><td>' + r0(x.kcal) + ' kcal</td><td><button type="button" class="x" data-del="' + i + '" aria-label="삭제">×</button></td></tr>').join('') +
        '<tr class="sum"><td>합계</td><td>' + mm + '분</td><td>' + r0(sum) + ' kcal</td><td></td></tr></table></div>';
    };
    root.addEventListener('input', (e) => { if (e.target.id === 'q') draw(); else drawSel(); });
    root.addEventListener('click', (e) => {
      const c = e.target.closest('[data-cat]');
      if (c) { cat = +c.dataset.cat; root.querySelectorAll('[data-cat]').forEach((x) => x.classList.toggle('on', x === c)); draw(); return; }
      const it = e.target.closest('[data-code]');
      if (it && it.classList.contains('item')) { pick = EX.find((x) => x[0] === it.dataset.code); drawSel(); $('#sel').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (e.target.closest('[data-add]') && pick) {
        const w = val(root, 'w'), m = num($('#min').value);
        if (w > 0 && m > 0) { const t = window.Coach ? window.Coach.exType(pick) : 'aer'; today.push({ name: pick[3], code: pick[0], met: pick[1], t: t, min: m, kcal: pick[1] * 3.5 * w / 200 * m }); saveList('exlog', today); drawToday(); U.toast('추가했어요'); if (t !== 'life') PG().afterExercise(); }
        return;
      }
      const d = e.target.closest('[data-del]');
      if (d) { today.splice(+d.dataset.del, 1); saveList('exlog', today); drawToday(); }
    });
    draw(); drawToday();
  }

  // ---------- 6. 식이 칼로리 ----------
  function food(root) {
    if (!(window.FOODS && window.FOODS.length)) {
      root.innerHTML = U.empty('음식 자료를 불러오는 중이에요… (처음 한 번만 약 1.5 MB)');
      loadFoods().then(() => { if (root.isConnected) food(root); }, () => { root.innerHTML = U.empty('음식 자료를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); });
      return;
    }
    const FD = window.FOODS || [], FC = window.FOOD_CATS || [];
    const unit = (x) => (x[7] ? 'mL' : 'g');
    let pick = null, fcat = -1;
    let today = loadList('foodlog');
    root.innerHTML = '<div class="card"><label class="field"><span>음식 찾기</span><input id="q" type="search" placeholder="예: 김치찌개, ㄱㅊㅉㄱ, 돈까스, 아아" autocomplete="off"></label>' +
      '<div class="chips" id="fcats"><button type="button" class="chip2 on" data-fcat="-1">전체</button>' + FC.map((c, i) => '<button type="button" class="chip2" data-fcat="' + i + '">' + esc(c) + '</button>').join('') + '</div>' +
      '<div id="list" class="list"></div><p class="hint">식약처 음식 영양성분 자료 ' + FD.length.toLocaleString() + '가지(가정식·급식·외식·프랜차이즈 메뉴)를 검색할 수 있어요.</p></div>' +
      '<div id="sel"></div><div id="today"></div>' +
      '<div class="card formula"><b>공식</b><div class="eq">섭취 칼로리(kcal) = 100 g(mL)당 에너지 × 먹은 양 ÷ 100</div>' +
      '<p class="hint">탄수화물·단백질은 1 g당 약 4 kcal, 지방은 약 9 kcal입니다(Atwater 계수). 같은 음식이라도 조리법과 재료에 따라 실제 열량은 달라집니다.</p></div>' +
      refBox(['mfds']);
    const $ = (s) => root.querySelector(s);
    const draw = () => {
      const q = $('#q').value;
      let rows = q.trim() ? searchList(fcat >= 0 ? FD.filter((x) => x[1] === fcat) : FD, q, (x) => x[0] + ' ' + x[8] + ' ' + (FC[x[1]] || ''), 80)
        : (fcat >= 0 ? FD.filter((x) => x[1] === fcat).slice(0, 200) : []);
      $('#list').innerHTML = rows.length ? rows.map((x) => '<button type="button" class="item" data-fi="' + FD.indexOf(x) + '"><span>' + esc(x[0]) + '<small>' + esc((x[8] ? x[8] + ' · ' : '') + (FC[x[1]] || '')) + (x[3] ? ' · 1회 ' + x[3] + ' ' + unit(x) : '') + '</small></span><b>' + r0(x[2]) + ' kcal/100 ' + unit(x) + '</b></button>').join('')
        : (q.trim() ? '<p class="hint">검색 결과가 없어요. 낱말을 줄여 보세요 (예: "김치볶음밥" → "볶음밥").</p>' : '<p class="hint">음식 이름이나 가게 이름을 입력하거나 분류를 눌러 보세요.</p>');
    };
    const drawSel = () => {
      if (!pick) { $('#sel').innerHTML = ''; return; }
      if (!$('#selCard') || $('#selCard').dataset.fi !== String(FD.indexOf(pick))) {
        $('#sel').innerHTML = '<div class="card result" id="selCard"><div class="lbl2">' + esc(FC[pick[1]] || '') + '</div><div class="j" style="font-size:20px">' + esc(pick[0]) + '</div>' +
          field('g', '먹은 양', 'g', 'min="1" max="3000" value="' + (pick[3] || 100) + '"') + (pick[3] ? '<div class="hint">1인분 기준량: ' + pick[3] + ' g</div>' : '') + '<div id="kc"></div></div>';
        $('#selCard').dataset.fi = String(FD.indexOf(pick));
      }
      const g = num($('#g').value);
      if (!(g > 0)) { $('#kc').innerHTML = U.empty('먹은 양을 넣어 주세요.'); return; }
      const k = pick[2] * g / 100, f = (x) => (x == null ? '–' : r1(x * g / 100) + ' g');
      $('#kc').innerHTML = '<div class="big-num">' + r0(k) + '<small> kcal</small></div>' +
        '<div class="calc-steps"><b>계산 과정</b><br>' + r1(pick[2]) + ' kcal/100 ' + unit(pick) + ' × ' + g + ' ' + unit(pick) + ' ÷ 100 = <b>' + r0(k) + ' kcal</b></div>' +
        '<table class="tb"><tr><th>탄수화물</th><th>단백질</th><th>지방</th></tr><tr><td>' + f(pick[4]) + '</td><td>' + f(pick[5]) + '</td><td>' + f(pick[6]) + '</td></tr></table>' +
        '<button type="button" class="pill on" data-add="1">오늘 식단에 추가</button>';
    };
    const drawToday = () => {
      if (!today.length) { $('#today').innerHTML = ''; return; }
      const sum = today.reduce((a, x) => a + x.kcal, 0);
      $('#today').innerHTML = '<div class="card"><b>오늘 식단</b><table class="tb">' + today.map((x, i) => '<tr><td>' + esc(x.name) + '</td><td>' + x.g + ' ' + (x.u || 'g') + '</td><td>' + r0(x.kcal) + ' kcal</td><td><button type="button" class="x" data-del="' + i + '" aria-label="삭제">×</button></td></tr>').join('') +
        '<tr class="sum"><td>합계</td><td></td><td>' + r0(sum) + ' kcal</td><td></td></tr></table></div>';
    };
    root.addEventListener('input', (e) => { if (e.target.id === 'q') draw(); else drawSel(); });
    root.addEventListener('click', (e) => {
      const it = e.target.closest('[data-fi]');
      if (it && it.classList.contains('item')) { pick = FD[+it.dataset.fi]; drawSel(); $('#sel').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (e.target.closest('[data-add]') && pick) {
        const g = num($('#g').value);
        if (g > 0) { if (window.Coach) { const h = new Date().getHours(); window.Coach.addFoods(window.Coach.today(), [Object.assign(foodItem(pick), { amt: g, meal: pick[1] === 10 ? 'v' : h < 10 ? 'b' : h < 15 ? 'l' : h < 21 ? 'd' : 's' })]); today = loadList('foodlog'); }
          else { today.push({ name: pick[0], g: g, u: unit(pick), kcal: pick[2] * g / 100 }); saveList('foodlog', today); PG().award('food'); }
          drawToday(); U.toast('추가했어요'); }
        return;
      }
      const fc = e.target.closest('[data-fcat]');
      if (fc) { fcat = +fc.dataset.fcat; root.querySelectorAll('[data-fcat]').forEach((x) => x.classList.toggle('on', x === fc)); draw(); return; }
      const po = e.target.closest('[data-portion]');
      if (po && pick && pick[3]) { $('#g').value = Math.round(pick[3] * +po.dataset.portion); drawSel(); return; }
      const d = e.target.closest('[data-del]');
      if (d) { today.splice(+d.dataset.del, 1); saveList('foodlog', today); drawToday(); }
    });
    draw(); drawToday();
  }

  // ---------- 목록 ----------
  const CALCS = [
    { id: 'bmi', name: 'BMI', desc: '체질량지수와 비만도', icon: 'M4 20h16M7 20V9M12 20V4M17 20v-7', bg: '#FFF1C7', run: bmi },
    { id: 'hrmax', name: '최대·목표심박수', desc: 'Tanaka·220−나이 비교', icon: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', bg: '#FFE1DA', run: hrmax },
    { id: 'hrr', name: '여유심박수(HRR)', desc: 'Karvonen 방법 목표심박수', icon: 'M3 12h4l2-5 4 10 2-5h6', bg: '#FFE6F2', run: hrr },
    { id: 'orm', name: '1RM 추정', desc: 'Epley·Brzycki 공식', icon: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12', bg: '#E5E0FF', run: orm },
    { id: 'steps', name: '걸음 수 기록', desc: '건강 앱 걸음 수 · 하루 7천 보 목표', icon: 'M8 18c-2 0-3-2-3-5s1-6 3-6 3 3 3 6-1 5-3 5zM16 21c-2 0-3-2-3-4s1-5 3-5 3 3 3 5-1 4-3 4z', bg: '#FFF1C7', run: steps },
    { id: 'exercise', name: '운동 칼로리', desc: (window.EXERCISES || []).length + '가지 활동 · METs 검색', icon: 'M13 4a2 2 0 1 1-4 0a2 2 0 1 1 4 0M7 21l3-7 3 3v5M10 14l1-5 4 3 3-1M6 10l3-2', bg: '#D9F6EE', run: exercise },
    { id: 'food', name: '식이 칼로리', desc: '음식 1만 7천여 가지 검색 · 식단 합계', icon: 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8', bg: '#DCEBFF', run: food }
  ];

  window.Views = window.Views || {};
  window.Views.calc = {
    title: '계산기 공방',
    render: function (root, sub) {
      const c = CALCS.find((x) => x.id === sub);
      if (c) { U.subHeader(c.name, '#/calc'); const box = U.body(); c.run(box); PG().award('calc', c.id); return; }
      U.subHeader('계산기 공방', '#/home');
      const box = U.body();
      box.innerHTML = '<p class="hint" style="margin:0">값을 넣으면 결과가 바로 바뀌어요. 공식과 계산 과정, 근거 문헌을 함께 보여 줍니다.</p><div class="grid2">' +
        CALCS.map((x) => '<a class="tile" href="#/calc/' + x.id + '" style="background:' + x.bg + '"><div class="ic">' + U.icon(x.icon) + '</div><div class="n">' + esc(x.name) + '</div><div class="d">' + esc(x.desc) + '</div></a>').join('') + '</div>';
    }
  };
})();
