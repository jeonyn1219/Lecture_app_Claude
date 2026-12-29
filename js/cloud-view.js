/* =========================================================
   로그인 화면들: 학생 로그인·가입·비밀번호 바꾸기 / 내 계정 (#/account) / 교수자 학생 관리 (#/students)
   - 서버와 주고받는 일은 모두 js/cloud.js가 합니다. 여기는 화면만 있습니다.
   ========================================================= */
(function () {
  const CL = window.Cloud, C = window.APP_CONFIG, U = window.UI, esc = U.esc;
  window.CloudView = { screens: {} };
  if (!CL || !CL.on) return;
  const $ = (id) => document.getElementById(id);
  const LASTS = 'esa.cloud.lastschool';
  const schoolName = (id) => (C.schools.find((s) => s.id === id) || { name: id }).name;
  const courseName = (id) => (C.courses.find((c) => c.id === id) || { name: id }).name;
  const terms = (name, list) => '<details class="terms"><summary>' + name + ' 내용 보기</summary><dl>' + list.map((x) => '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl></details>';
  const schoolSel = () => {
    let last = ''; try { last = localStorage.getItem(LASTS) || ''; } catch (e) { /* 무시 */ }
    if (C.schools.length === 1) return '<input type="hidden" id="fsc" value="' + esc(C.schools[0].id) + '">';
    return '<label class="lbl" for="fsc">학교 또는 이용자</label><select id="fsc"><option value="">골라 주세요</option>' + C.schools.map((s) => '<option value="' + esc(s.id) + '"' + (s.id === last ? ' selected' : '') + '>' + esc(s.name) + (s.general ? ' (대학생이 아님)' : '') + '</option>').join('') + '</select>';
  };
  const isGen = (id) => !!(C.schools.find((s) => s.id === id) || {}).general;
  // 고른 소속에 따라 '학번' 칸을 '아이디' 칸으로 바꿈
  function idField(after) {
    const f = () => { const g = isGen($('fsc').value); $('fnol').innerHTML = g ? '아이디 <small class="hint">영어 소문자·숫자 4–12자</small>' : '학번'; $('fno').inputMode = g ? 'text' : 'numeric'; if (after) after(g); };
    $('fsc').addEventListener('change', f); f();
  }
  const readId = () => { const v = $('fno').value.trim(); return isGen($('fsc').value) ? v.toLowerCase() : v; };
  const badId = (s, no) => isGen(s) ? (/^[a-z0-9]{4,12}$/.test(no) ? '' : '아이디는 영어 소문자와 숫자로 4–12자를 넣어 주세요.') : /^\d{4,12}$/.test(no) ? '' : '학번은 숫자로만 넣어 주세요.';
  const NO = '<label class="lbl" for="fno" id="fnol">학번</label><input id="fno" type="text" inputmode="numeric" autocapitalize="none" autocomplete="username" maxlength="12">';
  const adoptBox = () => CL.orphan() ? '<label class="agree"><input type="checkbox" id="fad" checked><span>이 기기에 있던 내 기록을 내 계정으로 가져오기<br><small class="hint">다른 사람이 쓰던 기기라면 체크를 꺼 주세요.</small></span></label>' : '';
  const badPw = (a, b, no) => a.length < 8 ? '비밀번호는 8자 이상으로 정해 주세요.' : no && a.indexOf(no) >= 0 ? '비밀번호에 학번(아이디)을 넣지 마세요.' : a !== b ? '비밀번호 두 칸이 서로 달라요.' : '';
  // 양식 보내기: 누르는 동안 단추를 잠그고, 문제가 있으면 문장으로 알려 줌
  function onSubmit(form, busy, fn) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const m = form.querySelector('.msg'), b = form.querySelector('[type=submit]'), t = b.textContent;
      m.textContent = ''; b.disabled = true; b.textContent = busy;
      try { const bad = await fn(); if (bad) m.textContent = bad; } catch (err) { m.textContent = err.message; }
      b.disabled = false; b.textContent = t;
      if (m.textContent) m.scrollIntoView({ block: 'nearest' });
    });
  }
  const remember = (s) => { try { localStorage.setItem(LASTS, s); } catch (e) { /* 무시 */ } };
  const restart = () => { history.replaceState(null, '', location.pathname + location.search); location.reload(); };

  // ---------- 학생 로그인 ----------
  window.CloudView.screens.slogin = function (app, go) {
    app.innerHTML = '<main class="screen"><button class="bk" id="bk">‹ 이전</button><div><h1>로그인</h1><div class="sub">학번(아이디)과 비밀번호를 넣어 주세요.</div></div>' +
      '<form class="card cform" id="f">' + schoolSel() + NO +
      '<label class="lbl" for="fpw">비밀번호</label><input id="fpw" type="password" autocomplete="current-password">' + adoptBox() +
      '<div class="msg" role="alert"></div><button class="big" type="submit">로그인</button></form>' +
      '<button class="big pick" id="join" style="background:#A2F2DC">처음이에요 · 가입하기　›</button>' +
      '<p class="hint" style="margin:0;text-align:center">비밀번호를 잊었으면 교수님께 초기화를 부탁하세요.</p></main>';
    $('bk').onclick = () => go('start'); $('join').onclick = () => go('sjoin'); idField();
    onSubmit($('f'), '확인 중…', async () => {
      const s = $('fsc').value, no = readId(), pw = $('fpw').value;
      if (!s) return '학교 또는 일반 이용자를 골라 주세요.';
      const bi = badId(s, no); if (bi) return bi;
      if (!pw) return '비밀번호를 넣어 주세요.';
      await CL.login(s, no, pw, $('fad') ? $('fad').checked : false);
      remember(s); restart();
    });
  };

  // ---------- 학생 가입 ----------
  window.CloudView.screens.sjoin = function (app, go) {
    app.innerHTML = '<main class="screen"><button class="bk" id="bk">‹ 로그인</button><div><h1>처음 가입하기</h1><div class="sub">학생은 학번이 아이디가 돼요. 대학생이 아니면 ‘일반 이용자’를 고르세요.</div></div>' +
      '<form class="card cform" id="f">' + schoolSel() + NO +
      '<label class="lbl" for="fnm">이름</label><input id="fnm" type="text" maxlength="30" autocomplete="name">' +
      '<label class="lbl" for="fpw">비밀번호 <small class="hint">8자 이상</small></label><input id="fpw" type="password" autocomplete="new-password">' +
      '<label class="lbl" for="fpw2">비밀번호 한 번 더</label><input id="fpw2" type="password" autocomplete="new-password">' +
      '<label class="lbl" for="fcd">가입 코드 <small class="hint">교수님이 안내</small></label><input id="fcd" type="text" autocomplete="off" autocapitalize="none" maxlength="30">' + adoptBox() +
      '<label class="agree" id="age" hidden><input type="checkbox" id="c0"><span>[필수] 만 14세 이상입니다</span></label>' +
      '<label class="agree"><input type="checkbox" id="c1"><span>[필수] 개인정보 수집·이용에 동의합니다</span></label>' + '<div id="t1"></div>' +
      '<label class="agree"><input type="checkbox" id="c2"><span>[선택] 건강 기록(민감정보)을 서버에 저장하고 담당 교수님이 보는 것에 동의합니다</span></label>' + '<div id="t2"></div>' +
      '<div class="msg" role="alert"></div><button class="big" type="submit">가입하고 시작</button></form></main>';
    $('bk').onclick = () => go('slogin');
    idField((g) => { $('age').hidden = !g; $('t1').innerHTML = terms('필수 동의', g ? CL.cfg.consentBasicGen : CL.cfg.consentBasic); $('t2').innerHTML = terms('선택 동의', g ? CL.cfg.consentHealthGen : CL.cfg.consentHealth); });
    onSubmit($('f'), '가입하는 중…', async () => {
      const v = { school: $('fsc').value, no: readId(), name: $('fnm').value.trim(), pw: $('fpw').value, code: $('fcd').value.trim(), health: $('c2').checked, adopt: $('fad') ? $('fad').checked : false };
      if (!v.school) return '학교 또는 일반 이용자를 골라 주세요.';
      const bi = badId(v.school, v.no); if (bi) return bi;
      if (!v.name) return '이름을 넣어 주세요.';
      const b = badPw(v.pw, $('fpw2').value, v.no); if (b) return b;
      if (!v.code) return '가입 코드를 넣어 주세요.';
      if (isGen(v.school) && !$('c0').checked) return '만 14세 이상인지 확인해 주세요. 만 14세 미만은 가입할 수 없어요.';
      if (!$('c1').checked) return '필수 동의에 체크해 주세요.';
      await CL.signup(v); remember(v.school); restart();
    });
  };

  // ---------- 비밀번호 바꾸기 (임시 비밀번호로 들어왔을 때는 꼭 거침) ----------
  window.CloudView.screens.spw = function (app) {
    app.innerHTML = '<main class="screen"><div><h1>새 비밀번호 정하기</h1><div class="sub">임시 비밀번호로 들어왔어요. 나만 아는 비밀번호로 바꿔 주세요.</div></div>' + pwForm() + '</main>';
    bindPw(() => { U.toast('비밀번호를 바꿨어요'); setTimeout(restart, 700); });
  };
  const pwForm = () => '<form class="card cform" id="pf"><label class="lbl" for="p1">새 비밀번호 <small class="hint">8자 이상</small></label><input id="p1" type="password" autocomplete="new-password"><label class="lbl" for="p2">한 번 더</label><input id="p2" type="password" autocomplete="new-password"><div class="msg" role="alert"></div><button class="big" type="submit">바꾸기</button></form>';
  function bindPw(done) {
    onSubmit($('pf'), '바꾸는 중…', async () => {
      const s = CL.session() || {}, b = badPw($('p1').value, $('p2').value, s.no); if (b) return b;
      await CL.changePw($('p1').value); $('p1').value = $('p2').value = ''; done();
    });
  }
  // 두 번 눌러야 실행되는 단추
  function twice(btn, ask, fn) {
    let armed = false; const t = btn.textContent;
    btn.onclick = async () => {
      if (!armed) { armed = true; btn.textContent = ask; setTimeout(() => { armed = false; if (btn.isConnected && !btn.disabled) btn.textContent = t; }, 5000); return; }
      btn.disabled = true; try { await fn(); } catch (e) { U.toast(e.message); } btn.disabled = false; btn.textContent = t; armed = false;
    };
  }

  const V = window.Views = window.Views || {};
  // ---------- 내 계정 ----------
  V.account = {
    title: '내 계정',
    render: function () {
      const s = CL.student();
      U.subHeader('내 계정', '#/home'); const box = U.body();
      if (!s) { box.innerHTML = U.empty('학생으로 로그인하면 볼 수 있어요.'); return; }
      const last = CL.last();
      box.innerHTML = '<div class="card"><h2 class="h2">' + esc(s.name) + '</h2><div>' + esc(schoolName(s.school)) + ' · ' + esc(s.no) + '</div>' +
        '<p class="hint" id="sy" style="margin:0">' + (last ? '마지막 저장: ' + new Date(last).toLocaleString('ko-KR') : '아직 서버에 저장하지 않았어요.') + '</p><button class="pill" id="now">지금 저장하기</button></div>' +
        '<div class="card"><h2 class="h2">건강 기록 저장</h2><p style="margin:0">' + (s.health ? '동의함: 체성분·식사·운동·걸음 기록이 계정에 저장되고 담당 교수님이 볼 수 있어요.' : '동의하지 않음: 건강 기록은 이 기기에만 있고 교수님께 보이지 않아요.') + '</p>' +
        terms('동의', isGen(s.school) ? CL.cfg.consentHealthGen : CL.cfg.consentHealth) + '<button class="pill' + (s.health ? '' : ' on') + '" id="hc">' + (s.health ? '동의 취소하고 서버에서 지우기' : '동의하고 저장하기') + '</button>' +
        '<p class="hint" style="margin:0">AI 코치와 나눈 상담 내용은 서버에 저장하지 않아요.</p></div>' +
        '<h2 class="sec">비밀번호 바꾸기</h2>' + pwForm() +
        '<button class="big" id="out" style="background:#fff">로그아웃</button><p class="hint" style="margin:0;text-align:center">학교 컴퓨터처럼 함께 쓰는 기기에서는 꼭 로그아웃하세요.</p>' +
        '<button class="linkbtn" id="bye" style="align-self:center">탈퇴하고 내 기록 모두 지우기</button>';
      $('now').onclick = async () => { $('sy').textContent = '저장하는 중…'; try { await CL.sync(true); $('sy').textContent = '모두 저장했어요. ' + new Date().toLocaleString('ko-KR'); } catch (e) { $('sy').textContent = e.message; } };
      const flip = async () => { try { await CL.setHealth(!s.health); U.toast(s.health ? '동의했어요' : '서버의 건강 기록을 지웠어요'); V.account.render(); } catch (e) { U.toast(e.message); } };
      if (s.health) twice($('hc'), '한 번 더 누르면 지워요', flip); else $('hc').onclick = flip;
      bindPw(() => U.toast('비밀번호를 바꿨어요'));
      $('out').onclick = async () => { $('out').disabled = true; $('out').textContent = '저장하고 나가는 중…'; await CL.logout(); restart(); };
      twice($('bye'), '정말 지울까요? 한 번 더 누르면 되돌릴 수 없어요', async () => { await CL.leave(); restart(); });
    }
  };

  // ---------- 교수자: 학생 관리 ----------
  const FKEY = 'esa.cloud.tfilter';
  let list = null, F = null;
  const lv = (x, school) => window.Progress.levelOf(x && +x.xp || 0, school);
  const day = (t) => t ? new Date(t).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) : '–';
  const clsKey = (c) => c.slice(0, 4).join('|');
  const clsName = (c) => courseName(c[2]) + (c[3] ? ' ' + c[3] : '');
  function face(s, w) { const sc = C.schools.find((x) => x.id === s.school) || {}; try { return window.Avatar.svg(Object.assign({}, safeAv(s.avatar), { gear: {}, jacket: sc.color || '#0E6B3A', initials: sc.ini || '' }), w); } catch (e) { return ''; } }
  // 학생이 보낸 값은 정해진 선택지일 때만 그림에 씀
  function safeAv(a) {
    const A = C.avatarOptions, o = {}, pick = (v, l) => (l.some((x) => x[0] === v) ? v : l[0][0]); a = a || {};
    o.gender = pick(a.gender, A.genders); o.skin = pick(a.skin, A.skins); o.hair = pick(a.hair, A.hairColors); o.hairStyle = pick(a.hairStyle, A.hairStyles[o.gender]);
    o.eyes = pick(a.eyes, A.eyes); o.mouth = pick(a.mouth, A.mouths); o.blush = a.blush !== false; o.acc = 'none'; o.art = '2d'; return o;
  }
  V.students = {
    title: '학생 관리',
    render: function (root, sub) {
      U.subHeader(sub ? '학생 기록' : '학생 관리', sub ? '#/students' : '#/home');
      if (!CL.teacher()) { U.body().innerHTML = U.empty('교수자로 로그인하면 볼 수 있어요.'); return; }
      if (sub) detail(sub); else home();
    }
  };
  async function load() { list = await CL.rpc('teacher_list'); return list; }
  async function home() {
    const box = U.body(); box.innerHTML = U.empty('학생 명단을 불러오는 중…');
    let set;
    try { [, set] = await Promise.all([load(), CL.settings()]); } catch (e) { box.innerHTML = U.empty(e.message); return; }
    try { F = F || JSON.parse(localStorage.getItem(FKEY)); } catch (e) { /* 처음 */ }
    F = Object.assign({ school: C.schools[0].id, term: C.defaultYear + '|' + C.defaultSemester, cls: '', q: '' }, F);
    if (!C.schools.some((s) => s.id === F.school)) F.school = C.schools[0].id;
    box.innerHTML = '<div class="fsel">' + (C.schools.length > 1 ? '<select id="s1" aria-label="학교">' + C.schools.map((s) => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('') + '</select>' : '') +
      '<select id="s2" aria-label="학기"></select><select id="s3" class="w" aria-label="수업"></select><input id="s4" class="w" type="search" placeholder="이름이나 학번 찾기" aria-label="이름이나 학번 찾기"></div><div id="lst" class="stlist"></div>' +
      '<button class="pill" id="xl">이 명단 엑셀로 받기</button>' +
      '<div class="card"><h2 class="h2">학생 가입 코드</h2><div class="codebox" id="cd">' + esc(set.signup_code) + '</div><p class="hint" style="margin:0">학생이 가입할 때 넣는 코드예요. 수업 시간에만 알려 주고, 가입이 끝나면 닫아 두세요.</p>' +
      '<label class="lbl" for="cdi">원하는 코드로 바꾸기 <small class="hint">4–30자, 대문자·소문자 구분 없음</small></label><input id="cdi" class="inbox" type="text" maxlength="30" autocomplete="off" autocapitalize="none">' +
      '<div class="grid2"><button class="pill" id="cnew">이 코드로 저장</button><button class="pill' + (set.signup_open ? ' on' : '') + '" id="copen">' + (set.signup_open ? '가입 받는 중' : '가입 닫힘') + '</button></div></div>';
    if ($('s1')) { $('s1').value = F.school; $('s1').onchange = () => { F.school = $('s1').value; F.cls = ''; fill(); }; }
    $('s2').onchange = () => { F.term = $('s2').value; F.cls = ''; fill(); };
    $('s3').onchange = () => { F.cls = $('s3').value; draw(); };
    $('s4').oninput = () => { F.q = $('s4').value.trim(); draw(); };
    $('s4').value = F.q = '';
    $('xl').onclick = roster;
    $('lst').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) location.hash = '#/students/' + b.dataset.id.replace(/-/g, ''); };
    $('cnew').onclick = async () => {
      const c = $('cdi').value.trim();
      if (c.length < 4) { U.toast('4자 이상 넣어 주세요'); return; }
      $('cnew').disabled = true;
      try { await CL.settings({ signup_code: c }); set.signup_code = c; $('cd').textContent = c; $('cdi').value = ''; U.toast('가입 코드를 바꿨어요'); } catch (e) { U.toast(e.message); }
      $('cnew').disabled = false;
    };
    $('copen').onclick = async () => { try { await CL.settings({ signup_open: !set.signup_open }); set.signup_open = !set.signup_open; $('copen').textContent = set.signup_open ? '가입 받는 중' : '가입 닫힘'; $('copen').classList.toggle('on', set.signup_open); } catch (e) { U.toast(e.message); } };
    fill();
  }
  const inSchool = () => list.filter((s) => s.school === F.school);
  function fill() {
    const t = {}; C.years.forEach((y) => C.semesters.forEach((m) => { t[y + '|' + m] = 1; }));
    inSchool().forEach((s) => s.classes.forEach((c) => { t[c[0] + '|' + c[1]] = 1; }));
    const g = isGen(F.school); $('s2').hidden = $('s3').hidden = g; if (g) { draw(); return; }
    const ts = Object.keys(t).sort(); if (!t[F.term]) F.term = ts[0];
    $('s2').innerHTML = ts.map((x) => '<option value="' + esc(x) + '">' + esc(x.replace('|', '년 ')) + '</option>').join(''); $('s2').value = F.term;
    const n = {}; let all = 0, none = 0;
    inSchool().forEach((s) => { const h = s.classes.filter((c) => c[0] + '|' + c[1] === F.term); if (h.length) all++; if (!s.classes.length) none++; h.forEach((c) => { const k = clsKey(c); n[k] = n[k] || [c, 0]; n[k][1]++; }); });
    const ks = Object.keys(n).sort();
    if (F.cls !== 'none' && !n[F.cls]) F.cls = ks[0] || '';
    if (F.cls === 'none' && !none) F.cls = ks[0] || '';
    $('s3').innerHTML = ks.map((k) => '<option value="' + esc(k) + '">' + esc(clsName(n[k][0])) + ' (' + n[k][1] + '명)</option>').join('') + (none ? '<option value="none">아직 수업을 고르지 않은 학생 (' + none + '명)</option>' : '') || '<option value="">이 학기에 가입한 학생이 없어요</option>';
    if (F.cls) $('s3').value = F.cls;
    draw();
  }
  const shown = () => inSchool().filter((s) => F.q ? (s.name + ' ' + s.no + ' ' + s.nick).toLowerCase().indexOf(F.q.toLowerCase()) >= 0 : isGen(F.school) ? true : F.cls === 'none' ? !s.classes.length : s.classes.some((c) => clsKey(c) === F.cls));
  function draw() {
    try { localStorage.setItem(FKEY, JSON.stringify({ school: F.school, term: F.term, cls: F.cls })); } catch (e) { /* 무시 */ }
    const a = shown();
    $('lst').innerHTML = (F.q && !isGen(F.school) ? '<div class="hint">이 학교 전체에서 찾은 결과</div>' : isGen(F.school) ? '<div class="hint">일반 이용자 ' + a.length + '명</div>' : '') + (a.map((s) => '<button class="stu" data-id="' + esc(s.id) + '"><span class="f">' + face(s, 46) + '</span><span class="t">' + esc(s.name) + (s.nick ? ' <small style="display:inline">' + esc(s.nick) + '</small>' : '') + '<small>' + esc(s.no) + ' · ' + (s.health ? '건강 기록 동의' : '건강 기록 미동의') + '</small></span><span class="l">Lv.' + lv(s.xp, s.school) + '<small>접속 ' + day(s.seen) + '</small></span></button>').join('') || U.empty(F.q ? '찾는 사람이 없어요.' : isGen(F.school) ? '아직 가입한 일반 이용자가 없어요.' : '아직 이 수업에 가입한 학생이 없어요.'));
  }
  function roster() {
    const a = shown(); if (!a.length) { U.toast('명단이 비어 있어요'); return; }
    const head = ['학교(소속)', '학번(아이디)', '이름', '닉네임', '레벨', 'XP', '뱃지 수', '기록한 날 수', '체성분 기록 수', '건강 기록 동의', '가입일', '마지막 접속'];
    window.CoachExport.xlsx([['명단', [head].concat(a.map((s) => [schoolName(s.school), s.no, s.name, s.nick, lv(s.xp, s.school), s.xp && +s.xp.xp || 0, s.xp && s.xp.badges ? Object.keys(s.xp.badges).length : 0, s.health ? s.days : '', s.health ? s.body || 0 : '', s.health ? '동의' : '미동의', String(s.created).slice(0, 10), String(s.seen).slice(0, 10)]))]], (isGen(F.school) ? '일반이용자명단' : '학생명단_' + F.term.replace('|', '_')) + '.xlsx');
  }

  // ---------- 교수자: 학생 한 명 ----------
  const num = (v) => { const n = +v; return isFinite(n) ? n : 0; };
  const r0 = (n) => Math.round(n).toLocaleString('en-US');
  async function detail(id) {
    const box = U.body(); box.innerHTML = U.empty('기록을 불러오는 중…');
    let s, rows;
    try { if (!list) await load(); s = list.find((x) => x.id.replace(/-/g, '') === id); if (!s) { box.innerHTML = U.empty('학생을 찾지 못했어요.'); return; } rows = await CL.rpc('get_records', { p_user: s.id }); } catch (e) { box.innerHTML = U.empty(e.message); return; }
    if (location.hash !== '#/students/' + id) return;
    const R = {}; rows.forEach((r) => { R[r.key] = r.value; });
    const xp = R['esa.xp.v1'] || {}, got = xp.badges || {}, arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
    const days = {};
    Object.keys(R).forEach((k) => { const m = k.match(/^esa\.(foodlog|exlog|steps)\.(.+)$/); if (m) (days[m[2]] = days[m[2]] || {})[m[1]] = R[k]; });
    const D = Object.keys(days).sort().reverse().map((d) => {
      const f = arr(days[d].foodlog), e = arr(days[d].exlog);
      return { d: d, f: f, e: e, kcal: f.reduce((a, x) => a + num(window.Coach.eaten(x).kcal), 0), min: e.reduce((a, x) => a + (x.t === 'life' ? 0 : num(x.min)), 0), steps: days[d].steps == null ? null : num(days[d].steps) };
    });
    const body = arr(R['esa.body.records.v1']).filter((r) => /^\d{4}-\d\d-\d\d$/.test(r.date)).map((r) => { const o = Object.assign({}, r); BODY.forEach((b) => { o[b[0]] = r[b[0]] == null || !isFinite(+r[b[0]]) ? null : +r[b[0]]; }); return o; }).sort((a, b) => a.date.localeCompare(b.date));
    const wk = window.Progress.weekDays().map((d) => window.Progress.dateKey(d)), wmin = D.filter((x) => wk.indexOf(x.d) >= 0).reduce((a, x) => a + x.min, 0);
    let h = '<div class="card prof"><div class="pic">' + face(s, 130) + '</div><div class="info"><div><span class="tagp">Lv. ' + lv(xp, s.school) + '</span></div><div class="nm2">' + esc(s.name) + '</div><div>' + esc(s.no) + '</div><div class="hint">' + esc(schoolName(s.school)) + (s.nick ? ' · ' + esc(s.nick) : '') + '</div></div></div>' +
      '<div class="card"><h2 class="h2">학습 기록</h2><div class="nums"><div>' + r0(num(xp.xp)) + '<small>XP</small></div><div>' + Object.keys(got).length + '<small>뱃지</small></div><div>' + day(s.seen) + '<small>마지막 접속</small></div></div>' +
      '<div class="hint">' + (window.Progress.BADGES.filter((b) => got[b[0]]).map((b) => esc(b[1])).join(' · ') || '아직 받은 뱃지가 없어요.') + '</div>' +
      (isGen(s.school) ? '' : '<div class="hint">수업: ' + (s.classes.map((c) => esc(c[0] + '년 ' + c[1] + ' ' + clsName(c))).join(', ') || '아직 고르지 않음') + '</div>') + '</div>';
    if (!s.health) h += '<div class="card"><h2 class="h2">건강 기록</h2><p style="margin:0">이 학생은 건강 기록 저장에 동의하지 않아 볼 수 있는 기록이 없어요.</p></div>';
    else {
      h += '<div class="card"><h2 class="h2">운동 · 식사 · 걸음</h2>' + (D.length ? '<div class="nums"><div>' + r0(wmin) + '분<small>이번 주 운동</small></div><div>' + D.length + '일<small>기록한 날</small></div><div>' + (D[0].d.slice(5)) + '<small>마지막 기록</small></div></div>' +
        D.slice(0, 28).map((x) => '<details class="arow"><summary><span><b>' + esc(x.d) + '</b><small>' + (x.min ? '운동 ' + r0(x.min) + '분 ' : '') + (x.f.length ? '식사 ' + r0(x.kcal) + ' kcal ' : '') + (x.steps != null ? r0(x.steps) + '보' : '') + '</small></span></summary>' +
          (x.e.length ? '<p>운동: ' + x.e.map((y) => esc(y.name) + ' ' + r0(num(y.min)) + '분').join(', ') + '</p>' : '') + (x.f.length ? '<p>식사: ' + x.f.map((y) => esc(y.name) + ' ' + r0(num(window.Coach.eaten(y).kcal)) + ' kcal').join(', ') + '</p>' : '') + '</details>').join('') + (D.length > 28 ? '<p class="hint" style="margin:0">최근 28일만 보여요. 전체는 엑셀로 받으세요.</p>' : '') : '<p style="margin:0">아직 기록이 없어요.</p>') + '</div>';
      h += '<div class="card"><h2 class="h2">체성분</h2>' + (body.length ? bodyTable(body) + ['weight', 'smm', 'pbf'].map((k) => { const b = BODY.find((x) => x[0] === k); return window.BodyLine(body, k, b[1], b[2]); }).join('') : '<p style="margin:0">아직 기록이 없어요.</p>') + '</div>' +
        '<p class="hint" style="margin:0">학생이 직접 넣은 값이며 측정 기관이 확인한 값이 아닙니다.</p>';
    }
    h += '<button class="pill" id="dx">이 학생 기록 엑셀로 받기</button><div class="card"><h2 class="h2">계정 관리</h2><div id="tmp" aria-live="polite"></div><button class="pill" id="rp">비밀번호 초기화</button><button class="pill danger" id="del">계정과 기록 삭제</button></div>';
    box.innerHTML = h;
    $('dx').onclick = () => {
      const sh = [['학생', [['학교', schoolName(s.school)], ['학번', s.no], ['이름', s.name], ['레벨', lv(xp, s.school)], ['XP', num(xp.xp)], ['뱃지', window.Progress.BADGES.filter((b) => got[b[0]]).map((b) => b[1]).join(', ')], ['건강 기록 동의', s.health ? '동의' : '미동의']]]];
      if (s.health) {
        const o = D.slice().reverse();
        sh.push(['일별', [['날짜', '운동(분)', '섭취(kcal)', '걸음']].concat(o.map((x) => [x.d, x.min, x.f.length ? Math.round(x.kcal) : '', x.steps == null ? '' : x.steps]))]);
        sh.push(['운동', [['날짜', '운동', '시간(분)']].concat(...o.map((x) => x.e.map((y) => [x.d, String(y.name || ''), num(y.min)])))]);
        sh.push(['식사', [['날짜', '음식', 'kcal']].concat(...o.map((x) => x.f.map((y) => [x.d, String(y.name || ''), Math.round(num(window.Coach.eaten(y).kcal))])))]);
        sh.push(['체성분', [['측정일'].concat(BODY.map((b) => b[1] + (b[2] ? '(' + b[2] + ')' : '')))].concat(body.map((r) => [r.date].concat(BODY.map((b) => r[b[0]]))))]);
      }
      window.CoachExport.xlsx(sh, '학생기록_' + s.no + '.xlsx');
    };
    twice($('rp'), '한 번 더 누르면 초기화해요', async () => { const p = await CL.rpc('teacher_reset_password', { p_user: s.id }); $('tmp').innerHTML = '<div class="codebox">' + esc(p) + '</div><p class="hint">임시 비밀번호예요. 지금만 보이니 학생에게 알려 주세요. 학생은 로그인한 뒤 새 비밀번호를 정하게 됩니다.</p>'; });
    twice($('del'), '되돌릴 수 없어요. 한 번 더 누르면 삭제', async () => { await CL.rpc('teacher_delete_student', { p_user: s.id }); list = null; U.toast('삭제했어요'); location.hash = '#/students'; });
  }
  const BODY = [['weight', '체중', 'kg'], ['smm', '골격근량', 'kg'], ['fat', '체지방량', 'kg'], ['pbf', '체지방률', '%'], ['bmi', 'BMI', ''], ['bmr', '기초대사량', 'kcal']];
  function bodyTable(b) {
    const A = b[0], Z = b[b.length - 1], f = (v) => (v == null ? '–' : Math.round(v * 10) / 10);
    return '<div class="tscroll"><table class="tb num"><tr><th>항목</th><th>' + esc(A.date.slice(2)) + '</th>' + (b.length > 1 ? '<th>' + esc(Z.date.slice(2)) + '</th><th>변화량</th><th>변화율</th>' : '') + '</tr>' + BODY.filter((k) => A[k[0]] != null || Z[k[0]] != null).map((k) => {
      const a = A[k[0]], z = Z[k[0]], d = a != null && z != null ? z - a : null, sg = d > 0 ? '+' : '';
      return '<tr><td>' + k[1] + (k[2] ? ' (' + k[2] + ')' : '') + '</td><td>' + f(a) + '</td>' + (b.length > 1 ? '<td>' + f(z) + '</td><td>' + (d == null ? '–' : sg + f(d) + (k[0] === 'pbf' ? ' %p' : '')) + '</td><td>' + (d == null || !a || k[0] === 'pbf' ? '–' : sg + f(d / a * 100) + '%') + '</td>' : '') + '</tr>';
    }).join('') + '</table></div>';
  }
})();
