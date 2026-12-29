/* =========================================================
   건강 코칭 센터: 화면
   오늘(today) · 기록(log) · 코치(plan) · 리포트(report) · 성장(grow) · 내 정보(setup)
   - 원칙: 결론 먼저, 짧게. 계산 과정·이유·참고문헌은 버튼(펼치기)으로.
   ========================================================= */
(function () {
  const U = window.UI, C = window.Coach, D = window.COACH_DATA, esc = U.esc, fmt = C.fmt, r1 = C.r1;
  const S = { date: C.today(), log: 'food', meal: '', unit: 'w', plan: 'fit', at: C.today() };
  const COL = { a: '#5B6CD9', b: '#E8604A', c: '#1A9E80' }; // 검증한 색 순서: 섭취·탄수화물 / 소비·단백질 / 지방·기타
  const DOW = '일월화수목금토';
  const n0 = (v) => (v == null ? '자료 없음' : fmt(v));
  const card = (t, h, cls) => '<section class="card' + (cls ? ' ' + cls : '') + '">' + (t ? '<h2 class="h2">' + t + '</h2>' : '') + h + '</section>';
  const more = (t, h, id) => '<details class="more"' + (id ? ' id="' + id + '"' : '') + '><summary>' + t + '</summary><div>' + h + '</div></details>';
  const refs = (ks) => ks.filter((k) => D.refs[k]).length ? more('📚 참고문헌', '<ol>' + ks.filter((k) => D.refs[k]).map((k) => '<li>' + esc(D.refs[k]) + '</li>').join('') + '</ol>') : '';
  const ul = (a, n) => '<ul class="cl">' + a.slice(0, n || 9).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  const bar = (p, c) => '<div class="xp"><i style="width:' + Math.max(0, Math.min(100, p || 0)) + '%' + (c ? ';background:' + c : '') + '"></i></div>';
  const inp = (id, label, unit, v, at) => '<label class="field"><span>' + label + '</span><span class="inp"><input id="' + id + '" type="number" inputmode="decimal" value="' + esc(v == null ? '' : v) + '" ' + (at || 'min="0" step="any"') + '><em>' + unit + '</em></span></label>';
  const pills = (name, opts, cur) => '<div class="seg">' + opts.map(([v, l]) => '<button type="button" class="pill' + (String(v) === String(cur) ? ' on' : '') + '" aria-pressed="' + (String(v) === String(cur)) + '" data-p="' + name + '" data-v="' + v + '">' + l + '</button>').join('') + '</div>';
  const label = (d) => { const x = C.toDate(d); return (x.getMonth() + 1) + '월 ' + x.getDate() + '일 (' + DOW[x.getDay()] + ')' + (d === C.today() ? ' · 오늘' : ''); };
  const dateNav = () => '<div class="dnav"><button type="button" data-a="prev" aria-label="전날">◀</button><b>' + label(S.date) + '</b><button type="button" data-a="next" aria-label="다음 날"' + (S.date >= C.today() ? ' disabled' : '') + '>▶</button></div>';
  const fig = (w) => (window.App && window.App.figure ? window.App.figure(w) : '');
  const TABS = [['', '오늘'], ['log', '기록'], ['plan', '코치'], ['report', '리포트'], ['grow', '성장']];
  const val = (id) => { const e = document.getElementById(id); return e ? e.value : ''; };
  const numv = (id) => { const n = parseFloat(String(val(id)).replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; };

  // ---------- 그래프 (SVG) ----------
  const nice = (m) => { const p = Math.pow(10, Math.floor(Math.log10(m || 1))); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= m) || m; };
  function tableOf(xs, ss, unit) { return more('표로 보기', '<table class="tb num"><tr><th>날짜</th>' + ss.map((s) => '<th>' + esc(s.name) + '</th>').join('') + '</tr>' + xs.map((x, i) => (ss.some((s) => s.v[i] != null) ? '<tr><td>' + esc(x) + '</td>' + ss.map((s) => '<td>' + (s.v[i] == null ? '–' : (Math.abs(s.v[i]) < 100 && s.v[i] % 1 ? r1(s.v[i]) : fmt(s.v[i]))) + '</td>').join('') + '</tr>' : '')).join('') + '</table><p class="hint">단위: ' + unit + '</p>'); }
  // kind: 'bars' 나란한 막대, 'stack' 쌓은 막대, 'line' 선
  function chart(title, kind, xs, ss, unit, opt) {
    opt = opt || {};
    const all = [].concat(...ss.map((s) => s.v)).filter((v) => v != null);
    if (!all.length) return '<figure class="chart"><figcaption>' + title + '</figcaption><p class="hint">아직 그릴 기록이 없어요.</p></figure>';
    const W = 340, H = 168, L = 38, B = 22, T = 14, pw = W - L - 8, ph = H - B - T, n = xs.length, bw = pw / n;
    let hi, lo;
    if (kind === 'line') { hi = Math.max(...all, opt.zero ? 0 : -1e9); lo = Math.min(...all, opt.zero ? 0 : 1e9); const g = (hi - lo) * 0.15 || Math.max(1, Math.abs(hi) * 0.02); if (!(opt.zero && hi === 0)) hi += g; if (!(opt.zero && lo === 0)) lo -= g; }
    else { lo = 0; hi = nice(Math.max(kind === 'stack' ? Math.max(...xs.map((_, i) => ss.reduce((a, s) => a + (s.v[i] || 0), 0))) : Math.max(...all), opt.ref || 0) * 1.02); }
    const y = (v) => T + ph - (v - lo) / (hi - lo) * ph, cx = (i) => L + bw * i + bw / 2;
    const ticks = kind === 'line' ? [lo, (lo + hi) / 2, hi] : [0, hi / 2, hi];
    let g = ticks.map((t) => '<line x1="' + L + '" x2="' + (W - 8) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="#E2E5F0"/><text x="' + (L - 4) + '" y="' + (y(t) + 3) + '" text-anchor="end" font-size="9" fill="#5A5F8C">' + (hi - lo < 20 ? r1(t) : fmt(t)) + '</text>').join('');
    const step = Math.ceil(n / 8);
    g += xs.map((x, i) => (n <= 8 || i % step === 0 ? '<text x="' + cx(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" fill="#5A5F8C">' + esc(x) + '</text>' : '')).join('');
    const col = (x, yy, w, h, c, round) => { if (h <= 0) return ''; const r = round ? Math.min(4, w / 2, h) : 0; return '<path d="M' + x + ' ' + (yy + h) + 'V' + (yy + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (yy + h) + 'z" fill="' + c + '"/>'; };
    if (kind === 'bars') { const w = Math.max(1.5, Math.min(14, (bw * 0.76 - 2 * (ss.length - 1)) / ss.length)), tw = w * ss.length + 2 * (ss.length - 1); xs.forEach((_, i) => ss.forEach((s, k) => { if (s.v[i] != null) g += col(cx(i) - tw / 2 + k * (w + 2), y(s.v[i]), w, y(0) - y(s.v[i]), s.c, true); })); }
    if (kind === 'stack') { const w = Math.max(2, Math.min(22, bw * 0.66)); xs.forEach((_, i) => { let b = 0; const last = ss.map((s) => (s.v[i] || 0) > 0).lastIndexOf(true); ss.forEach((s, k) => { const v = s.v[i] || 0; if (v > 0) { const top = y(b + v), h = y(b) - top - (b > 0 ? 2 : 0); g += col(cx(i) - w / 2, top, w, h, s.c, k === last); b += v; } }); }); }
    if (kind === 'line') { if (opt.zero) g += '<line x1="' + L + '" x2="' + (W - 8) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="#5A5F8C"/>'; ss.forEach((s) => { const p = s.v.map((v, i) => (v == null ? null : [cx(i), y(v), v])).filter(Boolean); g += '<path d="' + p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('') + '" fill="none" stroke="' + s.c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' + p.map((q, i) => (p.length <= 10 || i === p.length - 1 ? '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="4" fill="' + s.c + '" stroke="#fff" stroke-width="2"/>' : '')).join(''); const e = p[p.length - 1]; g += '<text x="' + Math.min(W - 4, e[0] + 2) + '" y="' + (e[1] + (p.length > 1 && p[p.length - 2][1] < e[1] ? 17 : -8)) + '" text-anchor="end" font-size="11" fill="#23264A">' + (Math.abs(e[2]) < 200 && !opt.int ? r1(e[2]) : fmt(e[2])) + '</text>'; }); }
    if (opt.ref) g += '<line x1="' + L + '" x2="' + (W - 8) + '" y1="' + y(opt.ref) + '" y2="' + y(opt.ref) + '" stroke="#4A4F7A" stroke-width="1.5" stroke-dasharray="6 4"/><text x="' + (W - 8) + '" y="' + (y(opt.ref) - 3) + '" text-anchor="end" font-size="10" fill="#4A4F7A">' + esc(opt.refName) + ' ' + fmt(opt.ref) + '</text>';
    // 누르거나 올리면 값이 보이는 칸
    g += xs.map((x, i) => { const v = ss.filter((s) => s.v[i] != null).map((s) => s.name + ' ' + (Math.abs(s.v[i]) < 100 && s.v[i] % 1 ? r1(s.v[i]) : fmt(s.v[i]))).join(' · '); return v ? '<rect class="hit" tabindex="0" data-tip="' + esc((opt.full ? opt.full[i] : x) + ' | ' + v + ' ' + unit) + '" x="' + (L + bw * i) + '" y="' + T + '" width="' + bw + '" height="' + ph + '" fill="transparent"/>' : ''; }).join('');
    return '<figure class="chart"><figcaption>' + title + ' <small class="hint">(' + unit + ')</small></figcaption>' + (ss.length > 1 ? '<div class="lg">' + ss.map((s) => '<span><i style="background:' + s.c + '"></i>' + esc(s.name) + '</span>').join('') + '</div>' : '') +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + '">' + g + '</svg><div class="tip hint" aria-live="polite"></div>' + tableOf(opt.full || xs, ss, unit) + '</figure>';
  }
  function donut(p) {
    const R = 46, L = 2 * Math.PI * R, it = [['탄수화물', p.c, COL.a], ['단백질', p.p, COL.b], ['지방', p.f, COL.c]]; let o = 0;
    return '<div class="dn"><svg viewBox="0 0 120 120" width="116" role="img" aria-label="탄수화물 ' + Math.round(p.c) + '%, 단백질 ' + Math.round(p.p) + '%, 지방 ' + Math.round(p.f) + '%">' + it.map(([, v, c]) => { const l = v / 100 * L, s = '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="' + c + '" stroke-width="18" stroke-dasharray="' + Math.max(0, l - 2) + ' ' + L + '" stroke-dashoffset="' + -o + '" transform="rotate(-90 60 60)"/>'; o += l; return s; }).join('') + '<text x="60" y="64" text-anchor="middle" font-size="13" fill="#23264A">탄단지</text></svg>' +
      '<table class="tb"><tr><th></th><th>내 비율</th><th>적정</th></tr>' + it.map(([n, v, c], i) => '<tr><td><i class="dot" style="background:' + c + '"></i>' + n + '</td><td>' + Math.round(v) + '%</td><td>' + ['50–65%', '10–20%', '15–30%'][i] + '</td></tr>').join('') + '</table></div>';
  }

  // ---------- 오늘 ----------
  function vToday() {
    const d = S.date, X = C.explain(d), R = C.day(d), P = C.profile(), needSetup = !P.goal || R.o.missing.length;
    if (needSetup) return card('🌱 나에게 맞는 코칭을 시작해요', '<div class="cheer">' + fig(90) + '<p>목표와 기본 정보를 넣으면 에너지 균형, 운동, 영양 코칭이 나와요. 1분이면 충분해요.</p></div><a class="big lnk" href="#/coach/setup">시작하기</a>' + '<p class="hint">' + (window.Cloud && window.Cloud.student() ? esc(window.Cloud.where()) : '기록은 이 기기에만 저장되고 밖으로 보내지 않아요.') + '</p>');
    const it = R.it, T = X.T, st = C.streak();
    const cheer = X.warn.length ? '오늘은 무리하지 말고 잘 챙겨 먹고 쉬어요.' : R.complete && R.min ? '기록도 운동도 해냈네요. 꾸준함이 실력이에요!' : R.min ? '움직인 만큼 몸이 기억해요. 식사도 기록해 볼까요?' : R.foods ? '좋아요, 하나씩 채워 가고 있어요.' : '오늘의 첫 기록을 남겨 볼까요?';
    let h = dateNav() + '<div class="cheer card">' + fig(74) + '<p><b>' + esc(cheer) + '</b><br><span class="hint">연속 기록 ' + st + '일 · 목표 「' + esc(T.goal.name) + '」 <a href="#/coach/setup">바꾸기</a></span></p></div>';
    if (X.warn.length) h += '<div class="card warnc"><b>⚠️ 먼저 확인해 주세요</b>' + ul(X.warn) + '</div>';
    const rows = [['총에너지 섭취량', R.foods ? fmt(it.t.kcal) + ' kcal' : '기록 전', R.foods && !R.complete ? '기록 중' : ''], ['총에너지 소비량', fmt(R.tdee) + ' kcal', '추정'], ['에너지 균형', R.complete ? (R.bal > 0 ? '+' : '−') + fmt(Math.abs(R.bal)) + ' kcal' : '식사 기록 후', R.complete ? '추정' : ''], ['단백질 섭취량', it.cover.p >= 0.7 ? fmt(it.t.p) + ' / ' + T.p + ' g' : R.foods ? '자료 부족' : '기록 전', ''], ['걸음 수', R.steps == null ? '기록 전' : fmt(R.steps) + '보', ''], ['운동시간', R.min + '분', '']];
    h += card('🌱 오늘의 건강 리포트', '<table class="tb rep"><tr><th>분석 항목</th><th>오늘의 결과</th></tr>' + rows.map((r) => '<tr><td>' + r[0] + '</td><td><b>' + r[1] + '</b>' + (r[2] ? ' <span class="kt">' + r[2] + '</span>' : '') + '</td></tr>').join('') + '</table>' +
      '<div class="lbl2">목표 섭취량 ' + fmt(T.kcal) + ' kcal 중 ' + fmt(it.t.kcal) + ' kcal</div>' + bar(it.t.kcal / T.kcal * 100, it.t.kcal > T.kcal * 1.15 ? '#E8604A' : '') +
      (R.foods && !R.complete ? '<button type="button" class="pill on" data-a="done">오늘 식사 기록 끝</button>' : !R.foods ? '<button type="button" class="pill on" data-a="golog">식사 기록하기</button>' : '') +
      more('🧮 계산 과정 보기', '<p>총에너지 소비량 = 기초대사량 + 일상 활동 + 운동 + 식이성 열발생</p>' + energyBar(R) + R.stepsText.map((s) => '<div class="calc-steps"><b>' + s[0] + '</b><br>' + esc(s[1]).replace(/\n/g, '<br>') + '</div>').join('') + '<p class="hint">체중은 ' + esc(R.o.wsrc) + ', 기초대사량은 ' + R.bmr.how + '(' + R.bmr.tag + ')을 썼어요. 일상 활동 계수와 보폭은 교육용 가정값이에요. 실제 소비량은 사람마다 달라요.</p>') + refs(['fao', 'levine', 'wester', 'compendium'].concat(R.bmr.ref || [], R.mode === 'watch' ? ['watch'] : [])));
    h += card('🔍 오늘의 결과 해석', '<b class="s5">1. 현재 나의 상태</b><p>' + X.now.slice(0, 2).map(esc).join(' ') + '</p>' + (X.need.length ? '<p class="needp">' + X.need.map(esc).join(' ') + '</p>' : '') + '<b class="s5">2. 잘하고 있는 점 👍</b>' + ul(X.good, 3) + '<b class="s5">3. 개선이 필요한 점</b>' + ul(X.fix, 3) + '<b class="s5">4. 이런 결과가 나타날 수 있는 이유</b><p>' + esc(X.why[0]) + '</p><b class="s5">5. 앞으로의 실천 방법</b>' + ul(X.todo, 3) +
      more('자세히 보기', '<p>' + esc(X.goal) + '</p>' + (X.now.length > 2 ? '<b>더 살펴볼 상태</b>' + ul(X.now.slice(2)) : '') + (X.good.length > 3 ? '<b>더 잘한 점</b>' + ul(X.good.slice(3)) : '') + (X.fix.length > 3 ? '<b>더 살펴볼 점</b>' + ul(X.fix.slice(3)) : '') + (X.why.length > 1 ? '<b>생리학적 이유</b>' + ul(X.why.slice(1)) : '')) + refs(X.refs));
    const F = X.F, N = X.N;
    h += card('🏃 운동 코치', '<p><b>' + F.today.ic + ' 추천: ' + esc(F.today.t) + '</b><br>' + esc(F.today.why) + '</p>' + (F.fb.length ? '<p>' + esc(F.fb[F.fb.length - 1][1]) + '</p>' : '') + '<a class="pill lnk" href="#/coach/plan" data-plan="fit">운동 계획 자세히</a>');
    const low = N.low.filter((x) => x.k === 'p' || x.k === 'fb');
    h += card('🥗 영양 코치', '<p>' + (!R.foods ? '식사를 기록하면 부족한 영양소와 다음 식사를 알려 드려요. 오늘 목표는 <b>' + fmt(T.kcal) + ' kcal, 단백질 ' + T.p + ' g</b>이에요.' : N.rows.find((x) => x.k === 'p').st === 'low' ? '오늘 단백질 목표까지 <b>' + Math.round(N.leftP) + ' g</b>이 부족해요. ' + (N.pFoods.length ? '다음 식사에 ' + N.pFoods.slice(0, 2).map((x) => esc(x.name + ' ' + x.amt + ' ' + x.u + '(단백질 ' + Math.round(x.p) + ' g)')).join(' 또는 ') + '을 더해 보세요.' : '') : low.length ? '식이섬유가 부족해요. ' + esc(N.fFoods[0].name + ' ' + N.fFoods[0].amt + ' g') + '을 더해 보세요.' : N.rows.some((x) => x.st === 'nodata') ? '영양성분 자료가 없는 음식이 많아 부족한 영양소는 판정하지 않았어요.' : '주요 영양소가 목표에 가까워요.') + '</p><a class="pill lnk" href="#/coach/plan" data-plan="nut">영양 계획 자세히</a>');
    const M = C.todayMissions(d), isT = d === C.today();
    h += card('✅ ' + (isT ? '오늘의' : '이날의') + ' 실천 미션', M.map((m) => '<label class="ms"><input type="checkbox" data-ms="' + m.k + '"' + (m.on ? ' checked' : '') + (m.k === 'log' || !isT ? ' disabled' : '') + '> ' + esc(m.t) + '</label>').join(''));
    if (isT) h += card('🎯 내일의 실천 미션', '<ul class="ck">' + C.missions(d).map((m) => '<li>☐ ' + esc(m[1]) + '</li>').join('') + '</ul>');
    return h + '<p class="hint">교육용 안내이며 의학적 진단이 아니에요. 질환이 있거나 통증·어지러움이 있으면 전문가와 상의하세요.</p>';
  }
  function energyBar(R) {
    const p = [['기초대사량', R.bmr.v, '#5B6CD9'], ['일상 활동', R.neat, '#1A9E80'], ['운동', R.eat, '#E8604A'], ['식이성 열발생', R.tef, '#8A8FB0']];
    return '<div class="ebar" aria-hidden="true">' + p.map((x) => (x[1] > 0 ? '<i style="flex:' + x[1] + ';background:' + x[2] + '"></i>' : '')).join('') + '</div><div class="lg">' + p.map((x) => '<span><i style="background:' + x[2] + '"></i>' + x[0] + ' ' + fmt(x[1]) + '</span>').join('') + '</div>';
  }

  // ---------- 기록 ----------
  function vLog() {
    return dateNav() + pills('log', [['food', '🍚 식사'], ['ex', '🏃 운동'], ['act', '👟 활동·체중']], S.log) + '<div id="lb">' + ({ food: lFood, ex: lEx, act: lAct })[S.log]() + '</div>';
  }
  function guessMeal() { const h = new Date().getHours(); return h < 10 ? 'b' : h < 15 ? 'l' : h < 21 ? 'd' : 's'; }
  function lFood() {
    if (!S.meal) S.meal = guessMeal();
    const R = C.intake(S.date), info = C.dayInfo(S.date), t = R.t, T = C.targets(S.date), fav = C.favs();
    let h = '<section class="card"><h2 class="h2">음식 추가</h2>' + pills('meal', C.MEALS, S.meal) +
      '<label class="field"><span>음식 찾기</span><input id="fq" type="search" autocomplete="off" placeholder="예: 김치찌개, ㄱㅊㅉㄱ, 아아"></label><div id="fl" class="list"></div><div id="fs"></div>' +
      '<div class="row">' + [['manual', '✏️ 직접 입력'], ['prevm', '🕘 이전 식사']].map((x) => '<button type="button" class="pill" data-a="' + x[0] + '">' + x[1] + '</button>').join('') + window.CoachMealInputs.map((x) => '<button type="button" class="pill" data-mi="' + esc(x.id) + '">' + (x.icon || '') + ' ' + esc(x.label) + '</button>').join('') + '</div><div id="fx"></div>' +
      (fav.length ? '<div class="lbl2">⭐ 자주 먹는 음식</div><div class="chips">' + fav.map((x, i) => '<button type="button" class="chip2" data-fav="' + i + '">' + esc(x.name) + '</button>').join('') + '</div>' : '') + '</section>';
    h += '<section class="card"><h2 class="h2">먹은 음식</h2>' + (R.list.length ? C.MEALS.map(([k, n]) => {
      const l = R.list.filter((x) => x.meal === k); if (!l.length) return '';
      return '<div class="mh"><b>' + n + '</b><span>' + fmt(l.reduce((a, x) => a + (x.e.kcal || 0), 0)) + ' kcal</span></div>' + l.map((x) => '<div class="fi"><button type="button" class="nm" data-edit="' + x.i + '">' + esc(x.name) + '<small>' + (x.legacy ? x.amt + ' ' + x.u : r1(x.e.g).replace('.0', '') + ' ' + x.u + (x.ratio < 1 ? ' (' + Math.round(x.ratio * 100) + '% 먹음)' : '')) + ' · ' + fmt(x.e.kcal) + ' kcal' + (x.raw.est ? ' · 추정값' : '') + '</small></button><button type="button" class="x" data-star="' + x.i + '" aria-label="즐겨찾기">' + (fav.some((f) => f.name === x.name) ? '★' : '☆') + '</button><button type="button" class="x" data-fdel="' + x.i + '" aria-label="삭제">×</button></div>').join('');
    }).join('') : '<p class="hint">아직 기록이 없어요. 위에서 음식을 찾아 추가하세요.</p>') +
      (R.list.length ? '<button type="button" class="pill' + (info.done ? '' : ' on') + '" data-a="done">' + (info.done ? '✓ 기록 완료됨 (다시 열기)' : '오늘 식사 기록 끝'.replace('오늘', S.date === C.today() ? '오늘' : '이날')) + '</button>' : '') + '</section>';
    if (R.list.length) h += nutCard(R, T);
    return h + refs(['mfds', 'kdri']);
  }
  function nutCard(R, T) {
    const t = R.t; let h = '<div class="big-num s">' + fmt(t.kcal) + '<small> kcal' + (T ? ' / 목표 ' + fmt(T.kcal) : '') + '</small></div>' + (T ? bar(t.kcal / T.kcal * 100) : '');
    h += R.pct && R.macroCover >= 0.7 ? donut(R.pct) : '<p class="hint">탄단지 자료가 있는 음식이 70% 미만이라 비율은 보여 주지 않아요.</p>';
    const N = T && C.nutrition(S.date);
    if (N) h += nutTable(N);
    return card('영양 분석', h);
  }
  const STX = { ok: ['적정', 'g'], low: ['부족', 'y'], high: ['많음', 'o'], nodata: ['자료 부족', 'n'], none: ['기록 전', 'n'] };
  function nutTable(N) {
    return '<table class="tb"><tr><th>영양소</th><th>섭취</th><th>권장</th><th></th></tr>' + N.rows.map((x) => '<tr><td>' + x.name + '</td><td>' + (x.st === 'none' ? '–' : x.cover === 0 ? '자료 없음' : fmt(x.v) + ' ' + x.unit + (x.cover < 0.995 ? '<small class="hint"> 이상</small>' : '')) + '</td><td>' + ({ min: '≥ ', max: '≤ ', mid: '약 ' })[x.kind] + fmt(x.target) + '</td><td><span class="badge2 ' + STX[x.st][1] + '">' + STX[x.st][0] + '</span></td></tr>').join('') + '</table><p class="hint">「이상」은 일부 음식의 자료가 없어 실제 섭취량이 더 많을 수 있다는 뜻이에요. 자료가 칼로리 기준 70% 미만이면 부족 여부를 판정하지 않아요.</p>';
  }
  function foodForm(x, idx) { // x: 저장 형식의 한 항목
    S.pick = x; S.idx = idx; const ml = x.u === 'mL', one = x.unit1 || x.amt;
    S.unitList = x.u === '인분' ? [['인분', 1, '인분']] : [[x.u, 1, x.u]].concat(x.db ? [['1인분', x.amt0 || x.amt, '인분']] : [], /밥/.test(x.name) && x.db && !/김밥|비빔밥|덮밥|볶음밥/.test(x.name) ? [['1공기', x.amt0 || x.amt, '공기']] : [], ml ? [['컵', 200, '컵'], ['큰술', 15, '큰술'], ['작은술', 5, '작은술']] : [], [['개', 0, '개']]);
    S.ui = 0;
    document.getElementById('fs').innerHTML = '<div class="card result"><div class="j" style="font-size:19px">' + esc(x.name) + '</div>' + (x.co ? '<div class="hint">' + esc(x.co) + '</div>' : '') +
      '<label class="field"><span>제공된 양</span><span class="inp"><input id="fa" type="number" inputmode="decimal" min="0" step="any" value="' + x.amt + '"><select id="fu" aria-label="단위">' + S.unitList.map((u, i) => '<option value="' + i + '">' + (u[0] === x.u || u[1] === 0 ? u[2] : u[2] + ' (' + u[1] + ' ' + x.u + ')') + '</option>').join('') + '</select></span></label>' +
      '<div id="f1" hidden>' + inp('fo', '1개 무게', x.u, '') + '</div><div class="field"><span>먹은 비율</span>' + pills('ratio', [[100, '다'], [75, '¾'], [50, '½'], [25, '¼']], Math.round(x.ratio * 100)) + '</div>' + inp('fr', '비율 직접', '%', Math.round(x.ratio * 100), 'min="1" max="100"') +
      '<div id="fk"></div><button type="button" class="pill on" data-a="addf">' + (idx == null ? '추가' : '고치기') + '</button></div>';
    calcF(); document.getElementById('fs').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function curFood() {
    const u = S.unitList[+val('fu') || 0], a = numv('fa'), f = u[1] || numv('fo'); if (!a || !f) return null;
    return Object.assign({}, S.pick, { amt: Math.round(a * f * 100) / 100, ratio: Math.max(1, Math.min(100, numv('fr') || 100)) / 100 });
  }
  function calcF() {
    const u = S.unitList[+val('fu') || 0]; document.getElementById('f1').hidden = u[1] !== 0;
    const x = curFood(), e = x && C.eaten(x), g = (v) => (v == null ? '자료 없음' : r1(v) + ' g');
    document.getElementById('fk').innerHTML = e ? '<div class="big-num s">' + fmt(e.kcal) + '<small> kcal</small></div><p class="hint">탄수화물 ' + g(e.c) + ' · 단백질 ' + g(e.p) + ' · 지방 ' + g(e.f) + '<br>당류 ' + g(e.sg) + ' · 식이섬유 ' + g(e.fb) + ' · 포화지방 ' + g(e.sf) + ' · 나트륨 ' + (e.na == null ? '자료 없음' : fmt(e.na) + ' mg') + '</p>' : '<p class="hint">양을 넣어 주세요.</p>';
  }
  function manualForm() {
    document.getElementById('fx').innerHTML = '<div class="card result"><b>직접 입력</b><label class="field"><span>음식 이름</span><input id="mn" type="text" maxlength="40"></label>' + inp('mk', '칼로리', 'kcal', '') + '<p class="hint">포장지의 영양성분표를 보고 먹은 만큼의 값을 적으세요. 모르는 칸은 비워 두면 「자료 없음」으로 저장돼요.</p>' + [['mc', '탄수화물', 'g'], ['mp', '단백질', 'g'], ['mf', '지방', 'g'], ['ms', '당류', 'g'], ['mb', '식이섬유', 'g'], ['mt', '포화지방', 'g'], ['ma', '나트륨', 'mg']].map((x) => inp(x[0], x[1], x[2], '')).join('') + '<button type="button" class="pill on" data-a="addm">추가</button></div>';
  }
  function prevForm() {
    const o = []; for (let i = 1; i <= 14 && o.length < 12; i++) { const q = C.shift(S.date, -i), l = C.rawFoods(q); C.MEALS.forEach(([k, n]) => { const m = l.filter((x) => (x.meal || 's') === k && x.per); if (m.length) o.push([q, k, n, m]); }); }
    document.getElementById('fx').innerHTML = o.length ? '<div class="list">' + o.map((x) => '<button type="button" class="item" data-copy="' + x[0] + '|' + x[1] + '"><span>' + label(x[0]) + ' ' + x[2] + '<small>' + esc(x[3].map((y) => y.name).join(', ')) + '</small></span><b>가져오기</b></button>').join('') + '</div>' : '<p class="hint">최근 14일에 저장된 식사가 없어요.</p>';
  }
  function lEx() {
    const R = C.day(S.date), T = C.targets(S.date), W = C.period(C.weekOf(S.date)), raw = C.rawEx(S.date);
    let h = '<section class="card"><h2 class="h2">운동 추가</h2><label class="field"><span>운동 찾기</span><input id="eq" type="search" autocomplete="off" placeholder="예: 걷기, 수영, 헬스, 필라테스"></label>' +
      '<div class="chips">' + ['걷기', '달리기', '자전거', '수영', '등산', '웨이트', '맨몸운동', '필라테스', '요가', '농구', '축구', '배드민턴'].map((x) => '<button type="button" class="chip2" data-eq="' + x + '">' + x + '</button>').join('') + '</div><div id="el" class="list"></div><div id="es"></div><button type="button" class="pill" data-a="exman">✏️ 칼로리 직접 입력</button></section>';
    h += '<section class="card"><h2 class="h2">이날 한 운동</h2>' + (raw.length ? '<table class="tb"><tr><th>운동</th><th>시간</th><th>소비</th><th></th></tr>' + R.ex.map((x, i) => '<tr><td>' + esc(x.name) + '<br><small class="hint">' + C.TYPE[x.t] + ' · ' + ({ l: '저강도', m: '중강도', v: '고강도' })[x.inten] + (x.off ? ' · 시계 없이' : '') + '</small></td><td>' + x.min + '분</td><td>' + (R.o.weight ? fmt(x.net) + ' kcal' : '체중 필요') + '</td><td><button type="button" class="x" data-edel="' + i + '" aria-label="삭제">×</button></td></tr>').join('') + '</table><p class="hint">소비는 쉴 때 쓰는 몫(1 MET)을 뺀, 운동으로 더 쓴 양이에요. 생활활동(집안일 등)은 일상 활동에 이미 들어 있어 총소비량에 따로 더하지 않아요.</p>' : '<p class="hint">아직 기록이 없어요.</p>') + '</section>';
    if (T) { const g = C.goalRate(W, T); h += card('이번 주 운동 목표', '<div class="lbl2">유산소(중강도 환산) ' + Math.round(W.aerEq) + ' / ' + T.aerGoal + '분</div>' + bar(g.aer) + '<div class="lbl2">근력운동 ' + W.strDays + ' / ' + T.strGoal + '일</div>' + bar(g.str) + exChart(W) + '<p class="hint">고강도 1분은 중강도 2분으로 계산해요.</p>'); }
    return h + refs(['compendium', 'who_pa']);
  }
  const xl = (P) => P.days.map((d) => (P.days.length <= 7 ? DOW[C.toDate(d).getDay()] : String(+d.slice(8))));
  const at = (P, f) => P.days.map((d) => { const r = P.ds.find((x) => x.date === d); return r ? f(r) : null; });
  const exChart = (P) => chart('운동시간', 'stack', xl(P), [{ name: '유산소', c: COL.a, v: at(P, (r) => r.aerMin) }, { name: '근력', c: COL.b, v: at(P, (r) => r.strMin) }, { name: '유연성·균형', c: COL.c, v: at(P, (r) => r.flexMin) }], '분', { full: P.days });
  function exForm(x) {
    S.ex = x; const t = x ? C.exType(x) : 'aer', w = C.person(S.date).weight;
    document.getElementById('es').innerHTML = '<div class="card result"><div class="j" style="font-size:18px">' + (x ? esc(x[3]) : '칼로리 직접 입력') + '</div>' + (x ? '<p class="hint">' + x[1] + ' METs · ' + U.metLevel(x[1]) + ' · ' + C.TYPE[t] + '</p>' : '<label class="field"><span>운동 이름</span><input id="en" type="text" maxlength="40"></label><div class="field"><span>종류</span>' + pills('et', [['aer', '유산소'], ['str', '근력'], ['flex', '유연성']], S.et = 'aer') + '</div><div class="field"><span>강도</span>' + pills('ei', [['l', '저'], ['m', '중'], ['v', '고']], S.ei = 'm') + '</div>') +
      inp('em', '운동 시간', '분', 30, 'min="1" max="600"') + (x ? '' : inp('ek', '소비 칼로리', 'kcal', '') + '<div class="field"><span>이 숫자는</span>' + pills('enet', [['0', '총칼로리'], ['1', '활동 칼로리']], S.enet = '0') + '</div>') +
      inp('er', '힘든 정도(RPE)', '6–20', '', 'min="6" max="20"') + '<label class="ms"><input type="checkbox" id="eo"> 스마트워치를 차지 않고 했어요</label><div id="ec"></div><button type="button" class="pill on" data-a="adde">추가</button></div>';
    calcE(); document.getElementById('es').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); void w;
  }
  function calcE() {
    const x = S.ex, m = numv('em'), w = C.person(S.date).weight, o = document.getElementById('ec'); if (!x || !o) return;
    if (!w) { o.innerHTML = '<p class="hint">내 정보에 체중을 적으면 칼로리가 계산돼요.</p>'; return; }
    const n = Math.max(0, x[1] - 1) * 3.5 * w / 200 * (m || 0);
    o.innerHTML = '<div class="big-num s">' + fmt(n) + '<small> kcal (운동으로 더 쓴 양)</small></div>' + more('🧮 계산 과정', '<p>(' + x[1] + ' − 1) × 3.5 × ' + w + ' ÷ 200 × ' + (m || 0) + '분 = ' + fmt(n) + ' kcal<br>쉬는 몫까지 더한 총량은 ' + fmt(x[1] * 3.5 * w / 200 * (m || 0)) + ' kcal예요.</p>');
  }
  function lAct() {
    const i = C.dayInfo(S.date), s = C.steps(S.date), T = C.targets(S.date);
    return '<section class="card"><h2 class="h2">활동·체중·물</h2>' + inp('as', '걸음 수', '보', s) + '<div class="field"><span>스마트워치</span>' + pills('wm', [['active', '활동 칼로리'], ['total', '총칼로리']], S.wm = i.wmode) + '</div>' + inp('aw', '시계 칼로리', 'kcal', i.watch) +
      '<p class="hint">시계 칼로리를 적으면 걸음과 운동을 다시 더하지 않아 중복되지 않아요. 비워 두면 걸음 수와 운동 기록으로 계산해요.</p>' + inp('ak', '오늘 체중', 'kg', i.w) + '<div class="field"><span>오늘 컨디션</span>' + pills('fe', [['good', '😀 좋음'], ['ok', '🙂 보통'], ['bad', '😫 피곤']], S.fe = i.feel) + '</div><button type="button" class="pill on" data-a="acts">저장</button></section>' +
      card('💧 물 마시기', '<div class="big-num s">' + fmt(i.water) + '<small> mL' + (T ? ' / ' + fmt(T.water) : '') + '</small></div>' + (T ? bar(i.water / T.water * 100) : '') + '<div class="row"><button type="button" class="pill on" data-wt="200">+ 200 mL</button><button type="button" class="pill" data-wt="500">+ 500 mL</button><button type="button" class="pill" data-wt="-200">− 200 mL</button></div><p class="hint">물과 음료로 마시는 수분의 충분섭취량이에요(음식 속 수분 제외).</p>') + refs(['watch', 'kdri']);
  }

  // ---------- 코치 ----------
  function vPlan() {
    const d = C.today(), F = C.fitness(d), N = C.nutrition(d);
    if (!F) return card('', '<p>목표와 기본 정보를 먼저 넣어 주세요.</p><a class="pill lnk" href="#/coach/setup">내 정보 넣기</a>');
    const T = F.T; let h = pills('plan', [['fit', '🏃 운동 코치'], ['nut', '🥗 영양 코치']], S.plan) + (T.notes.length ? '<div class="card warnc">' + ul(T.notes) + '</div>' : '');
    if (S.plan === 'fit') {
      const t = F.today;
      h += card(t.ic + ' 오늘의 추천 운동', '<div class="j" style="font-size:19px">' + esc(t.t) + '</div><p>' + esc(t.why) + '</p><p>' + esc(t.m) + (t.sub ? '<br>' + esc(t.sub) : '') + '<br>' + t.rpe + '</p>' + (t.k === 'aer' || t.k === 'str' ? '<button type="button" class="pill on" data-a="goex">했어요, 기록하기</button>' : ''));
      h += card('📅 이번 주 운동 프로그램', '<table class="tb">' + '<tr><th>요일</th><th>계획</th><th>실천</th></tr>' + F.plan.map((x) => '<tr' + (x.date === d ? ' class="now"' : '') + '><td>' + x.dow + '</td><td>' + esc(x.text) + '</td><td>' + (x.done ? '✓ ' + x.done + '분' : '') + '</td></tr>').join('') + '</table><p>' + esc(T.why) + '</p>' + (F.planMin < T.aer - 10 ? '<p class="hint">운동 가능한 날이 적어 계획(' + F.planMin + '분)이 이번 주 목표(' + T.aer + '분)보다 적어요. 생활 속 빠르게 걷기로 채워 보세요.</p>' : ''));
      h += card('📋 FITT-VP 처방', '<table class="tb fitt">' + F.fitt.map((x) => '<tr><th>' + x[0] + '</th><td>' + esc(x[1]).replace(/\n/g, '<br>') + '</td></tr>').join('') + '</table>' + (F.H ? more('🧮 목표심박수 계산 과정', '<p>최대심박수 = 208 − 0.7 × 나이 = ' + Math.round(F.H.max) + '회/분 (추정)<br>방법: ' + F.H.how + '<br>중강도 ' + F.H.mod.join('–') + ', 고강도 ' + F.H.vig.join('–') + '회/분' + (F.H.rest ? '' : '<br>내 정보에 안정 시 심박수를 적으면 여유심박수 방법으로 더 정확히 계산해요.') + '</p>') : ''));
      h += card('🏋️ 근력운동 표', '<table class="tb"><tr><th>동작</th><th>부위</th><th>세트 × 횟수</th></tr>' + F.moves.map((m) => '<tr><td>' + m[0] + '</td><td>' + m[1] + '</td><td>' + F.rx.sets + (/초/.test(m[0]) ? '세트' : ' × ' + F.rx.reps) + '</td></tr>').join('') + '</table><p>강도: ' + F.rx.load + '<br>세트 사이 휴식 ' + F.rx.rest + '</p>');
      if (F.fb.length) h += card('💬 이번 주 피드백', F.fb.map((x) => '<p><b>' + esc(x[0]) + '</b><br>' + esc(x[1]) + '</p>').join(''));
      h += card('🌙 회복과 생활 속 움직임', more('회복 가이드', ul(F.recover)) + more('일상에서 더 움직이기', ul(F.move))) + refs(['acsm', 'acsm_rt', 'who_pa', 'tanaka'].concat(T.aerGoal > 150 ? ['donnelly', 'ksso'] : []));
    } else {
      h += card('🎯 하루 권장 섭취량', '<table class="tb"><tr><th>항목</th><th>양</th><th>비율</th></tr><tr><td>에너지</td><td><b>' + fmt(T.kcal) + ' kcal</b></td><td></td></tr><tr><td>탄수화물</td><td>' + T.c + ' g</td><td>' + Math.round(T.cPct) + '%</td></tr><tr><td>단백질</td><td>' + T.p + ' g</td><td>' + Math.round(T.pPct) + '% · ' + r1(T.pkg) + ' g/kg</td></tr><tr><td>지방</td><td>' + T.f + ' g</td><td>25%</td></tr></table>' +
        more('🧮 계산 과정', '<p>기준 소비량: 기초대사량 ' + fmt(T.bmr) + ' × 활동계수 + 최근 7일 평균 운동 ' + fmt(T.exAvg) + ' ÷ 0.9 = ' + fmt(T.ref) + ' kcal<br>목표 「' + T.goal.name + '」 조정: ' + (T.diff >= 0 ? '+' : '−') + fmt(Math.abs(T.diff)) + ' kcal → ' + fmt(T.kcal) + ' kcal<br>단백질: ' + T.pGoal + ' g/kg × ' + r1(T.wref) + ' kg을 총에너지의 20% 안에서, 권장섭취량(' + T.rni + ' g) 이상으로 맞춤<br>감량은 하루 최대 500 kcal, 증량은 최대 300 kcal까지만 조정하고, 기초대사량 아래로는 권하지 않아요. (교육용 안전 기준)</p>'));
      h += card('📊 오늘의 권장량 대비', nutTable(N));
      if (N.next) h += card('🍽 다음 식사 추천', '<p>' + ({ b: '아침', l: '점심', d: '저녁' })[N.next] + '은 약 ' + fmt(Math.max(350, Math.min(900, N.mealK))) + ' kcal, 단백질 ' + Math.max(15, Math.round(N.mealP)) + ' g 정도가 알맞아요.</p>' + foodTable(N.menu));
      h += card('➕ 부족한 영양소 채우기', '<b>단백질</b>' + foodTable(N.pFoods) + '<b>식이섬유</b>' + foodTable(N.fFoods) + '<p class="hint">닭가슴살, 그릭요거트, 두유 같은 포장 식품은 제품마다 값이 달라 포장의 영양성분표를 확인하세요.</p>');
      h += card('🏫 상황별 메뉴 고르기', N.where.map((w) => more(w.name, '<p>' + esc(w.tip) + '</p>' + foodTable(w.foods))).join(''));
      h += card('⏱ 운동 전후와 수분', '<table class="tb fitt">' + N.around.map((x) => '<tr><th>' + x[0] + '</th><td>' + esc(x[1]) + '</td></tr>').join('') + '<tr><th>물</th><td>평소 하루 ' + fmt(N.water.base) + ' mL. 운동 2–4시간 전에 ' + fmt(N.water.pre[0]) + '–' + fmt(N.water.pre[1]) + ' mL를 마셔요.</td></tr></table>') + refs(['kdri', 'issn', 'morton', 'nap', 'mfds'].concat(T.diff > 50 ? ['slater'] : [], T.diff < -50 ? ['ksso'] : []));
    }
    return h;
  }
  const foodTable = (a) => (a.length ? '<table class="tb"><tr><th>음식</th><th>양</th><th>kcal</th><th>단백질</th></tr>' + a.map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + x.amt + ' ' + x.u + '<br><small class="hint">' + x.q + '</small></td><td>' + fmt(x.kcal) + '</td><td>' + (x.p == null ? '자료 없음' : Math.round(x.p) + ' g') + '</td></tr>').join('') + '</table>' : '');

  // ---------- 리포트 ----------
  function rep() {
    const w = S.unit === 'w', days = w ? C.weekOf(S.at) : C.monthOf(S.at), pd = C.shift(days[0], -1), prev = w ? C.weekOf(pd) : C.monthOf(pd);
    const T = C.targets(C.today()), P = C.period(days), Q = C.period(prev);
    return { w: w, days: days, P: P, Q: Q, T: T, V: T && C.review(P, Q, T, S.unit), title: w ? days[0].slice(5).replace('-', '.') + ' – ' + days[6].slice(5).replace('-', '.') : days[0].slice(0, 7).replace('-', '년 ') + '월' };
  }
  function repCharts(R) {
    const P = R.P, x = xl(P), o = { full: P.days }; let cum = 0;
    const a = [];
    a.push(['일별 섭취량과 소비량', 'bars', x, [{ name: '섭취', c: COL.a, v: at(P, (r) => (r.ok && r.complete ? r.it.t.kcal : null)) }, { name: '소비(추정)', c: COL.b, v: at(P, (r) => (r.ok && r.complete ? r.tdee : null)) }], 'kcal', o]);
    a.push(['누적 에너지 균형', 'line', x, [{ name: '누적', c: COL.a, v: at(P, (r) => (r.ok && r.complete ? (cum += r.bal) : null)) }], 'kcal', { zero: true, int: true, full: P.days }]);
    a.push(['영양소 섭취', 'bars', x, [['탄수화물', 'c', COL.a], ['단백질', 'p', COL.b], ['지방', 'f', COL.c]].map(([n, k, c]) => ({ name: n, c: c, v: at(P, (r) => (r.complete && r.it.cover[k] >= 0.7 ? r.it.t[k] : null)) })), 'g', o]);
    a.push(['운동시간', 'stack', x, [{ name: '유산소', c: COL.a, v: at(P, (r) => r.aerMin) }, { name: '근력', c: COL.b, v: at(P, (r) => r.strMin) }, { name: '유연성·균형', c: COL.c, v: at(P, (r) => r.flexMin) }], '분', o]);
    const bs = C.bodies().slice(-10);
    [['weight', '체중', 'kg'], ['smm', '골격근량', 'kg'], ['fat', '체지방량', 'kg'], ['pbf', '체지방률', '%']].forEach(([k, n, u]) => { const l = bs.filter((r) => r[k] != null); if (l.length >= 2) a.push([n + ' 변화', 'line', l.map((r) => r.date.slice(5).replace('-', '.')), [{ name: n, c: COL.a, v: l.map((r) => r[k]) }], u, { full: l.map((r) => r.date) }]); });
    return a;
  }
  function cmpRows(R) {
    const P = R.P, Q = R.Q, f = (v, u) => (v == null ? '–' : fmt(v) + (u || '')), df = (a, b, u) => (a == null || b == null ? '–' : (a - b > 0 ? '+' : a - b < 0 ? '−' : '') + fmt(Math.abs(a - b)) + (u || ''));
    return [['하루 평균 섭취', P.intake, Q.intake, ' kcal'], ['하루 평균 소비(추정)', P.tdee, Q.tdee, ' kcal'], ['하루 평균 단백질', P.nut.p, Q.nut.p, ' g'], ['하루 평균 걸음', P.steps, Q.steps, '보'], ['운동시간', P.min, Q.min, '분'], ['운동한 날', P.exDays, Q.exDays, '일'], ['근력운동', P.strDays, Q.strDays, '일'], ['식사 기록 완료', P.comp.length, Q.comp.length, '일']].map((r) => [r[0], f(r[2], r[3]), f(r[1], r[3]), df(r[1], r[2], r[3])]);
  }
  function vReport() {
    const R = rep(); if (!R.T) return card('', '<p>목표와 기본 정보를 먼저 넣어 주세요.</p><a class="pill lnk" href="#/coach/setup">내 정보 넣기</a>');
    const g = C.goalRate(R.P, R.T), end = R.days[R.days.length - 1];
    let h = pills('unit', [['w', '주간'], ['m', '월간']], S.unit) + '<div class="dnav"><button type="button" data-a="rprev" aria-label="이전">◀</button><b>' + R.title + '</b><button type="button" data-a="rnext" aria-label="다음"' + (end >= C.today() ? ' disabled' : '') + '>▶</button></div>';
    h += card('📌 종합 해설', ul(R.V.text) + '<b>' + (R.V.title || '다음') + ' 전략</b>' + ul(R.V.plan));
    h += card('🎯 목표 달성률', '<div class="big-num s">' + Math.round(g.all) + '%</div>' + [['유산소운동', g.aer], ['근력운동', g.str], ['식사 기록', g.food]].map((x) => '<div class="lbl2">' + x[0] + ' ' + Math.round(x[1]) + '%</div>' + bar(x[1])).join('') + '<p class="hint">운동 실천율: ' + R.P.n + '일 중 ' + R.P.exDays + '일 (' + Math.round(R.P.exDays / Math.max(1, R.P.n) * 100) + '%). 체중이나 적게 먹은 양은 달성률에 넣지 않아요.</p>');
    h += card(R.w ? '지난주와 이번 주' : '지난달과 이번 달', '<table class="tb num"><tr><th>항목</th><th>' + (R.w ? '전 주' : '전 달') + '</th><th>' + (R.w ? '이 주' : '이 달') + '</th><th>변화</th></tr>' + cmpRows(R).map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>').join('') + '</table>');
    h += card('📈 그래프', '<p class="hint">에너지와 영양소는 「식사 기록 끝」을 누른 날만 그려요.</p>' + repCharts(R).map((c) => chart(...c)).join('') + (C.bodies().length < 2 ? '<p class="hint">체성분 분석실에 2번 이상 기록하면 체중·골격근량·체지방 그래프가 나와요.</p>' : ''));
    h += '<div class="grid2 btns"><button type="button" class="pill on" data-a="pdf">📄 PDF 받기</button><button type="button" class="pill on" data-a="xlsx">📊 엑셀 받기</button></div><p class="hint">내려받은 파일에는 신체정보가 들어 있으니 다른 사람에게 보낼 때 주의하세요.</p>';
    return h;
  }
  async function makePdf() {
    const R = rep(), W = 1240, H = 1754, M = 80, out = []; let c, g, y;
    try { await document.fonts.load('28px Jua', '가'); } catch (e) { /* 기본 글꼴 사용 */ }
    const page = () => { c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); out.push(c); y = M; };
    const font = (s) => { g.font = s + 'px Jua, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; };
    const text = (t, s, col, x) => { font(s); g.fillStyle = col || '#23264A'; x = x || M; let l = ''; const wmax = W - M - x; const put = () => { if (y + s * 1.6 > H - M) { page(); font(s); g.fillStyle = col || '#23264A'; } g.fillText(l, x, y + s); y += s * 1.6; l = ''; }; for (const ch of String(t)) { if (g.measureText(l + ch).width > wmax) put(); l += ch; } put(); };
    page(); text('나의 건강 분석 리포트', 48); text(R.title + (R.w ? ' (주간)' : ' (월간)') + ' · 목표: ' + R.T.goal.name, 26, '#4A4F7A'); y += 16;
    text('종합 해설', 32); R.V.text.forEach((t) => text('• ' + t, 24)); y += 10; text((R.V.title || '다음') + ' 전략', 32); R.V.plan.forEach((t) => text('• ' + t, 24)); y += 10;
    text(R.w ? '지난주와 이번 주' : '지난달과 이번 달', 32);
    [['항목', '이전', '이번', '변화']].concat(cmpRows(R)).forEach((r, i) => { if (y + 44 > H - M) page(); font(24); g.fillStyle = i ? '#23264A' : '#4A4F7A'; r.forEach((v, k) => { g.textAlign = k ? 'right' : 'left'; g.fillText(v, k ? M + 420 + k * 210 : M, y + 26); }); g.textAlign = 'left'; g.strokeStyle = '#D6D9E8'; g.beginPath(); g.moveTo(M, y + 38); g.lineTo(W - M, y + 38); g.stroke(); y += 44; });
    y += 20; text('그래프', 32);
    const box = document.createElement('div'), cw = (W - 2 * M - 30) / 2, ch = cw * 168 / 340; let side = 0;
    for (const a of repCharts(R)) {
      box.innerHTML = chart(...a); const svg = box.querySelector('svg'); if (!svg) continue;
      if (!side && y + ch + 80 > H - M) page();
      const x = M + side * (cw + 30); font(24); g.fillStyle = '#23264A'; g.fillText(a[0] + ' (' + a[4] + ')', x, y + 24);
      if (a[3].length > 1) { let lx = x; font(18); a[3].forEach((s) => { g.fillStyle = s.c; g.fillRect(lx, y + 38, 14, 14); g.fillStyle = '#4A4F7A'; g.fillText(s.name, lx + 20, y + 51); lx += 36 + g.measureText(s.name).width; }); }
      svg.querySelectorAll('.hit').forEach((e) => e.remove()); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 1020); svg.setAttribute('height', 504); svg.setAttribute('font-family', 'sans-serif');
      const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML); });
      g.drawImage(im, x, y + 60, cw, ch); side = 1 - side; if (!side) y += ch + 90;
    }
    if (side) y += ch + 90;
    text('에너지 소비량은 공식으로 추정한 값입니다. 교육용 자료이며 의학적 진단이 아닙니다.', 20, '#4A4F7A');
    ['kdri', 'who_pa', 'compendium', 'fao'].forEach((k) => text(D.refs[k], 17, '#4A4F7A'));
    window.CoachExport.pdf(out, '건강리포트_' + R.days[0] + '.pdf');
  }
  function makeXlsx() {
    const R = rep(), q = (v, n) => (v == null ? '' : +v.toFixed(n || 0)), nv = (r, k) => (r.foods && r.it.cover[k] > 0 ? q(r.it.t[k], 1) : '');
    const day = [['날짜', '섭취(kcal)', '식사 기록 완료', '기초대사량', '일상 활동', '운동', '식이성 열발생', '총소비(추정)', '에너지 균형', '탄수화물(g)', '단백질(g)', '지방(g)', '당류(g)', '식이섬유(g)', '포화지방(g)', '나트륨(mg)', '걸음 수', '운동(분)', '유산소(분)', '근력(분)', '체중(kg)']].concat(R.P.ds.map((r) => [r.date, r.foods ? q(r.it.t.kcal) : '', r.complete ? '예' : '아니요'].concat(r.ok ? [q(r.bmr.v), q(r.neat), q(r.eat), q(r.tef), q(r.tdee), r.complete ? q(r.bal) : ''] : ['', '', '', '', '', ''], ['c', 'p', 'f', 'sg', 'fb', 'sf', 'na'].map((k) => nv(r, k)), [r.steps == null ? '' : r.steps, r.min, r.aerMin, r.strMin, C.pos(r.info.w) || ''])));
    const mn = Object.fromEntries(C.MEALS), food = [['날짜', '끼니', '음식', '업체', '먹은 양', '단위', 'kcal', '탄수화물', '단백질', '지방', '당류', '식이섬유', '포화지방', '나트륨(mg)', '추정값']], ex = [['날짜', '운동', '종류', '시간(분)', 'METs', '더 쓴 칼로리(kcal)', 'RPE']];
    R.P.ds.forEach((r) => { r.it.list.forEach((x) => food.push([r.date, mn[x.meal], x.name, x.raw.co || '', q(x.e.g, 1), x.u, q(x.e.kcal)].concat(['c', 'p', 'f', 'sg', 'fb', 'sf', 'na'].map((k) => (x.e[k] == null ? '자료 없음' : q(x.e[k], 1))), [x.raw.est ? '예' : '']))); r.ex.forEach((x) => ex.push([r.date, x.name, C.TYPE[x.t], x.min, x.met || '', r.ok ? q(x.net) : '', x.rpe || ''])); });
    const body = [['측정일', '체중', '골격근량', '체지방량', '체지방률', 'BMI', '기초대사량']].concat(C.bodies().map((b) => [b.date, b.weight, b.smm, b.fat, b.pbf, b.bmi, b.bmr]));
    window.CoachExport.xlsx([['요약', [['나의 건강 분석 리포트', R.title], ['목표', R.T.goal.name], [], ['항목', '이전', '이번', '변화']].concat(cmpRows(R), [[], ['종합 해설']], R.V.text.map((t) => [t]), [[], ['다음 전략']], R.V.plan.map((t) => [t]))], ['일별', day], ['식사', food], ['운동', ex], ['체성분', body]], '건강리포트_' + R.days[0] + '.xlsx');
  }

  // ---------- 성장 ----------
  function vGrow() {
    const t = C.today(), days = C.monthOf(t), P = C.period(days), W = C.period(C.weekOf(t)), i = window.Progress.info(), T = C.targets(t);
    const lead = (C.toDate(days[0]).getDay() + 6) % 7, k = Math.floor(C.toDate(t) / 864e5) % D.lessons.length, L = D.lessons[(k + (S.les || 0)) % D.lessons.length];
    const wm = [['3일 이상 기록하기', W.logged, 3], ['운동 3일 실천하기', W.exDays, 3], ['근력운동 2일 하기', W.strDays, 2], ['식사 기록 3일 완료하기', W.comp.length, 3]];
    let h = card('', '<div class="cheer">' + fig(90) + '<p><b class="big-num s">' + C.streak() + '일</b><br>연속으로 기록하고 있어요.<br><span class="hint">Lv.' + i.level + ' · ' + i.xp + ' XP · 뱃지 ' + Object.keys(i.badges).length + '개 <a href="#/badges">모두 보기</a></span></p></div>');
    h += card('📆 이번 달 스탬프', '<div class="cal">' + '월화수목금토일'.split('').map((x) => '<b>' + x + '</b>').join('') + '<span></span>'.repeat(lead) + days.map((d) => { const r = P.ds.find((x) => x.date === d); return '<span class="' + (r && r.logged ? 'on' : '') + (d === t ? ' now' : '') + '">' + (+d.slice(8)) + '<em>' + (r && r.min ? '🏃' : r && r.logged ? '✓' : '') + '</em></span>'; }).join('') + '</div><p class="hint">✓ 기록한 날(출석) · 🏃 운동을 실천한 날. 이번 달 기록 ' + P.logged + '일, 운동 ' + P.exDays + '일</p>');
    h += card('🏅 이번 주 건강 미션', wm.map((x) => '<div class="lbl2">' + (x[1] >= x[2] ? '✅ ' : '') + x[0] + ' (' + Math.min(x[1], x[2]) + '/' + x[2] + ')</div>' + bar(x[1] / x[2] * 100)).join('') + '<p class="hint">보상은 기록과 실천에만 드려요. 체중을 줄이거나 적게 먹었다고 점수가 오르지 않아요.</p>');
    const w8 = Array.from({ length: 8 }, (_, n) => C.weekOf(C.shift(t, -7 * (7 - n)))), ps = w8.map(C.period);
    h += card('🌳 나의 성장 기록', chart('주별 운동시간', 'bars', w8.map((w) => +w[0].slice(5, 7) + '.' + +w[0].slice(8)), [{ name: '운동', c: COL.a, v: ps.map((p) => p.min) }], '분', T ? { ref: T.aerGoal, refName: '유산소 목표' } : {}));
    h += card('💡 1분 학습 카드', '<div class="j" style="font-size:18px">' + esc(L[0]) + '</div><p>' + esc(L[1]) + '</p>' + refs(L[2]) + '<button type="button" class="pill" data-a="les">다음 카드</button>');
    return h;
  }

  // ---------- 내 정보·목표 ----------
  function vSetup() {
    const p = S.draft || (S.draft = (() => { const q = C.profile(), o = C.person(C.today()); let c = {}; try { c = JSON.parse(localStorage.getItem('esa.calc.person.v1') || '{}') || {}; } catch (e) { /* 무시 */ } q.sex = q.sex || o.sex; q.age = q.age || o.age || c.age || ''; q.height = q.height || o.height || c.height || ''; q.weight = o.weight || c.weight || ''; return q; })());
    const b = C.bodies().slice(-1)[0];
    return card('나의 목표', '<div class="goals">' + D.goals.map((g) => '<button type="button" class="gbtn' + (p.goal === g.id ? ' on' : '') + '" aria-pressed="' + (p.goal === g.id) + '" data-p="goal" data-v="' + g.id + '"><span>' + g.icon + '</span><b>' + g.name + '</b><small>' + g.focus + '</small></button>').join('') + '</div>') +
      card('기본 정보', '<div class="field"><span>성별</span>' + pills('sex', [['f', '여'], ['m', '남']], p.sex) + '</div>' + inp('pa', '나이', '세', p.age, 'min="10" max="99"') + inp('ph', '키', 'cm', p.height, 'min="100" max="230" step="0.1"') + inp('pw', '체중', 'kg', p.weight, 'min="25" max="250" step="0.1"') + '<p class="hint">' + (b ? '체성분 분석실의 ' + b.date + ' 측정값과 연결돼 있어요. 제지방량과 기초대사량은 180일 안의 측정값만 써요.' : '<a href="#/body">체성분 분석실</a>에 인바디 결과를 넣으면 기초대사량이 더 정확해져요.') + '</p>') +
      card('일상생활 활동 수준', '<p class="hint">운동은 빼고 골라 주세요. 운동은 따로 계산해요.</p><div class="goals">' + D.levels.map((g) => '<button type="button" class="gbtn' + (p.level === g.id ? ' on' : '') + '" aria-pressed="' + (p.level === g.id) + '" data-p="level" data-v="' + g.id + '"><b>' + g.name + '</b><small>' + g.desc + '</small></button>').join('') + '</div>') +
      card('운동 정보', '<div class="field"><span>운동 경험</span>' + pills('exp', [['n', '처음'], ['m', '6개월+'], ['a', '2년+']], p.exp) + '</div><div class="field"><span>가능한 날</span>' + pills('days', [[2, '주 2'], [3, '3'], [4, '4'], [5, '5'], [6, '6일']], p.days) + '</div><div class="field"><span>장소</span>' + pills('place', [['home', '집·야외'], ['gym', '헬스장']], p.place) + '</div>' + inp('pr', '안정 시 심박수', '회/분', p.rhr, 'min="30" max="120"') + inp('pv', '최대산소섭취량', 'mL/kg/분', p.vo2, 'min="10" max="90" step="0.1"') + '<p class="hint">두 칸은 체력측정 결과가 있을 때만 적으세요. 강도 계산이 더 정확해져요.</p>') +
      card('안전 확인', '<label class="ms"><input type="checkbox" id="pc"' + (p.care ? ' checked' : '') + '> 질환·임신·부상·섭식 문제 등으로 전문가의 관리가 필요해요</label><p class="hint">표시하면 감량·증량을 권하지 않고 가벼운 운동만 안내해요. 어떤 상태인지는 묻거나 저장하지 않아요.</p>') +
      '<button type="button" class="big" data-a="psave">저장하고 코칭 받기</button><p class="hint">' + (window.Cloud ? esc(window.Cloud.where()) : '모든 정보는 이 기기에만 저장돼요.') + '</p>' + (C.profile().goal ? '<button type="button" class="linkbtn" data-a="wipe">코칭 기록 모두 지우기</button>' : '');
  }
  function keepDraft() { const p = S.draft; if (!p) return; p.age = val('pa'); p.height = val('ph'); p.weight = val('pw'); p.rhr = val('pr'); p.vo2 = val('pv'); const c = document.getElementById('pc'); p.care = !!(c && c.checked); }

  // ---------- 그리기·동작 ----------
  let sub = '', box = null;
  function draw(keep) {
    const y = window.scrollY, v = { '': vToday, log: vLog, plan: vPlan, report: vReport, grow: vGrow, setup: vSetup }[sub] || vToday;
    box.innerHTML = '<nav class="ctabs" aria-label="건강 코칭 메뉴">' + TABS.map(([k, n]) => '<a href="#/coach' + (k ? '/' + k : '') + '" class="' + (sub === k ? 'on' : '') + '"' + (sub === k ? ' aria-current="page"' : '') + '>' + n + '</a>').join('') + '</nav>' + v();
    if (keep) window.scrollTo(0, y);
  }
  function listFood(q) {
    const el = document.getElementById('fl'); if (!q.trim()) { el.innerHTML = ''; return; }
    if (!window.FOODS) el.innerHTML = '<p class="hint">음식 자료를 불러오는 중이에요…</p>';
    window.FoodSearch.load().then(() => {
      if (val('fq') !== q) return;
      S.hits = window.FoodSearch.search(q, 40);
      el.innerHTML = S.hits.length ? S.hits.map((x, i) => '<button type="button" class="item" data-fi="' + i + '"><span>' + esc(x[0]) + '<small>' + esc(x[8] || window.FOOD_CATS[x[1]]) + (x[3] ? ' · 1인분 ' + x[3] + ' ' + (x[7] ? 'mL' : 'g') : '') + '</small></span><b>' + fmt(x[2] * (x[3] || 100) / 100) + ' kcal</b></button>').join('') : '<p class="hint">찾는 음식이 없어요. 낱말을 줄이거나 「직접 입력」을 써 보세요.</p>';
    }, () => { el.innerHTML = '<p class="hint">음식 자료를 불러오지 못했어요. 인터넷 연결을 확인하거나 직접 입력하세요.</p>'; });
  }
  // 자주 찾는 낱말은 일반적인 항목을 먼저 보여 줌 (Compendium 코드)
  const PIN = { 걷기: '17190 17200 17160 17151 17355 17358', 달리기: '12020 12026 12028 12029 12030 12045 12060', 자전거: '01015 01016 01017 01010', 수영: '18240 18290 18230 18255 18265', 등산: '17080 17012', 웨이트: '02054 02050 02052', 맨몸운동: '02030 02022 02020 02024 02056', 필라테스: '02105 02103', 요가: '02175 02150 02160', 농구: '15055 15050 15040', 축구: '15610 15605', 배드민턴: '15030 15020' };
  function listEx(q) {
    const pin = (PIN[q.trim()] || '').split(' ').map((k) => (window.EXERCISES || []).find((x) => x[0] === k)).filter(Boolean);
    S.eh = q.trim() ? pin.concat(window.ExSearch.search(q, 40).filter((x) => pin.indexOf(x) < 0)) : [];
    document.getElementById('el').innerHTML = S.eh.map((x, i) => '<button type="button" class="item" data-ei="' + i + '"><span>' + esc(x[3]) + '<small>' + C.TYPE[C.exType(x)] + '</small></span><b>' + x[1] + ' METs</b></button>').join('') || (q.trim() ? '<p class="hint">찾는 운동이 없어요. 「칼로리 직접 입력」을 써 보세요.</p>' : '');
  }
  const PRG = () => window.Progress;
  function onClick(e) {
    const t = e.target.closest('button,[data-ms],[data-plan]'); if (!t || !box.contains(t)) return; const x = t.dataset, d = S.date;
    if (x.plan) { S.plan = x.plan; return; }
    if (x.p) {
      if (['log', 'plan', 'unit'].indexOf(x.p) >= 0) { S[x.p] = x.v; if (x.p === 'unit') S.at = C.today(); draw(true); return; }
      if (x.p === 'ratio') document.getElementById('fr').value = x.v;
      const sib = t.parentNode.querySelectorAll('[data-p="' + x.p + '"]'); sib.forEach((b) => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); });
      if (sub === 'setup') S.draft[x.p] = x.p === 'days' ? +x.v : x.v; else S[x.p] = x.v;
      if (x.p === 'ratio') calcF(); return;
    }
    if (x.fi) return foodForm(((o) => (o.amt0 = o.amt, o))(window.FoodSearch.toItem(S.hits[+x.fi])), null);
    if (x.fav) return foodForm(Object.assign({ ratio: 1 }, C.favs()[+x.fav]), null);
    if (x.edit) { const f = C.rawFoods(d)[+x.edit]; if (!f.per) { U.toast('예전 기록은 고칠 수 없어요. 지우고 다시 넣어 주세요'); return; } return foodForm(Object.assign({}, f), +x.edit); }
    if (x.fdel) { const l = C.rawFoods(d); l.splice(+x.fdel, 1); C.saveFoods(d, l); if (!l.length) { const i = C.dayInfo(d); i.done = false; C.saveDay(d, i); } return draw(true); }
    if (x.star) { const f = C.rawFoods(d)[+x.star], a = C.favs(), k = a.findIndex((q) => q.name === f.name); if (k >= 0) a.splice(k, 1); else if (f.per) { const o = Object.assign({}, f, { ratio: 1 }); delete o.id; delete o.at; a.unshift(o); } else { U.toast('예전 기록은 즐겨찾기에 넣을 수 없어요'); return; } C.saveFavs(a); return draw(true); }
    if (x.copy) { const [q, m] = x.copy.split('|'); const n = C.addFoods(d, C.rawFoods(q).filter((f) => (f.meal || 's') === m && f.per).map((f) => Object.assign({}, f, { id: null, at: null, meal: S.meal }))); U.toast(n + '개를 가져왔어요'); return draw(true); }
    if (x.mi) { const M = window.CoachMealInputs.find((q) => q.id === x.mi); document.getElementById('fs').innerHTML = ''; if (M) M.open({ date: d, meal: S.meal, box: document.getElementById('fx'), done: () => draw(true) }); return; }
    if (x.eq) { document.getElementById('eq').value = x.eq; return listEx(x.eq); }
    if (x.ei) return exForm(S.eh[+x.ei]);
    if (x.edel) { const l = C.rawEx(d); l.splice(+x.edel, 1); C.saveEx(d, l); return draw(true); }
    if (x.wt) { const i = C.dayInfo(d); i.water = Math.max(0, (i.water || 0) + +x.wt); C.saveDay(d, i); return draw(true); }
    switch (x.a) {
      case 'prev': S.date = C.shift(d, -1); draw(true); break;
      case 'next': if (d < C.today()) { S.date = C.shift(d, 1); draw(true); } break;
      case 'golog': S.log = 'food'; location.hash = '#/coach/log'; break;
      case 'goex': S.log = 'ex'; S.date = C.today(); location.hash = '#/coach/log'; break;
      case 'done': { const i = C.dayInfo(d); i.done = !i.done; C.saveDay(d, i); if (i.done && d === C.today()) PRG().award('done'); draw(true); if (i.done) U.toast('이제 에너지 균형을 볼 수 있어요'); break; }
      case 'manual': manualForm(); break;
      case 'prevm': prevForm(); break;
      case 'addf': { const f = curFood(); if (!f) { U.toast('양을 넣어 주세요'); break; } f.meal = S.idx == null ? S.meal : f.meal; delete f.amt0; if (S.idx == null) { C.addFoods(d, [Object.assign(f, { id: null, at: null })]); U.toast('추가했어요'); } else { const l = C.rawFoods(d); l[S.idx] = C.cleanFood(f); C.saveFoods(d, l); U.toast('고쳤어요'); } draw(true); break; }
      case 'addm': { const k = numv('mk'), n = val('mn').trim(); if (!n || k == null) { U.toast('이름과 칼로리를 넣어 주세요'); break; } C.addFoods(d, [{ name: n, meal: S.meal, amt: 1, u: '인분', base: 1, src: 'manual', per: { kcal: k, c: numv('mc'), p: numv('mp'), f: numv('mf'), sg: numv('ms'), fb: numv('mb'), sf: numv('mt'), na: numv('ma') } }]); U.toast('추가했어요'); draw(true); break; }
      case 'exman': exForm(null); break;
      case 'adde': {
        const m = numv('em'), X = S.ex, w = C.person(d).weight, o = { min: Math.round(m || 0), off: document.getElementById('eo').checked }, rp = numv('er'); if (!(m > 0 && m <= 600)) { U.toast('운동 시간을 1–600분으로 넣어 주세요'); break; } if (rp >= 6 && rp <= 20) o.rpe = rp;
        if (X) Object.assign(o, { name: X[3], code: X[0], met: X[1], t: C.exType(X), kcal: X[1] * 3.5 * (w || 60) / 200 * m }); else { const k = numv('ek'), n = val('en').trim(); if (!n || !k) { U.toast('운동 이름과 칼로리를 넣어 주세요'); break; } Object.assign(o, { name: n, man: true, net: S.enet === '1', t: S.et, inten: S.ei, kcal: k }); }
        C.addExercise(d, o); U.toast('추가했어요'); draw(true); break;
      }
      case 'acts': {
        const s = numv('as'), i = C.dayInfo(d), w = numv('ak'), wa = numv('aw'); if (s != null && s > 100000) { U.toast('걸음 수를 확인해 주세요'); break; } if (w && (w < 25 || w > 250)) { U.toast('체중을 확인해 주세요'); break; } if (wa > 10000) { U.toast('시계 칼로리를 확인해 주세요'); break; }
        try { if (s == null) localStorage.removeItem('esa.steps.' + d); else localStorage.setItem('esa.steps.' + d, String(Math.round(s))); } catch (er) { /* 무시 */ }
        i.watch = wa || ''; i.wmode = S.wm; i.w = w || ''; i.feel = S.fe; C.saveDay(d, i); if (s >= 7000 && d === C.today()) PRG().award('steps'); U.toast('저장했어요'); draw(true); break;
      }
      case 'rprev': S.at = C.shift((S.unit === 'w' ? C.weekOf(S.at) : C.monthOf(S.at))[0], -1); draw(true); break;
      case 'rnext': { const a = S.unit === 'w' ? C.weekOf(S.at) : C.monthOf(S.at); S.at = C.shift(a[a.length - 1], 1); draw(true); break; }
      case 'pdf': U.toast('PDF를 만들고 있어요…'); makePdf().catch(() => U.toast('PDF를 만들지 못했어요. 다시 눌러 주세요')); break;
      case 'xlsx': makeXlsx(); break;
      case 'les': S.les = (S.les || 0) + 1; draw(true); break;
      case 'psave': {
        keepDraft(); const p = S.draft, bad = !p.goal ? '목표를 골라 주세요' : !p.sex ? '성별을 골라 주세요' : !(p.age >= 10 && p.age <= 99) ? '나이를 확인해 주세요' : !(p.height >= 100 && p.height <= 230) ? '키를 확인해 주세요' : !(p.weight >= 25 && p.weight <= 250) ? '체중을 확인해 주세요' : '';
        if (bad) { U.toast(bad); break; }
        const now = C.person(C.today()); C.saveProfile(p); if (now.weight && +p.weight !== now.weight) { const i = C.dayInfo(C.today()); i.w = +p.weight; C.saveDay(C.today(), i); }
        S.draft = null; S.date = C.today(); location.hash = '#/coach'; break;
      }
      case 'wipe': if (S.wipe) { Object.keys(localStorage).filter((k) => /^esa\.(coach|foodlog|exlog|steps)\./.test(k)).forEach((k) => localStorage.removeItem(k)); S.wipe = false; S.draft = null; U.toast('지웠어요'); draw(); } else { S.wipe = true; t.textContent = '정말 지울까요? 한 번 더 누르면 식사·운동·걸음·목표 기록이 모두 지워져요'; } break;
    }
  }
  function onInput(e) {
    const id = e.target.id;
    if (id === 'fq') listFood(e.target.value); else if (id === 'eq') listEx(e.target.value);
    else if (['fa', 'fu', 'fo', 'fr'].indexOf(id) >= 0) calcF(); else if (id === 'em') calcE();
    else if (e.target.dataset.ms) { const i = C.dayInfo(S.date); i.ms[e.target.dataset.ms] = e.target.checked; C.saveDay(S.date, i); if (e.target.checked) PRG().award('mis'); }
    else if (sub === 'setup') keepDraft();
  }
  const tip = (e) => { const r = e.target.closest && e.target.closest('.hit'); if (r) r.closest('figure').querySelector('.tip').textContent = r.dataset.tip; };
  window.Views = window.Views || {};
  function mount(s) {
    if (sub === 'setup' && s !== 'setup') S.draft = null;
    sub = s || ''; U.subHeader(sub === 'setup' ? '내 정보와 목표' : '건강 코칭 센터', sub === 'setup' && C.profile().goal ? '#/coach' : '#/home'); box = U.body();
    box.addEventListener('click', onClick); box.addEventListener('input', onInput); box.addEventListener('pointerover', tip); box.addEventListener('focusin', tip); box.addEventListener('pointerdown', tip); draw();
  }
  window.Views.coach = { title: '건강 코칭 센터', render: (r, s) => mount(s) };
  window.Views.habit = { title: '운동 실천 기록', render: () => { S.log = 'ex'; S.date = C.today(); mount('log'); } };
  window.CoachChart = chart;
})();
