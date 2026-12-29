/* =========================================================
   학생용 화면 흐름: 학교 → 학기 → 교과목 → 캐릭터 → 홈
   교수자: 첫 화면 '교수자로 들어가기' → 모든 메뉴 + 과목별 학생 화면 미리보기
   - 학생이 고른 값은 이 기기 안(localStorage)에만 저장됩니다.
   ========================================================= */
(function () {
  const C = window.APP_CONFIG;
  const KEY = 'esa.profile.v1';
  const ORDER = ['school', 'term', 'course', 'avatar', 'home'];
  const HEX = /^#[0-9A-Fa-f]{6}$/;
  // 레벨 소품: [키, 이름, 열리는 레벨]. 열리면 자동 착용
  const GEAR = [['hband', '헤어밴드', 2], ['shoes', '운동화', 3], ['watch', '스마트워치', 4], ['medal', '메달', 5]];
  const curLevel = () => (window.Progress ? window.Progress.info().level : 1);

  const DEFAULT_AVATAR = {
    gender: 'f', skin: '#FFD9B8', hair: '#3A2E2A', hairStyle: 'bob',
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
    screen: 'school'
  };
  if (st.done && st.school && st.course) st.screen = 'home';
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
  if (wantTeacher) {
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
  function canNext() {
    return (st.screen === 'school' && !!school()) || st.screen === 'term' || (st.screen === 'course' && !!course()) || st.screen === 'avatar';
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

  function topbar() {
    const idx = ORDER.indexOf(st.screen);
    let h = '<div class="topbar">';
    if (idx > 0) h += '<button class="back" data-act="back" aria-label="이전 단계">' + icon('M15 5l-7 7 7 7', '#23264A').replace('stroke-width="2.2"', 'stroke-width="3"') + '</button>';
    h += '<div class="steps" aria-hidden="true">' + [0, 1, 2, 3].map((i) => '<span class="' + (i <= idx ? 'on' : '') + '"></span>').join('') + '</div>';
    h += '<div class="j" style="font-size:14px">' + (idx + 1) + ' / 4</div></div>';
    return h;
  }
  function nextBtn(label) {
    return '<button class="big" data-act="next" aria-disabled="' + (canNext() ? 'false' : 'true') + '">' + label + '</button>';
  }

  function vSchool() {
    return topbar() + '<main class="screen">' +
      '<div><h1>어느 학교 학생인가요?</h1><div class="sub">학교를 고르면 그 학교 색 과잠을 입고 시작해요.</div></div>' +
      '<div class="grid2">' + C.schools.map((s) =>
        '<button class="school' + (st.school === s.id ? ' on' : '') + '" data-act="school" data-v="' + s.id + '" aria-pressed="' + (st.school === s.id) + '">' +
        '<div class="badge" style="background:' + s.color + '">' + esc(s.ini) + '</div><div class="j" style="font-size:18px">' + esc(s.name) + '</div></button>'
      ).join('') + '</div>' +
      nextBtn('다음') +
      '<button class="linkbtn" data-act="tlogin" style="align-self:center;margin-top:4px">교수자 로그인</button></main>';
  }

  function vTlogin() {
    return '<main class="screen">' +
      '<button class="back" data-act="tback" aria-label="뒤로">' + icon('M15 5l-7 7 7 7', '#23264A').replace('stroke-width="2.2"', 'stroke-width="3"') + '</button>' +
      '<div><h1>교수자 로그인</h1><div class="sub">교수자 비밀번호를 입력하세요.</div></div>' +
      '<form id="tform" class="card" style="gap:10px"><label class="lbl" for="tpw">비밀번호</label>' +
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
    h += '<div class="grid2">' + mods.map((k, i) => {
      const m = C.modules[k];
      const wide = mods.length % 2 === 1 && i === mods.length - 1;
      return '<button class="tile' + (wide ? ' wide' : '') + '" style="background:' + m.bg + '" data-act="mod" data-v="' + k + '">' +
        '<div class="ic">' + icon(m.icon) + '</div><div class="n">' + esc(m.name) + '</div><div class="d">' + esc(m.desc) + '</div></button>';
    }).join('') + '</div>';
    if (pv && pv.note) h += '<div class="note">' + esc(pv.note) + '</div>';
    h += installCard();
    h += '<button class="big" data-act="spv" style="background:#fff">학생 화면 그대로 보기</button>';
    h += '<button class="linkbtn" data-act="student" style="align-self:center">교수자 로그아웃</button>';
    h += '<div class="foot">v' + C.version + ' · 교수자 미리보기</div></main>';
    return h;
  }

  function vTerm() {
    const s = school();
    return topbar() + '<main class="screen">' +
      logoBox() + '<div><h1>몇 학기 수업인가요?</h1></div>' +
      '<div><div class="lbl" style="margin-bottom:8px">년도</div><div class="row">' +
      C.years.map((y) => '<button class="pill' + (st.year === y ? ' on' : '') + '" style="flex:1" data-act="year" data-v="' + y + '" aria-pressed="' + (st.year === y) + '">' + y + '년</button>').join('') +
      '</div></div>' +
      '<div><div class="lbl" style="margin-bottom:8px">학기</div><div class="grid2" style="gap:10px">' +
      C.semesters.map((m) => '<button class="pill' + (st.sem === m ? ' on' : '') + '" data-act="sem" data-v="' + esc(m) + '" aria-pressed="' + (st.sem === m) + '">' + esc(m) + '</button>').join('') +
      '</div></div>' +
      nextBtn('다음') + '</main>';
  }

  function vCourse() {
    const s = school();
    return topbar() + '<main class="screen" style="gap:12px">' +
      logoBox() + '<div><h1>어떤 수업인가요?</h1><div class="sub">' + esc(st.year + '년 ' + st.sem) + '</div></div>' +
      C.courses.map((c) =>
        '<button class="course' + (st.course === c.id ? ' on' : '') + '" data-act="course" data-v="' + c.id + '" aria-pressed="' + (st.course === c.id) + '">' +
        '<span class="n">' + esc(c.name) + '</span><span class="c">' + c.mods.map((k) => esc(C.modules[k].name)).join(' · ') + '</span></button>'
      ).join('') +
      nextBtn('다음') + '</main>';
  }

  function optRow(label, key, list, isSwatch) {
    const cur = st.avatar[key];
    const btns = list.map(([v, l]) => isSwatch
      ? '<button class="sw' + (cur === v ? ' on' : '') + '" style="background:' + v + '" aria-label="' + esc(l) + '" aria-pressed="' + (cur === v) + '" data-act="av" data-k="' + key + '" data-v="' + v + '"></button>'
      : '<button class="pill' + (cur === v ? ' on' : '') + '" aria-pressed="' + (cur === v) + '" data-act="av" data-k="' + key + '" data-v="' + v + '">' + esc(l) + '</button>'
    ).join('');
    return '<div class="row"><div class="lbl">' + label + '</div>' + btns + '</div>';
  }

  function vAvatar() {
    const A = C.avatarOptions;
    const o = avatarOpts();
    const a = st.avatar;
    let panel = '';
    if (st.tab === 'basic') {
      panel = '<div class="row"><label class="lbl" for="nick">닉네임</label><input id="nick" type="text" maxlength="10" autocomplete="off" placeholder="10자 이내" value="' + esc(st.name) + '"></div>' +
        optRow('성별', 'gender', A.genders) + optRow('피부', 'skin', A.skins, true);
    } else if (st.tab === 'face') {
      panel = optRow('눈', 'eyes', A.eyes) + optRow('입', 'mouth', A.mouths) +
        '<div class="row"><div class="lbl">볼터치</div><button class="pill' + (a.blush ? ' on' : '') + '" data-act="blush" aria-pressed="' + a.blush + '">' + (a.blush ? '켜짐' : '꺼짐') + '</button></div>';
    } else if (st.tab === 'hair') {
      panel = optRow('스타일', 'hairStyle', A.hairStyles[a.gender]) + optRow('색', 'hair', A.hairColors, true);
    }
    const tabs = [['basic', '기본'], ['face', '얼굴'], ['hair', '헤어']];
    return topbar() + '<main class="screen" style="gap:12px;padding-top:14px">' +
      logoBox() + '<h1 style="font-size:26px">나의 캐릭터 꾸미기</h1>' +
      '<div class="stage"><div class="ground"></div>' +
      '<div class="tag name" id="nameTag">' + esc(st.name || '이름을 지어주세요') + '</div>' +
      '<div class="fig">' + Avatar.svg(o, 170) + '</div></div>' +
      '<div class="tabs" role="tablist" aria-label="꾸미기 항목">' +
      tabs.map(([v, l]) => '<button role="tab" class="pill' + (st.tab === v ? ' on' : '') + '" aria-selected="' + (st.tab === v) + '" data-act="tab" data-v="' + v + '">' + l + '</button>').join('') + '</div>' +
      '<div class="panel" role="tabpanel">' + panel + '</div>' +
      nextBtn(st.done ? '저장하고 홈으로' : '모험 시작!') + '</main>';
  }

  function vHome() {
    if (st.role === 'teacher') return vTeacher();
    const s = school(), c = course();
    const o = avatarOpts();
    const mods = c ? c.mods : [];
    const pi = window.Progress ? window.Progress.info() : { level: 1, xp: 0, next: 100, pct: 0, badges: {} };
    let h = '<main class="screen" style="gap:12px;padding-top:16px">';
    h += '<div class="hrow">' + logoBox();
    h += '<button class="chip" data-act="restart" style="background:' + o.jacket + '" aria-label="학교·학기·수업 바꾸기">' +
      esc(((s && s.logo) ? '' : (s ? s.short + ' · ' : '')) + st.year + '-' + st.sem + ' · ' + (c ? c.name : '')) +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>';
    h += '<div class="me"><div class="pic">' + Avatar.svg(o, 86) + '</div><div class="info">' +
      '<div class="j" style="font-size:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(st.name || '이름을 지어주세요') + '</div>' +
      '<div class="hint">Lv.' + pi.level + ' · ' + (pi.next ? pi.xp + '/' + pi.next + ' XP' : pi.xp + ' XP · 최고 레벨') + '</div><div class="xp"><i style="width:' + pi.pct + '%"></i></div>' +
      '<a class="j hint" href="#/badges" style="color:inherit">뱃지 ' + Object.keys(pi.badges).length + '개 · 레벨·뱃지 보기</a></div></div>';

    if (mods.includes('habit')) {
      const P = window.Progress;
      const wkDays = P ? P.weekDays().map((d) => P.dayMinutes(d)) : [0, 0, 0, 0, 0, 0, 0];
      const wkMin = wkDays.reduce((a, b) => a + b, 0);
      h += '<div class="dark"><div class="j" style="display:flex;justify-content:space-between;font-size:15px"><span>이번 주 운동 실천</span><span style="color:#FFC93C">' + wkMin + ' / ' + C.weeklyGoalMin + '분</span></div>' +
        '<div class="week">' + ['월', '화', '수', '목', '금', '토', '일'].map((d, i) => '<span' + (wkDays[i] ? ' class="on" title="' + wkDays[i] + '분"' : '') + '>' + d + '</span>').join('') + '</div>' +
        '<div style="font-size:12px;color:#D6D9F2">목표: 주 150분 이상 중강도 신체활동 (WHO, 2020)</div></div>';
    } else if (c && c.quest) {
      h += '<div class="dark quest"><div class="ic2">' + icon('M4 21V4h11l-1.5 4L15 12H4', '#23264A') + '</div>' +
        '<div style="flex:1"><div class="j" style="font-size:13px;color:#FFC93C">오늘의 퀘스트</div><div style="font-size:14px">' + esc(c.quest) + '</div></div></div>';
    }

    h += '<div class="grid2">' + mods.map((k, i) => {
      const m = C.modules[k];
      const wide = mods.length % 2 === 1 && i === mods.length - 1;
      return '<button class="tile' + (wide ? ' wide' : '') + '" style="background:' + m.bg + '" data-act="mod" data-v="' + k + '">' +
        '<div class="ic">' + icon(m.icon) + '</div><div class="n">' + esc(m.name) + '</div><div class="d">' + esc(m.desc) + '</div></button>';
    }).join('') + '</div>';
    if (c && c.note) h += '<div class="note">' + esc(c.note) + '</div>';
    h += installCard();
    h += '<div class="foot">v' + C.version + ' · 기록은 이 기기에만 저장됩니다</div>';
    h += '</main>';
    h += '<nav class="bottom" aria-label="하단 메뉴">' +
      '<button class="on" data-act="nav-home" aria-current="page">' + icon('M3 11l9-7 9 7v9H3z', '#23264A', '#FFC93C') + '홈</button>' +
      '<button data-act="soon" data-v="퀴즈">' + icon('M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z', '#5A5F8C') + '퀴즈</button>' +
      '<button data-act="badges">' + icon('M8 3l2 6M16 3l-2 6M18 15a6 6 0 1 1-12 0a6 6 0 1 1 12 0', '#5A5F8C') + '뱃지</button>' +
      '<button data-act="edit">' + icon('M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0', '#5A5F8C') + '내 캐릭터</button>' +
      '</nav>';
    return h;
  }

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
    if (st.screen === 'home') render();
  });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; toast('설치가 끝났어요!'); if (st.screen === 'home') render(); });

  // ---------- 그리기 ----------
  function route() {
    const m = location.hash.match(/^#\/([a-z]+)(?:\/([a-z0-9]+))?/);
    return m ? { name: m[1], sub: m[2] || '' } : { name: 'home', sub: '' };
  }
  function render() {
    const rt = route();
    if (st.screen === 'home' && rt.name !== 'home' && window.Views && window.Views[rt.name]) {
      window.Views[rt.name].render(app, rt.sub);
      return;
    }
    const v = { school: vSchool, term: vTerm, course: vCourse, avatar: vAvatar, home: vHome, tlogin: vTlogin }[st.screen];
    app.innerHTML = (st.preview ? '<div class="pvbar"><span>학생 화면 미리보기 중</span><button data-act="tret">교수자 화면으로</button></div>' : '') + v();
    const tf = document.getElementById('tform');
    if (tf) {
      document.getElementById('tpw').focus();
      tf.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('tmsg');
        const pw = document.getElementById('tpw').value.trim();
        if (!pw) return;
        msg.textContent = '확인 중…';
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
      case 'school': st.school = v; save(); render(); break;
      case 'year': st.year = v; save(); render(); break;
      case 'sem': st.sem = v; save(); render(); break;
      case 'course': st.course = v; save(); render(); break;
      case 'back': go(ORDER[Math.max(0, idx - 1)]); break;
      case 'next':
        if (!canNext()) {
          toast(st.screen === 'school' ? '학교를 먼저 골라 주세요' : '수업을 먼저 골라 주세요');
          break;
        }
        if (st.screen === 'avatar') { st.done = true; save(); }
        go(ORDER[idx + 1]);
        break;
      case 'tab': st.tab = v; render(); break;
      case 'av': {
        const k = b.dataset.k;
        st.avatar[k] = v;
        if (k === 'gender') st.avatar.hairStyle = C.avatarOptions.hairStyles[v][0][0];
        save(); render();
        break;
      }
      case 'blush': st.avatar.blush = !st.avatar.blush; save(); render(); break;
      case 'restart': go('school'); break;
      case 'tlogin': go('tlogin'); break;
      case 'spv': st.preview = true; st.role = 'student'; location.hash = ''; go(st.done && st.school && st.course ? 'home' : 'school'); break;
      case 'tret': st.preview = false; st.role = 'teacher'; save(); location.hash = ''; go('home'); break;
      case 'tback': go('school'); break;
      case 'student': st.role = 'student'; try { localStorage.removeItem(TKEY); } catch (e) { /* 무시 */ } save(); location.hash = ''; go(st.done && st.school && st.course ? 'home' : 'school'); break;
      case 'tpv': st.tpv = v || null; save(); render(); break;
      case 'edit': st.tab = 'basic'; go('avatar'); break;
      case 'nav-home': window.scrollTo(0, 0); break;
      case 'mod': {
        const view = C.modules[v].view;
        if (view && window.Views && window.Views[view]) location.hash = '#/' + view;
        else toast(C.modules[v].name + ' 콘텐츠는 다음 버전에서 열려요');
        break;
      }
      case 'soon': toast(v + ' 화면은 다음 버전에서 열려요'); break;
      case 'badges': location.hash = '#/badges'; break;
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
  window.App = { avatarOpts: avatarOpts, refresh: () => { if (route().name === 'home' || route().name === 'badges') render(); } };
  render();

  // ---------- 오프라인 지원(서비스 워커) ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* 지원 안 되면 그냥 웹으로 동작 */ });
    });
  }
})();
