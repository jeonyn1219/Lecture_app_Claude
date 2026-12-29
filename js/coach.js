/* =========================================================
   건강 코칭 센터: 계산·판정 엔진 (화면 없음)
   - 하루 기록 → 에너지 균형 → 목표 → 해설 → 운동·영양 코칭 → 기간 리포트
   - 규칙(조건) 기반이라 유료 AI가 필요 없습니다.
   - Coach.context(날짜)가 모든 결과를 하나의 묶음으로 돌려주므로,
     나중에 생성형 AI를 붙일 때 window.CoachAI = { info, ask({ question, level, summary }) } 를 등록합니다 (js/ai-coach.js 머리말 참고).
   - 모든 기록은 이 기기(localStorage)에만 저장됩니다.
   ========================================================= */
(function () {
  const D = window.COACH_DATA;
  const PKEY = 'esa.coach.profile.v1', FAV = 'esa.coach.fav.v1';
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { if (window.UI) window.UI.toast('저장 공간이 부족해요'); return false; } };
  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toDate = (s) => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
  const today = () => key(new Date());
  const shift = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return key(d); };
  const weekOf = (s) => { const d = toDate(s); return Array.from({ length: 7 }, (_, i) => shift(s, i - ((d.getDay() + 6) % 7))); };
  const monthOf = (s) => { const d = toDate(s), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => s.slice(0, 8) + pad(i + 1)); };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const pos = (v) => { const n = parseFloat(v); return isFinite(n) && n > 0 ? n : null; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const r1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const NUT = ['kcal', 'c', 'p', 'f', 'sf', 'sg', 'fb', 'na'];
  const MEALS = [['b', '아침'], ['l', '점심'], ['d', '저녁'], ['s', '간식'], ['v', '음료']];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- 저장 ----------
  const profile = () => Object.assign({ goal: '', level: 's', exp: 'n', days: 3, place: 'home', rhr: '', vo2: '', care: false, sex: '', age: '', height: '', weight: '' }, read(PKEY, {}));
  const saveProfile = (p) => write(PKEY, p);
  const dayInfo = (d) => Object.assign({ done: false, watch: '', wmode: 'active', w: '', water: 0, feel: '', ms: {} }, read('esa.coach.day.' + d, {}));
  const saveDay = (d, v) => write('esa.coach.day.' + d, v);
  const arr = (k) => { const a = read(k, []); return Array.isArray(a) ? a : []; };
  const rawFoods = (d) => arr('esa.foodlog.' + d);
  const rawEx = (d) => arr('esa.exlog.' + d);
  const steps = (d) => { const n = parseInt(localStorage.getItem('esa.steps.' + d) || '', 10); return isFinite(n) && n >= 0 ? n : null; };
  const bodies = () => arr('esa.body.records.v1').filter((r) => r && r.date).sort((a, b) => a.date.localeCompare(b.date));

  // ---------- 식사 ----------
  // 저장 형식: { id, at, meal, name, co, db, amt, u, base, ratio, rsrc, per:{kcal,c,p,f,sf,sg,fb,na}, src, est, g, kcal }
  // 실제 섭취량 = per × amt × ratio ÷ base, 자료가 없는 영양성분은 null
  function eaten(x) {
    const o = {};
    if (!x.per) { // 예전 버전에서 저장한 기록 (칼로리만 있음)
      NUT.forEach((k) => { o[k] = null; }); o.kcal = +x.kcal || 0; o.g = +x.g || null; return o;
    }
    const m = x.amt * (x.ratio == null ? 1 : x.ratio) / (x.base || 100);
    NUT.forEach((k) => { o[k] = x.per[k] == null ? null : x.per[k] * m; });
    o.g = x.amt * (x.ratio == null ? 1 : x.ratio);
    return o;
  }
  function cleanFood(x) {
    const per = {}; NUT.forEach((k) => { const v = x.per && x.per[k]; per[k] = v == null || v === '' || !isFinite(+v) || +v < 0 ? null : +v; });
    const amt = pos(x.amt), ratio = x.ratio == null ? 1 : Math.max(0, Math.min(1, +x.ratio));
    if (!amt || per.kcal == null || !x.name) return null;
    const o = { id: x.id || uid(), at: x.at || Date.now(), meal: MEALS.some((m) => m[0] === x.meal) ? x.meal : 's', name: String(x.name).slice(0, 80), co: x.co || '', db: !!x.db, amt: amt, u: x.u || 'g', base: x.base || 100, ratio: ratio, rsrc: x.rsrc || 'user', per: per, src: x.src || 'manual', est: !!x.est };
    const e = eaten(o); o.g = Math.round(e.g * 10) / 10; o.kcal = e.kcal; // 계산기 공방의 '오늘 식단'과 함께 쓰는 값
    return o;
  }
  function addFoods(d, items) {
    const ok = items.map(cleanFood).filter(Boolean);
    if (!ok.length) return 0;
    write('esa.foodlog.' + d, rawFoods(d).concat(ok));
    if (d === today() && window.Progress) window.Progress.award('food');
    return ok.length;
  }
  const saveFoods = (d, list) => write('esa.foodlog.' + d, list);
  function intake(d) {
    const list = rawFoods(d).map((x, i) => Object.assign({ i: i, raw: x, meal: x.meal || 's', name: x.name, amt: x.amt || x.g, u: x.u || 'g', ratio: x.ratio == null ? 1 : x.ratio, legacy: !x.per }, { e: eaten(x) }));
    const t = {}, cover = {};
    const total = sum(list.map((x) => x.e.kcal || 0));
    NUT.forEach((k) => {
      t[k] = sum(list.map((x) => x.e[k] || 0));
      // 자료 확인율: 그 영양성분 값이 있는 음식이 전체 칼로리에서 차지하는 비율 (0 kcal 음식만 있으면 개수 기준)
      const has = list.filter((x) => x.e[k] != null);
      cover[k] = !list.length ? 0 : total > 0 ? sum(has.map((x) => x.e.kcal || 0)) / total : has.length / list.length;
    });
    // 탄단지 비율은 세 값이 모두 있는 음식만으로 계산
    const full = list.filter((x) => x.e.c != null && x.e.p != null && x.e.f != null);
    const mk = { c: sum(full.map((x) => x.e.c * 4)), p: sum(full.map((x) => x.e.p * 4)), f: sum(full.map((x) => x.e.f * 9)) };
    const mt = mk.c + mk.p + mk.f;
    const macroCover = total > 0 ? sum(full.map((x) => x.e.kcal)) / total : 0;
    return { list: list, t: t, cover: cover, pct: mt > 0 ? { c: mk.c / mt * 100, p: mk.p / mt * 100, f: mk.f / mt * 100 } : null, macroCover: macroCover };
  }

  // ---------- 운동 ----------
  const LIFE = [3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 19, 20];   // 운동이 아닌 생활 활동 분류
  let exIndex = null;
  function exType(x) {
    if (LIFE.indexOf(x[2]) >= 0) return 'life';
    const en = String(x[4]).toLowerCase();
    if (/stretch|yoga|pilates, |balance exercise|exercise ball, fitball exercise$/.test(en) && x[1] < 6) return 'flex';
    if (/resistance|weight training|weight lifting|kettle|calisthenics \(|calisthenics,|circuit training|curves|sit to stand|inertial/.test(en)) return 'str';
    if (x[1] < 1.6) return 'life';
    return 'aer';
  }
  function findEx(name) {
    if (!exIndex) { exIndex = {}; (window.EXERCISES || []).forEach((x) => { exIndex[x[3]] = x; }); }
    return exIndex[name];
  }
  const TYPE = { aer: '유산소', str: '근력', flex: '유연성·균형', life: '생활활동' };
  // 운동이 '더' 쓴 에너지(순소비): MET 기록은 (MET−1), 직접 입력한 총칼로리는 쉬는 몫(1 MET)을 뺌
  function exEntry(x, w) {
    const f = findEx(x.name), met = x.met || (f && f[1]) || null, min = +x.min || 0;
    const rest = 3.5 * w / 200 * min;
    let net, gross;
    if (x.man) { gross = x.net ? x.kcal + rest : x.kcal; net = x.net ? x.kcal : Math.max(0, x.kcal - rest); }
    else if (met) { gross = met * rest; net = Math.max(0, met - 1) * rest; }
    else { gross = +x.kcal || 0; net = Math.max(0, gross - rest); }
    const t = x.t || (f ? exType(f) : 'aer');
    const code = x.code || (f && f[0]) || '';
    const inten = x.inten || (met ? (met >= 6 ? 'v' : met >= 3 ? 'm' : 'l') : 'm');
    return { name: x.name, min: min, met: met, t: t, code: code, inten: inten, net: net, gross: gross, man: !!x.man, off: !!x.off, rpe: x.rpe || null, walk: /^17/.test(code), run: /^12/.test(code) };
  }
  function addExercise(d, x) {
    const l = rawEx(d); l.push(Object.assign({ id: uid(), at: Date.now() }, x)); write('esa.exlog.' + d, l);
    if (window.Progress && d === today()) { if (x.t !== 'life') window.Progress.afterExercise(); }
    if (window.Progress && x.t === 'str' && d === today()) { const wk = weekOf(d); if (wk.filter((q) => rawEx(q).some((y) => exEntry(y, 60).t === 'str')).length >= 2) window.Progress.award('str', wk[0]); }
  }
  const saveEx = (d, l) => write('esa.exlog.' + d, l);

  // ---------- 신체정보: 그 날짜에 맞는 값 고르기 ----------
  function person(d) {
    const p = profile(), bs = bodies();
    const past = bs.filter((r) => r.date <= d), b = past[past.length - 1] || null;
    const o = { sex: p.sex || (b && b.sex) || '', age: pos(p.age) || (b && b.age) || null, height: pos(p.height) || (b && b.height) || null, weight: null, wsrc: '', ffm: null, body: b };
    // 체중: 그날까지 기록 중 가장 최근 것 (날마다 적은 체중 > 체성분 측정 > 기본 정보)
    let wd = '', w = null;
    if (b && b.weight) { w = b.weight; wd = b.date; o.wsrc = b.date + ' 체성분 측정'; }
    for (let i = 0; i < 60; i++) { const q = shift(d, -i); if (wd && q < wd) break; const v = pos(dayInfo(q).w); if (v) { w = v; wd = q; o.wsrc = q + ' 체중 기록'; break; } }
    if (!w && pos(p.weight)) { w = pos(p.weight); o.wsrc = '내 정보에 적은 값'; }
    o.weight = w;
    const fresh = b && (toDate(d) - toDate(b.date)) / 864e5 <= 180;
    if (fresh && b.weight && (b.fat || b.pbf)) o.ffm = b.weight - (b.fat || b.weight * b.pbf / 100);
    o.freshBody = fresh ? b : null;
    o.missing = [['sex', '성별'], ['age', '나이'], ['height', '키'], ['weight', '체중']].filter((x) => !o[x[0]]).map((x) => x[1]);
    return o;
  }
  function bmr(o) {
    if (o.freshBody && o.freshBody.bmr) return { v: o.freshBody.bmr, how: '결과지 값', tag: '결과지', ref: null, eq: '체성분 결과지(' + o.freshBody.date + ')에 적힌 기초대사량 ' + fmt(o.freshBody.bmr) + ' kcal (기기가 제지방량으로 추정한 값)' };
    if (o.ffm) { const v = 500 + 22 * o.ffm; return { v: v, how: 'Cunningham 공식', tag: '추정', ref: 'cunningham', eq: '500 + 22 × 제지방량 ' + r1(o.ffm) + ' kg = ' + fmt(v) + ' kcal' }; }
    if (o.missing.length) return null;
    const s = o.sex === 'm' ? 5 : -161, v = 10 * o.weight + 6.25 * o.height - 5 * o.age + s;
    return { v: v, how: 'Mifflin-St Jeor 공식', tag: '추정', ref: 'mifflin', eq: '10 × ' + o.weight + ' + 6.25 × ' + o.height + ' − 5 × ' + o.age + (s > 0 ? ' + 5' : ' − 161') + ' = ' + fmt(v) + ' kcal' };
  }

  // ---------- 하루 에너지 계산 ----------
  const STEP_WALK = 100, STEP_RUN = 150; // 운동으로 기록한 걷기·달리기에서 뺄 분당 걸음 수
  function day(d) {
    const p = profile(), o = person(d), info = dayInfo(d), it = intake(d), st = steps(d);
    const lv = D.levels.find((x) => x.id === p.level) || D.levels[0];
    const ex = rawEx(d).map((x) => exEntry(x, o.weight || 60));
    const R = { date: d, p: p, o: o, info: info, it: it, steps: st, ex: ex, level: lv, foods: it.list.length };
    const real = ex.filter((x) => x.t !== 'life');
    R.min = sum(real.map((x) => x.min));
    R.aerMin = sum(real.filter((x) => x.t === 'aer').map((x) => x.min));
    R.aerEq = sum(real.filter((x) => x.t === 'aer' && x.inten !== 'l').map((x) => x.min * (x.inten === 'v' ? 2 : 1)));
    R.strMin = sum(real.filter((x) => x.t === 'str').map((x) => x.min));
    R.flexMin = sum(real.filter((x) => x.t === 'flex').map((x) => x.min));
    R.vig = sum(real.filter((x) => x.inten === 'v').map((x) => x.min));
    R.logged = !!(it.list.length || ex.length || st != null || pos(info.w) || info.done);
    const B = o.weight ? bmr(o) : null;
    if (!B) { R.ok = false; return R; }
    R.ok = true; R.bmr = B;
    const S = []; // 계산 과정
    S.push(['기초대사량 (BMR)', B.eq, B.ref]);
    let eat = sum(real.map((x) => x.net));
    const w = o.weight, watch = pos(info.watch);
    let neat;
    if (watch) {
      const act = info.wmode === 'total' ? Math.max(0, watch - B.v) : watch;
      const off = sum(real.filter((x) => x.off).map((x) => x.net)), on = eat - off;
      const eatOn = Math.min(on, act); // 시계 값이 운동 기록보다 작으면 시계 값까지만 인정
      eat = eatOn + off; neat = act - eatOn; R.mode = 'watch';
      S.push(['스마트워치 활동 칼로리', (info.wmode === 'total' ? '시계 총칼로리 ' + fmt(watch) + ' − 기초대사량 ' + fmt(B.v) + ' = ' : '시계 활동 칼로리 = ') + fmt(act) + ' kcal. 걸음과 시계를 차고 한 운동이 이미 들어 있어 따로 더하지 않아요.', 'watch']);
      S.push(['운동 (EAT)', '시계를 차고 한 운동 ' + fmt(eatOn) + (off ? ' + 시계 없이 한 운동 ' + fmt(off) : '') + ' = ' + fmt(eat) + ' kcal', 'compendium']);
      S.push(['일상 활동 (NEAT)', '시계 활동 칼로리 ' + fmt(act) + ' − 그중 운동 ' + fmt(eatOn) + ' = ' + fmt(neat) + ' kcal', 'levine']);
    } else {
      S.push(['운동 (EAT)', real.length ? '(MET − 1) × 3.5 × ' + w + ' kg ÷ 200 × 시간(분)의 합 = ' + fmt(eat) + ' kcal. 쉬는 몫(1 MET)은 기초대사량에 이미 있어 뺐어요.' : '기록한 운동이 없어요. 0 kcal', 'compendium']);
      if (st != null) {
        const exSteps = sum(real.filter((x) => x.walk || x.run).map((x) => x.min * (x.run ? STEP_RUN : STEP_WALK)));
        const free = Math.max(0, st - exSteps), h = o.height || 165, km = free * h * 0.414 / 100000, sk = 0.5 * w * km;
        const base = lv.rest * B.v; neat = base + sk; R.mode = 'steps';
        S.push(['일상 활동 (NEAT)', '걷기 외 움직임: 기초대사량 × ' + lv.rest + ' = ' + fmt(base) + ' kcal\n걷기: ' + fmt(st) + '보' + (exSteps ? ' − 운동으로 기록한 걷기·달리기 약 ' + fmt(exSteps) + '보 = ' + fmt(free) + '보' : '') + ' → 약 ' + r1(km) + ' km (보폭 = 키 × 0.414)\n0.5 kcal × ' + w + ' kg × ' + r1(km) + ' km = ' + fmt(sk) + ' kcal\n합계 ' + fmt(neat) + ' kcal', 'acsm']);
      } else {
        neat = Math.max(0, B.v * lv.pal * 0.9 - B.v); R.mode = 'level';
        S.push(['일상 활동 (NEAT)', '활동 수준 「' + lv.name + '」 계수 ' + lv.pal + ' 사용: 기초대사량 × ' + lv.pal + ' × 0.9(식이성 열발생 제외) − 기초대사량 = ' + fmt(neat) + ' kcal\n걸음 수를 적으면 더 정확해져요.', 'fao']);
      }
    }
    const base = B.v + neat + eat;
    // 식사 기록이 끝난 날은 실제 섭취량의 10%, 아니면 총소비량의 10%로 추정
    const tef = info.done && it.list.length ? it.t.kcal * 0.1 : base / 9;
    S.push(['식이성 열발생 (TEF)', info.done && it.list.length ? '오늘 섭취량 ' + fmt(it.t.kcal) + ' × 10% = ' + fmt(tef) + ' kcal' : '식사 기록이 끝나기 전이라 총소비량의 10%로 추정 = ' + fmt(tef) + ' kcal', 'wester']);
    R.eat = eat; R.neat = neat; R.tef = tef; R.tdee = base + tef;
    S.push(['하루 총에너지 소비량 (TDEE)', fmt(B.v) + ' + ' + fmt(neat) + ' + ' + fmt(eat) + ' + ' + fmt(tef) + ' = ' + fmt(R.tdee) + ' kcal', null]);
    R.stepsText = S;
    R.pal = R.tdee / B.v;
    R.bal = it.list.length ? it.t.kcal - R.tdee : null;
    R.complete = !!(info.done && it.list.length);
    R.life = ex.filter((x) => x.t === 'life');
    if (o.ffm && R.complete) R.ea = (it.t.kcal - eat) / o.ffm;
    return R;
  }

  // ---------- 기간 요약 ----------
  function period(days) {
    const t = today(), ds = days.filter((d) => d <= t).map(day), comp = ds.filter((x) => x.ok && x.complete);
    const avg = (a) => (a.length ? sum(a) / a.length : null);
    const nut = {}; NUT.forEach((k) => { const a = comp.filter((x) => x.it.cover[k] >= 0.7); nut[k] = a.length ? avg(a.map((x) => x.it.t[k])) : null; });
    const pc = comp.filter((x) => x.it.pct && x.it.macroCover >= 0.7), st = ds.filter((x) => x.steps != null);
    return {
      days: days, ds: ds, comp: comp, n: ds.length, logged: ds.filter((x) => x.logged).length,
      intake: avg(comp.map((x) => x.it.t.kcal)), tdee: avg(comp.map((x) => x.tdee)), bal: avg(comp.map((x) => x.bal)), cum: comp.length ? sum(comp.map((x) => x.bal)) : null,
      min: sum(ds.map((x) => x.min)), aer: sum(ds.map((x) => x.aerMin)), aerEq: sum(ds.map((x) => x.aerEq)), strMin: sum(ds.map((x) => x.strMin)), flex: sum(ds.map((x) => x.flexMin)),
      exDays: ds.filter((x) => x.min > 0).length, strDays: ds.filter((x) => x.strMin > 0).length, vig: sum(ds.map((x) => x.vig)),
      steps: avg(st.map((x) => x.steps)), nut: nut, pct: pc.length ? { c: avg(pc.map((x) => x.it.pct.c)), p: avg(pc.map((x) => x.it.pct.p)), f: avg(pc.map((x) => x.it.pct.f)) } : null
    };
  }

  // ---------- 목표량 ----------
  function targets(d) {
    const p = profile(), o = person(d), B = o.weight ? bmr(o) : null, g = D.goals.find((x) => x.id === p.goal);
    if (!B || !g) return null;
    const lv = D.levels.find((x) => x.id === p.level) || D.levels[0];
    const T = { goal: g, notes: [], refs: [] };
    // 기준 소비량: 활동 수준 + 최근 7일(오늘 제외) 평균 운동량
    const prev = Array.from({ length: 7 }, (_, i) => day(shift(d, -1 - i))).filter((x) => x.logged);
    const eat = prev.length >= 3 ? sum(prev.map((x) => x.eat || 0)) / prev.length : 0;
    T.ref = B.v * lv.pal + eat / 0.9; T.exAvg = eat;
    const bmi = o.height ? o.weight / Math.pow(o.height / 100, 2) : null;
    let e = g.e, prot = g.prot;
    T.safe = '';
    if (p.care) { e = 1; prot = Math.min(prot, 1.0); T.safe = 'care'; T.notes.push('전문가 관리가 필요한 상태로 표시되어 있어 감량·증량 없이 유지 수준으로만 안내해요. 구체적인 식사와 운동은 담당 의료진과 상의하세요.'); }
    else if (e < 1 && bmi && bmi < 18.5) { e = 1; T.safe = 'thin'; T.notes.push('현재 BMI가 18.5 미만이라 감량 목표 대신 유지 수준으로 안내해요.'); }
    else if (e < 1 && o.age && o.age < 19) { e = 1; T.safe = 'young'; T.notes.push('19세 미만은 성장기라 열량을 줄이는 대신 활동과 식사의 질에 집중하도록 안내해요.'); }
    let kc = T.ref * e;
    kc = Math.max(kc, T.ref - D.MAX_DEFICIT); kc = Math.min(kc, T.ref + D.MAX_SURPLUS);
    if (kc < B.v) { kc = B.v; T.notes.push('권장 섭취량이 기초대사량보다 낮아지지 않도록 맞췄어요.'); }
    T.kcal = Math.round(kc / 10) * 10; T.diff = T.kcal - T.ref;
    // 단백질: 목표별 g/kg (BMI 25 이상은 BMI 25에 해당하는 체중까지만), 총에너지의 10–20% 안에서 2025 섭취기준 권장량은 지킴
    const wref = bmi && bmi > 25 ? 25 * Math.pow(o.height / 100, 2) : o.weight;
    const K = (D.kdri[o.sex === 'm' ? 'm' : 'f']).find((x) => (o.age || 20) <= x[0]);
    const cap = T.kcal * 0.2 / 4;
    T.p = Math.round(Math.max(Math.min(prot * wref, cap), Math.min(K[1], cap), T.kcal * 0.1 / 4));
    T.pkg = T.p / o.weight; T.pPct = T.p * 4 / T.kcal * 100; T.wref = wref; T.pGoal = prot; T.rni = K[1];
    T.fPct = 25; T.f = Math.round(T.kcal * 0.25 / 9);
    T.cPct = 100 - T.pPct - 25; T.c = Math.round(T.kcal * T.cPct / 100 / 4);
    T.fb = K[2]; T.na = K[3]; T.water = K[4]; T.sfPct = K[5]; T.sf = Math.round(T.kcal * K[5] / 100 / 9); T.sg = Math.round(T.kcal * D.amdr.sg / 100 / 4);
    T.bmi = bmi; T.bmr = B.v;
    // 운동 목표
    T.aerGoal = p.care ? 150 : g.aer; T.strGoal = p.care ? 2 : g.str;
    const lw = period(weekOf(shift(d, -7)));
    T.last = lw;
    const a = lw.aerEq;
    // 점진적 증가: 지난주 실천량에서 약 10%(최소 20분)씩, 처음이면 60분(경험자 90분)부터
    T.aer = lw.logged < 3 ? (p.exp === 'n' ? 60 : Math.min(T.aerGoal, 90)) : a >= T.aerGoal ? T.aerGoal : Math.min(T.aerGoal, Math.max(60, Math.ceil((a + Math.max(20, a * 0.1)) / 5) * 5));
    T.str = p.exp === 'n' && lw.strDays === 0 ? Math.min(2, T.strGoal) : T.strGoal;
    T.why = lw.logged < 3 ? '지난주 기록이 적어 부담 없는 양에서 시작해요.' : a >= T.aerGoal ? '지난주에 목표량을 채워서 같은 양을 유지해요.' : '지난주 중강도 환산 ' + Math.round(a) + '분에서 조금만 늘렸어요.';
    return T;
  }

  // ---------- 심박수 ----------
  function hr(d) {
    const p = profile(), o = person(d);
    if (!o.age) return null;
    const mx = 208 - 0.7 * o.age, rest = pos(p.rhr);
    const z = (a, b, c, e) => rest ? [Math.round((mx - rest) * a + rest), Math.round((mx - rest) * b + rest)] : [Math.round(mx * c), Math.round(mx * e)];
    const vo2 = pos(p.vo2);
    return { max: mx, rest: rest, mod: z(0.40, 0.59, 0.64, 0.76), vig: z(0.60, 0.89, 0.77, 0.95), how: rest ? '여유심박수(HRR) 40–59% / 60–89%' : '최대심박수 64–76% / 77–95%', mets: vo2 ? [((vo2 - 3.5) * 0.4 + 3.5) / 3.5, ((vo2 - 3.5) * 0.59 + 3.5) / 3.5] : null };
  }

  // ---------- 운동 코치 ----------
  function fitness(d) {
    const T = targets(d); if (!T) return null;
    const p = profile(), wk = weekOf(d), W = period(wk), H = hr(d), D0 = day(d), y = day(shift(d, -1));
    const F = { T: T, W: W, H: H };
    let streak = 0; for (let i = 1; i <= 14; i++) { if (day(shift(d, -i)).min >= 20) streak++; else break; }
    F.streak = streak;
    const leftA = Math.max(0, T.aer - W.aerEq), leftS = Math.max(0, T.str - W.strDays);
    F.leftA = leftA; F.leftS = leftS;
    const rx = p.exp === 'n' ? { sets: 2, reps: '8–12회', load: '1RM의 60–70% (2–3회 더 할 수 있을 때 멈추기)', rest: '2–3분' } : p.exp === 'm' ? { sets: 3, reps: '8–12회', load: '1RM의 67–80%', rest: '2–3분' } : { sets: 3, reps: '6–10회', load: '1RM의 75–85%', rest: '2–3분' };
    if (p.care) { rx.sets = 1; rx.reps = '10–15회'; rx.load = '아주 가볍게, 숨을 참지 않기'; }
    F.rx = rx; F.moves = D.moves[p.place === 'gym' ? 'gym' : 'home'];
    const sm = p.exp === 'n' ? 30 : 45;
    const aerMin = Math.max(15, Math.min(60, Math.round(Math.max(leftA, 20) / Math.max(1, Math.min(4, p.days - leftS)) / 5) * 5));
    const aerText = p.place === 'gym' ? '트레드밀 빠르게 걷기 또는 실내 자전거' : '빠르게 걷기 또는 자전거';
    const mk = {
      rest: { t: '회복하는 날', ic: '🌙', m: '가벼운 산책이나 스트레칭 10–20분', rpe: 'RPE 9–10 (아주 가볍게)' },
      str: { t: '전신 근력운동', ic: '🏋️', m: F.moves.slice(0, p.exp === 'n' ? 5 : 6).map((x) => x[0]).join(' · '), sub: rx.sets + '세트 × ' + rx.reps + ', 세트 사이 ' + rx.rest + ' 휴식, 약 ' + sm + '분', rpe: p.care ? 'RPE 9–11 (가볍게)' : 'RPE 13–15 (약간 힘들다~힘들다)' },
      aer: { t: aerText + ' ' + aerMin + '분', ic: '🏃', m: p.care ? '편하게 대화할 수 있는 정도(가볍게)' : '숨은 차지만 대화는 되는 정도(중강도)', sub: H && !p.care ? '목표심박수 ' + H.mod[0] + '–' + H.mod[1] + '회/분' : '', rpe: p.care ? 'RPE 9–11 (가볍게)' : 'RPE 12–13 (약간 힘들다)' },
      flex: { t: '유연성·균형운동 10–15분', ic: '🧘', m: '큰 근육마다 10–30초씩 2–4회 스트레칭, 한 발 서기', rpe: 'RPE 9–11 (가볍게)' }
    };
    let k, why;
    if (D0.info.feel === 'bad') { k = 'rest'; why = '오늘 피곤하다고 표시해서 회복을 권해요. 쉬는 것도 훈련의 일부예요.'; }
    else if (D0.min >= 90) { k = 'rest'; why = '오늘 이미 ' + D0.min + '분 운동했어요. 남은 시간은 쉬면서 회복하세요.'; }
    else if (D0.min >= 20) { k = 'flex'; why = '오늘 운동을 이미 했어요. 스트레칭으로 마무리하면 좋아요.'; }
    else if (streak >= 6) { k = 'rest'; why = streak + '일 연속으로 운동했어요. 하루는 쉬어 가세요.'; }
    else if (leftS > 0 && !y.strMin) { k = 'str'; why = '이번 주 근력운동이 ' + W.strDays + '일이에요. 목표는 ' + T.str + '일이에요.'; }
    else if (leftA > 0) { k = 'aer'; why = (y.strMin && leftS > 0 ? '어제 근력운동을 해서 근육이 쉴 시간이 필요해요. 오늘은 유산소가 좋아요. ' : '') + '이번 주 유산소 목표까지 중강도 기준 ' + Math.round(leftA) + '분 남았어요.'; }
    else { k = 'flex'; why = '이번 주 목표를 모두 채웠어요. 가볍게 몸을 풀어 주세요.'; }
    F.today = Object.assign({ k: k, why: why }, mk[k]);
    // 주간 프로그램: 근력운동은 하루 이상 띄움
    const n = Math.max(2, Math.min(6, +p.days || 3)), S = Math.min(T.str, n), pat = { 1: [1], 2: [1, 4], 3: [0, 2, 4] }[S], free = [0, 2, 4, 5, 1, 3, 6].filter((i) => pat.indexOf(i) < 0);
    const A = n - S, aDays = free.sort((a, b) => [2, 5, 0, 3, 6, 1, 4].indexOf(a) - [2, 5, 0, 3, 6, 1, 4].indexOf(b)).slice(0, A);
    const cap = p.exp === 'n' ? 45 : 60, per = A ? Math.min(cap, Math.max(15, Math.round(T.aer / (A + S * 0.35) / 5) * 5)) : 0, left = Math.max(0, T.aer - per * A), add = S ? Math.min(30, Math.round(left / S / 5) * 5) : 0;
    F.plan = wk.map((q, i) => {
      const r = W.ds.find((x) => x.date === q), o = { date: q, dow: '월화수목금토일'[i], done: r && r.min > 0 ? r.min : 0, s: pat.indexOf(i) >= 0, a: aDays.indexOf(i) >= 0 ? per : 0 };
      if (o.s) { o.text = '전신 근력 ' + rx.sets + '세트 × ' + rx.reps; if (add >= 10) { o.text += ' + 유산소 ' + add + '분'; o.a = add; } } else if (o.a) o.text = '중강도 유산소 ' + o.a + '분'; else o.text = '쉬는 날 · 생활 속 걷기';
      return o;
    });
    F.planMin = sum(F.plan.map((x) => x.a));
    F.fitt = [
      ['F 빈도', '유산소 주 ' + Math.max(A, 0) + '일' + (add >= 10 ? '(+근력운동 날 ' + add + '분)' : '') + ', 근력 주 ' + S + '일'],
      ['I 강도', (p.care ? '유산소 가볍게 RPE 9–11' : '유산소 중강도 RPE 12–13') + (H && !p.care ? ', ' + H.mod[0] + '–' + H.mod[1] + '회/분' : '') + (H && H.mets && !p.care ? ', 약 ' + r1(H.mets[0]) + '–' + r1(H.mets[1]) + ' METs' : '') + '\n근력 ' + rx.load],
      ['T 시간', '유산소 1회 ' + (per || add) + '분, 근력 1회 약 ' + sm + '분'],
      ['T 형태', aerText + ' / 큰 근육을 쓰는 전신 근력운동 / 주 2–3일 스트레칭'],
      ['V 운동량', '유산소 이번 주 중강도 환산 ' + T.aer + '분 (최종 목표 ' + T.aerGoal + '분), 근력은 동작마다 ' + rx.sets + '세트' + (p.goal === 'mus' || p.goal === 'recomp' ? ', 익숙해지면 근육군마다 주 10세트까지' : '')],
      ['P 점진', '유산소는 한 주에 약 10%(또는 20분)씩, 근력은 정한 횟수를 두 번 연속 여유 있게 해내면 무게를 2–10% 올리기. 한 번에 한 가지만 바꿔요.']
    ];
    // 피드백
    F.fb = [];
    const lw = T.last, W2 = lw.logged >= 3;
    if (W2) {
      const rate = Math.min(100, Math.round((Math.min(1, lw.aerEq / T.aerGoal) + Math.min(1, lw.strDays / T.strGoal)) / 2 * 100));
      F.fb.push(['다음 계획 조정', rate >= 100 ? '지난주 목표를 다 채웠어요. 같은 양을 유지하면서 강도나 동작을 한 가지만 바꿔 보세요.' : rate >= 50 ? '지난주 목표 달성률은 ' + rate + '%예요. 이번 주는 조금만 늘렸어요.' : '지난주 목표 달성률은 ' + rate + '%예요. 시간을 줄여서라도 정한 요일에 하는 것을 먼저 해 보세요.']);
    }
    if (W2 && lw.min > 0 && W.min > lw.min * 1.5 && W.min - lw.min > 90) F.fb.push(['⚠️ 갑자기 늘었어요', '이번 주 운동시간(' + W.min + '분)이 지난주(' + lw.min + '분)보다 크게 늘었어요. 통증이나 심한 피로가 있으면 줄이세요.']);
    if (D0.min >= 180 || streak >= 10) F.fb.push(['⚠️ 쉬는 날이 필요해요', D0.min >= 180 ? '오늘 운동시간이 ' + D0.min + '분이에요. 충분히 먹고, 자고, 내일은 가볍게 보내세요.' : streak + '일 연속 운동했어요. 일주일에 하루 이상은 쉬는 날로 두세요.']);
    if (W.strDays === 0 && W.aerEq > 0) F.fb.push(['근력운동이 비었어요', '이번 주는 유산소운동만 기록되어 있어요. 회복 상태를 보고 전신 근력운동을 하루 넣어 보세요.']);
    if (W.strDays > 0 && W.aerEq === 0) F.fb.push(['유산소운동이 비었어요', '이번 주는 근력운동만 기록되어 있어요. 빠르게 걷기 20분부터 더해 보세요.']);
    if (W.exDays === 0) F.fb.push(['아직 기록이 없어요', '이번 주 운동 기록이 없어요. 10분 걷기처럼 작은 것부터 시작해도 도움이 돼요.']);
    F.move = [D0.steps != null && D0.steps < 7000 ? '오늘 ' + fmt(D0.steps) + '보예요. 점심 식사 후 10분 걸으면 약 1,000보가 더해져요.' : '점심 식사 후 10분 걷기', '3층까지는 계단으로 오르기', '강의와 강의 사이에 일어나 1–2분 움직이기', '한 정거장 먼저 내려 걷기'];
    F.recover = ['같은 근육의 근력운동은 하루 이상 띄우기', '일주일에 하루 이상은 강한 운동을 쉬기', '성인은 하루 7시간 이상 자기', '통증·어지러움·가슴 답답함이 있으면 바로 멈추고 진료받기'];
    return F;
  }

  // ---------- 영양 코치 ----------
  const NAME = { c: '탄수화물', p: '단백질', f: '지방', fb: '식이섬유', na: '나트륨', sf: '포화지방', sg: '당류' };
  function nutrition(d) {
    const T = targets(d); if (!T) return null;
    const R = day(d), p = profile(), it = R.it, N = { T: T, R: R, rows: [], low: [], high: [] };
    const row = (k, target, kind, unit) => {
      const v = it.t[k], cov = it.cover[k];
      const o = { k: k, name: NAME[k], v: v, target: target, kind: kind, unit: unit || 'g', cover: cov, pct: target ? v / target * 100 : 0, st: '' };
      if (!it.list.length) o.st = 'none'; else if (cov < 0.7) o.st = 'nodata';
      else if (kind === 'min') o.st = v >= target * 0.9 ? 'ok' : 'low';
      else if (kind === 'max') o.st = v <= target ? 'ok' : 'high';
      else o.st = v < target * 0.8 ? 'low' : v > target * 1.2 ? 'high' : 'ok';
      // 일부 자료만 있어도 이미 상한을 넘었으면 '많음'은 확실함
      if (kind === 'max' && it.list.length && v > target) o.st = 'high';
      if (kind === 'min' && it.list.length && v >= target) o.st = 'ok';
      N.rows.push(o); return o;
    };
    row('c', T.c, 'mid'); row('p', T.p, 'min'); row('f', T.f, 'mid'); row('fb', T.fb, 'min'); row('sg', T.sg, 'max'); row('sf', T.sf, 'max'); row('na', T.na, 'max', 'mg');
    N.low = N.rows.filter((x) => x.st === 'low'); N.high = N.rows.filter((x) => x.st === 'high');
    N.leftK = T.kcal - it.t.kcal; N.leftP = Math.max(0, T.p - it.t.p);
    // 다음 끼니
    const now = new Date().getHours(), have = (m) => it.list.some((x) => x.meal === m);
    const order = ['b', 'l', 'd'], cur = d === today() ? (now < 10 ? 'b' : now < 15 ? 'l' : 'd') : 'd';
    N.next = R.info.done ? null : order.slice(order.indexOf(cur)).find((m) => !have(m)) || null;
    const F = window.COACH_FOODS || [], naHigh = N.high.some((x) => x.k === 'na');
    const by = (role, need) => F.filter((x) => x.role === role && (!naHigh || x.na == null || x.na < 500)).map((x) => [need(x), x]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    // 끼니에서 채울 양: 남은 에너지와 단백질을 남은 끼니 수로 나눔
    const mealsLeft = N.next ? order.slice(order.indexOf(N.next)).filter((m) => !have(m)).length : 1;
    N.mealK = Math.max(0, N.leftK / mealsLeft); N.mealP = N.leftP / mealsLeft;
    const seed = toDate(d).getDate();
    const score = (x) => (x.p == null ? 0 : -Math.abs(x.p - Math.max(20, N.mealP)) / 10) - Math.abs(x.kcal - Math.min(800, Math.max(350, N.mealK))) / 200 - (x.na || 0) / (naHigh ? 500 : 1500) + (x.fb || 0) / 15;
    const rot = (a, n) => { const t = a.slice(0, n * 2); return t.length ? Array.from({ length: Math.min(n, t.length) }, (_, i) => t[(seed + i) % t.length]) : []; };
    N.menu = N.next ? rot(by('m', score), 3) : [];
    N.pFoods = rot(by('p', (x) => x.p / x.kcal), 3); N.fFoods = rot(by('f', (x) => x.fb), 3);
    N.where = [['c', '학식', '밥은 그대로, 단백질 반찬과 나물을 먼저 담고 국물은 남겨요.'], ['v', '편의점', '삼각김밥만 먹기보다 삶은 달걀, 두부, 닭가슴살, 무가당 두유 중 하나를 더해요. 포장의 영양성분표를 확인하세요.'], ['o', '외식', '튀김보다 구이·찜, 소스는 따로, 국물은 적게 먹어요.']].map((w) => ({ name: w[1], tip: w[2], foods: F.filter((x) => x.at.indexOf(w[0]) >= 0 && x.role !== 'f').sort((a, b) => score(b) - score(a)).slice(0, 3) }));
    const w = R.o.weight;
    const g = (a) => Math.round(a * w / 5) * 5;
    N.around = [
      ['운동 1–4시간 전', '60분 넘게 운동하는 날은 탄수화물 ' + g(1) + '–' + g(2) + ' g 정도를 미리 먹어요. 가까울수록 적게, 소화가 잘 되는 것으로(바나나, 주먹밥, 식빵).'],
      ['운동 중', '1시간 이내면 물이면 충분해요. 목마르지 않게 조금씩 마셔요.'],
      ['운동 후', '2시간 안에 단백질 약 ' + Math.round(0.25 * w) + '–' + Math.round(0.3 * w) + ' g과 탄수화물이 든 식사를 해요. 특별한 보충제가 꼭 필요하지는 않아요.']
    ];
    N.water = { base: T.water, pre: [Math.round(5 * w / 10) * 10, Math.round(10 * w / 10) * 10] };
    return N;
  }

  // ---------- 체중·체성분 흐름 ----------
  function trend(d) {
    const bs = bodies().filter((r) => r.date <= d), out = { has: false };
    if (bs.length >= 2) {
      const b = bs[bs.length - 1], cand = bs.filter((r) => (toDate(b.date) - toDate(r.date)) / 864e5 >= 14), a = cand[cand.length - 1];
      if (a) { out.has = true; out.a = a; out.b = b; out.gap = Math.round((toDate(b.date) - toDate(a.date)) / 864e5); ['weight', 'smm', 'fat', 'pbf'].forEach((k) => { out[k] = a[k] != null && b[k] != null ? b[k] - a[k] : null; }); }
      else out.short = true;
    }
    // 날마다 적은 체중: 최근 7일 평균과 그 전 7일 평균
    const avg = (from) => { const v = []; for (let i = from; i < from + 7; i++) { const x = pos(dayInfo(shift(d, -i)).w); if (x) v.push(x); } return v.length >= 2 ? sum(v) / v.length : null; };
    const n = avg(0), o = avg(7); if (n && o) out.wk = { now: n, prev: o, diff: n - o };
    return out;
  }

  // ---------- 맞춤 해설 ----------
  function explain(d) {
    const R = day(d), T = targets(d), X = { now: [], good: [], fix: [], why: [], todo: [], warn: [], need: [], refs: [] };
    if (!R.ok) { X.need.push(R.o.missing.length ? '내 정보에 ' + R.o.missing.join('·') + '을(를) 적어 주세요.' : '체중을 적어 주세요.'); return X; }
    if (!T) { X.need.push('건강관리 목표를 골라 주세요.'); return X; }
    const N = nutrition(d), F = fitness(d), W = F.W, g = T.goal, it = R.it, ref = (...a) => a.forEach((k) => { if (X.refs.indexOf(k) < 0) X.refs.push(k); });
    const hasFood = it.list.length > 0, done = R.complete, goalDown = T.kcal < T.ref - 20, goalUp = T.kcal > T.ref + 20;
    if (!hasFood) X.need.push('식사를 기록하면 에너지 균형과 영양 해설이 나와요.');
    else if (!done) X.need.push('아직 식사 기록 중이에요. 다 적은 뒤 「오늘 식사 기록 끝」을 눌러야 에너지 균형을 판정해요.');
    if (R.mode === 'level') X.need.push('걸음 수나 스마트워치 활동 칼로리를 적으면 소비량이 더 정확해져요.');
    // 1) 현재 상태
    if (done) {
      const b = R.bal, tol = Math.max(150, R.tdee * 0.07);
      R.balState = Math.abs(b) <= tol ? 'even' : b < 0 ? 'minus' : 'plus';
      X.now.push('섭취 ' + fmt(it.t.kcal) + ' kcal, 소비 약 ' + fmt(R.tdee) + ' kcal로 ' + (R.balState === 'even' ? '거의 균형을 이루었어요.' : b < 0 ? '섭취한 에너지보다 약 ' + fmt(-b) + ' kcal를 더 소비했어요.' : '소비한 에너지보다 약 ' + fmt(b) + ' kcal를 더 섭취했어요.'));
      X.now.push('섭취량은 기초대사량의 ' + r1(it.t.kcal / R.bmr.v) + '배예요.');
    } else if (hasFood) X.now.push('지금까지 ' + fmt(it.t.kcal) + ' kcal를 기록했어요. 오늘 소비량은 약 ' + fmt(R.tdee) + ' kcal로 추정돼요.');
    else X.now.push('오늘 소비량은 약 ' + fmt(R.tdee) + ' kcal로 추정돼요.');
    X.now.push('하루 활동계수(PAL)는 ' + R.pal.toFixed(2) + '로 ' + (R.pal < 1.4 ? '매우 적게 움직인 날' : R.pal < 1.7 ? '좌식·가벼운 활동 수준' : R.pal < 2 ? '활동적인 수준' : '매우 활동적인 수준') + '이에요.');
    X.now.push('이번 주 운동은 ' + W.exDays + '일, ' + W.min + '분(유산소 중강도 환산 ' + Math.round(W.aerEq) + '분, 근력 ' + W.strDays + '일)이에요.');
    if (it.pct && it.macroCover >= 0.7) {
      const q = it.pct; X.now.push('탄수화물 : 단백질 : 지방 비율은 ' + Math.round(q.c) + ' : ' + Math.round(q.p) + ' : ' + Math.round(q.f) + '이에요. (적정 50–65 : 10–20 : 15–30)');
    } else if (hasFood) X.now.push('탄수화물·지방 자료가 없는 음식이 많아 비율은 판정하지 않았어요.');
    const tr = trend(d);
    if (tr.has) {
      const s = (v, u) => (v > 0 ? '+' : '') + r1(v) + u, a = [];
      if (tr.weight != null) a.push('체중 ' + s(tr.weight, ' kg')); if (tr.smm != null) a.push('골격근량 ' + s(tr.smm, ' kg')); if (tr.fat != null) a.push('체지방량 ' + s(tr.fat, ' kg'));
      if (a.length) X.now.push(tr.a.date + '부터 ' + tr.gap + '일 동안 ' + a.join(', ') + ' 변했어요.');
    }
    if (tr.wk) X.now.push('최근 7일 평균 체중은 ' + r1(tr.wk.now) + ' kg으로 그 전 7일보다 ' + (tr.wk.diff > 0 ? '+' : '') + r1(tr.wk.diff) + ' kg이에요.');
    ref('fao', 'kdri');

    // 2) 잘한 점 (행동 중심, 적게 먹은 것은 칭찬하지 않음)
    const meals3 = ['b', 'l', 'd'].filter((m) => it.list.some((x) => x.meal === m)).length;
    if (done) X.good.push('오늘의 식사 기록을 모두 끝냈어요.');
    if (R.min >= 10) X.good.push('오늘 ' + R.min + '분 운동했어요.');
    if (R.steps >= 7000) X.good.push('하루 ' + fmt(R.steps) + '보를 걸었어요.');
    if (meals3 === 3) X.good.push('세 끼를 챙겨 먹었어요.');
    const st = (k) => N.rows.find((x) => x.k === k).st;
    if (st('p') === 'ok') X.good.push('단백질 목표를 채웠어요.');
    if (st('fb') === 'ok') X.good.push('식이섬유를 충분히 먹었어요.');
    if (done && st('na') === 'ok' && R.bmr && it.t.kcal >= R.bmr.v) X.good.push('나트륨을 권고 기준 안에서 먹었어요.');
    if (W.aerEq >= T.aerGoal) X.good.push('이번 주 유산소 목표를 채웠어요.');
    if (W.strDays >= T.strGoal) X.good.push('이번 주 근력운동 목표를 채웠어요.');
    if (tr.has && tr.smm != null && tr.smm > 0.3 && ['gain', 'mus', 'recomp'].indexOf(g.id) >= 0) X.good.push('골격근량이 늘어나는 흐름이에요.');
    if (!X.good.length) X.good.push(R.logged ? '오늘의 나를 기록하기 시작했어요. 기록이 변화의 첫걸음이에요.' : '리포트를 열어 본 것부터 좋은 시작이에요.');

    // 3) 개선할 점 + 4) 이유 + 5) 실천
    const add = (fix, why, todo) => { X.fix.push(fix); if (why) X.why.push(why); if (todo) X.todo.push(todo); };
    if (done) {
      const veryLow = it.t.kcal < R.bmr.v;
      if (veryLow) {
        X.warn.push('오늘 섭취량이 기초대사량보다 적어요. 빠뜨린 음식이 없는지 먼저 확인하고, 실제로 이만큼만 먹었다면 다음 끼니를 거르지 말고 충분히 드세요. 이런 날이 계속되거나 식사가 힘들다면 학교 보건실·상담센터나 의료기관과 상의하세요.');
        add('오늘 섭취량이 기초대사량에도 미치지 못했어요.', '섭취가 크게 부족하면 몸은 활동량과 대사를 줄이고, 근육 단백질을 에너지로 쓰는 비율이 커질 수 있어요.', '다음 끼니에 밥과 단백질 반찬을 함께 챙기기'); ref('reds');
      } else if (goalDown && it.t.kcal < T.kcal * 0.85) add('감량 목표보다 더 적게 먹었어요. 더 줄일 필요는 없어요.', '열량을 지나치게 줄이면 체지방과 함께 골격근도 줄기 쉽고, 오래 이어 가기 어려워요.', '하루 ' + fmt(T.kcal) + ' kcal 가까이 먹기');
      else if (goalUp && it.t.kcal < T.kcal * 0.92) add('목표 섭취량보다 약 ' + fmt(T.kcal - it.t.kcal) + ' kcal 적게 먹었어요.', '근육을 늘리려면 근력운동 자극과 함께 에너지와 단백질이 충분해야 해요.', '간식으로 우유·견과·과일 더하기');
      else if (it.t.kcal > T.kcal * 1.15) add('오늘은 목표 섭취량보다 약 ' + fmt(it.t.kcal - T.kcal) + ' kcal 많이 먹었어요.', '하루 많이 먹은 것만으로 체지방이 늘었다고 볼 수는 없어요. 며칠, 몇 주의 평균이 중요해요.', '내일은 굶지 말고 평소 식사로 돌아가기');
      if (R.ea != null && R.ea < 30 && !veryLow) X.warn.push('운동으로 쓴 에너지를 빼면 제지방량 1 kg당 약 ' + Math.round(R.ea) + ' kcal만 남아요. 30 kcal 미만인 상태가 오래가면 건강에 좋지 않을 수 있어요. 하루 값만으로 판단하지 말고, 자주 이렇다면 섭취를 늘리세요.');
      if (R.ea != null && R.ea < 30) ref('reds', 'nap');
    }
    if (st('p') === 'low') add('단백질이 목표까지 ' + Math.round(N.leftP) + ' g 부족해요.', '단백질은 근육 단백질 합성의 재료예요. 특히 근력운동을 하는 날에는 끼니마다 나누어 먹는 것이 도움이 돼요.', N.pFoods.length ? '다음 식사에 ' + N.pFoods.slice(0, 2).map((x) => x.name + ' ' + x.amt + ' ' + x.u).join(' 또는 ') + ' 더하기' : '매 끼니 단백질 식품 챙기기');
    if (st('p') === 'low') ref('issn', 'morton');
    if (st('fb') === 'low') add('식이섬유가 권장량보다 적어요.', '식이섬유는 장 건강과 포만감에 도움이 되고, 정제된 곡류와 가공식품 위주로 먹으면 부족해지기 쉬워요.', N.fFoods.length ? N.fFoods[0].name + ' ' + N.fFoods[0].amt + ' g(' + N.fFoods[0].q + ') 먹기' : '잡곡밥과 나물 먹기');
    if (st('na') === 'high') { add('나트륨이 권고 기준(' + fmt(T.na) + ' mg)을 넘었어요.', '국물, 면, 김치, 소스에 나트륨이 많아요. 나트륨이 많으면 몸에 수분이 늘어 다음 날 체중이 일시적으로 늘 수 있어요.', '국물은 남기고 소스는 찍어 먹기'); }
    if (st('sg') === 'high') add('당류가 총에너지의 20%를 넘는 양이에요.', '단 음료와 디저트는 포만감에 비해 당류와 열량이 많아요.', '단 음료 1잔을 물이나 무가당 음료로 바꾸기');
    if (st('sf') === 'high') add('포화지방이 기준(총에너지의 ' + T.sfPct + '%)보다 많아요.', '포화지방은 기름진 고기, 가공육, 크림류에 많고, 많이 먹으면 LDL 콜레스테롤이 높아질 수 있어요.', '튀김·크림 메뉴 대신 구이나 찜 고르기');
    if (it.pct && it.macroCover >= 0.7 && done) { if (it.pct.c > 65) add('탄수화물 비율이 적정 범위(50–65%)보다 높아요.', '밥·면·빵 위주로 먹으면 단백질과 지방 비율이 낮아져요.', '면이나 빵을 먹을 때 달걀·두부·고기 곁들이기'); if (it.pct.f > 30) add('지방 비율이 적정 범위(15–30%)보다 높아요.', '지방은 1 g에 9 kcal로 같은 양이라도 열량이 많아요.', '튀김 대신 구이·찜 고르기'); }
    const dow = weekOf(d).indexOf(d);
    if (W.strDays < T.str && dow >= 2) { add('이번 주 근력운동이 ' + W.strDays + '일로 목표(' + T.str + '일)보다 적어요.', '유산소운동만으로는 근력과 근육량을 지키기 어려워요. 주요 근육을 주 2일 이상 쓰는 것이 권장돼요.', '전신 근력운동 1회 실천하기'); ref('acsm_rt'); }
    if (W.aerEq < T.aer * (dow + 1) / 7 * 0.7) { add('이번 주 유산소운동이 계획보다 적어요.', '중강도 활동을 주 150분 이상 하면 심폐 체력이 좋아지고 만성질환 위험이 줄어요.', '빠르게 걷기 10분씩 두 번 하기'); }
    if (R.steps != null && R.steps < 5000) { add('걸음 수가 5,000보보다 적어요.', '앉아 있는 시간이 길면 운동을 하더라도 하루 전체 소비량(NEAT)이 낮아져요.', '점심 식사 후 10분 걷기'); ref('steps', 'levine'); }
    ref('who_pa');
    if (R.info.feel === 'bad' || R.min >= 180 || F.streak >= 10) X.todo.unshift('오늘은 일찍 쉬고 내일은 가볍게 움직이기');
    if (F.fb.some((x) => x[0].indexOf('⚠️') === 0)) F.fb.filter((x) => x[0].indexOf('⚠️') === 0).forEach((x) => X.warn.push(x[1]));
    // 체성분 흐름 해석 (2주 이상 간격일 때만)
    if (tr.has && tr.smm != null && tr.weight != null && tr.weight < -0.5 && tr.smm < -0.5) add('체중과 함께 골격근량도 줄어드는 흐름이에요.', '섭취가 부족하거나 근력운동이 적으면 감량할 때 근육도 함께 줄 수 있어요. 측정할 때의 수분 상태에 따른 오차일 수도 있으니 같은 조건에서 다시 재 보세요.', '근력운동 주 2일 이상, 단백질 하루 ' + T.p + ' g');
    X.why.push(done ? '하루 결과만으로 체지방이나 근육의 변화를 말할 수는 없어요. ' + (goalDown ? '장기적인 에너지 균형과 체성분 변화를 함께 확인해 보세요.' : '몇 주의 흐름을 함께 보세요.') : '소비량은 공식으로 추정한 값이라 사람에 따라 차이가 있어요.');
    if (!X.fix.length) X.fix.push(done ? '크게 고칠 점은 보이지 않아요. 지금 습관을 이어 가세요.' : '기록을 더 채우면 개선할 점을 알려 드릴게요.');
    if (!X.todo.length) X.todo.push(F.today.t + (F.today.k === 'aer' ? ' 하기' : ''), '내일도 식사와 운동 기록하기');
    X.todo = X.todo.filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);
    // 목표 한 줄
    X.goal = '목표 「' + g.name + '」: ' + ({ loss: '한 주 평균으로 천천히 줄이는 것이 중요해요. 6개월에 처음 체중의 5–10%가 1차 목표예요(비만인 경우).', keep: '한 주 평균 섭취와 소비가 비슷하면 잘하고 있는 거예요.', gain: '무리해서 많이 먹기보다 조금씩 꾸준히 늘려요.', fat: '체중보다 체지방량과 골격근량의 변화를 함께 보세요.', mus: '근육은 천천히 늘어요. 4주 이상 간격으로 체성분을 비교하세요.', recomp: '체중이 그대로여도 체지방은 줄고 근육은 늘 수 있어요.', fit: '같은 운동을 할 때 심박수와 RPE가 낮아지면 체력이 좋아지는 신호예요.', health: '체중보다 움직이고, 골고루 먹고, 쉬는 습관에 집중해요.' })[g.id];
    if (g.id === 'loss' || g.id === 'fat') ref('ksso', 'donnelly');
    if (g.id === 'mus' || g.id === 'gain') ref('slater');
    T.notes.forEach((n) => X.warn.push(n));
    X.T = T; X.N = N; X.F = F; X.R = R; X.tr = tr;
    return X;
  }

  // ---------- 내일의 미션 ----------
  function missions(d) {
    const X = explain(d), out = [];
    if (X.R) {
      const st = (k) => X.N.rows.find((x) => x.k === k).st, F = X.F;
      if (X.R.info.feel === 'bad' || F.streak >= 6) out.push(['rest', '가볍게 쉬면서 스트레칭 10분']);
      else if (F.leftS > 0 && !X.R.strMin) out.push(['str', '전신 근력운동 실천하기']);
      else if (F.leftA > 0) out.push(['aer', '빠르게 걷기 20분 이상']);
      out.push(['walk', '점심 식사 후 10분 걷기']);
      out.push(st('p') === 'ok' && st('fb') === 'low' ? ['veg', '나물이나 채소 반찬 한 접시 먹기'] : ['prot', '매 끼니 단백질 식품 챙기기']);
      if (st('na') === 'high') out.push(['soup', '국물 남기기']); else if (st('sg') === 'high') out.push(['drink', '단 음료 대신 물 마시기']);
    } else out.push(['walk', '점심 식사 후 10분 걷기'], ['prot', '매 끼니 단백질 식품 챙기기']);
    out.push(['log', '하루 식사 기록 완료하기']);
    return out;
  }
  // 오늘 할 미션은 어제 결과로 정해 저장해 두고, 하루 동안 바뀌지 않게 함
  function todayMissions(d) {
    const info = dayInfo(d);
    if (!info.plan) { info.plan = missions(shift(d, -1)); if (d === today()) saveDay(d, info); }
    return info.plan.map((m) => ({ k: m[0], t: m[1], on: m[0] === 'log' ? !!info.done : !!info.ms[m[0]] }));
  }

  // ---------- 연속 기록·스탬프 ----------
  function streak() {
    let n = 0, d = today(); if (!day(d).logged) d = shift(d, -1);
    while (n < 400 && (rawFoods(d).length || rawEx(d).length || steps(d) != null || dayInfo(d).done || pos(dayInfo(d).w))) { n++; d = shift(d, -1); }
    return n;
  }
  // 목표 달성률(한 주): 유산소·근력·식사 기록
  function goalRate(P, T) {
    const a = Math.min(1, P.aerEq / (T.aerGoal * P.days.length / 7)), s = Math.min(1, P.strDays / (T.strGoal * P.days.length / 7)), f = Math.min(1, P.comp.length / P.days.length);
    return { aer: a * 100, str: s * 100, food: f * 100, all: (a + s + f) / 3 * 100 };
  }

  // ---------- 기간 해설과 다음 전략 ----------
  function review(P, Q, T, unit) {
    const o = [], s = [], w = unit === 'w' ? '이번 주' : '이번 달', q = unit === 'w' ? '지난주' : '지난달', nx = unit === 'w' ? '다음 주' : '다음 달';
    if (P.logged < 2) return { text: ['기록이 2일 이상 있어야 해설할 수 있어요. 지금은 ' + P.logged + '일이에요.'], plan: ['하루 한 끼라도 기록해 보기'] };
    const wk = P.days.length / 7;
    if (P.comp.length >= 3) {
      o.push('식사 기록을 끝낸 ' + P.comp.length + '일의 하루 평균은 섭취 ' + fmt(P.intake) + ', 소비 ' + fmt(P.tdee) + ' kcal로 ' + (Math.abs(P.bal) < P.tdee * 0.07 ? '균형에 가까워요.' : P.bal < 0 ? '하루 약 ' + fmt(-P.bal) + ' kcal 적게 먹은 셈이에요.' : '하루 약 ' + fmt(P.bal) + ' kcal 더 먹은 셈이에요.'));
      if (P.bal < -750 || P.intake < T.bmr) { o.push('⚠️ 평균 섭취량이 많이 부족해요. 빠뜨린 기록이 없는지 확인하고, 실제라면 섭취를 늘리세요.'); s.push('하루 ' + fmt(T.kcal) + ' kcal 가까이 먹기, 끼니 거르지 않기'); }
      if (P.nut.p != null && P.nut.p < T.p * 0.9) { o.push('단백질은 하루 평균 ' + Math.round(P.nut.p) + ' g으로 목표 ' + T.p + ' g보다 적어요.'); s.push('끼니마다 단백질 반찬 한 가지 넣기(하루 ' + T.p + ' g)'); }
      if (P.nut.na != null && P.nut.na > T.na) { o.push('나트륨은 하루 평균 ' + fmt(P.nut.na) + ' mg으로 기준보다 많아요.'); s.push('국물과 소스 줄이기'); }
      if (P.nut.fb != null && P.nut.fb < T.fb * 0.9) s.push('잡곡밥·나물·과일로 식이섬유 늘리기');
    } else o.push('식사 기록을 끝낸 날이 ' + P.comp.length + '일이라 에너지 균형은 해설하지 않았어요. 3일 이상 필요해요.');
    o.push('운동은 ' + P.exDays + '일, ' + P.min + '분이에요. 유산소는 중강도 환산 ' + Math.round(P.aerEq) + '분(목표 ' + Math.round(T.aerGoal * wk) + '분), 근력은 ' + P.strDays + '일(목표 ' + Math.round(T.strGoal * wk) + '일)이에요.');
    if (Q.logged >= 2) o.push(q + '보다 운동시간이 ' + (P.min >= Q.min ? (P.min - Q.min) + '분 늘었어요.' : (Q.min - P.min) + '분 줄었어요.') + ((unit === 'w' && P.n < 7) || (unit === 'm' && P.n < P.days.length) ? ' (' + w + '는 아직 진행 중이에요.)' : ''));
    if (P.strDays < T.strGoal * wk) s.push('근력운동을 주 ' + T.strGoal + '일로 요일을 정해 하기');
    if (P.aerEq < T.aerGoal * wk) s.push('유산소운동을 지난 양에서 약 10%씩만 늘려 주 ' + T.aerGoal + '분까지 가기');
    else s.push('유산소 목표를 채웠으니 양은 유지하고 종목이나 강도를 바꿔 보기');
    s.push('같은 조건(아침 공복)에서 체성분을 4주 안팎 간격으로 비교하기');
    return { text: o, plan: s.slice(0, 5), title: nx };
  }

  window.Coach = {
    D: D, NUT: NUT, NAME: NAME, MEALS: MEALS, TYPE: TYPE, today: today, shift: shift, toDate: toDate, weekOf: weekOf, monthOf: monthOf, fmt: fmt, r1: r1, pos: pos,
    profile: profile, saveProfile: saveProfile, dayInfo: dayInfo, saveDay: saveDay, rawFoods: rawFoods, saveFoods: saveFoods, addFoods: addFoods, eaten: eaten, cleanFood: cleanFood,
    rawEx: rawEx, saveEx: saveEx, addExercise: addExercise, exType: exType, exEntry: exEntry, steps: steps, bodies: bodies, person: person, bmr: bmr,
    day: day, intake: intake, period: period, targets: targets, hr: hr, fitness: fitness, nutrition: nutrition, trend: trend, explain: explain, missions: missions, todayMissions: todayMissions, streak: streak, goalRate: goalRate, review: review,
    favs: () => arr(FAV), saveFavs: (a) => write(FAV, a.slice(0, 60)),
    // 생성형 AI 연결용 묶음: 이름·학교 같은 개인 식별 정보는 넣지 않음
    context: function (d) { const X = explain(d); return { date: d, goal: X.T && X.T.goal.name, targets: X.T && { kcal: X.T.kcal, protein: X.T.p, carb: X.T.c, fat: X.T.f }, intake: X.R && X.R.it.t, tdee: X.R && X.R.tdee, balance: X.R && X.R.complete ? X.R.bal : null, week: X.F && { minutes: X.F.W.min, aerobic: X.F.W.aerEq, strengthDays: X.F.W.strDays }, notes: { now: X.now, good: X.good, fix: X.fix, why: X.why, todo: X.todo, warn: X.warn } }; }
  };
  window.CoachMealInputs = window.CoachMealInputs || []; // 식사 입력 방법 추가 자리: { id, label, icon, open(ctx) }
})();
