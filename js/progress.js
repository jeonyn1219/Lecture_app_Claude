/* =========================================================
   레벨 · 경험치(XP) · 뱃지
   - 학습 활동을 하면 XP가 쌓이고, XP에 따라 레벨(최대 5)이 오릅니다.
   - 같은 활동으로 XP를 무한히 쌓지 못하도록 하루 1회·1회 한정 규칙을 둡니다.
   - 기록은 이 기기 안(localStorage)에만 저장됩니다.
   ========================================================= */
(function () {
  const KEY = 'esa.xp.v1';
  const U = window.UI;

  // 레벨 기준: 그 레벨이 되는 데 필요한 누적 XP
  // 학생과 일반 이용자의 기준이 다름 (js/config.js의 levels)
  const C = window.APP_CONFIG;
  const isGen = (school) => !!(C.schools.find((s) => s.id === school) || {}).general;
  const mine = () => {
    if (window.App && window.App.getProfile) return isGen(window.App.getProfile().school);
    try { return isGen((JSON.parse(localStorage.getItem('esa.profile.v1') || 'null') || {}).school); } catch (e) { return false; }
  };
  const levels = (g) => (g ? C.levels.general : C.levels.student);
  const MAX = C.levels.student.length;
  // 일반 이용자에게는 학습용 항목(계산기 써 보기)을 빼고 건강 실천만 셈
  const NOGEN = ['calc', 'calcall'];
  const rules = (g) => Object.keys(RULES).filter((k) => !g || NOGEN.indexOf(k) < 0);
  const badges = (g) => BADGES.filter((b) => !g || NOGEN.indexOf(b[0]) < 0);

  // XP 규칙 (화면 안내에도 그대로 쓰임)
  const RULES = {
    ex:   { xp: 10, name: '운동 기록', when: '하루 1회' },
    wk:   { xp: 50, name: '주 150분 운동 달성', when: '한 주 1회' },
    food: { xp: 5,  name: '식단 기록', when: '하루 1회' },
    body: { xp: 20, name: '체성분 기록 저장', when: '하루 1회' },
    steps: { xp: 10, name: '하루 7,000보 걷기', when: '하루 1회' },
    str: { xp: 20, name: '주 2일 근력운동', when: '한 주 1회' },
    done: { xp: 5, name: '하루 식사 기록 완료', when: '하루 1회' },
    mis: { xp: 5, name: '오늘의 미션 실천', when: '하루 1회' },
    calc: { xp: 5,  name: '새 계산기 처음 써 보기', when: '계산기마다 1회' }
  };
  const CALC_IDS = ['bmi', 'hrmax', 'hrr', 'orm', 'exercise', 'food'];

  const count = (st, prefix) => Object.keys(st.got).filter((k) => k.indexOf(prefix + ':') === 0).length;
  // 뱃지: [아이디, 이름, 얻는 조건, 판정 함수, 아이콘 경로, 색]
  const BADGES = [
    ['first_ex', '첫 걸음', '운동을 처음 기록하기', (s) => count(s, 'ex') >= 1, 'M13 4a2 2 0 1 1-4 0a2 2 0 1 1 4 0M7 21l3-7 3 3v5M10 14l1-5 4 3 3-1', '#D9F6EE'],
    ['ex7', '꾸준함 7일', '운동 기록 7일 채우기', (s) => count(s, 'ex') >= 7, 'M5 5h14v16H5zM3 9h18M8 3v4M16 3v4M9 15l2 2 4-4', '#D9F6EE'],
    ['ex30', '운동 습관 30일', '운동 기록 30일 채우기', (s) => count(s, 'ex') >= 30, 'M12 2l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 9l6-1z', '#D9F6EE'],
    ['wk1', 'WHO 권고 달성', '한 주에 150분 이상 운동하기', (s) => count(s, 'wk') >= 1, 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', '#FFE1DA'],
    ['wk4', '한 달 활동왕', '주 150분을 4주 달성하기', (s) => count(s, 'wk') >= 4, 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4', '#FFE1DA'],
    ['steps7', '7천 보 일주일', '하루 7,000보를 7일 채우기', (s) => count(s, 'steps') >= 7, 'M8 18c-2 0-3-2-3-5s1-6 3-6 3 3 3 6-1 5-3 5zM16 21c-2 0-3-2-3-4s1-5 3-5 3 3 3 5-1 4-3 4z', '#FFF1C7'],
    ['food1', '식단 관찰자', '식단을 처음 기록하기', (s) => count(s, 'food') >= 1, 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8', '#DCEBFF'],
    ['food7', '식단 기록 7일', '식단 기록 7일 채우기', (s) => count(s, 'food') >= 7, 'M5 5h14v16H5zM9 9h6M9 13h6M9 17h4', '#DCEBFF'],
    ['done7', '기록의 달인', '하루 식사 기록을 7일 완료하기', (s) => count(s, 'done') >= 7, 'M4 5h12v16H4zM8 9h4M8 13h4M14 15l2.5 2.5L21 12', '#DCEBFF'],
    ['str4', '근력 습관', '주 2일 근력운동을 4주 채우기', (s) => count(s, 'str') >= 4, 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12', '#E5E0FF'],
    ['mis10', '미션 수행자', '오늘의 미션을 10일 실천하기', (s) => count(s, 'mis') >= 10, 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18M8 12l3 3 5-6', '#FFE6F2'],
    ['body1', '내 몸 알기', '체성분을 처음 기록하기', (s) => count(s, 'body') >= 1, 'M4 20V10M10 20V4M16 20v-7M22 20H2', '#FFF1C7'],
    ['body2', '변화 추적자', '체성분을 2번 이상 기록해 변화 비교하기', (s) => count(s, 'body') >= 2, 'M3 17l6-6 4 4 8-8M15 7h6v6', '#FFF1C7'],
    ['calcall', '계산기 마스터', '계산기 6종을 모두 써 보기', (s) => CALC_IDS.every((id) => s.got['calc:' + id]), 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01', '#E5E0FF'],
    ['lv3', '중급자', '레벨 3 되기', (s) => levelOf(s.xp, mine()) >= 3, 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z', '#FFE6F2'],
    ['lv5', '최고 레벨', '레벨 5 되기', (s) => levelOf(s.xp, mine()) >= 5, 'M3 8l4 4 5-7 5 7 4-4-2 11H5z', '#FFE6F2']
  ];

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object' && s.got && s.badges) { s.xp = Math.max(0, +s.xp || 0); return s; }
    } catch (e) { /* 새로 시작 */ }
    return { xp: 0, got: {}, badges: {} };
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 공간 없음 */ } }

  // 휴대폰 시간 기준 날짜(YYYY-MM-DD)와 주(월요일 시작)
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function weekDays(d) {
    d = d ? new Date(d) : new Date();
    const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
  }
  function dayMinutes(d) {
    try { return (JSON.parse(localStorage.getItem('esa.exlog.' + dateKey(d)) || '[]') || []).reduce((a, x) => a + (x.t === 'life' ? 0 : +x.min || 0), 0); } catch (e) { return 0; }
  }
  function weekMinutes() {
    return weekDays().reduce((sum, d) => {
      try { return sum + (JSON.parse(localStorage.getItem('esa.exlog.' + dateKey(d)) || '[]') || []).reduce((a, x) => a + (x.t === 'life' ? 0 : +x.min || 0), 0); } catch (e) { return sum; }
    }, 0);
  }

  function levelOf(xp, g) { let l = 1; levels(g).forEach((t, i) => { if (xp >= t) l = i + 1; }); return Math.min(l, MAX); }
  function info() {
    const s = load(), g = mine(), LEVELS = levels(g), lv = levelOf(s.xp, g);
    const cur = LEVELS[lv - 1], next = lv < MAX ? LEVELS[lv] : null;
    return { xp: s.xp, level: lv, max: MAX, cur: cur, next: next, pct: next ? Math.round((s.xp - cur) / (next - cur) * 100) : 100, badges: s.badges };
  }

  // 활동 기록 → XP 지급 (같은 key는 한 번만)
  function award(kind, id) {
    const r = RULES[kind];
    const g = mine();
    if (!r || rules(g).indexOf(kind) < 0) return;
    const s = load();
    const key = kind + ':' + (id || dateKey());
    if (s.got[key]) return;
    const before = levelOf(s.xp, g);
    s.got[key] = dateKey();
    s.xp += r.xp;
    const newBadges = [];
    badges(g).forEach((b) => { if (!s.badges[b[0]] && b[3](s)) { s.badges[b[0]] = dateKey(); newBadges.push(b[1]); } });
    save(s);
    const after = levelOf(s.xp, g);
    let msg = '+' + r.xp + ' XP · ' + r.name;
    if (after > before) { setTimeout(() => levelUpPopup(after), 400); msg = ''; }
    if (newBadges.length) msg = (msg ? msg + ' · ' : '') + '뱃지 「' + newBadges.join('」「') + '」';
    if (msg) setTimeout(() => U.toast(msg), 700);
  }
  // ---------- 레벨업 팝업: '착' 하고 뜨는 소품 획득 안내 ----------
  const GEAR_INFO = {
    2: ['hband', '헤어밴드', '땀을 막아 주는 헤어밴드'],
    3: ['shoes', '운동화', '가볍게 달릴 수 있는 운동화'],
    4: ['watch', '스마트워치', '심박수를 재는 스마트워치'],
    5: ['medal', '금메달', '최고 레벨 달성 기념 금메달']
  };
  function levelUpPopup(lv) {
    const g = GEAR_INFO[lv];
    const base = (window.App && window.App.avatarOpts) ? window.App.avatarOpts() : {};
    const fig = window.Avatar ? window.Avatar.svg(base, 150) : '';
    const old = document.querySelector('.lvpop'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'lvpop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '레벨 업');
    el.innerHTML = '<div class="lvcard">' +
      '<div class="lvburst" aria-hidden="true"></div>' +
      '<div class="lvtitle">LEVEL UP!</div><div class="lvnum">Lv.' + lv + '</div>' +
      '<div class="lvfig">' + fig + '</div>' +
      (g ? '<div class="lvget"><b>' + U.esc(g[1]) + '</b> 획득!</div><div class="lvdesc">' + U.esc(g[2]) + '</div>' : '') +
      '<button type="button" class="big lvok">' + (g ? '착용했어요!' : '좋아요') + '</button></div>';
    document.body.appendChild(el);
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); if (window.App && window.App.refresh) window.App.refresh(); };
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.lvok')) close(); });
    el.querySelector('.lvok').focus();
    if (navigator.vibrate) { try { navigator.vibrate([30, 40, 60]); } catch (e) { /* 무시 */ } }
  }

  // 운동 기록 뒤에 부르기: 하루 기록 XP + 이번 주 150분 넘으면 주간 XP
  function afterExercise() {
    award('ex');
    if (weekMinutes() >= 150) award('wk', dateKey(weekDays()[0]));
  }

  // ---------- 뱃지 화면 ----------
  window.Views = window.Views || {};
  window.Views.badges = {
    title: '레벨 · 뱃지',
    render: function () {
      // 홈과 같은 틀(위: 로고·수업, 아래: 메뉴) 안에 그림
      if (window.App && window.App.shell) window.App.shell('badges'); else U.subHeader('레벨 · 뱃지', '#/home');
      const box = U.body(), i = info(), g = mine(), BS = badges(g);
      const got = BS.filter((b) => i.badges[b[0]]).length;
      const gear = [[g ? '기본 점퍼' : '기본 과잠', '']].concat([2, 3, 4, 5].map((n) => [GEAR_INFO[n][1], GEAR_INFO[n][2]]));
      let h = window.App && window.App.profileCard ? window.App.profileCard() : '';
      h += '<div class="card"><h2 class="h2">나의 뱃지 <small class="hint">' + got + ' / ' + BS.length + '</small></h2><div class="bgrid">' +
        BS.map((b) => {
          const on = i.badges[b[0]];
          return '<div class="bdg' + (on ? ' on' : '') + '"><div class="bic" style="background:' + (on ? b[5] : '#fff') + '">' + U.icon(b[4], on ? '#23264A' : '#7A7F9E') + '</div>' +
            '<div class="bn">' + U.esc(b[1]) + '</div><div class="bd">' + (on ? U.esc(on) + ' 획득' : U.esc(b[2])) + '</div></div>';
        }).join('') + '</div></div>';
      h += '<div class="card"><h2 class="h2">레벨별 소품</h2><table class="tb">' +
        levels(g).map((t, n) => '<tr><td>' + (i.level > n ? '✅' : '🔒') + ' Lv.' + (n + 1) + '</td><td>' + U.esc(gear[n][0]) + '</td><td>' + t + ' XP</td></tr>').join('') + '</table></div>';
      h += '<div class="card"><h2 class="h2">경험치 받는 방법</h2><table class="tb"><tr><th>활동</th><th>XP</th><th>횟수</th></tr>' +
        rules(g).map((k) => '<tr><td>' + U.esc(RULES[k].name) + '</td><td>+' + RULES[k].xp + '</td><td>' + U.esc(RULES[k].when) + '</td></tr>').join('') + '</table></div>';
      box.innerHTML = h;
    }
  };

  window.Progress = { levelUpPopup: levelUpPopup, weekDays: weekDays, dayMinutes: dayMinutes, weekMinutes: weekMinutes, award: award, afterExercise: afterExercise, info: info, dateKey: dateKey, levelOf: (xp, school) => levelOf(xp, isGen(school)), RULES: RULES, BADGES: BADGES };
})();
