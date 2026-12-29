/* =========================================================
   나만의 AI 운동·영양 코치 (화면 #/aicoach, 교수자 관리 #/aicoach/admin)
   - 계산은 모두 js/coach.js(window.Coach)의 결과를 그대로 씁니다. 여기서 따로 계산하지 않습니다.
   - 답변은 규칙 기반이라 비용이 없고 인터넷으로 아무것도 보내지 않습니다.
   - 상담 내용은 이 기기(localStorage 'esa.aicoach.v1')에만 저장됩니다.
   - 교수자 설정은 js/ai-coach-settings.js 파일에서 읽습니다.
   - 생성형 AI 연결 자리: window.CoachAI = { info: { name, country, keep }, ask({ question, level, summary }) → Promise<string> }
     등록되어 있을 때만 '외부 AI에게 묻기' 버튼이 나오고, 학생이 동의한 뒤에만 보냅니다. API 키는 이 앱에 넣지 말고 서버에 두세요.
   ========================================================= */
(function () {
  const D = window.AICoachData, C = window.Coach, U = window.UI, esc = U.esc;
  const T = {}; D.TOPICS.forEach((t) => { T[t.id] = t; });
  const n0 = D.n0, n1 = D.n1;
  const KEY = 'esa.aicoach.v1', DKEY = 'esa.aicoach.cfg.v1';
  const LV = { e: '일반', m: '전공자', s: '학술' };
  const PER = { d: ['오늘', 1], w: ['7일', 7], m: ['30일', 30], t: ['한 학기', 112] };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { U.toast('저장 공간이 부족해요'); } };

  // ---------- 설정 ----------
  const BASE = { on: true, courses: ['diet'], levels: { e: true, m: true, s: true }, off: [], dayLimit: 0, materials: [], notes: {} };
  const norm = (c) => { const o = Object.assign({}, BASE, c); o.levels = Object.assign({}, BASE.levels, o.levels); if (!Object.keys(LV).some((k) => o.levels[k])) o.levels.e = true; o.off = o.off.filter((k) => k !== 'fast'); return JSON.parse(JSON.stringify(o)); }; // 위험한 감량 질문에는 항상 안전 안내
  const prof = () => read('esa.profile.v1', {}) || {};
  const teacher = () => prof().role === 'teacher';
  const deployed = norm(window.AICOACH_SETTINGS || {});
  const cfg = () => teacher() ? norm(read(DKEY, deployed)) : deployed;

  // 메뉴 등록: 설정 파일에 있는 교과목에만 보임
  const A = window.APP_CONFIG;
  A.modules.aicoach = A.modules.aicoach || { name: '나만의 AI 코치', desc: '운동·영양 상담 · 근거와 계산', view: 'aicoach', bg: '#DFD7FF', emoji: '🤖', icon: 'M4 5h16v11H11l-4 4v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01' };
  A.courses.forEach((c) => {
    c.mods = c.mods.filter((m) => m !== 'aicoach');
    if (deployed.on && (deployed.courses.indexOf(c.id) >= 0 || (c.general && deployed.courses.indexOf('diet') >= 0))) c.mods.splice(Math.max(0, c.mods.indexOf('coach') + 1), 0, 'aicoach');
  });

  // ---------- 저장한 상담 ----------
  const store = () => Object.assign({ lv: 'e', per: 'w', log: [], agree: false }, read(KEY, {}));
  const S = { sub: '', open: {}, view: {}, quiz: {}, rep: {}, ext: {}, at: { tab: 'set', topic: 'meal', lv: 'e', kind: 0 } };
  let box = null;
  const today = () => C.today();
  const lvOf = (st, c) => c.levels[st.lv] ? st.lv : Object.keys(LV).find((k) => c.levels[k]);

  // ---------- 기록 → 답변에 쓰는 값 ----------
  const FOOD = {}; (window.COACH_FOODS || []).forEach((x) => { FOOD[x.name] = x; });
  const item = (x, m) => ({ name: x.name, amt: x.amt * (m || 1), u: x.u, q: m && m !== 1 ? '' : x.q, kcal: x.kcal * (m || 1), p: x.p * (m || 1) });
  const meal = (label, xs) => ({ name: label, items: xs.map((x) => [x.name, n0(x.amt), x.u + (x.q ? '(' + x.q.replace('(밥 별도)', '') + ')' : '')]), short: xs.map((x) => x.name).join(', '), kcal: xs.reduce((a, x) => a + x.kcal, 0), p: xs.reduce((a, x) => a + x.p, 0) });
  // 끼니 조합 후보 (모두 식약처 자료의 1인분 값). 밥 양만 목표에 맞게 조절
  const SETS = {
    b: [['통밀식빵', '삶은 달걀'], ['잡곡밥', '된장찌개', '두부부침'], ['찐고구마', '삶은 달걀'], ['잡곡밥', '시금치나물', '삶은 달걀']],
    l: [['비빔밥'], ['불고기덮밥'], ['콩국수'], ['회덮밥'], ['잡곡밥', '돼지고기 김치찌개', '삼치구이'], ['카레라이스', '삶은 달걀']],
    d: [['잡곡밥', '삼치구이', '시금치나물'], ['잡곡밥', '소불고기', '콩나물무침'], ['잡곡밥', '연어구이', '브로콜리볶음'], ['잡곡밥', '두부부침', '된장찌개'], ['잡곡밥', '소고기 샤브샤브']],
    s: [[], ['찐고구마'], ['삶은 달걀'], ['통밀식빵']]
  };
  let dietMemo = null;
  function diets(K, P) {
    const id = K + '/' + P; if (dietMemo && dietMemo.id === id) return dietMemo.v;
    const ok = (a) => a.every((n) => FOOD[n]), all = [];
    const mk = (a, r) => meal('', a.map((n) => item(FOOD[n], n === '잡곡밥' ? r : 1)));
    [0.5, 0.75, 1, 1.25, 1.5].forEach((r) => SETS.b.filter(ok).forEach((b, i) => SETS.l.filter(ok).forEach((l, j) => SETS.d.filter(ok).forEach((d, k) => SETS.s.filter(ok).forEach((s, q) => {
      const M = [mk(b, r), mk(l, r), mk(d, r)]; if (s.length) M.push(mk(s, r));
      const kc = M.reduce((a, x) => a + x.kcal, 0), p = M.reduce((a, x) => a + x.p, 0);
      all.push({ i: i, j: j, k: k, M: M, kcal: kc, p: p, s: Math.abs(kc - K) / K * 10 + Math.max(0, P - p) / P * 6 });
    })))));
    all.sort((x, y) => x.s - y.s);
    const out = [];
    for (let w = 0; w < 7; w++) { // 가까운 날과 같은 메뉴는 피함
      let best = null, bs = 1e9;
      all.slice(0, 1200).forEach((x) => { let v = x.s; out.forEach((o, n) => { const near = 1 / (w - n); if (o.j === x.j) v += 1.6 * near; if (o.k === x.k) v += 1.6 * near; if (o.i === x.i) v += 0.6 * near; }); if (v < bs) { bs = v; best = x; } });
      if (!best) break; out.push(best);
    }
    dietMemo = { id: id, v: out }; return out;
  }
  // 받침에 따라 이/가
  const josa = (w) => { const m = String(w).replace(/[^가-힣]/g, ''), c = m.charCodeAt(m.length - 1); return m && (c - 0xAC00) % 28 ? '이' : '가'; };

  function periodFacts(per) {
    const span = per === 'd' ? 7 : PER[per][1], t = today();
    const days = Array.from({ length: span }, (_, i) => C.shift(t, i - span + 1));
    const P0 = C.period(days), first = P0.ds.findIndex((x) => x.logged);
    const P = first > 0 ? C.period(days.slice(first)) : P0;
    const n = Math.max(1, P.n), o = { label: per === 'd' || per === 'w' ? '최근 7일' : per === 'm' ? '최근 30일' : '최근 16주', n: n, logged: P0.logged, strDays: P.strDays, aer: P.aerEq / n * 7, str: P.strDays / n * 7 };
    const lackA = o.aer < 150, lackS = o.str < 1.9;
    o.enough = o.logged >= 3;
    o.head = !o.enough ? '기록이 ' + o.logged + '일뿐이라 아직 판단하기 일러요.' : lackA && lackS ? '유산소와 근력운동이 모두 권고량보다 적어요.' : lackA ? '근력운동은 충분하고 유산소가 조금 부족해요.' : lackS ? '유산소는 충분하고 근력운동이 부족해요.' : '유산소와 근력운동 모두 권고량을 채우고 있어요.';
    o.food = P.comp.length >= 3 ? '식사 기록을 끝낸 ' + P.comp.length + '일의 평균 섭취량은 ' + n0(P.intake) + ' kcal, 추정 소비량은 ' + n0(P.tdee) + ' kcal입니다. ' : '식사 기록을 끝낸 날이 ' + P.comp.length + '일이라 섭취량은 판단하지 않았습니다. ';
    o.next = !o.enough ? '3일 이상 기록하면 습관을 분석할 수 있어요.' : lackS ? '이번 주에 전신 근력운동 하루부터 넣어 보세요.' : lackA ? '빠르게 걷기 10–20분을 이틀 더해 보세요.' : '양은 유지하고 종목이나 강도를 한 가지만 바꿔 보세요.';
    const B = C.day(t).bmr;
    if (P.comp.length >= 3 && ((B && P.intake < B.v) || P.bal < -750)) o.next = '기록이 빠지지 않았다면 섭취량이 많이 부족해요. 끼니를 거르지 말고 더 드세요.';
    const yo = (x) => x.replace(/입니다\. /g, '이에요. ').replace(/않았습니다\. /g, '않았어요. '), da = (x) => x.replace(/일러요\./, '이릅니다.').replace(/적어요\./, '적습니다.').replace(/충분하고/, '충분하고').replace(/부족해요\./, '부족합니다.').replace(/있어요\./, '있습니다.').replace(/보세요\./, '보시기 바랍니다.').replace(/드세요\./, '드시기 바랍니다.');
    o.foodE = yo(o.food); o.headM = da(o.head); o.nextM = da(o.next);
    const row = (a, b, c) => [a, b, c];
    o.rows = [row('기록한 날', o.logged + '일', '-'), row('운동한 날', P.exDays + '일', '일주일에 하루 이상 휴식'), row('유산소(주당)', n0(o.aer) + '분', '150–300분'), row('근력운동(주당)', n1(o.str) + '일', '2일 이상'), row('평균 걸음 수', P.steps == null ? '기록 없음' : n0(P.steps) + '보', '7,000보')];
    if (P.comp.length >= 3) { o.rows.push(row('평균 섭취량', n0(P.intake) + ' kcal', '-')); if (P.nut.p != null) o.rows.push(row('평균 단백질', n0(P.nut.p) + ' g', '-')); }
    o.raw = P; return o;
  }

  function facts(per) {
    const d = today(), o = C.person(d), R = C.day(d), G = C.targets(d), N = G && C.nutrition(d), F = G && C.fitness(d), H = C.hr(d), W = C.period(C.weekOf(d)), p = C.profile();
    const bs = C.bodies(), b = bs[bs.length - 1] || null, tr = C.trend(d);
    const f = { d: d, w: o.weight, age: o.age, sex: o.sex, height: o.height, missing: o.missing, hasGoal: !!p.goal, hasFood: R.foods > 0, complete: !!R.complete, today: { kcal: R.it.t.kcal, p: R.it.t.p }, week: { aero: W.aerEq, str: W.strDays } };
    f.tired = R.info.feel === 'bad'; f.feel = R.info.feel; f.R = R; f.G = G; f.N = N; f.F = F;
    f.has = { w: !!f.w, age: !!f.age, food: f.hasFood, targetK: !!G, rec: !!b, log: true };
    f.rest = H && H.rest; f.hr = H && H.mod.concat(H.vig); f.hrmax = H && Math.round(H.max);
    f.pct = f.rest || !H ? ['여유심박수(HRR)의 40–59%', '여유심박수(HRR)의 60–89%'] : ['최대심박수의 64–76%', '최대심박수의 77–95%'];
    f.hrWhy = !H ? [] : ['최대심박수 = 208 − 0.7 × ' + f.age + ' = <b>' + f.hrmax + '회/분</b>'].concat(f.rest ? ['여유심박수 = ' + f.hrmax + ' − ' + f.rest + ' = ' + Math.round(H.max - f.rest), '중강도 = 여유심박수 × 0.40–0.59 + ' + f.rest + ' = <b>' + f.hr[0] + '–' + f.hr[1] + '회/분</b>', '고강도 = 여유심박수 × 0.60–0.89 + ' + f.rest + ' = <b>' + f.hr[2] + '–' + f.hr[3] + '회/분</b>'] : ['중강도 = 최대심박수 × 0.64–0.76 = <b>' + f.hr[0] + '–' + f.hr[1] + '회/분</b>', '고강도 = 최대심박수 × 0.77–0.95 = <b>' + f.hr[2] + '–' + f.hr[3] + '회/분</b>', '내 정보에 안정 시 심박수를 넣으면 여유심박수로 더 알맞게 계산해요.']);
    const l7 = C.period(Array.from({ length: 7 }, (_, i) => C.shift(d, i - 6)));
    f.activeDays = l7.exDays; f.min7 = l7.min; f.avg7 = l7.comp.length ? { kcal: l7.intake, days: l7.comp.length } : null;
    f.bmr = R.bmr ? R.bmr.v : null; f.tdee = R.tdee; f.bmrMeasured = !!R.bmr && R.bmr.tag === '결과지'; f.bmrHow = R.bmr ? R.bmr.how : ''; f.bmrRef = R.bmr && R.bmr.ref;
    f.bmrWhy = (R.stepsText || []).map((x) => '<b>' + esc(x[0]) + '</b><br>' + esc(x[1]).replace(/\n/g, '<br>'));
    f.targetWhy = []; f.protWhy = ''; f.safety = [];
    if (G) {
      f.targetK = G.kcal; f.targetP = G.p; f.leftK = G.kcal - f.today.kcal; f.leftP = Math.max(0, G.p - f.today.p); f.aerGoal = G.aer; f.strGoal = G.str; f.safety = G.notes;
      f.targetWhy = ['목표 섭취량 = 평소 소비량 약 ' + n0(G.ref) + ' kcal' + (Math.abs(G.diff) < 20 ? '' : (G.diff < 0 ? ' − ' : ' + ') + n0(Math.abs(G.diff))) + ' = <b>' + n0(G.kcal) + ' kcal</b> (목표: ' + esc(G.goal.name) + ')', '하루 최대 ' + C.D.MAX_DEFICIT + ' kcal까지만 줄이고, 기초대사량보다 낮게 정하지 않아요.'];
      f.protWhy = '단백질 = 기준 체중 ' + n1(G.wref) + ' kg × ' + G.pGoal + ' g/kg = ' + n0(G.wref * G.pGoal) + ' g' + (Math.abs(G.wref * G.pGoal - G.p) >= 1 ? ' → 권장량과 총에너지 비율에 맞춰' : ' →') + ' <b>' + n0(G.p) + ' g</b>';
      f.planWhy = [esc(G.why)]; f.load = F.rx.load;
      f.over = f.tired || F.streak >= 6 || F.fb.some((x) => x[0].indexOf('⚠️') === 0);
      f.plan = F.plan.map((x) => ({ day: x.dow, text: x.text, state: x.done ? '완료 ' + x.done + '분' : x.date === d ? '오늘' : '' }));
      f.strength = F.moves.map((m) => [m[0], F.rx.sets, /초/.test(m[0]) ? '-' : F.rx.reps, F.rx.rest]);
      f.fitt = F.fitt.map((x) => { const q = x[1].split('\n'); return [x[0], q.join('<br>')]; });
      // 메뉴
      const cand = [], add = (n, x) => { if (x && !cand.some((c) => c.k === x.name)) { const xs = [item(x)]; if (/밥 별도/.test(x.q) && FOOD['잡곡밥']) xs.push(item(FOOD['잡곡밥'])); const m = meal(n, xs); m.k = x.name; cand.push(m); } };
      N.where.forEach((w) => add(w.name, w.foods.find((x) => !cand.some((c) => c.k === x.name) && x.role === 'm') || w.foods.find((x) => !cand.some((c) => c.k === x.name))));
      const pr = N.pFoods[0]; if (pr) add('단백질 보충', pr);
      f.meals = cand;
      const best = cand.slice(0, 3).sort((a, z) => Math.abs(a.kcal - Math.min(800, Math.max(350, N.mealK))) / 200 + Math.abs(a.p - Math.max(20, N.mealP)) / 10 - Math.abs(z.kcal - Math.min(800, Math.max(350, N.mealK))) / 200 - Math.abs(z.p - Math.max(20, N.mealP)) / 10)[0];
      f.pick = best ? { name: best.k + '(' + best.name + ')', josa: josa(best.name) } : { name: '밥과 단백질 반찬', josa: '이' };
      const wd = diets(G.kcal, G.p), D0 = wd[(C.toDate(d).getDay() + 6) % 7] || wd[0];
      if (D0) { f.day = { rows: D0.M.map((m, i) => Object.assign({}, m, { name: ['아침', '점심', '저녁', '간식'][i] })), kcal: D0.kcal, p: D0.p }; f.weekDiet = wd.map((x, i) => ['월화수목금토일'[i], x.M[0].short, x.M[1].short, x.M[2].short + (x.M[3] ? '<br>간식: ' + x.M[3].short : ''), n0(x.kcal) + ' kcal<br>' + n0(x.p) + ' g']); }
      f.proteinFoods = (window.COACH_FOODS || []).filter((x) => x.role === 'p').map((x) => [x.name, x.amt + ' ' + x.u + '(' + x.q + ')', n1(x.p) + ' g', n0(x.kcal) + ' kcal']);
      f.low = N.low; f.high = N.high; f.nodata = N.rows.filter((x) => x.st === 'nodata');
      f.fixFood = N.low.some((x) => x.k === 'p') && N.pFoods[0] ? N.pFoods[0].name : N.low.some((x) => x.k === 'fb') && N.fFoods[0] ? N.fFoods[0].name : '밥과 잡곡';
      const ST = { low: f.complete ? '부족' : '진행 중', high: '많음', ok: '적정', nodata: '자료 부족', none: '-' };
      f.nutRows = N.rows.map((x) => [x.name, n0(x.v) + ' ' + x.unit, n0(x.target) + ' ' + x.unit + (x.kind === 'min' ? ' 이상' : x.kind === 'max' ? ' 이하' : ' 안팎'), ST[x.st]]);
    }
    if (b) {
      const v = (x, u) => x == null ? '-' : n1(x) + u;
      f.recSay = '현재 체중은 ' + v(b.weight, ' kg') + (b.pbf != null ? ', 체지방률은 ' + v(b.pbf, '%') : '') + (b.smm != null ? ', 골격근량은 ' + v(b.smm, ' kg') : '') + '입니다.' + (bs.length > 1 && !tr.has ? ' 두 측정의 간격이 2주보다 짧아 비교하지 않았습니다.' : '');
      const K = [['weight', '체중', ' kg'], ['smm', '골격근량', ' kg'], ['fat', '체지방량', ' kg'], ['pbf', '체지방률', '%'], ['bmr', '기초대사량', ' kcal']].filter((k) => b[k[0]] != null);
      const S0 = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + n1(Math.abs(x));
      f.recTable = tr.has ? ['변화 비교', ['항목', tr.a.date.slice(5), tr.b.date.slice(5), '변화'], K.map((k) => [k[1], tr.a[k[0]] == null ? '-' : n1(tr.a[k[0]]), n1(b[k[0]]), tr.a[k[0]] == null ? '-' : S0(b[k[0]] - tr.a[k[0]]) + k[2]])] : ['측정 결과', ['항목', b.date], K.map((k) => [k[1], n1(b[k[0]]) + k[2]])];
      f.recWhy = ['측정일: ' + b.date].concat(b.weight && b.fat != null ? ['체지방률 = 체지방량 ' + n1(b.fat) + ' ÷ 체중 ' + n1(b.weight) + ' × 100 = <b>' + n1(b.fat / b.weight * 100) + '%</b>', '제지방량 = 체중 ' + n1(b.weight) + ' − 체지방량 ' + n1(b.fat) + ' = <b>' + n1(b.weight - b.fat) + ' kg</b>'] : [], tr.has ? ['변화량 = 이번 측정 − ' + tr.a.date + ' 측정 (' + tr.gap + '일 간격)'] : []);
      if (tr.has && tr.weight != null) {
        const q = 0.5, fd = tr.fat, m = tr.smm;
        f.diff = { weight: tr.weight, fat: fd, smm: m, say: fd == null || m == null ? '체중은 ' + (Math.abs(tr.weight) < q ? '거의 그대로입니다.' : tr.weight < 0 ? '줄었습니다.' : '늘었습니다.') : Math.abs(fd) < q && Math.abs(m) < q ? '체성분이 거의 유지되었습니다.' : '체지방은 ' + (Math.abs(fd) < q ? '유지' : fd < 0 ? '감소' : '증가') + ', 골격근은 ' + (Math.abs(m) < q ? '유지' : m < 0 ? '감소' : '증가') + '로 나타났습니다.' };
        const n = Math.min(180, tr.gap), X = C.period(Array.from({ length: n }, (_, i) => C.shift(tr.b.date, i - n + 1)));
        if (X.logged >= 7) f.relTable = ['같은 기간 기록', ['항목', '결과'], [['기록한 날', X.logged + '일 / ' + n + '일'], ['유산소(주당)', n0(X.aerEq / n * 7) + '분'], ['근력운동(주당)', n1(X.strDays / n * 7) + '일'], ['평균 섭취량', X.comp.length >= 3 ? n0(X.intake) + ' kcal (' + X.comp.length + '일)' : '식사 기록 부족'], ['평균 단백질', X.nut.p != null && X.comp.length >= 3 ? n0(X.nut.p) + ' g' : '식사 기록 부족']]];
      }
      if (f.diff) f.diff.sayE = f.diff.say.replace('나타났습니다', '나타났어요').replace(/(그대로)입니다/, '$1예요').replace('줄었습니다', '줄었어요').replace('늘었습니다', '늘었어요').replace('유지되었습니다', '유지되었어요');
      f.recSayE = f.recSay.replace(/입니다\./, '예요.').replace('않았습니다', '않았어요');
      f.recs = bs.slice(-6);
    }
    f.P = periodFacts(per || 'w'); f.has.log = f.P.enough;
    return f;
  }

  // 교수자 검토용 예시: 실제 학생 자료가 아닌 가상 학생
  function sample() {
    const f = { sample: true, w: 58, age: 21, sex: 'f', height: 163, has: { w: 1, age: 1, food: 1, targetK: 1, rec: 1, log: 1 }, hasFood: true, complete: false, today: { kcal: 1180, p: 58 }, week: { aero: 90, str: 1 }, tired: false, rest: 65, hrmax: 193, hr: [116, 141, 142, 179], pct: ['여유심박수(HRR)의 40–59%', '여유심박수(HRR)의 60–89%'], activeDays: 3, min7: 135, avg7: null, bmr: 1333, tdee: 2133, bmrMeasured: false, bmrHow: 'Mifflin-St Jeor 공식', bmrRef: 'mifflin', targetK: 1830, targetP: 91, aerGoal: 150, strGoal: 2, load: '1RM의 67–80%', over: false, safety: [], low: [{ k: 'p', name: '단백질' }], high: [{ k: 'na', name: '나트륨' }], nodata: [], fixFood: '두부부침', pick: { name: '비빔밥(학식)', josa: '이' }, recSay: '현재 체중은 58.0 kg, 체지방률은 28.4%, 골격근량은 21.5 kg입니다.', diff: { weight: -0.6, fat: -0.9, smm: 0.4, say: '체지방은 감소, 골격근은 유지로 나타났습니다.', sayE: '체지방은 감소, 골격근은 유지로 나타났어요.' } };
    f.leftK = 650; f.leftP = 33;
    f.P = { head: '유산소와 근력운동이 모두 권고량보다 적어요.', label: '최근 7일', logged: 6, n: 7, aer: 90, str: 1, strDays: 1, food: '식사 기록을 끝낸 4일의 평균 섭취량은 1,790 kcal, 추정 소비량은 2,080 kcal입니다. ', foodE: '식사 기록을 끝낸 4일의 평균 섭취량은 1,790 kcal, 추정 소비량은 2,080 kcal이에요. ', headM: '유산소와 근력운동이 모두 권고량보다 적습니다.', nextM: '이번 주에 전신 근력운동 하루부터 넣어 보시기 바랍니다.', next: '이번 주에 전신 근력운동 하루부터 넣어 보세요.', rows: [] };
    return f;
  }

  // ---------- 그리기 도구 ----------
  const pr = (b) => ' aria-pressed="' + !!b + '"', on = (b) => b ? ' on' : '';
  const chip = (a, v, t, sel, ex) => '<button type="button" class="chip2' + on(sel) + '"' + (sel == null ? '' : pr(sel)) + ' data-a="' + a + '" data-v="' + v + '"' + (ex || '') + '>' + t + '</button>';
  const table = (h, rows) => '<div class="tw"><table class="tb"><thead><tr>' + h.map((x) => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr' + (r[2] === '오늘' ? ' class="now"' : '') + '>' + r.map((x) => '<td>' + (x == null ? '-' : x) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  const NEED = { w: ['체중', '#/coach/setup'], age: ['나이', '#/coach/setup'], targetK: ['목표와 기본 정보', '#/coach/setup'], food: ['오늘 먹은 음식', '#/coach/log'], rec: ['체성분 결과', '#/body'], log: ['3일 이상의 기록', '#/coach/log'] };
  const lacking = (t, f) => t.need.filter((k) => !f.has[k]);
  function chart(f) {
    const L = (f.recs || []).filter((r) => r.fat != null || r.smm != null); if (L.length < 2) return '';
    const t0 = C.toDate(L[0].date), t1 = C.toDate(L[L.length - 1].date), X = (r) => t1 - t0 ? 34 + (C.toDate(r.date) - t0) / (t1 - t0) * 250 : 34;
    const row = (k, name, y, col) => {
      const a = L.filter((r) => r[k] != null); if (a.length < 2) return '';
      const v = a.map((r) => r[k]), lo = Math.min(...v), hi = Math.max(...v), mid = (lo + hi) / 2, sp = Math.max(hi - lo, 2);
      const P = a.map((r) => [X(r), y + 46 - (r[k] - mid) / sp * 34]);
      return '<text x="8" y="' + (y + 12) + '" font-size="13" fill="#23264A">' + name + '</text><polyline points="' + P.map((q) => q.join(',')).join(' ') + '" fill="none" stroke="' + col + '" stroke-width="3"/>' + P.map((q, i) => '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="5" fill="' + col + '" stroke="#fff" stroke-width="2"/>' + (i === 0 || i === P.length - 1 ? '<text x="' + q[0] + '" y="' + (q[1] - 9) + '" font-size="13" text-anchor="middle" fill="#23264A">' + n1(v[i]) + '</text>' : '')).join('');
    };
    return '<svg viewBox="0 0 320 196" role="img" aria-label="체지방량과 골격근량 변화">' + row('fat', '체지방량 (kg)', 0, '#D94F3A') + row('smm', '골격근량 (kg)', 88, '#157A62') + '<text x="34" y="190" font-size="12" text-anchor="middle" fill="#4A4F7A">' + L[0].date.slice(5) + '</text><text x="284" y="190" font-size="12" text-anchor="middle" fill="#4A4F7A">' + L[L.length - 1].date.slice(5) + '</text></svg>';
  }
  const refHtml = (t, f) => { const r = typeof t.refs === 'function' ? t.refs(f) : t.refs; return '<ol>' + r.map((k) => { const x = D.REFS[k]; return '<li>' + esc(x[0]) + (x[1] ? ' <a href="https://doi.org/' + x[1] + '" target="_blank" rel="noopener">doi:' + x[1] + '</a>' : '') + '</li>'; }).join('') + '</ol>'; };
  const KIND = ['강의자료', '참고문헌', '가이드라인'];
  const mats = (t, c) => c.materials.filter((m) => m.on !== false && (m.topics || []).indexOf(t.id) >= 0);
  const safeUrl = (u) => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
  const matHtml = (m) => '<p><b>' + esc(m.title) + '</b> <span class="hint">' + KIND[m.kind || 0] + '</span>' + (m.text ? '<br>' + esc(m.text).replace(/\n/g, '<br>') : '') + (safeUrl(m.url) ? '<br><a href="' + esc(safeUrl(m.url)) + '" target="_blank" rel="noopener">자료 열기</a>' : '') + '</p>';

  // 개인을 알아볼 수 없는 요약 (이름·학번·학교·날짜 제외)
  function summary(f) {
    const a = [];
    if (f.age) a.push(Math.floor(f.age / 10) * 10 + '대' + (f.sex ? (f.sex === 'm' ? ' 남성' : ' 여성') : ''));
    if (f.w && f.height) a.push('BMI ' + n1(f.w / Math.pow(f.height / 100, 2)));
    if (f.G) a.push('목표: ' + f.G.goal.name, '하루 목표 약 ' + n0(f.targetK) + ' kcal, 단백질 ' + n0(f.targetP) + ' g');
    a.push('이번 주 유산소 ' + n0(f.week.aero) + '분, 근력 ' + f.week.str + '일');
    return a;
  }
  const ask = (q, lv, f, inc) => '너는 대학 "운동과 다이어트" 수업의 운동·영양 코치야. 질문에 답해 줘.\n\n[규칙]\n- 결론을 먼저 쓰고 3~5문장으로 답하기\n- 설명 수준: ' + { e: '누구나 이해할 수 있는 쉬운 말', m: '체육 전공자 수준, 생리학적 기전과 전문용어 포함', s: '연구논문과 가이드라인 근거 중심, 실제로 확인되는 출처만 제시' }[lv] + '\n- 의학적 진단, 극단적인 식사 제한, 무리한 운동은 권하지 않기\n- 모르는 내용은 모른다고 쓰기\n' + (inc ? '\n[내 요약]\n' + summary(f).map((x) => '- ' + x).join('\n') + '\n' : '') + '\n[질문]\n' + q;

  function free(m, f, lv) {
    const X = S.ext[m.id] || {}, AI = window.CoachAI, okAI = AI && typeof AI.ask === 'function' && AI.info && AI.info.name && AI.info.country && AI.info.keep;
    if (X.st === 'done') return '<div class="ans"><div class="src"><span class="badge2">' + esc(AI.info.name) + '</span></div><div class="txt">' + esc(X.txt).replace(/\n/g, '<br>') + '</div><div class="hint">생성형 AI 답변은 틀릴 수 있어요. 중요한 내용은 확인하세요.</div></div>';
    if (X.st === 'wait') return '<div class="ans"><div class="txt">답변을 기다리고 있어요.</div></div>';
    if (X.st === 'ask') return '<div class="ans"><div class="txt"><b>외부 AI에 보내기 전에 동의가 필요해요.</b></div>' + table(['항목', '내용'], [['보내는 것', '질문, ' + esc(summary(f).join(', '))], ['보내지 않는 것', '이름, 학번, 학교, 결과지 사진'], ['받는 곳', esc(AI.info.name) + ' (' + esc(AI.info.country) + ')'], ['시기·방법', '질문할 때마다 암호화된 인터넷 연결로 전송'], ['목적·보관', '답변 작성, ' + esc(AI.info.keep)], ['거부', '동의하지 않아도 기본 코치는 그대로 쓸 수 있어요']]) + '<div class="qs">' + chip('extgo', m.id, '동의하고 보내기') + chip('extno', m.id, '보내지 않기') + '</div></div>';
    return '<div class="ans"><div class="txt"><b>이 질문은 기본 코치가 정확히 답하기 어려워요.</b> 아래 글을 복사해 평소 쓰는 AI 앱에 붙여 넣으면 물어볼 수 있어요. 이름, 학번, 학교는 들어가지 않아요.' + (X.st === 'err' ? ' 외부 AI 연결에 실패했어요.' : '') + '</div>' +
      '<label class="inc"><input type="checkbox" data-inc="' + m.id + '"' + (X.inc ? ' checked' : '') + '> 내 요약(나이대, BMI, 목표, 운동량)도 넣기</label><div class="copy">' + esc(ask(m.q, lv, f, X.inc)) + '</div><div class="qs">' + chip('copy', m.id, '질문 복사하기') + (okAI ? chip('ext', m.id, '외부 AI에게 묻기') : '') + '</div></div>';
  }

  function answer(m, f, lv, c) {
    const al = D.ALERTS.find((a) => a.id === m.k); if (al) return '<div class="ans stop" role="alert"><div class="txt">' + al.txt + '</div></div>';
    const t = T[m.k]; if (!t) return free(m, f, lv);
    if (c.off.indexOf(t.id) >= 0) return '<div class="ans"><div class="txt">이 주제는 지금 답변하지 않아요. 수업 시간에 교수님께 질문해 주세요.</div></div>';
    const lack = lacking(t, f);
    if (lack.length) { const u = lack.filter((k) => !(k === 'w' && lack.indexOf('targetK') >= 0)).map((k) => NEED[k]).filter((x, i, a) => a.findIndex((y) => y[0] === x[0]) === i); return '<div class="ans"><div class="txt"><b>먼저 필요한 것: ' + u.map((x) => x[0]).join(', ') + '</b><br>입력하면 내 기록에 맞게 알려 드릴게요.</div><div class="qs">' + u.filter((x, i, a) => a.findIndex((y) => y[1] === x[1]) === i).map((x) => '<a class="chip2 lk" href="' + x[1] + '">' + (x === NEED.log ? '식사·운동 기록하기' : x[0] + ' 입력하기') + '</a>').join('') + '</div></div>'; }
    const tb = t.tables(f).filter((x) => x && x[2] && x[2].length), ch = t.chart ? chart(f) : '';
    const vs = tb.map((x) => x[0]).concat(ch ? ['그래프'] : []), v = Math.min(S.view[m.id] || 0, Math.max(0, vs.length - 1)), op = S.open[m.id], M = mats(t, c);
    let h = '<div class="ans' + (t.stop ? ' stop' : '') + '"><div class="src"><span>참고한 기록: ' + t.used + '</span></div><div class="txt">' + t.a[lv](f) + '</div>';
    if (t.scope === 'nu' && t.id === 'meal' && !f.hasFood) h += '<div class="hint">오늘 식사 기록이 없어 하루 전체 목표로 계산했어요. <a href="#/coach/log">식사 기록하기</a></div>';
    if (f.safety.length && t.scope !== 'bd') h += '<div class="box warn">' + f.safety.map(esc).join('<br>') + '</div>';
    if (c.notes[t.id]) h += '<div class="box prof"><b>교수님 설명</b><br>' + esc(c.notes[t.id]).replace(/\n/g, '<br>') + '</div>';
    if (vs.length > 1) h += '<div class="more2">' + vs.map((x, i) => chip('view', i, x, v === i, ' data-i="' + m.id + '"')).join('') + '</div>';
    if (vs.length) h += v < tb.length ? table(tb[v][1], tb[v][2]) : ch;
    if (t.id === 'diet') h += '<div class="hint">목표와 차이가 있으면 밥의 양을 조절하세요. 알레르기가 있는 음식은 빼고 바꾸세요.</div>';
    const B = [['why', '왜 그런가요?'], ['theory', '운동생리학 이론'], ['calc', '계산 과정'], ['refs', '근거·참고문헌']].concat(M.length ? [['lec', '강의자료']] : [], [['quiz', '퀴즈']]);
    h += '<div class="more2">' + B.map(([k, n]) => '<button type="button" class="chip2' + on(op === k) + '" aria-expanded="' + (op === k) + '" data-a="open" data-i="' + m.id + '" data-v="' + k + '">' + n + '</button>').join('') + (f.sample ? '' : chip('mis', t.id, '미션에 추가')) + '</div>';
    if (op) {
      const z = S.quiz[m.id], q = t.quiz;
      h += '<div class="box">' + ({ why: () => t.why, theory: () => t.theory, calc: () => { const a = t.calc(f).filter(Boolean); return a.length ? '<ul>' + a.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '계산에 쓴 값이 없어요.'; }, refs: () => refHtml(t, f), lec: () => M.map(matHtml).join(''),
        quiz: () => q[0] + '<div class="more2">' + q[1].map((o, j) => chip('quiz', j, o, z === j, ' data-i="' + m.id + '"')).join('') + '</div>' + (z == null ? '' : '<p>' + (z === q[2] ? '정답이에요. ' : '아쉬워요. 정답은 ‘' + q[1][q[2]] + '’예요. ') + q[3] + '</p>') }[op] || (() => ''))() + '</div>';
    }
    if (!f.sample) {
      const links = { meal: ['사진·검색으로 식사 기록', '#/coach/log'], nutri: ['식사 기록 보기', '#/coach/log'], plan: ['운동 기록하기', '#/coach/log'], body: ['체성분 분석실 열기', '#/body'], review: ['주간·월간 리포트', '#/coach/report'] }[t.id];
      h += '<div class="src">' + (links ? '<a href="' + links[1] + '">' + links[0] + '</a>' : '') + '<button type="button" class="linkbtn" data-a="rep" data-v="' + m.id + '" aria-expanded="' + !!S.rep[m.id] + '">답변이 이상해요</button></div>';
      if (S.rep[m.id]) h += '<div class="box">어떤 점이 이상한가요?<div class="more2">' + ['수업 내용과 달라요', '계산이 이상해요', '이해하기 어려워요', '위험해 보여요'].map((r) => chip('repgo', r, r, null, ' data-i="' + m.id + '"')).join('') + '</div><div class="hint">주제와 이유만 담긴 글이 만들어져요. 내 건강 기록은 들어가지 않아요. 교수님께 보내 주세요.</div></div>';
    }
    return h + '</div>';
  }

  // ---------- 학생 화면 ----------
  const fig = (s) => (window.App && window.App.figure ? window.App.figure(s) : '');
  const tabs = (sub) => '<nav class="ctabs aict" aria-label="AI 코치 메뉴">' + [['', '오늘'], ['chat', '상담'], ['past', '지난 상담']].map(([k, n]) => '<a href="#/aicoach' + (k ? '/' + k : '') + '" class="' + (sub === k ? 'on' : '') + '"' + (sub === k ? ' aria-current="page"' : '') + '>' + n + '</a>').join('') + '</nav>';
  const questions = (c, not) => { const L = D.TOPICS.filter((t) => c.off.indexOf(t.id) < 0 && t.id !== not); return '<div class="qs">' + L.slice(0, S.all ? 99 : 5).map((t) => chip('ask', t.id, t.q)).join('') + (S.all ? '' : chip('all', '', '질문 더 보기 +' + (L.length - 5), null, ' style="background:#E5E0FF"')) + '</div>'; };
  const lvBar = (c, lv) => { const a = Object.keys(LV).filter((k) => c.levels[k]); return a.length < 2 ? '' : '<div class="lvb" role="group" aria-label="답변 수준">' + a.map((k) => chip('lv', k, LV[k], lv === k)).join('') + '</div>'; };

  function vToday(st, c, f) {
    const p = prof(), name = p.name ? esc(p.name) + '님, ' : '', X = f.G ? C.explain(f.d) : null;
    const hello = !f.G ? '목표와 기본 정보를 넣으면 나에게 맞게 코칭할 수 있어요.' : f.tired ? '오늘은 피곤한 날이네요. 쉬는 것도 훈련이에요.' : f.F.today.why;
    let h = '<div class="hello"><div class="fig">' + fig(88) + '</div><div class="bub">' + name + esc(hello) + '</div></div>';
    if (!f.G) return h + '<a class="big lnk" href="#/coach/setup">목표와 기본 정보 넣기</a><h2 class="h2">이런 질문을 할 수 있어요</h2>' + questions(c);
    const tl = (n, v, u, r) => '<div class="tl"><small>' + n + '</small><b>' + v + '</b> <span>' + u + '</span>' + (r == null ? '' : '<div class="bar" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(r * 100)) + '%"></i></div>') + '</div>';
    const R = f.R, P = f.P, Q = P.raw;
    h += '<section class="card"><div class="more2" role="group" aria-label="기간">' + Object.entries(PER).map(([k, x]) => chip('per', k, x[0], st.per === k)).join('') + '</div><div class="tiles">' +
      (st.per === 'd' ? tl('섭취', n0(f.today.kcal), '/ ' + n0(f.targetK) + ' kcal', f.today.kcal / f.targetK) + tl('단백질', n0(f.today.p), '/ ' + n0(f.targetP) + ' g', f.today.p / f.targetP) + tl('운동', R.min, '분') + tl('걸음 수', R.steps == null ? '-' : n0(R.steps), R.steps == null ? '기록 없음' : '/ 7,000보', R.steps == null ? null : R.steps / 7000)
        : tl('유산소(주당)', n0(P.aer), '/ ' + f.G.aerGoal + '분', P.aer / f.G.aerGoal) + tl('근력(주당)', n1(P.str), '/ ' + f.G.strGoal + '일', P.str / f.G.strGoal) + tl('평균 섭취', Q.comp.length ? n0(Q.intake) : '-', Q.comp.length ? 'kcal (' + Q.comp.length + '일)' : '끝낸 기록 없음') + tl('기록한 날', P.logged, '일')) + '</div></section>';
    if (!f.feel) h += '<section class="card"><p class="qtx">오늘 컨디션은 어때요?</p><div class="more2">' + [['good', '좋음'], ['ok', '보통'], ['bad', '피곤']].map((x) => chip('feel', x[0], x[1])).join('') + '</div></section>';
    const F = f.F.today, a = c.off;
    h += '<section class="card"><h2 class="h2">오늘의 추천</h2>' + (a.indexOf('plan') < 0 ? '<button type="button" class="rec" style="background:#D9F6EE" data-a="ask" data-v="plan"><span>' + esc(F.t) + '<small>' + esc(F.rpe) + '</small></span>보기</button>' : '') + (a.indexOf('meal') < 0 ? '<button type="button" class="rec" style="background:#FFF1C7" data-a="ask" data-v="meal"><span>' + (f.leftK > 150 ? esc(f.pick.name) + '<small>오늘 남은 양 약 ' + n0(f.leftK) + ' kcal · 단백질 ' + n0(f.leftP) + ' g</small>' : '오늘 목표 열량을 채웠어요<small>배고프면 가볍게 더 먹어도 괜찮아요</small>') + '</span>보기</button>' : '') + '</section>';
    if (X && X.warn.length) h += '<section class="card warnc"><h2 class="h2">확인해 주세요</h2>' + X.warn.slice(0, 2).map((x) => '<p>' + esc(x) + '</p>').join('') + '</section>';
    const M = C.todayMissions(f.d);
    h += '<section class="card"><h2 class="h2">오늘의 미션 ' + M.filter((m) => m.on).length + '/' + M.length + '</h2>' + M.map((m) => '<label class="ms"><input type="checkbox" data-mis="' + esc(m.k) + '"' + (m.on ? ' checked' : '') + (m.k === 'log' ? ' disabled' : '') + '> ' + esc(m.t) + '</label>').join('') + '</section>';
    return h + '<h2 class="h2">추천 질문</h2>' + questions(c);
  }

  function vChat(st, c, f, lv) {
    const L = st.log.filter((m) => m.d === f.d), last = L[L.length - 1];
    let h = lvBar(c, lv) + '<div class="hint">교육용 안내이며 의학적 진단이 아니에요. 상담 내용은 이 기기에만 저장되고 교수님께 보이지 않아요.</div>';
    if (!L.length) h += '<div class="hello"><div class="fig">' + fig(88) + '</div><div class="bub">무엇이 궁금하세요?</div></div>';
    const F = {}; const ff = (p) => F[p] || (F[p] = p === st.per ? f : ((P) => Object.assign({}, f, { P: P, has: Object.assign({}, f.has, { log: P.enough }) }))(periodFacts(p)));
    h += L.map((m) => { const per = m.per || 'w'; return '<div class="meq" id="q' + m.id + '">' + esc(m.q) + '</div>' + (T[m.k] && T[m.k].period ? '<div class="more2">' + Object.entries(PER).filter(([k]) => k !== 'd').map(([k, x]) => chip('mper', k, x[0], (per === 'd' ? 'w' : per) === k, ' data-i="' + m.id + '"')).join('') + '</div>' : '') + answer(m, ff(per), lv, c); }).join('');
    h += '<h2 class="h2">' + (L.length ? '더 물어보기' : '추천 질문') + '</h2>' + questions(c, last && last.k);
    return h + '<form class="send" id="aiform"><input id="aiq" autocomplete="off" maxlength="200" placeholder="궁금한 것을 적어 주세요" aria-label="질문"><button>보내기</button></form>';
  }
  function vPast(st, f) {
    const L = st.log.filter((m) => m.d !== f.d).slice().reverse();
    if (!L.length) return U.empty('지난 상담이 아직 없어요.');
    return L.map((m) => '<section class="card"><small class="hint">' + (+m.d.slice(5, 7)) + '월 ' + (+m.d.slice(8)) + '일</small><p class="qtx">' + esc(m.q) + '</p>' + (m.txt ? '<p>' + esc(m.txt) + '</p>' : '') + '<div class="src"><button type="button" class="linkbtn" data-a="again" data-v="' + m.id + '">지금 기록으로 다시 묻기</button><button type="button" class="linkbtn" data-a="del" data-v="' + m.id + '">삭제</button></div></section>').join('') + '<button type="button" class="linkbtn" data-a="' + (S.wipe ? 'wipe' : 'wipe1') + '" style="align-self:center">' + (S.wipe ? '한 번 더 누르면 모두 삭제해요' : '지난 상담 모두 삭제') + '</button>';
  }

  // ---------- 교수자 관리 ----------
  const sw = (k, v, n, d) => '<div class="set"><span>' + n + (d ? '<small>' + d + '</small>' : '') + '</span><button type="button" class="sw2" role="switch" aria-checked="' + !!v + '" aria-label="' + esc(n) + '" data-a="sw" data-v="' + k + '"></button></div>';
  function vAdmin(c) {
    const Z = S.at; let h = '<nav class="ctabs aict" aria-label="코치 관리 메뉴">' + [['set', '설정'], ['mat', '자료'], ['ans', '답변 검토']].map(([k, n]) => '<button type="button" class="' + on(Z.tab === k).trim() + '"' + pr(Z.tab === k) + ' data-a="atab" data-v="' + k + '">' + n + '</button>').join('') + '</nav>';
    if (Z.tab === 'set') {
      h += '<section class="card">' + sw('on', c.on, 'AI 코치 사용') + '</section><section class="card"><h2 class="h2">교과목</h2>' + A.courses.map((x) => sw('c.' + x.id, c.courses.indexOf(x.id) >= 0, esc(x.name))).join('') + '</section>';
      h += '<section class="card"><h2 class="h2">답변할 주제</h2>' + D.TOPICS.filter((t) => t.id !== 'fast').map((t) => sw('t.' + t.id, c.off.indexOf(t.id) < 0, t.label, t.q)).join('') + '</section><section class="card"><h2 class="h2">답변 수준</h2>' + Object.keys(LV).map((k) => sw('l.' + k, c.levels[k], LV[k])).join('') + '</section>';
      h += '<section class="card"><h2 class="h2">하루 질문 횟수</h2><div class="set"><span>학생별 제한</span><div class="stp"><button type="button" data-a="lim" data-v="-1" aria-label="줄이기">−</button><b>' + (c.dayLimit ? c.dayLimit + '회' : '없음') + '</b><button type="button" data-a="lim" data-v="1" aria-label="늘리기">+</button></div></div></section>';
    } else if (Z.tab === 'mat') {
      h += '<section class="card"><h2 class="h2">자료 등록</h2><input class="inp1" id="mt" maxlength="80" placeholder="자료 이름" aria-label="자료 이름"><div class="more2">' + KIND.map((x, i) => chip('kind', i, x, Z.kind === i)).join('') + '</div><textarea class="inp1" id="mx" rows="4" maxlength="800" placeholder="학생에게 보여 줄 핵심 내용" aria-label="핵심 내용"></textarea><input class="inp1" id="mu" type="url" maxlength="300" placeholder="자료 주소 https:// (선택)" aria-label="자료 주소"><p>이 자료를 보여 줄 주제</p><div class="more2">' + D.TOPICS.map((t) => chip('mtop', t.id, t.label, (Z.tops || []).indexOf(t.id) >= 0)).join('') + '</div><button type="button" class="big" data-a="madd">등록하기</button><p class="hint">이 내용은 공개된 앱 주소에 올라갑니다. 저작권이 있는 원문이나 학생 정보는 넣지 마세요.</p></section>';
      h += c.materials.length ? c.materials.map((m, i) => '<section class="card">' + matHtml(m) + '<p class="hint">' + m.topics.map((k) => T[k] ? T[k].label : '').filter(Boolean).join(', ') + '</p>' + sw('m.' + i, m.on !== false, '답변에 보이기') + '<button type="button" class="linkbtn" data-a="mdel" data-v="' + i + '">삭제</button></section>').join('') : U.empty('등록한 자료가 없습니다.');
    } else {
      const t = T[Z.topic], m = { id: 'adm', k: t.id, q: t.q };
      h += '<section class="card"><p>학생이 보게 될 답변을 가상 학생 예시로 확인하고, 부족하거나 다른 점은 아래에 설명을 덧붙일 수 있습니다.</p><div class="more2">' + D.TOPICS.map((x) => chip('atop', x.id, x.label + (c.notes[x.id] ? ' ·' : ''), Z.topic === x.id)).join('') + '</div><div class="more2">' + Object.keys(LV).map((k) => chip('alv', k, LV[k], Z.lv === k)).join('') + '</div></section>';
      const f = sample(), t2 = Object.assign({}, t, { tables: () => [], chart: false, calc: () => ['학생 화면에는 그 학생의 값으로 계산 과정이 나옵니다.'] }), old = T[t.id];
      T[t.id] = t2; h += '<div class="meq">' + t.q + '</div>' + answer(m, f, Z.lv, Object.assign({}, c, { off: [] })); T[t.id] = old;
      h += '<section class="card"><h2 class="h2">교수님 설명 덧붙이기</h2><textarea class="inp1" id="note" rows="4" maxlength="500" aria-label="교수님 설명">' + esc(c.notes[t.id] || '') + '</textarea><button type="button" class="big" data-a="note">저장하기</button>' + (t.id === 'fast' ? '' : sw('t.' + t.id, c.off.indexOf(t.id) < 0, '이 주제에 답변하기')) + '</section>';
    }
    const diff = JSON.stringify(c) !== JSON.stringify(deployed);
    return h + '<section class="card"><h2 class="h2">학생 화면에 적용</h2><p>' + (diff ? '<b>아직 학생에게 적용되지 않은 변경이 있습니다.</b> ' : '지금 설정이 학생 화면과 같습니다. ') + '설정 파일을 내려받아 저장소의 js 폴더에 덮어쓰고 Commit(저장), Push(올리기)하면 모든 학생에게 적용됩니다.</p><button type="button" class="big" data-a="dl">설정 파일 내려받기</button>' + (diff ? '<button type="button" class="linkbtn" data-a="reset" style="align-self:center">변경 취소</button>' : '') + '</section>';
  }

  // ---------- 화면 갱신 ----------
  function draw(top) {
    const el = document.getElementById('aibox'); if (!el) return;
    const st = store(), c = cfg(), p = prof(), y = window.scrollY, keep = {};
    ['aiq', 'mt', 'mx', 'mu'].forEach((k) => { const e = document.getElementById(k); if (e) keep[k] = e.value; });
    let h;
    if (S.sub === 'admin') h = teacher() ? vAdmin(c) : U.empty('교수자만 볼 수 있어요.');
    else if (!c.on || (!teacher() && c.courses.indexOf(p.course) < 0)) h = (teacher() ? '<a class="pill lnk" href="#/aicoach/admin">코치 관리</a>' : '') + U.empty('지금은 AI 코치를 사용할 수 없어요.');
    else { const f = facts(st.per), lv = lvOf(st, c); h = (teacher() ? '<a class="pill lnk" href="#/aicoach/admin">코치 관리</a>' : '') + tabs(S.sub) + (S.sub === 'chat' ? vChat(st, c, f, lv) : S.sub === 'past' ? vPast(st, f) : vToday(st, c, f)); }
    el.innerHTML = h;
    Object.keys(keep).forEach((k) => { const e = document.getElementById(k); if (e) e.value = keep[k]; });
    if (!top) window.scrollTo(0, y);
  }
  const toQ = (id) => { const e = document.getElementById('q' + id); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 74); };
  const plain = (h) => { const e = document.createElement('div'); e.innerHTML = h; return e.textContent; };
  function classify(q) {
    const a = D.ALERTS.find((x) => x.kw.test(q)); if (a) return a.id;
    return D.ORDER.find((k) => T[k].kw.test(q)) || 'free';
  }
  function send(q, k) {
    const st = store(), c = cfg(), d = today();
    k = k || classify(q);
    const free0 = (x) => x === 'fast' || D.ALERTS.some((a) => a.id === x), safe = free0(k);
    if (c.dayLimit && !safe && st.log.filter((m) => m.d === d && !free0(m.k)).length >= c.dayLimit) { U.toast('오늘 질문 ' + c.dayLimit + '회를 모두 사용했어요'); return false; }
    const m = { id: Date.now().toString(36), d: d, q: q, k: k, per: st.per === 'd' ? 'w' : st.per };
    const al = D.ALERTS.find((a) => a.id === k), t = T[k];
    if (al) m.txt = plain(al.txt); else if (t && c.off.indexOf(k) < 0) { const f = facts(m.per); if (!lacking(t, f).length) m.txt = plain(t.a[lvOf(st, c)](f)); }
    st.log = st.log.concat(m).slice(-200); write(KEY, st);
    if (S.sub === 'chat') { draw(); toQ(m.id); } else { S.jump = m.id; location.hash = '#/aicoach/chat'; }
    return true;
  }
  const copy = (t, msg) => { const bad = () => U.toast('글을 길게 눌러 복사하세요'); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => U.toast(msg), bad); else bad(); };
  const setCfg = (fn) => { const c = cfg(); fn(c); write(DKEY, c); draw(); };

  const ACT = {
    ask: (v) => send(T[v].q, v), all: () => { S.all = true; draw(); },
    lv: (v) => { const s = store(); s.lv = v; write(KEY, s); draw(); },
    per: (v) => { const s = store(); s.per = v; write(KEY, s); draw(); },
    mper: (v, i) => { const s = store(); s.log.forEach((m) => { if (m.id === i) m.per = v; }); write(KEY, s); draw(); },
    feel: (v) => { const d = today(), x = C.dayInfo(d); x.feel = v; C.saveDay(d, x); draw(); },
    view: (v, i) => { S.view[i] = +v; draw(); }, open: (v, i) => { S.open[i] = S.open[i] === v ? '' : v; draw(); }, quiz: (v, i) => { S.quiz[i] = +v; draw(); },
    mis: (v) => { const d = today(); C.todayMissions(d); const x = C.dayInfo(d), t = T[v].mission; if (x.plan.some((m) => m[1] === t)) return U.toast('이미 있는 미션이에요'); x.plan.push(['ai-' + v, t]); C.saveDay(d, x); U.toast('오늘의 미션에 넣었어요'); },
    copy: (v) => { const s = store(), m = s.log.find((x) => x.id === v); copy(ask(m.q, lvOf(s, cfg()), facts('w'), (S.ext[v] || {}).inc), '복사했어요'); },
    rep: (v) => { S.rep[v] = !S.rep[v]; draw(); },
    repgo: (v, i) => { const s = store(), m = s.log.find((x) => x.id === i), t = '[AI 코치 답변 확인 요청]\n주제: ' + T[m.k].label + '\n답변 수준: ' + LV[lvOf(s, cfg())] + '\n이유: ' + v; S.rep[i] = false; draw(); if (navigator.share) navigator.share({ text: t }).catch((e) => { if (e.name !== 'AbortError') copy(t, '복사했어요. 교수님께 보내 주세요'); }); else copy(t, '복사했어요. 교수님께 보내 주세요'); },
    ext: (v) => { S.ext[v] = Object.assign({}, S.ext[v], { st: 'ask' }); draw(); }, extno: (v) => { S.ext[v] = {}; draw(); },
    extgo: (v) => { const s = store(), m = s.log.find((x) => x.id === v); S.ext[v] = { st: 'wait' }; draw(); Promise.resolve().then(() => window.CoachAI.ask({ question: m.q, level: lvOf(s, cfg()), summary: summary(facts('w')) })).then((t) => { S.ext[v] = { st: 'done', txt: String(t) }; draw(); }, () => { S.ext[v] = { st: 'err' }; draw(); }); },
    again: (v) => { const m = store().log.find((x) => x.id === v); send(m.q, m.k); },
    del: (v) => { const s = store(); s.log = s.log.filter((m) => m.id !== v); write(KEY, s); draw(); },
    wipe1: () => { S.wipe = true; draw(); }, wipe: () => { const s = store(), d = today(); s.log = s.log.filter((m) => m.d === d); write(KEY, s); S.wipe = false; draw(); },
    // 교수자
    atab: (v) => { S.at.tab = v; draw(true); window.scrollTo(0, 0); }, atop: (v) => { S.at.topic = v; S.open.adm = ''; delete S.quiz.adm; draw(); }, alv: (v) => { S.at.lv = v; draw(); }, kind: (v) => { S.at.kind = +v; draw(); },
    mtop: (v) => { const a = S.at.tops || []; S.at.tops = a.indexOf(v) >= 0 ? a.filter((x) => x !== v) : a.concat(v); draw(); },
    lim: (v) => setCfg((c) => { c.dayLimit = Math.max(0, Math.min(50, c.dayLimit + +v)); }),
    sw: (v) => { const k = v.split('.')[1], a = v[0]; const flip = (l) => l.indexOf(k) >= 0 ? l.filter((x) => x !== k) : l.concat(k); if (a === 'l' && cfg().levels[k] && Object.keys(LV).filter((x) => cfg().levels[x]).length === 1) return U.toast('하나는 켜 두어야 합니다'); setCfg((c) => { if (v === 'on') c.on = !c.on; else if (a === 'c') c.courses = flip(c.courses); else if (a === 't') c.off = flip(c.off); else if (a === 'l') c.levels[k] = !c.levels[k]; else if (a === 'm') c.materials[k].on = c.materials[k].on === false; }); },
    madd: () => { const g = (i) => document.getElementById(i).value.trim(), t = g('mt'), u = g('mu'), tp = S.at.tops || []; if (!t) return U.toast('자료 이름을 적어 주세요'); if (!tp.length) return U.toast('보여 줄 주제를 골라 주세요'); if (u && !safeUrl(u)) return U.toast('주소는 https:// 로 시작해야 합니다'); const m = { title: t, kind: S.at.kind, text: g('mx'), url: u, topics: tp, on: true }; ['mt', 'mx', 'mu'].forEach((i) => { document.getElementById(i).value = ''; }); S.at.tops = []; setCfg((c) => c.materials.push(m)); U.toast('등록했습니다'); },
    mdel: (v) => setCfg((c) => c.materials.splice(+v, 1)),
    note: () => { const x = document.getElementById('note').value.trim(); setCfg((c) => { if (x) c.notes[S.at.topic] = x; else delete c.notes[S.at.topic]; }); U.toast('저장했습니다'); },
    reset: () => { localStorage.removeItem(DKEY); draw(); U.toast('학생 화면과 같은 설정으로 되돌렸습니다'); },
    dl: () => { const t = '/* AI 코치 설정: 교수자 화면(AI 코치 → 코치 관리)에서 만든 파일로 바꿔 넣으면 학생 화면에 적용됩니다. */\nwindow.AICOACH_SETTINGS = ' + JSON.stringify(cfg(), null, 2).replace(/\u2028|\u2029/g, ' ') + ';\n', a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/javascript' })); a.download = 'ai-coach-settings.js'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  };

  window.Views = window.Views || {};
  window.Views.aicoach = {
    title: '나만의 AI 코치',
    render: function (root, sub) {
      S.sub = ['chat', 'past', 'admin'].indexOf(sub) >= 0 ? sub : ''; S.wipe = false;
      U.subHeader(S.sub === 'admin' ? '코치 관리' : '나만의 AI 코치', S.sub === 'admin' ? '#/aicoach' : '#/home');
      U.body().innerHTML = '<div class="aic" id="aibox"></div>';
      const el = document.getElementById('aibox');
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) ACT[b.dataset.a](b.dataset.v, b.dataset.i); });
      el.addEventListener('submit', (e) => { e.preventDefault(); const i = document.getElementById('aiq'), q = i.value.trim(); if (!q) return; i.value = ''; if (!send(q)) i.value = q; });
      el.addEventListener('change', (e) => {
        const k = e.target.dataset.mis, x = e.target.dataset.inc;
        if (k) { const d = today(), v = C.dayInfo(d); v.ms[k] = e.target.checked; C.saveDay(d, v); if (e.target.checked && window.Progress) window.Progress.award('mis'); draw(); }
        if (x) { S.ext[x] = Object.assign({}, S.ext[x], { inc: e.target.checked }); draw(); }
      });
      draw(true);
      if (S.jump) { const j = S.jump; S.jump = null; setTimeout(() => toQ(j), 0); }
    }
  };
  window.AICoach = { facts: facts, classify: classify, sample: sample, diets: diets };
})();
