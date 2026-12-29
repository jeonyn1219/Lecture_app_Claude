/* =========================================================
   학생용 화면 흐름: 첫 화면 → 학교 → 학기 → 교과목 → 캐릭터 → 홈
   교수자: 첫 화면 '교수자로 들어가기' → 모든 메뉴 + 과목별 학생 화면 미리보기
   - 학생이 고른 값은 이 기기 안(localStorage)에만 저장됩니다.
   ========================================================= */
(function () {
  const C = window.APP_CONFIG;
  const KEY = 'esa.profile.v1';
  const ORDER = ['start', 'school', 'term', 'course', 'avatar', 'home'];
  const HEX = /^#[0-9A-Fa-f]{6}$/;
  // 레벨 소품: [키, 이름, 열리는 레벨]. 열리면 자동 착용
  const GEAR = [['hband', '헤어밴드', 2], ['shoes', '운동화', 3], ['watch', '스마트워치', 4], ['medal', '메달', 5]];
  const curLevel = () => (window.Progress ? window.Progress.info().level : 1);

  const DEFAULT_AVATAR = {
    gender: 'f', skin: '#FFE3CC', hair: '#3A2E2A', hairStyle: 'bob',
    eyes: 'round', mouth: 'smile', blush: true, acc: 'none', art: '2d'
  };

  // ---------- 저장·불러오기 ----------
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') return raw;
    } catch (e) { /* 저장값이 깨졌으면 새로 시작 */ }
    return null;
  }
  function save() {
    const p = { role: st.preview ? 'teacher' : st.role, tpv: st.tpv, school: st.school, year: st.year, sem: st.sem, course: st.course, name: st.name, avatar: st.avatar, done: st.done };
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* 저장 공간 없음 */ }
  }
  function cleanAvatar(a) {
    const o = Object.assign({}, DEFAULT_AVATAR, a || {});
    const A = C.avatarOptions;
    const ok = (v, list) => list.some((x) => x[0] === v);
    if (!ok(o.gender, A.genders)) o.gender = DEFAULT_AVATAR.gender;
    if (!HEX.test(o.skin)) o.skin = DEFAULT_AVATAR.skin;
    if (!HEX.test(o.hair) || !ok(o.hair, A.hairColors)) o.hair = DEFAULT_AVATAR.hair;
    if (!ok(o.hairStyle, A.hairStyles[o.gender])) o.hairStyle = A.hairStyles[o.gender][0][0];
    if (!ok(o.eyes, A.eyes)) o.eyes = DEFAULT_AVATAR.eyes;
    if (!ok(o.mouth, A.mouths)) o.mouth = DEFAULT_AVATAR.mouth;
    if (!ok(o.acc, A.accs)) o.acc = DEFAULT_AVATAR.acc;
    if (!ok(o.art, A.arts)) o.art = DEFAULT_AVATAR.art;
    o.blush = o.blush !== false;
    // 그림체·액세서리는 모두 통일 (사용자 결정), 레벨 소품은 레벨에 따라 자동 착용
    o.art = '2d'; o.acc = 'none'; o.gear = {};
    return o;
  }

  const saved = load() || {};
  const st = {
    school: C.schools.some((s) => s.id === saved.school) ? saved.school : null,
    year: C.years.includes(saved.year) ? saved.year : C.defaultYear,
    sem: C.semesters.includes(saved.sem) ? saved.sem : C.defaultSemester,
    course: C.courses.some((c) => c.id === saved.course) ? saved.course : null,
    name: typeof saved.name === 'string' ? saved.name.slice(0, 10) : '',
    avatar: cleanAvatar(saved.avatar),
    done: !!saved.done,
    tab: 'basic',
    role: saved.role === 'teacher' ? 'teacher' : 'student',
    tpv: C.courses.some((c) => c.id === saved.tpv) ? saved.tpv : null,
    screen: 'start'
  };
  // 서버가 연결되어 있으면 로그인한 학생만 강의실로 들어감 (js/cloud.js)
  const CL = window.Cloud && window.Cloud.on ? window.Cloud : null;
  const me = () => (CL ? CL.student() : null);
  if (me() && C.schools.some((s) => s.id === me().school)) st.school = me().school;
  // 일반 이용자(대학생이 아님)는 학기·수업을 고르지 않음 (js/config.js의 general)
  const gen = () => { const s = C.schools.find((x) => x.id === st.school); return s && s.general ? s : null; };
  const setGen = () => { if (gen()) { st.year = C.defaultYear; st.sem = C.defaultSemester; st.course = gen().course; } else if (st.course && (C.courses.find((c) => c.id === st.course) || {}).general) { st.course = null; } };
  setGen();
  if (st.done && st.school && st.course) st.screen = 'home';
  if (CL && !me()) st.screen = 'start';
  else if (me() && st.screen !== 'home') st.screen = gen() ? 'avatar' : 'term';
  // 교수자 확인: 비밀번호에서 만든 열쇠(token)가 맞을 때만 교수자 화면을 엶
  const TKEY = 'esa.teacher.v1';
  const hex = (buf) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');
  async function derive(pw) {
    const k = C.teacherKey;
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const salt = new Uint8Array(k.salt.match(/../g).map((h) => parseInt(h, 16)));
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: k.iter }, base, 256));
  }
  async function tokenOk(tok) {
    if (!tok || !/^[0-9a-f]{64}$/.test(tok) || !window.crypto || !crypto.subtle) return false;
    const bytes = new Uint8Array(tok.match(/../g).map((h) => parseInt(h, 16)));
    return hex(await crypto.subtle.digest('SHA-256', bytes)) === C.teacherKey.check;
  }
  const wantTeacher = st.role === 'teacher';
  st.role = 'student';
  if (CL) {
    if (CL.teacher()) { st.role = 'teacher'; st.screen = 'home'; }
  } else if (wantTeacher) {
    tokenOk(localStorage.getItem(TKEY)).then((ok) => {
      if (ok) { st.role = 'teacher'; st.screen = 'home'; render(); }
      else { try { localStorage.removeItem(TKEY); } catch (e) { /* 무시 */ } save(); }
    });
  }

  // ---------- 도우미 ----------
  const app = document.getElementById('app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const school = () => C.schools.find((s) => s.id === st.school);
  const course = () => C.courses.find((c) => c.id === st.course);
  const icon = (d, stroke, fill) => '<svg width="24" height="24" viewBox="0 0 24 24" fill="' + (fill || 'none') + '" stroke="' + (stroke || '#23264A') + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  function avatarOpts() {
    const s = school();
    const lv = curLevel(), gear = {};
    GEAR.forEach(([k, , need]) => { if (lv >= need && st.avatar.gear[k] !== false) gear[k] = true; });
    return Object.assign({}, st.avatar, { gear: gear, jacket: s ? s.color : '#0E6B3A', initials: s ? s.ini : 'K' });
  }
  function go(screen) {
    st.screen = screen;
    render();
    window.scrollTo(0, 0);
  }
  let toastTimer;
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- 화면 그리기 ----------
  // 학교 로고 (학교를 고른 뒤 화면 왼쪽 위)
  function logoBox() {
    const s = school();
    return s && s.logo ? '<div class="slogo"><img src="' + esc(s.logo) + '" alt="' + esc(s.name) + '"></div>' : '';
  }

  // 홈·꾸미기 등 맨 위 흰 줄: 학교 로고 + 학기·수업
  function headbar(txt) {
    return '<header class="hbar">' + logoBox() + (txt ? '<span class="tagp">' + esc(txt) + '</span>' : '') + '</header>';
  }
  const termTxt = () => st.year + '년 ' + st.sem;
  const clsTxt = () => { const c = course(); return gen() ? gen().name : termTxt() + ' · ' + (c ? c.name : ''); };
  const back = (label) => '<button class="bk" data-act="back">‹ ' + (label || '이전') + '</button>';
  const COLORS = ['#A2F2DC', '#FFD4DF', '#DFD7FF', '#FFC93C', '#FFFFFF'];

  function vStart() {
    return '<main class="screen hero"><img src="./icons/classroom.webp" width="300" height="300" alt="칠판과 책상이 있는 교실">' +
      '<h1>' + esc(C.appName) + '</h1><p>수업이 즐거워지는 나만의 학습 공간에서 레벨 업!</p>' +
      '<button class="big sbtn" data-act="begin"><span>🎒</span>' + ((CL ? me() : st.done) ? '내 강의실로 들어가기' : '학생으로 시작') + '<i>→</i></button>' +
      '<button class="big sbtn" data-act="tlogin" style="background:#A2F2DC"><span>📚</span>교수자로 들어가기<i>→</i></button>' + installCard() + '</main>';
  }

  function vSchool() {
    return '<main class="screen">' + back() +
      '<div><h1>우리 학교는?</h1><div class="sub">고르면 그 학교 색 과잠을 입고 시작해요.</div></div>' +
      '<div class="grid2">' + C.schools.map((s) =>
        '<button class="school' + (st.school === s.id ? ' on' : '') + '" data-act="school" data-v="' + s.id + '" aria-pressed="' + (st.school === s.id) + '">' +
        (s.logo ? '<img src="' + esc(s.logo) + '" alt="' + esc(s.name) + '">' : '<span class="j">' + esc(s.name) + '</span>') + '</button>'
      ).join('') + '</div></main>';
  }

  function vTlogin() {
    return '<main class="screen">' +
      '<button class="bk" data-act="tback">‹ 이전</button>' +
      '<div><h1>교수자 로그인</h1><div class="sub">' + (CL ? '교수자 이메일과 비밀번호를 입력하세요.' : '교수자 비밀번호를 입력하세요.') + '</div></div>' +
      '<form id="tform" class="card" style="gap:10px">' + (CL ? '<label class="lbl" for="tmail">이메일</label><input id="tmail" class="inbox" type="email" autocomplete="username">' : '') + '<label class="lbl" for="tpw">비밀번호</label>' +
      '<input id="tpw" type="password" autocomplete="current-password" style="min-height:48px;border:3px solid var(--ink);border-radius:14px;padding:0 14px;font-size:18px">' +
      '<div id="tmsg" class="hint" aria-live="polite"></div>' +
      '<button class="big" type="submit">들어가기</button></form></main>';
  }

  // ---------- 교수자 홈: 학교·캐릭터 없이 모든 메뉴, 과목별 학생 화면 미리보기 ----------
  function vTeacher() {
    const pv = C.courses.find((c) => c.id === st.tpv);
    const mods = pv ? pv.mods : Object.keys(C.modules);
    let h = '<main class="screen" style="gap:12px;padding-top:16px">';
    h += '<div><h1>교수자 화면</h1><div class="sub">모든 메뉴를 열어 볼 수 있어요. 과목을 고르면 그 과목 학생에게 보이는 메뉴만 보여 줍니다.</div></div>';
    h += '<div class="chips" role="group" aria-label="학생 화면 미리보기">' +
      '<button class="chip2' + (!pv ? ' on' : '') + '" data-act="tpv" data-v="" aria-pressed="' + !pv + '">전체 메뉴</button>' +
      C.courses.map((c) => '<button class="chip2' + (st.tpv === c.id ? ' on' : '') + '" data-act="tpv" data-v="' + c.id + '" aria-pressed="' + (st.tpv === c.id) + '">' + esc(c.name) + '</button>').join('') + '</div>';
    if (CL && !pv) h += '<button class="big pick" style="background:#A2F2DC" data-act="students">👩‍🎓 학생 관리 · 기록 보기　›</button>';
    h += tiles(mods, true);
    if (pv && pv.note) h += '<div class="note">' + esc(pv.note) + '</div>';
    h += installCard();
    h += '<button class="big" data-act="spv" style="background:#fff">학생 화면 그대로 보기</button>';
    h += '<button class="linkbtn" data-act="student" style="align-self:center">교수자 로그아웃</button>';
    h += '<div class="foot">v' + C.version + ' · 교수자 미리보기</div></main>';
    return h;
  }

  // 메뉴 단추: 아직 안 열린 메뉴는 점선 테두리
  function tiles(mods, desc) {
    return '<div class="grid2 menu' + (desc ? ' full' : '') + '">' + mods.map((k, i) => {
      const m = C.modules[k];
      const open = !!(m.view && window.Views && window.Views[m.view]);
      const wide = mods.length % 2 === 1 && i === mods.length - 1;
      return '<button class="tile' + (wide ? ' wide' : '') + (open ? '' : ' soon') + '" style="background:' + m.bg + '" data-act="mod" data-v="' + k + '">' +
        '<span class="em" aria-hidden="true">' + (m.emoji || '📌') + '</span><span class="tx"><span class="n">' + esc(m.name) + '</span>' +
        (desc ? '<span class="d">' + esc(m.desc) + (open ? '' : ' · 준비 중') + '</span>' : '') + '</span></button>';
    }).join('') + '</div>';
  }

  function vTerm() {
    return '<main class="screen">' + headbar() + (me() && !st.done ? '' : back()) + '<h1>학기를 선택해요</h1>' +
      C.years.map((y) => C.semesters.map((m, i) =>
        '<button class="big pick" style="background:' + COLORS[i % 2] + '" data-act="term" data-y="' + y + '" data-v="' + esc(m) + '">' + (i % 2 ? '🍂 ' : '🌱 ') + y + '년 ' + esc(m) + '</button>').join('')).join('') + '</main>';
  }

  function vCourse() {
    return '<main class="screen">' + headbar(termTxt()) + (st.done ? '<button class="bk" data-act="home">‹ 홈</button>' : back()) + '<h1>어떤 수업을 들을까요?</h1>' +
      C.courses.filter((c) => !c.general).map((c, i) => '<button class="big pick" style="background:' + COLORS[i % 5] + '" data-act="course" data-v="' + c.id + '">' + esc(c.name) + '　›</button>').join('') +
      (st.done ? '<button class="linkbtn" data-act="back" style="align-self:center">' + (me() ? '학기 바꾸기' : '학교·학기 바꾸기') + '</button>' : '') + '</main>';
  }

  function optRow(label, key, list, isSwatch) {
    const cur = st.avatar[key];
    const btns = list.map(([v, l]) => isSwatch
      ? '<button class="sw' + (cur === v ? ' on' : '') + '" style="background:' + v + '" aria-label="' + esc(l) + '" aria-pressed="' + (cur === v) + '" data-act="av" data-k="' + key + '" data-v="' + v + '"></button>'
      : '<button class="pill' + (cur === v ? ' on' : '') + '" aria-pressed="' + (cur === v) + '" data-act="av" data-k="' + key + '" data-v="' + v + '">' + esc(l) + '</button>'
    ).join('');
    return '<div class="opt"><div class="lbl">' + label + '</div><div class="opts' + (isSwatch ? ' sws' : list.length === 4 ? ' four' : '') + '">' + btns + '</div></div>';
  }

  function vAvatar() {
    const A = C.avatarOptions;
    const o = avatarOpts();
    const a = st.avatar;
    let panel = '';
    if (st.tab === 'basic') {
      panel = '<div class="opt"><label class="lbl" for="nick">닉네임</label><input id="nick" type="text" maxlength="10" autocomplete="off" placeholder="10자 이내" value="' + esc(st.name) + '"></div>' +
        optRow('성별', 'gender', A.genders) + optRow('피부', 'skin', A.skins, true);
    } else if (st.tab === 'face') {
      panel = optRow('눈', 'eyes', A.eyes) + optRow('입', 'mouth', A.mouths) +
        '<div class="opt"><div class="lbl">볼터치</div><div class="opts"><button class="pill' + (a.blush ? ' on' : '') + '" data-act="blush" aria-pressed="' + a.blush + '">' + (a.blush ? '켜짐' : '꺼짐') + '</button></div></div>';
    } else if (st.tab === 'hair') {
      panel = optRow('스타일', 'hairStyle', A.hairStyles[a.gender]) + optRow('색', 'hair', A.hairColors, true);
    }
    const tabs = [['basic', '기본'], ['face', '얼굴'], ['hair', '헤어']];
    return '<main class="screen">' + headbar(clsTxt()) + (gen() && me() && !st.done ? '' : back(st.done ? '홈' : '')) + '<h1>나만의 캐릭터</h1>' +
      '<div class="fig">' + Avatar.svg(o, 190) + '<div class="nm" id="nameTag">' + esc(st.name || '이름을 지어주세요') + '</div></div>' +
      '<div class="tabs" role="tablist" aria-label="꾸미기 항목">' +
      tabs.map(([v, l]) => '<button role="tab" class="pill' + (st.tab === v ? ' on' : '') + '" aria-selected="' + (st.tab === v) + '" data-act="tab" data-v="' + v + '">' + l + '</button>').join('') + '</div>' +
      '<div class="panel" role="tabpanel">' + panel + '</div>' +
      '<button class="big" data-act="next">' + (st.done ? '저장하기' : '강의실 입장 →') + '</button></main>';
  }

  // 캐릭터·레벨 카드 (홈과 뱃지 화면에서 함께 씀)
  function profileCard() {
    const pi = window.Progress ? window.Progress.info() : { level: 1, xp: 0, next: 100, pct: 0 };
    return '<div class="card prof"><div class="pic">' + Avatar.svg(avatarOpts(), 130) + '</div><div class="info">' +
      '<div><span class="tagp">Lv. ' + pi.level + '</span></div><div class="nm2">' + esc(st.name || '이름을 지어주세요') + '</div><div class="xpn">' + pi.xp + ' XP</div>' +
      '<div class="xp"><i style="width:' + pi.pct + '%"></i></div>' +
      '<div class="hint">' + (pi.next ? '다음 레벨까지 ' + (pi.next - pi.xp) + ' XP' : '최고 레벨 달성!') + '</div></div></div>';
  }
  const pvbar = () => (st.preview ? '<div class="pvbar"><span>학생 화면 미리보기 중</span><button data-act="tret">교수자 화면으로</button></div>' : '');
  const nav = (cur) => '<nav class="bottom" aria-label="하단 메뉴">' + [['home', '홈'], ['tools', '수업 도구'], ['badges', '뱃지']].map(([k, n]) =>
    '<button class="' + (k === cur ? 'on' : '') + '" data-act="nav" data-v="' + k + '"' + (k === cur ? ' aria-current="page"' : '') + '>' + n + '</button>').join('') + '</nav>';
  // 홈·수업 도구·뱃지가 함께 쓰는 틀
  function shell(cur) {
    const c = course();
    app.innerHTML = pvbar() + '<main class="screen tabbed">' + headbar(clsTxt()) + '<div class="stack" id="vbody"></div></main>' + nav(cur);
    return document.getElementById('vbody');
  }
  function noteBox(c) { return c && c.note ? '<div class="note">' + esc(c.note) + '</div>' : ''; }

  function vHome() {
    const c = course();
    const mods = c ? c.mods : [];
    let h = profileCard() + '' + (gen() ? '<button class="pill" data-act="edit">캐릭터 꾸미기</button>' : '<div class="grid2"><button class="pill" data-act="edit">캐릭터 꾸미기</button><button class="pill" data-act="restart">수업 변경</button></div>');
    if (mods.includes('habit')) {
      const P = window.Progress;
      const wkDays = P ? P.weekDays().map((d) => P.dayMinutes(d)) : [0, 0, 0, 0, 0, 0, 0];
      const wkMin = wkDays.reduce((a, b) => a + b, 0);
      h += '<div class="card"><div class="between"><h2 class="h2">이번 주 운동</h2><span>' + wkMin + ' / ' + C.weeklyGoalMin + '분</span></div>' +
        '<div class="week">' + ['월', '화', '수', '목', '금', '토', '일'].map((d, i) => '<span' + (wkDays[i] ? ' class="on" title="' + wkDays[i] + '분"' : '') + '>' + d + '</span>').join('') + '</div>' +
        '<div class="hint">목표: 주 150분 이상 중강도 신체활동 (WHO, 2020)</div></div>';
    } else if (c && c.quest) {
      h += '<div class="card quest"><span class="em" aria-hidden="true">🚩</span><div><div class="hint">오늘의 퀘스트</div><div>' + esc(c.quest) + '</div></div></div>';
    }
    const top = mods.includes('coach') ? 'coach' : '';
    if (top) h += '<button class="big pick" style="background:#A2F2DC" data-act="mod" data-v="coach">🍽️ 식사 · 운동 기록과 코칭　›</button>';
    h += '<h2 class="sec">수업 도구</h2>' + tiles(mods.filter((k) => k !== top), false) + noteBox(c) + installCard() +
      (me() ? '<button class="linkbtn" data-act="account" style="align-self:center">내 계정 · 로그아웃</button>'
        : '<button class="linkbtn" data-act="first" style="align-self:center">첫 화면으로</button>') +
      '<div class="foot">v' + C.version + ' · ' + (me() ? esc(CL.where()) : '기록은 이 기기에만 저장됩니다') + '</div>';
    shell('home').innerHTML = h;
  }

  window.Views = window.Views || {};
  window.Views.tools = {
    title: '수업 도구',
    render: function () {
      const c = course();
      shell('tools').innerHTML = '<h1>수업 도구</h1>' + tiles(c ? c.mods : [], true) + noteBox(c);
    }
  };

  // ---------- 홈 화면 설치 안내 ----------
  let deferredPrompt = null;
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function installCard() {
    if (isStandalone()) return '';
    if (deferredPrompt) {
      return '<div class="install"><div style="flex:1">홈 화면에 앱으로 설치하면 더 빠르게 열 수 있어요.</div><button class="pill" data-act="install">설치</button></div>';
    }
    if (isIOS()) {
      return '<div class="install"><div style="flex:1">아이폰: 아래 <b>공유</b> 버튼 → <b>홈 화면에 추가</b>를 누르면 앱처럼 설치돼요.</div></div>';
    }
    return '';
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (st.screen === 'home' || st.screen === 'start') render();
  });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; toast('설치가 끝났어요!'); if (st.screen === 'home' || st.screen === 'start') render(); });

  // ---------- 그리기 ----------
  function route() {
    const m = location.hash.match(/^#\/([a-z]+)(?:\/([a-z0-9]+))?/);
    return m ? { name: m[1], sub: m[2] || '' } : { name: 'home', sub: '' };
  }
  function render() {
    const rt = route();
    if (st.screen === 'home' && rt.name !== 'home' && !(st.role === 'teacher' && (rt.name === 'tools' || rt.name === 'badges')) && window.Views && window.Views[rt.name]) {
      window.Views[rt.name].render(app, rt.sub);
      return;
    }
    if (st.screen === 'home') {
      if (st.role === 'teacher') app.innerHTML = vTeacher(); else vHome();
      return;
    }
    if (window.CloudView && window.CloudView.screens[st.screen]) { window.CloudView.screens[st.screen](app, go); return; }
    const v = { start: vStart, school: vSchool, term: vTerm, course: vCourse, avatar: vAvatar, tlogin: vTlogin }[st.screen];
    app.innerHTML = pvbar() + v();
    const tf = document.getElementById('tform');
    if (tf) {
      document.getElementById(CL ? 'tmail' : 'tpw').focus();
      tf.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('tmsg');
        const pw = document.getElementById('tpw').value.trim();
        if (!pw) return;
        msg.textContent = '확인 중…';
        if (CL) {
          try { await CL.teacherLogin(document.getElementById('tmail').value.trim(), document.getElementById('tpw').value); location.hash = ''; location.reload(); } catch (err) { msg.textContent = err.message; }
          return;
        }
        try {
          const tok = await derive(pw);
          if (await tokenOk(tok)) {
            localStorage.setItem(TKEY, tok);
            st.role = 'teacher'; save(); location.hash = ''; go('home');
          } else { msg.textContent = '비밀번호가 맞지 않아요.'; }
        } catch (err) { msg.textContent = '이 브라우저에서는 확인할 수 없어요.'; }
      });
    }
    const nick = document.getElementById('nick');
    if (nick) {
      nick.addEventListener('input', () => {
        st.name = nick.value.slice(0, 10);
        const tag = document.getElementById('nameTag');
        if (tag) tag.textContent = st.name || '이름을 지어주세요';
        save();
      });
    }
  }

  // ---------- 버튼 동작 ----------
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, v = b.dataset.v;
    const idx = ORDER.indexOf(st.screen);
    switch (act) {
      // 고르면 바로 다음 화면으로 넘어감
      case 'begin': if (CL && !me() && !st.preview) { go('slogin'); break; } if (me()) { go(st.done && st.course ? 'home' : gen() ? 'avatar' : 'term'); break; } go(st.done && st.school && st.course ? 'home' : 'school'); break;
      case 'first': go('start'); break;
      case 'home': go('home'); break;
      case 'school': if (!me()) st.school = v; setGen(); save(); go(gen() ? (st.done ? 'home' : 'avatar') : 'term'); break;
      case 'term': st.year = b.dataset.y; st.sem = v; save(); go('course'); break;
      case 'course': st.course = v; save(); st.tab = 'basic'; go(st.done ? 'home' : 'avatar'); break;
      case 'back': if (gen() && st.screen === 'avatar' && !st.done) { go('school'); break; } if (me() && st.screen === 'term') { go('course'); break; } go(st.screen === 'avatar' && st.done ? 'home' : ORDER[Math.max(0, idx - 1)]); break;
      case 'next': st.done = true; save(); go('home'); break;
      case 'tab': st.tab = v; render(); break;
      case 'av': {
        const k = b.dataset.k;
        st.avatar[k] = v;
        if (k === 'gender') st.avatar.hairStyle = C.avatarOptions.hairStyles[v][0][0];
        save(); render();
        break;
      }
      case 'blush': st.avatar.blush = !st.avatar.blush; save(); render(); break;
      case 'restart': go('course'); break;
      case 'tlogin': go('tlogin'); break;
      case 'spv': st.preview = true; st.role = 'student'; location.hash = ''; go(st.done && st.school && st.course ? 'home' : 'school'); break;
      case 'tret': st.preview = false; st.role = 'teacher'; save(); location.hash = ''; go('home'); break;
      case 'tback': go('start'); break;
      case 'students': location.hash = '#/students'; break;
      case 'account': location.hash = '#/account'; break;
      case 'student': if (CL) { b.disabled = true; CL.logout().finally(() => { location.hash = ''; location.reload(); }); break; } st.role = 'student'; try { localStorage.removeItem(TKEY); } catch (e) { /* 무시 */ } save(); location.hash = ''; go('start'); break;
      case 'tpv': st.tpv = v || null; save(); render(); break;
      case 'edit': st.tab = 'basic'; go('avatar'); break;
      case 'nav': if (route().name === v) window.scrollTo(0, 0); else location.hash = '#/' + v; break;
      case 'mod': {
        const view = C.modules[v].view;
        if (view && window.Views && window.Views[view]) location.hash = '#/' + view;
        else toast(C.modules[v].name + ' 콘텐츠는 다음 버전에서 열려요');
        break;
      }
      case 'install':
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.finally(() => { deferredPrompt = null; render(); });
        }
        break;
    }
  });

  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  // 레벨업 팝업이 캐릭터 그림을 그릴 때 사용
  // 캐릭터 그림 + 바로 아래 닉네임 (코칭·AI 코치 등 다른 화면에서 함께 씀)
  const figure = (w) => '<span class="figname">' + Avatar.svg(avatarOpts(), w) + (st.name ? '<span>' + esc(st.name) + '</span>' : '') + '</span>';
  // 닉네임·캐릭터·수업 정보를 읽고 쓰는 유일한 통로 (나중에 로그인 계정과 연결할 때 이 두 함수만 쓰면 됨)
  function getProfile() {
    return { name: st.name, avatar: Object.assign({}, st.avatar), school: st.school, year: st.year, sem: st.sem, course: st.course, done: st.done };
  }
  function setProfile(p) {
    p = p || {};
    if (typeof p.name === 'string') st.name = p.name.slice(0, 10);
    if (p.avatar) st.avatar = cleanAvatar(p.avatar);
    if (C.schools.some((s) => s.id === p.school)) st.school = p.school;
    if (C.years.includes(p.year)) st.year = p.year;
    if (C.semesters.includes(p.sem)) st.sem = p.sem;
    if (C.courses.some((c) => c.id === p.course)) st.course = p.course;
    setGen();
    if (typeof p.done === 'boolean') st.done = p.done;
    save(); render();
  }
  window.App = { figure: figure, getProfile: getProfile, setProfile: setProfile, avatarOpts: avatarOpts, shell: shell, profileCard: profileCard, refresh: (all) => { if (all || route().name === 'home' || route().name === 'badges') render(); },
    // 로그인이 끊겼을 때 / 임시 비밀번호로 들어왔을 때 (js/cloud.js에서 부름)
    needLogin: () => { const t = st.role === 'teacher'; st.role = 'student'; st.preview = false; history.replaceState(null, '', location.pathname + location.search); go(t ? 'tlogin' : 'slogin'); toast('다시 로그인해 주세요'); },
    needNewPw: () => { history.replaceState(null, '', location.pathname + location.search); go('spw'); } };
  render();

  // ---------- 오프라인 지원(서비스 워커) ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* 지원 안 되면 그냥 웹으로 동작 */ });
    });
  }
})();
