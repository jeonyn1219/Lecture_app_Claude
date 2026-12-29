/* =========================================================
   학번 로그인과 기록 저장 (서버: Supabase)
   - 비밀번호는 이 앱이 저장하지 않고 서버의 인증 기능에만 보냅니다.
   - 누가 무엇을 볼 수 있는지는 서버의 권한 규칙(server/setup.sql)이 정합니다. 이 파일을 고쳐도 남의 기록은 볼 수 없습니다.
   - 기록은 먼저 기기에 저장하고, 바뀐 것만 서버에 올립니다. 건강 기록은 동의한 학생만, AI 코치 상담 내용은 올리지 않습니다.
   - 서버 주소가 비어 있으면(js/cloud-config.js) 아무 일도 하지 않습니다.
   ========================================================= */
(function () {
  const G = window.CLOUD_CONFIG || {}, on = !!(G.url && G.key);
  const SKEY = 'esa.cloud.session.v1', MKEY = 'esa.cloud.sync.v1', OKEY = 'esa.cloud.owner', STASH = 'esau.';
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const LEARN = /^esa\.xp\.v1$/;
  const HEALTH = /^esa\.(body\.records\.v1|calc\.person\.v1|coach\.profile\.v1|(foodlog|exlog|steps|coach\.day)\.20\d\d-[01]\d-[0-3]\d)$/;
  // 사람마다 따로 두어야 하는 기기 기록 (서버에 올리지 않는 상담·즐겨찾기 포함)
  const MINE = /^esa\.(xp|body|calc|coach|foodlog|exlog|steps|profile|aicoach|products)\./;
  const keysOf = (re) => Object.keys(localStorage).filter((k) => re.test(k));
  let S = read(SKEY, null);
  const saveS = () => { if (S) write(SKEY, S); else localStorage.removeItem(SKEY); };
  class CloudError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

  // ---------- 서버와 주고받기 ----------
  async function http(method, path, body, token, extra) {
    let r;
    try {
      r = await fetch(G.url.replace(/\/+$/, '') + path, Object.assign({
        method: method, cache: 'no-store',
        headers: Object.assign({ apikey: G.key, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, extra && extra.headers),
        body: body === undefined ? undefined : JSON.stringify(body)
      }, extra && extra.keepalive ? { keepalive: true } : {}));
    } catch (e) { throw new CloudError('net', '서버에 연결할 수 없어요. 인터넷을 확인해 주세요.'); }
    const txt = await r.text();
    let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { /* 글자 응답 */ }
    if (r.ok) return j;
    if (r.status === 429) throw new CloudError('busy', '지금 접속이 몰려 있어요. 1–2분 뒤에 다시 눌러 주세요.');
    if (r.status >= 500 && !(j && (j.error_code || j.code))) throw new CloudError('net', '서버가 잠시 응답하지 않아요. 잠시 뒤 다시 해 주세요.');
    const er = new CloudError((j && (j.error_code || j.code)) || String(r.status), (j && (j.msg || j.message || j.error_description)) || '요청을 처리하지 못했어요.');
    er.status = r.status; throw er;
  }
  function keep(t) {
    S = Object.assign({}, S, { at: t.access_token, rt: t.refresh_token, exp: Date.now() + (t.expires_in || 3600) * 1000, uid: t.user.id });
    saveS();
  }
  let refreshing = null;
  function token() {
    const cur = read(SKEY, null);              // 다른 탭이 새로 받아 둔 것이 있으면 그것을 씀
    if (cur && S && cur.uid === S.uid) S = cur;
    if (!S) return Promise.reject(new CloudError('login', '로그인이 필요해요.'));
    if (S.exp - Date.now() > 60000) return Promise.resolve(S.at);
    refreshing = refreshing || http('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: S.rt })
      .then((t) => { keep(t); return S.at; })
      .catch((e) => { if (e.status >= 400 && e.status < 500) { expire(); throw new CloudError('login', '로그인이 끝났어요. 다시 로그인해 주세요.'); } throw e; })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  // 로그인만 끝내고 기기 기록은 남겨 둠 (비밀번호 초기화 등)
  function expire() { S = null; saveS(); if (window.App && window.App.needLogin) window.App.needLogin(); }
  const rpc = async (fn, args, extra) => http('POST', '/rest/v1/rpc/' + fn, args || {}, await token(), extra);

  // ---------- 가입·로그인 ----------
  const email = (school, no) => school + '.' + no + '@' + G.idDomain;
  async function who() {
    const w = await rpc('whoami');
    if (w.teacher) Object.assign(S, { role: 'teacher' });
    else if (w.student) { const s = w.student; Object.assign(S, { role: 'student', school: s.school, no: s.student_no, name: s.name, health: !!s.consent_health_at, must: !!s.must_change_pw }); }
    else { S = null; saveS(); throw new CloudError('none', '등록되지 않은 계정이에요.'); }
    saveS(); return w;
  }
  // 이 기기에 주인이 없는(로그인 전에 만든) 기록이 있는지
  const orphan = () => !localStorage.getItem(OKEY) && keysOf(LEARN).concat(keysOf(HEALTH)).length > 0;
  function stash(uid, onlyUnsynced) {
    const m = (read(MKEY, null) || {}).m || {}, box = {};
    keysOf(MINE).forEach((k) => {
      const raw = localStorage.getItem(k);
      if (!(onlyUnsynced && (k === 'esa.profile.v1' || (m[k] && m[k].h === hash(raw))))) box[k] = raw;
      localStorage.removeItem(k);
    });
    if (Object.keys(box).length) localStorage.setItem(STASH + uid, JSON.stringify(box));
    localStorage.removeItem(MKEY); localStorage.removeItem(OKEY);
  }
  function takeOver(uid, adopt) {
    const o = localStorage.getItem(OKEY);
    if (o === uid) return;
    if (o) stash(o, false); else if (!adopt && keysOf(MINE).length) stash(localStorage.getItem(STASH + 'before') ? 'before' + Date.now() : 'before', false);
    const box = read(STASH + uid, null);
    if (box) { Object.keys(box).forEach((k) => { if (MINE.test(k)) localStorage.setItem(k, box[k]); }); localStorage.removeItem(STASH + uid); }
    localStorage.setItem(OKEY, uid);
  }
  function applyProfile(s) {
    const p = read('esa.profile.v1', {}) || {};
    p.role = 'student'; p.school = s.school;
    if (s.nickname) p.name = s.nickname;
    if (s.avatar && Object.keys(s.avatar).length) p.avatar = s.avatar;
    if (s.course) { p.year = s.year; p.sem = s.sem; p.course = s.course; }
    p.done = !!s.done || (!!p.done && !!p.course);
    write('esa.profile.v1', p);
  }
  const LOGINERR = { invalid_credentials: '학번(아이디)이나 비밀번호가 맞지 않아요.', user_already_exists: '이미 쓰고 있는 학번(아이디)이에요. 가입했다면 로그인하고, 가입한 적이 없는 내 학번이라면 교수님께 알려 주세요.', email_exists: '이미 쓰고 있는 학번(아이디)이에요. 로그인해 주세요.', weak_password: '더 어려운 비밀번호로 정해 주세요.', same_password: '지금과 다른 비밀번호로 정해 주세요.', email_not_confirmed: '서버 설정이 끝나지 않았어요. 교수님께 알려 주세요.' };
  const nice = (e) => { if (LOGINERR[e.code]) e.message = LOGINERR[e.code]; else if (!/[가-힣]/.test(e.message)) e.message = '처리하지 못했어요. 잠시 뒤 다시 해 주세요. (' + e.code + ')'; return e; };

  async function enter(t, adopt) {
    S = null; keep(t);
    const w = await who();
    takeOver(S.uid, adopt || S.role === 'teacher');
    if (w.student) { applyProfile(w.student); try { await sync(true); } catch (e) { /* 다음에 열 때 다시 맞춤 */ } }
    return S;
  }
  async function login(school, no, pw, adopt) {
    try { return await enter(await http('POST', '/auth/v1/token?grant_type=password', { email: email(school, no), password: pw }), adopt); } catch (e) { throw nice(e); }
  }
  async function teacherLogin(mail, pw) {
    try {
      const t = await http('POST', '/auth/v1/token?grant_type=password', { email: mail, password: pw });
      const w = await http('POST', '/rest/v1/rpc/whoami', {}, t.access_token);
      if (!w.teacher) throw new CloudError('notteacher', '교수자 계정이 아니에요.');
      return await enter(t);
    } catch (e) { if (e.code === 'invalid_credentials') e.message = '이메일이나 비밀번호가 맞지 않아요.'; throw nice(e); }
  }
  async function signup(f) {
    try {
      const c = await http('POST', '/rest/v1/rpc/check_signup', { p_code: f.code });
      if (c === 'closed') throw new CloudError('closed', '지금은 가입을 받지 않아요. 교수님께 문의해 주세요.');
      if (c !== 'ok') throw new CloudError('code', '가입 코드가 맞지 않아요. 수업 시간에 안내받은 코드를 확인해 주세요.');
      const t = await http('POST', '/auth/v1/signup', { email: email(f.school, f.no), password: f.pw, data: { school: f.school, no: f.no, name: f.name, code: f.code, consent_basic: 'true', consent_health: f.health ? 'true' : 'false', consent_version: G.consentVersion } });
      if (!t || !t.access_token) throw new CloudError('email_not_confirmed', '');
      return await enter(t, f.adopt);
    } catch (e) { throw nice(e); }
  }
  async function changePw(pw) {
    try { await http('PUT', '/auth/v1/user', { password: pw }, await token()); if (S.role === 'student') { await rpc('pw_changed'); S.must = false; saveS(); } } catch (e) { throw nice(e); }
  }
  // 로그아웃: 서버에 올린 기록은 기기에서 지우고, 못 올린 기록은 이 학번 몫으로 따로 보관
  async function logout() {
    const uid = S && S.uid;
    if (S && S.role === 'student') { try { await sync(); } catch (e) { /* 못 올린 것은 아래에서 보관 */ } }
    if (S) { try { await http('POST', '/auth/v1/logout?scope=local', {}, await token()); } catch (e) { /* 무시 */ } }
    if (uid) stash(uid, true);
    S = null; saveS();
  }
  async function setHealth(yes) {
    const t = await rpc('set_health_consent', { p_on: yes, p_version: G.consentVersion });
    S.health = !!t; saveS();
    if (!yes) { const M = read(MKEY, null); if (M && M.m) { Object.keys(M.m).forEach((k) => { if (HEALTH.test(k)) delete M.m[k]; }); write(MKEY, M); } }
    else await sync();
  }
  async function leave() {
    await rpc('delete_me');
    keysOf(MINE).forEach((k) => localStorage.removeItem(k));
    [MKEY, OKEY].forEach((k) => localStorage.removeItem(k)); S = null; saveS();
  }

  // ---------- 기록 맞추기 ----------
  function hash(s) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36) + s.length.toString(36); }
  const parse = (raw) => { try { return JSON.parse(raw); } catch (e) { return undefined; } };
  // 두 기기에서 따로 바뀐 기록 합치기: 어느 쪽도 잃지 않게 함
  function merge(k, mine, srv) {
    if (LEARN.test(k) && mine && srv) {
      const got = Object.assign({}, mine.got, srv.got), R = window.Progress ? window.Progress.RULES : {};
      let xp = 0; Object.keys(got).forEach((g) => { const r = R[g.split(':')[0]]; xp += r ? r.xp : 0; });
      return { xp: Math.max(xp, +mine.xp || 0, +srv.xp || 0), got: got, badges: Object.assign({}, mine.badges, srv.badges) };
    }
    if (Array.isArray(mine) && Array.isArray(srv)) {
      const id = (x) => x && x.id != null ? 'i' + x.id : JSON.stringify(x && typeof x === 'object' ? Object.keys(x).sort().map((y) => [y, x[y]]) : x);
      const has = new Set(mine.map(id));
      return srv.filter((x) => !has.has(id(x))).concat(mine);
    }
    if (typeof mine === 'number' && typeof srv === 'number') return Math.max(mine, srv);
    if (mine && srv && typeof mine === 'object' && typeof srv === 'object') return Object.assign({}, srv, mine);
    return mine;
  }
  const allowed = (k) => LEARN.test(k) || (S.health && HEALTH.test(k));
  const meta = () => { const M = read(MKEY, null); return M && M.uid === S.uid ? M : { uid: S.uid, m: {}, p: '', last: 0 }; };
  const profileRow = () => { const p = read('esa.profile.v1', {}) || {}; return { nickname: String(p.name || '').slice(0, 10), avatar: p.avatar || {}, year: p.year || null, sem: p.sem || null, course: p.course || null, done: !!p.done }; };

  function changes(M) {
    const items = [], seen = {};
    keysOf(/^esa\./).filter(allowed).forEach((k) => {
      const raw = localStorage.getItem(k), h = hash(raw), v = parse(raw);
      seen[k] = 1;
      if (v == null || (M.m[k] && M.m[k].h === h)) return;
      items.push({ key: k, value: v, h: h });
    });
    Object.keys(M.m).forEach((k) => { if (!seen[k] && allowed(k)) items.push({ key: k, value: null }); });
    return items;
  }
  function dirty() {
    if (!S || S.role !== 'student') return false;
    const M = meta(); return changes(M).length > 0 || M.p !== hash(JSON.stringify(profileRow()));
  }
  async function pull(M) {
    const rows = await http('POST', '/rest/v1/rpc/get_records', { p_user: S.uid }, await token());
    let changed = false; const seen = {};
    rows.forEach((r) => {
      if (!(LEARN.test(r.key) || HEALTH.test(r.key))) return;
      seen[r.key] = 1;
      const old = M.m[r.key], raw = localStorage.getItem(r.key);
      if (old && old.at === r.at) return;
      const touched = raw != null && (!old || old.h !== hash(raw));
      const next = JSON.stringify(touched ? merge(r.key, parse(raw), r.value) : r.value);
      if (next !== raw) { localStorage.setItem(r.key, next); changed = true; }
      M.m[r.key] = { h: touched ? '' : hash(next), at: r.at };
    });
    Object.keys(M.m).forEach((k) => { if (!seen[k]) delete M.m[k]; });
    return changed;
  }
  let running = null;
  function sync(full) {
    if (!on || !S || S.role !== 'student') return Promise.resolve(false);
    if (running) return running;
    running = (async () => {
      const uid = S.uid, M = meta(); let changed = false;
      if (full) {
        await who(); changed = await pull(M);
        write(MKEY, M);
      }
      const items = changes(M);
      for (let i = 0; i < items.length; i += 60) {
        const part = items.slice(i, i + 60);
        const at = await rpc('save_records', { p_items: part.map((x) => ({ key: x.key, value: x.value })) });
        if (!S || S.uid !== uid) return changed;
        part.forEach((x) => { if (x.value == null) delete M.m[x.key]; else M.m[x.key] = { h: x.h, at: at[x.key] }; });
        write(MKEY, M);
      }
      const row = profileRow(), ph = hash(JSON.stringify(row));
      if (M.p !== ph) {
        await http('PATCH', '/rest/v1/students?user_id=eq.' + uid, row, await token(), { headers: { Prefer: 'return=minimal' } });
        if (row.done && row.course) await http('POST', '/rest/v1/enrollments?on_conflict=user_id,year,sem,course,section', { user_id: uid, year: row.year, sem: row.sem, course: row.course }, await token(), { headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } });
        M.p = ph;
      }
      M.last = Date.now(); write(MKEY, M); state = 'ok';
      return changed;
    })().catch((e) => { state = e.code === 'net' ? 'offline' : 'error'; throw e; }).finally(() => { running = null; });
    return running;
  }
  let state = '';
  const quiet = (full) => sync(full).catch(() => false);
  if (on) {
    setInterval(() => { if (document.visibilityState === 'visible' && dirty()) quiet(); }, 15000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (dirty()) quiet(); } else quiet(Date.now() - ((read(MKEY, {}) || {}).last || 0) > 600000).then((c) => { if (c && window.App) window.App.refresh(); }); });
    window.addEventListener('online', () => quiet());
    window.addEventListener('hashchange', () => { if (dirty()) quiet(); });
    window.addEventListener('load', () => { quiet(true).then((c) => { if (c && window.App) window.App.refresh(true); if (S && S.must && window.App.needNewPw) window.App.needNewPw(); }); });
  }

  window.Cloud = {
    on: on, cfg: G, session: () => S, student: () => (on && S && S.role === 'student' ? S : null), teacher: () => (on && S && S.role === 'teacher' ? S : null),
    login: login, teacherLogin: teacherLogin, signup: signup, logout: logout, changePw: changePw, setHealth: setHealth, leave: leave, orphan: orphan,
    sync: sync, dirty: dirty, state: () => state, last: () => (read(MKEY, {}) || {}).last || 0, rpc: rpc,
    settings: async (patch) => patch ? http('PATCH', '/rest/v1/settings?id=eq.1', patch, await token(), { headers: { Prefer: 'return=minimal' } }) : (await http('GET', '/rest/v1/settings?select=signup_code,signup_open', undefined, await token()))[0],
    // 화면 아래 안내에 쓰는 문장
    where: () => !on || !S || S.role !== 'student' ? '모든 정보는 이 기기에만 저장돼요.' : S.health ? '기록은 내 계정에 저장되고 담당 교수님이 볼 수 있어요.' : '건강 기록은 이 기기에만 저장돼요.',
    _merge: merge
  };
})();
