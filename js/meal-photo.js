/* =========================================================
   음식 사진 · 영양성분표 · 바코드로 식사 기록하기
   - 사진은 이 기기 안에서만 처리하고 저장하지 않습니다.
   - 인식 부품은 js/food-vision.js (window.FoodVision) 한 곳에 있어 모델만 따로 바꿀 수 있습니다.
   - 인식 결과는 '제안'일 뿐이며, 학생이 확인 버튼을 눌러야 식사 기록에 저장됩니다.
   - 영양성분은 식약처 자료·제품 표시값·직접 입력만 쓰고, 없는 값은 만들지 않습니다(자료 없음).
   ========================================================= */
(function () {
  const U = window.UI, esc = U.esc;
  const NUT = [['kcal', '열량', 'kcal'], ['c', '탄수화물', 'g'], ['p', '단백질', 'g'], ['f', '지방', 'g'], ['sf', '포화지방', 'g'], ['sg', '당류', 'g'], ['fb', '식이섬유', 'g'], ['na', '나트륨', 'mg']];
  const RATIOS = [[1, '전부'], [0.75, '¾'], [0.5, '절반'], [0.25, '¼']];
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : null; };
  const r1 = (x) => String(Math.round(x * 10) / 10);
  const fmt = (x) => Math.round(x).toLocaleString();
  const base = new URL('./', document.baseURI).href;
  const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('load')); }; document.head.appendChild(s); });
  const btn = (act, label, cls, extra) => '<button type="button" class="pill ' + (cls || '') + '" data-mp="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const file = (act, label, cam, cls) => '<label class="pill up ' + (cls || '') + '"><input type="file" accept="image/*"' + (cam ? ' capture="environment"' : '') + ' data-mpf="' + act + '" hidden>' + label + '</label>';
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s·,()\-–/_.]/g, '');

  let S = null; // 지금 열린 화면의 상태

  function start(ctx, mode) {
    stopCam(); if (S && S.url) URL.revokeObjectURL(S.url);
    const box = document.createElement('div'); box.className = 'mp'; ctx.box.innerHTML = ''; ctx.box.appendChild(box);
    S = { ctx: ctx, box: box, mode: mode, step: 'start', items: [], seq: 0, sel: null, msg: '' };
    // 이 화면의 누르기·입력이 바깥 화면(건강 코칭)으로 번지지 않게 막음
    box.addEventListener('click', (e) => { e.stopPropagation(); onClick(e); });
    box.addEventListener('input', (e) => { e.stopPropagation(); onInput(e); });
    box.addEventListener('change', (e) => { e.stopPropagation(); onFile(e); });
    draw();
  }
  function fileToImage(f) {
    return new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => ok([im, u]); im.onerror = () => { URL.revokeObjectURL(u); no(new Error('image')); }; im.src = u; });
  }
  // 큰 사진을 줄이고 위치정보 같은 사진 속 부가정보를 없앰
  function toCanvas(im, max) {
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c;
  }

  // ---------- 그리기 ----------
  function draw() {
    if (!S || !S.box.isConnected) return;
    S.box.innerHTML = S.mode === 'photo' ? photoView() : S.mode === 'label' ? labelView() : barcodeView();
    if (S.focus) { const el = S.box.querySelector(S.focus); S.focus = null; if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
  }
  const progress = (t, p) => '<div class="card empty" role="status">' + esc(t) + '<div class="xp" style="margin-top:8px"><i style="width:' + Math.round(p || 3) + '%"></i></div></div>';
  function setProg(t, p) { S.prog = [t, p]; const c = S.box.querySelector('#mpprog'); if (c) c.innerHTML = progress(t, p); }

  const guide = '<details class="more"><summary>잘 찍는 방법</summary><div><span>① 음식 전체가 나오게 비스듬히 위(약 45도)에서 찍어요.</span><span>② 밝은 곳에서, 그릇끼리 겹치지 않게 놓아요.</span><span>③ 작은 반찬은 가까이 한 번 더 찍으면 더 잘 알아봐요.</span><span>④ 사람 얼굴이나 이름표는 나오지 않게 해 주세요.</span></div></details>';

  function photoView() {
    if (S.step === 'work') return '<div id="mpprog">' + progress(S.prog ? S.prog[0] : '준비하는 중…', S.prog && S.prog[1]) + '</div>';
    if (S.step === 'start') {
      const ready = window.FoodVision && window.FoodVision.cached();
      return '<div class="card"><b class="h2">음식 사진으로 기록</b>' +
        '<div class="grid2 btns">' + file('photo', '📷 사진 촬영', true, 'on') + file('photo', '🖼️ 사진 불러오기') + '</div>' +
        '<p class="hint">사진은 이 기기 안에서만 살펴보고 저장하지 않아요. 인터넷으로 보내지 않아요.</p>' +
        (ready ? '' : '<p class="hint">처음 한 번은 인식 프로그램(약 ' + (window.FoodVision ? window.FoodVision.mb : 0) + ' MB)을 내려받아요. 와이파이에서 시작하는 것이 좋아요.</p>') + guide +
        '<div class="row">' + btn('find', '🔍 음식 검색') + btn('manual', '✏️ 직접 입력') + '</div></div>' + panel();
    }
    // 확인·수정 화면
    const n = S.items.length, wait = S.items.filter((x) => !x.food).length;
    let h = '';
    if (S.fail) h += failCard();
    else h += '<div class="card"><b class="h2">인식한 음식을 확인해 주세요</b><p class="hint">사진으로 추정한 결과라 틀릴 수 있어요. 빠진 음식은 사진에서 그 음식을 누르거나 검색해서 추가하세요.</p>' + photoBox() +
      '<button type="button" class="big" data-mp="find">🔍 음식 검색하기</button><div class="row">' + file('photo', '📷 다시 촬영', true) + file('photo', '🖼️ 다른 사진') + btn('manual', '✏️ 칼로리 직접 입력') + '</div></div>';
    h += panel();
    h += S.items.map(itemCard).join('');
    if (n) h += totalCard(wait);
    return h + helper();
  }
  function failCard() {
    const why = S.fail === 'model' ? '인식 프로그램을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : S.fail === 'image' ? '사진을 열지 못했어요. 다른 사진을 골라 주세요.' : '사진에서 음식을 알아보지 못했어요.';
    return '<div class="card mpfail" role="alert"><b class="h2">' + why + '</b><p>알아보지 못한 음식의 칼로리는 계산하지 않아요. 음식 이름으로 찾아 주세요.</p>' +
      '<button type="button" class="big" data-mp="find">🔍 음식 검색하기</button>' +
      (S.url && S.fail === 'none' ? '<p class="hint">사진에서 음식을 직접 누르면 그 부분만 크게 다시 살펴봐요.</p>' + photoBox() : '') +
      '<div class="row">' + file('photo', '📷 다시 촬영', true) + file('photo', '🖼️ 다른 사진') + btn('manual', '✏️ 칼로리 직접 입력') + '</div></div>';
  }
  function photoBox() {
    if (!S.url) return '';
    return '<div class="mpph" data-mp="tap" role="img" aria-label="올린 음식 사진"><img src="' + S.url + '" alt="">' + S.items.map((x, i) => (x.at ? '<span class="mpdot' + (x.food ? ' ok' : '') + '" style="left:' + (x.at[0] * 100) + '%;top:' + (x.at[1] * 100) + '%">' + (i + 1) + '</span>' : '')).join('') + (S.busy ? '<span class="mpbusy">살펴보는 중…</span>' : '') + '</div>';
  }
  function itemCard(x, i) {
    const f = x.food;
    let h = '<div class="card" id="mpi' + x.id + '"><div class="mh"><b>' + (i + 1) + '. ' + esc(f ? f.name : '어떤 음식인가요?') + '</b><button type="button" class="x" data-mp="del" data-i="' + x.id + '" aria-label="' + (i + 1) + '번 음식 삭제">×</button></div>';
    if (x.cands && x.cands.length && (!f || x.open)) h += '<p class="hint">' + (f ? '비슷한 음식 후보예요. 맞는 것을 눌러 주세요.' : '확실하지 않아요. 맞는 음식을 직접 골라 주세요.') + '</p><div class="mpc">' + x.cands.map((c, k) => '<button type="button" class="chip2' + (f && x.picked === k ? ' on' : '') + '" data-mp="cand" data-i="' + x.id + '" data-k="' + k + '">' + esc(c.name) + (c.db ? '' : '<small> 영양자료 없음</small>') + '</button>').join('') + '</div>';
    if (f) {
      const m = f.amt * f.ratio / f.base, kc = f.per.kcal == null ? null : f.per.kcal * m;
      h += '<div class="big-num s" data-k="' + x.id + '">' + (kc == null ? '–' : fmt(kc)) + '<small> kcal</small></div>' +
        '<label class="field"><span>담긴 양</span><span class="inp"><input type="number" inputmode="decimal" min="1" max="3000" value="' + r1(f.amt) + '" data-mpn="amt" data-i="' + x.id + '"><em>' + f.u + '</em></span></label>' +
        (x.std ? '<p class="hint">' + esc(x.std) + '</p>' : '') +
        '<div class="lbl2">실제로 먹은 양</div><div class="mpr">' + RATIOS.map(([v, n]) => '<button type="button" class="pill' + (Math.abs(f.ratio - v) < 0.001 ? ' on' : '') + '" data-mp="ratio" data-v="' + v + '" data-i="' + x.id + '">' + n + '<small>' + v * 100 + '%</small></button>').join('') +
        '<label class="mpown"><input type="number" inputmode="numeric" min="0" max="100" value="' + Math.round(f.ratio * 100) + '" data-mpn="ratio" data-i="' + x.id + '" aria-label="먹은 비율 직접 입력"><em>%</em></label></div>';
    }
    return h + '<div class="row">' + (f && x.cands && x.cands.length ? btn('open', x.open ? '후보 닫기' : '다른 후보', '', ' data-i="' + x.id + '"') : '') + btn('swap', f ? '🔍 다른 음식으로' : '🔍 직접 검색', f ? '' : 'on', ' data-i="' + x.id + '"') + '</div></div>';
  }
  function totals() {
    const t = {}, miss = {};
    NUT.forEach(([k]) => { t[k] = 0; miss[k] = 0; });
    S.items.forEach((x) => { const f = x.food; if (f) NUT.forEach(([k]) => { if (f.per[k] == null) miss[k]++; else t[k] += f.per[k] * f.amt * f.ratio / f.base; }); });
    return [t, miss];
  }
  function totalInner() {
    const [t, miss] = totals(), n = S.items.filter((x) => x.food).length;
    const k = [t.c * 4, t.p * 4, t.f * 9], s = k[0] + k[1] + k[2], full = !miss.c && !miss.p && !miss.f && s > 0;
    return '<div class="big-num">' + fmt(t.kcal) + '<small> kcal</small></div>' +
      (full ? '<p>탄수화물 ' + Math.round(k[0] / s * 100) + '% · 단백질 ' + Math.round(k[1] / s * 100) + '% · 지방 ' + Math.round(k[2] / s * 100) + '%<small class="hint"> (에너지 비율)</small></p>' : '') +
      '<details class="more"' + (S.nopen ? ' open' : '') + ' id="mpnut"><summary>영양성분 자세히</summary><div><table class="tb num">' + NUT.slice(1).map(([key, name, u]) => '<tr><td>' + name + '</td><td>' + (miss[key] === n ? '자료 없음' : (key === 'na' ? fmt(t[key]) : r1(t[key])) + ' ' + u + (miss[key] ? ' 이상' : '')) + '</td></tr>').join('') + '</table>' +
      '<p class="hint">섭취량 = 100 g(mL)당 값 × 담긴 양 × 먹은 비율 ÷ 100. ‘이상’은 자료가 없는 음식이 있어 실제로는 더 많을 수 있다는 뜻이에요.</p></div></details>';
  }
  function totalCard(wait) {
    return '<div class="card result"><b class="h2">이번 식사 합계 (추정)</b><div id="mptot">' + totalInner() + '</div>' +
      (wait ? '<p class="warn">아직 고르지 않은 음식이 ' + wait + '개 있어요. 음식을 고르거나 ×로 지워 주세요.</p>' : '') +
      '<button type="button" class="big" data-mp="save"' + (wait ? ' aria-disabled="true"' : '') + '>확인했어요, 식사에 저장</button></div>';
  }

  // ---------- 검색 · 직접 입력 칸 ----------
  function panel() {
    if (S.panel === 'find') return '<div class="card" id="mpfind"><div class="mh"><b>' + (S.sel ? '음식 바꾸기' : '음식 검색') + '</b><button type="button" class="x" data-mp="closep" aria-label="닫기">×</button></div><input id="mpq" class="mpq" type="search" placeholder="예: 김치찌개, ㄱㅊㅉㄱ" autocomplete="off" value="' + esc(S.q || '') + '"><div class="list" id="mpl">' + listHtml() + '</div></div>';
    if (S.panel === 'manual') return '<div class="card" id="mpman"><div class="mh"><b>직접 입력</b><button type="button" class="x" data-mp="closep" aria-label="닫기">×</button></div>' +
      '<label class="field"><span>음식 이름</span><input type="text" id="mpmn" maxlength="60" value="' + esc(S.q || '') + '"></label>' +
      NUT.map(([k, n, u]) => '<label class="field"><span>' + n + (k === 'kcal' ? '' : ' <small>(선택)</small>') + '</span><span class="inp"><input type="number" inputmode="decimal" min="0" id="mpm_' + k + '"><em>' + u + '</em></span></label>').join('') +
      '<p class="hint">1인분에 들어 있는 양을 적어 주세요. 모르는 칸은 비워 두면 ‘자료 없음’으로 남아요.</p>' + btn('addman', '추가', 'on') + '</div>';
    return '';
  }
  function listHtml() {
    const q = (S.q || '').trim();
    if (!window.FOODS) return '<p class="hint">음식 자료를 불러오는 중이에요…</p>';
    if (!q) return '<p class="hint">음식 이름을 입력해 주세요.</p>';
    S.rows = window.FoodSearch.search(q, 40);
    return S.rows.length ? S.rows.map((x, i) => '<button type="button" class="item" data-mp="row" data-r="' + i + '"><span>' + esc(x[0]) + '<small>' + esc(x[8] || '식약처 자료') + (x[3] ? ' · 1회 ' + x[3] + (x[7] ? ' mL' : ' g') : '') + '</small></span><b>' + Math.round(x[2]) + ' kcal/100 ' + (x[7] ? 'mL' : 'g') + '</b></button>').join('')
      : '<p class="hint">검색 결과가 없어요. 낱말을 줄여 보거나 직접 입력해 주세요.</p>' + btn('manual', '✏️ 직접 입력');
  }
  function openFind(id, q) {
    S.panel = 'find'; S.sel = id || null; S.q = q || ''; S.focus = '#mpq'; if (S.mode !== 'photo') { S.mode = 'photo'; S.step = 'review'; S.nophoto = true; }
    window.FoodSearch.load().then(() => { const l = S.box.querySelector('#mpl'); if (l) l.innerHTML = listHtml(); }).catch(() => { const l = S.box.querySelector('#mpl'); if (l) l.innerHTML = '<p class="warn">음식 자료를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>'; });
    draw();
  }
  const rowByName = (n) => window.FOODS.find((x) => x[0] === n && !x[8]) || window.FOODS.find((x) => x[0] === n);
  function setFood(x, row, src) {
    x.food = Object.assign(window.FoodSearch.toItem(row), { src: src, est: src === 'photo', ratio: x.food ? x.food.ratio : 1 });
    x.std = row[3] ? '식약처 1회 제공량(' + row[3] + ' ' + x.food.u + ')이에요. 사진으로 잰 무게가 아니니 실제와 다르면 고쳐 주세요.' : '1회 제공량 자료가 없어 100 ' + x.food.u + '으로 두었어요. 실제 양으로 고쳐 주세요.';
    x.open = false;
  }
  const add = (o) => { const x = Object.assign({ id: ++S.seq, cands: [], food: null }, o); S.items.push(x); return x; };
  const get = (id) => S.items.find((x) => x.id === +id);

  // ---------- 사진 인식 ----------
  async function runPhoto(f) {
    if (S.url) URL.revokeObjectURL(S.url);
    const me = S, had = S.items.filter((x) => x.keep || !x.at); // 검색·직접 입력으로 넣은 음식은 다시 찍어도 유지
    Object.assign(S, { step: 'work', fail: '', url: null, img: null, panel: '', prog: ['사진을 여는 중이에요…', 3], items: had }); draw();
    let im;
    try { const r = await fileToImage(f); im = r[0]; S.img = toCanvas(im, 1280); URL.revokeObjectURL(r[1]); } catch (e) { S.step = 'review'; S.fail = 'image'; return draw(); }
    S.url = await new Promise((ok) => S.img.toBlob((b) => ok(b ? URL.createObjectURL(b) : null), 'image/jpeg', 0.85));
    try {
      await window.FoodSearch.load();
      await window.FoodVision.load((t, p) => { if (S === me) setProg(t, p); });
    } catch (e) { if (S !== me) return; S.step = 'review'; S.fail = 'model'; return draw(); }
    if (S !== me) return;
    try {
      const found = await window.FoodVision.detect(S.img, (p) => setProg('음식을 살펴보는 중이에요…', p));
      if (S !== me) return;
      found.forEach(addFound); S.fail = found.length ? '' : 'none';
    } catch (e) { S.fail = 'model'; }
    S.step = 'review'; draw();
  }
  // 인식 결과 하나를 목록에 넣음: 확실할 때만 음식을 미리 고르고, 아니면 학생이 후보에서 고름
  function addFound(d) {
    const x = add({ at: d.at, cands: d.cands.slice(0, 5) }), c = x.cands[0];
    if (d.sure && c && c.db) { const row = rowByName(c.db); if (row) { setFood(x, row, 'photo'); x.picked = 0; } }
    return x;
  }
  async function tap(e) {
    if (!S.img || S.busy) return;
    const r = S.box.querySelector('.mpph').getBoundingClientRect(), at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    if (!(at[0] >= 0 && at[0] <= 1 && at[1] >= 0 && at[1] <= 1)) return;
    const me = S; S.busy = true; draw();
    try {
      await window.FoodVision.load(() => {});
      const d = await window.FoodVision.at(S.img, at);
      if (S !== me) return;
      if (d) { S.fail = ''; const x = addFound(d); S.focus = '#mpi' + x.id + ' button'; } else U.toast('그 부분은 알아보지 못했어요. 검색해 주세요');
    } catch (err) { U.toast('다시 눌러 주세요'); }
    S.busy = false; draw();
  }

  // ---------- 보조 방법: 내 AI 앱에 물어보기 ----------
  const PROMPT = '이 사진에 보이는 음식을 모두 찾아 한 줄에 하나씩만 적어 주세요. 형식: 음식이름 | 그릇에 담긴 양(g) | 확신(높음/보통/낮음) | 비슷한 음식 후보. 흔한 한국 음식 이름을 쓰고, 보이지 않는 음식은 적지 마세요. 음식이 없으면 "없음"이라고만 적어 주세요. 칼로리는 적지 마세요.';
  function helper() {
    if (!S.url && !S.aiopen) return '';
    return '<details class="more"' + (S.aiopen ? ' open' : '') + ' id="mpai"><summary>내 AI 앱에 물어보기 (선택)</summary><div>' +
      '<label class="ms"><input type="checkbox" data-mpn="agree"' + (S.agree ? ' checked' : '') + '><span>이 사진을 내가 쓰는 AI 앱(외부 서비스)으로 보내는 데 동의해요. 보낸 뒤의 보관과 사용은 그 앱의 정책을 따라요.</span></label>' +
      '<div class="row">' + btn('share', '1. 사진과 질문 보내기') + '</div>' +
      '<label class="lbl2" for="mpt">2. AI의 답을 붙여 넣기</label><textarea id="mpt" rows="4" class="mpq" placeholder="예: 제육볶음 | 150 | 높음 | 돼지불고기"></textarea>' + btn('paste', '답에서 음식 가져오기') + '</div></details>';
  }
  function share() {
    if (!S.agree) return U.toast('먼저 동의 칸을 확인해 주세요');
    try { if (navigator.clipboard) navigator.clipboard.writeText(PROMPT).catch(() => {}); } catch (e) { /* 무시 */ }
    S.img.toBlob(async (b) => {
      const f = new File([b], 'meal.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: PROMPT }); } catch (e) { if (e.name !== 'AbortError') U.toast('질문을 복사했어요. AI 앱에 사진과 함께 붙여 넣어 주세요'); } } else U.toast('질문을 복사했어요. AI 앱에 사진과 함께 붙여 넣어 주세요');
    }, 'image/jpeg', 0.85);
  }
  // AI 답 읽기: '이름 | 양 | 확신 | 후보' 또는 '이름 200g' 꼴. AI가 적은 칼로리는 쓰지 않음
  function parseMeal(text) {
    const out = [];
    String(text).split(/\r?\n/).forEach((raw) => {
      let l = raw.replace(/\*\*|`/g, '').replace(/^\s*(?:[-•·*]|\d+[.)])\s+/, '').replace(/^\s*\|/, '').replace(/\|\s*$/, '').trim();
      if (!l || /^[\s|:\-–—]+$/.test(l) || /^(합계|총|total|음식\s*(이름|명)|없음)/i.test(l)) return;
      let name, g = null, low = false, alt = [];
      const amt = (s) => { const m = String(s || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(?:[~\-–]\s*(\d+(?:\.\d+)?))?/); if (!m) return null; const v = m[2] ? (+m[1] + +m[2]) / 2 : +m[1]; return v >= 1 && v <= 3000 ? Math.round(v) : null; };
      if (l.includes('|')) { const c = l.split('|').map((s) => s.trim()); name = c[0]; g = amt(c[1]); low = /낮|보통|low|medium/i.test(c[2] || ''); alt = (c[3] || '').split(/[,/、]/).map((s) => s.trim()).filter((s) => s && !/^(없음|-)$/.test(s)); }
      else { const m = l.match(/^([가-힣A-Za-z][^\d:：]*?)\s*[:：(]?\s*(?:약\s*)?(\d[\d,.]*(?:\s*[~\-–]\s*\d+)?)\s*(?:g|그램|ml)\b/i) || l.match(/^([가-힣A-Za-z][^\d:：]*?)\s*[:：(]?\s*(?:약\s*)?(\d[\d,.]*(?:\s*[~\-–]\s*\d+)?)\s*(?:g|그램|ml)/i); if (!m) return; name = m[1]; g = amt(m[2]); }
      name = name.replace(/[(（].*$/, '').trim();
      if (name && name.length <= 30 && !/^\d/.test(name)) out.push({ name: name, g: g, low: low, alt: alt.slice(0, 4) });
    });
    return out.slice(0, 20);
  }
  const ALIAS = { 흰쌀밥: '쌀밥', 흰밥: '쌀밥', 공기밥: '쌀밥', 밥: '쌀밥', 김치: '배추김치', 계란말이: '달걀말이', 계란찜: '달걀찜', 계란프라이: '달걀후라이', 계란후라이: '달걀후라이', 달걀프라이: '달걀후라이', 후라이드치킨: '닭튀김', 프라이드치킨: '닭튀김', 치킨: '닭튀김', 불고기: '소불고기', 짜장면: '자장면', 돈까스: '돈가스', 계란국: '달걀국', 닭갈비: '닭볶음(닭갈비)' };
  function rowsFor(name0) { // 같은 이름을 먼저, 그다음 검색 순서
    const name = ALIAS[name0.replace(/\s/g, '')] || name0, n = norm(name), ex = window.FOODS.filter((x) => norm(x[0]) === n), se = window.FoodSearch.search(name, 8);
    return [ex.length > 0, ex.concat(se.filter((x) => !ex.includes(x)))];
  }
  async function paste() {
    const list = parseMeal(S.box.querySelector('#mpt').value);
    if (!list.length) return U.toast('음식을 찾지 못했어요. 답을 그대로 붙여 넣어 주세요');
    try { await window.FoodSearch.load(); } catch (e) { return U.toast('음식 자료를 불러오지 못했어요'); }
    list.forEach((d) => {
      const [exact, rows] = rowsFor(d.name), seen = new Set(), cands = [];
      const push = (r) => { if (r && !seen.has(r[0]) && cands.length < 5) { seen.add(r[0]); cands.push({ name: r[0], db: r[0] }); } };
      rows.slice(0, d.alt.length ? 3 : 5).forEach(push); d.alt.forEach((a) => push(rowsFor(a)[1][0]));
      const x = add({ cands: cands, keep: true, ai: d.name });
      x.g = d.g; if (exact && !d.low) { setFood(x, rows[0], 'photo'); x.picked = 0; aiAmt(x); }
    });
    S.fail = ''; S.aiopen = false; U.toast(list.length + '가지를 가져왔어요. 확인해 주세요'); draw();
  }
  function aiAmt(x) { if (x.g && x.food) { x.food.amt = x.g; x.std = 'AI 앱이 추정한 양이에요. 실제와 다르면 고쳐 주세요.'; } }

  // ---------- 영양성분표 ----------
  const L = {}; // 읽은 값
  function labelView() {
    if (S.step === 'work') return '<div id="mpprog">' + progress(S.prog[0], S.prog[1]) + '</div>';
    if (S.step === 'start') return '<div class="card"><b class="h2">영양성분표 촬영</b><div class="grid2 btns">' + file('label', '📷 표 촬영', true, 'on') + file('label', '🖼️ 사진 불러오기') + '</div><p class="hint">표가 화면에 가득 차게, 반듯하고 밝게 찍어 주세요. 사진은 이 기기 안에서만 읽고 저장하지 않아요.</p>' + btn('lman', '✏️ 표를 보고 직접 입력') + '</div>';
    const v = S.lab;
    return '<div class="card"><b class="h2">' + (v.n ? '읽은 값을 확인해 주세요' : v.tried ? '표를 읽지 못했어요' : '표를 보고 입력') + '</b>' + (v.tried ? '<p class="hint">' + (v.n ? '글자를 잘못 읽을 수 있어요. 포장지와 꼭 비교해 주세요. 못 읽은 칸은 비워 두었어요.' : '더 가까이, 반듯하게 다시 찍거나 아래에 직접 적어 주세요.') + '</p>' : '') +
      (S.url ? '<div class="photo"><img src="' + S.url + '" alt="올린 영양성분표 사진"></div>' : '') +
      '<label class="field"><span>제품 이름</span><input type="text" id="lbn" maxlength="60" value="' + esc(v.name || '') + '"></label>' +
      lf('total', '총 내용량', v.u, v.total) + '<div class="field"><span>표의 기준</span><div class="seg">' + [['total', '총 내용량'], ['serv', '1회 제공량'], ['100', '100 ' + v.u]].map(([k, n]) => btn('basis', n, v.basis === k ? 'on' : '', ' data-v="' + k + '"')).join('') + '</div></div>' +
      (v.basis === 'serv' ? lf('serv', '1회 제공량', v.u, v.serv) : '') +
      '<div class="row"><span class="lbl2">단위</span>' + ['g', 'mL'].map((u) => btn('lu', u, v.u === u ? 'on' : '', ' data-v="' + u + '"')).join('') + '</div>' +
      NUT.map(([k, n, u]) => lf(k, n, u, v.per[k])).join('') + lf('eat', '먹은 양', v.u, v.eat) +
      '<div id="lbout">' + labelOut() + '</div><button type="button" class="big" data-mp="lsave">확인했어요, 식사에 저장</button><div class="row">' + file('label', '📷 다시 촬영', true) + file('label', '🖼️ 다른 사진') + btn('find', '🔍 음식 검색') + '</div></div>';
  }
  const lf = (k, n, u, v) => '<label class="field"><span>' + n + '</span><span class="inp"><input type="number" inputmode="decimal" min="0" step="any" data-mpn="lab" data-k="' + k + '" value="' + (v == null ? '' : v) + '"><em>' + u + '</em></span></label>';
  const labBase = (v) => (v.basis === '100' ? 100 : v.basis === 'serv' ? v.serv : v.total);
  function labelOut() {
    const v = S.lab, b = labBase(v);
    if (!(b > 0)) return '<p class="hint">' + (v.basis === 'serv' ? '1회 제공량' : '총 내용량') + '을 넣어 주세요.</p>';
    if (v.per.kcal == null || !(v.eat > 0)) return '<p class="hint">열량과 먹은 양을 넣으면 계산돼요.</p>';
    const P = v.per; let w = '';
    if (P.c != null && P.p != null && P.f != null) { const e = P.c * 4 + P.p * 4 + P.f * 9; if (Math.abs(e - P.kcal) > Math.max(30, P.kcal * 0.25)) w = '<p class="warn">탄단지로 계산한 열량(' + fmt(e) + ' kcal)과 차이가 커요. 숫자를 다시 확인해 주세요.</p>'; }
    if (v.total > 0 && v.eat > v.total) w += '<p class="warn">먹은 양이 총 내용량보다 많아요.</p>';
    return '<div class="calc-steps">' + r1(P.kcal) + ' kcal × ' + r1(v.eat) + ' ÷ ' + r1(b) + ' = <b>' + fmt(P.kcal * v.eat / b) + ' kcal</b></div>' + w;
  }
  // 영양성분표 글자에서 값 찾기. 못 찾은 값은 비워 둠
  function parseLabel(text) {
    const t = String(text).replace(/[，]/g, ',').replace(/(\d)\s*,\s*(\d{3})(?!\d)/g, '$1$2').replace(/(\d)\s*[.,]\s*(\d{1,2})(?=\s*(?:g|9|m|%))/gi, '$1.$2').replace(/[ \t]+/g, ' ');
    const per = {}, f = (re) => { const m = t.match(re); return m ? num(m[1]) : null; }, sp = (s) => s.split('').join('\\s*');
    // g 글자는 8·9·요·용으로 잘못 읽히는 일이 많아, 옆에 적힌 '기준치에 대한 비율(%)'과 맞는 값만 받아들임
    const g = (src, max, dv) => {
      const m = t.match(new RegExp(src + '[^\\d\\n]{0,8}(\\d+(?:\\.\\d+)?)(?![\\d.])(\\s*)([^\\d\\s%]|[89](?![\\d.%]))?', 'i')); if (!m) return null;
      const a = m[1], pc = t.slice(m.index + m[0].length).match(/^[^\d%\n]{0,3}\s*(\d{1,3})\s*%/), c = [+a];
      if (!m[3] && /\d[89]$/.test(a)) c.push(+a.slice(0, -1));
      const okv = c.filter((v) => v <= max);
      if (pc && dv) { const p = +pc[1], z = okv.filter((v) => Math.abs(v / dv * 100 - p) <= Math.max(1.6, p * 0.04)); return z.length === 1 ? z[0] : null; }
      return m[3] && okv.length ? okv[0] : null;
    };
    let kc = f(/열\s*량[^\d\n]{0,8}(\d+(?:\.\d+)?)\s*k?\s*cal/i); if (kc == null) kc = f(/(\d+(?:\.\d+)?)\s*k\s*cal/i);
    per.kcal = kc != null && kc <= 5000 ? kc : null;
    per.c = g(sp('탄수화물'), 1000, 324); per.p = g(sp('단백질'), 500, 55); per.sf = g(sp('포화지방'), 300, 15); per.sg = g(sp('당류'), 1000, 100); per.fb = g(sp('식이섬유'), 300, 25);
    per.f = g('(?<!(?:포\\s*화|스)\\s*)지\\s*방', 500, 54);
    const n = t.match(/나\s*트\s*륨[^\d\n]{0,8}(\d+(?:\.\d+)?)(?![\d.])/), np = n && t.slice(n.index + n[0].length).match(/^[^%\n]{0,8}?\s*(\d{1,3})\s*%/);
    per.na = n && +n[1] <= 20000 && !(np && Math.abs(+n[1] / 20 - np[1]) > Math.max(2, np[1] * 0.06)) ? +n[1] : null;
    if (per.f != null && per.sf != null && per.sf > per.f) per.sf = null;
    if (per.c != null && per.sg != null && per.sg > per.c) per.sg = null;
    const q = t.match(/총\s*내\s*용\s*량[^\d\n]{0,8}(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i) || t.match(/총\s*내\s*용\s*량[^\d\n]{0,8}(\d+(?:\.\d+)?)\s*(kg|g|ml|l)/i) || t.match(/총\s*내\s*용\s*량[^\d\n]{0,8}(\d+(?:\.\d+)?)\s+([89])(?!\d)/);
    const s = t.match(/1\s*회\s*(?:제\s*공|섭\s*취\s*참\s*고)\s*량[^\d\n]{0,8}(\d+(?:\.\d+)?)\s*(g|ml)/i) || t.match(/1\s*(?:봉지|개|조각|컵|팩|포)\s*\(\s*(\d+(?:\.\d+)?)\s*(g|ml)\s*\)\s*당/i) || t.match(/(?:봉지|개|조각|컵|팩|포)\s*당?\s*\(\s*(\d+(?:\.\d+)?)\s*(g|ml)\s*\)/i);
    let total = q ? +q[1] * (/^(kg|l)$/i.test(q[2]) ? 1000 : 1) : null;
    const u = /l/i.test((q || s || [])[2] || '') ? 'mL' : 'g';
    const basis = /100\s*(g|ml)\s*당/i.test(t) ? '100' : /1\s*회\s*(제\s*공|섭\s*취)[^\n]{0,14}당/.test(t) || (s && /당/.test(t.slice(s.index, s.index + s[0].length + 4)) && s) ? 'serv' : 'total';
    return { per: per, total: total, serv: s ? +s[1] : null, basis: basis, u: u, eat: total || (s ? +s[1] : null), n: NUT.filter(([k]) => per[k] != null).length };
  }
  const blankLab = () => ({ per: {}, total: null, serv: null, basis: 'total', u: 'g', eat: null, n: 0, name: S.pname || '' });
  function grayUp(im) { // 흑백·대비 보정 후 확대
    const W = Math.min(2400, Math.max(1600, im.naturalWidth)), c = document.createElement('canvas'); c.width = W; c.height = Math.round(im.naturalHeight * W / im.naturalWidth);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, hist = new Uint32Array(256); let n = 0, sum = 0;
    for (let i = 0; i < p.length; i += 4) { const y = p[i] = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; hist[Math.round(y)]++; n++; sum += y; }
    let lo = 0, hi = 255, a = 0; while ((a += hist[lo]) < n * 0.02) lo++; a = 0; while ((a += hist[hi]) < n * 0.02) hi--;
    const inv = sum / n < 110, k = 255 / Math.max(40, hi - lo);
    for (let i = 0; i < p.length; i += 4) { let y = Math.max(0, Math.min(255, (p[i] - lo) * k)); if (inv) y = 255 - y; p[i] = p[i + 1] = p[i + 2] = y; }
    g.putImageData(d, 0, 0); return c;
  }
  async function runLabel(f) {
    const me = S; if (S.url) URL.revokeObjectURL(S.url); Object.assign(S, { url: null, step: 'work', prog: ['표를 읽을 준비를 하고 있어요… (처음 한 번은 조금 걸려요)', 5] }); draw();
    let v = null, w = null;
    try {
      const [im, u] = await fileToImage(f); S.url = u;
      if (!window.Tesseract) await loadScript(base + 'lib/tesseract/tesseract.min.js');
      w = await window.Tesseract.createWorker(['kor', 'eng'], 1, { workerPath: base + 'lib/tesseract/worker.min.js', corePath: base + 'lib/tesseract/core', langPath: base + 'lib/tesseract/lang', logger: (m) => { if (m.status === 'recognizing text' && S === me) setProg('표를 읽는 중이에요…', 10 + m.progress * 88); } });
      await w.setParameters({ tessedit_pageseg_mode: '6' });
      const cv = grayUp(im); v = parseLabel((await w.recognize(cv)).data.text);
      if (v.n < 7 || !v.total) { // 못 읽은 칸은 다른 방식으로 한 번 더 읽어 채움
        await w.setParameters({ tessedit_pageseg_mode: '11' }); const v2 = parseLabel((await w.recognize(cv)).data.text);
        NUT.forEach(([k]) => { if (v.per[k] == null) v.per[k] = v2.per[k]; });
        if (!v.total && v2.total) { v.total = v2.total; v.u = v2.u; if (!v.eat) v.eat = v2.eat; }
        if (!v.serv && v2.serv) { v.serv = v2.serv; v.basis = v2.basis; if (!v.eat) v.eat = v2.eat; }
        v.n = NUT.filter(([k]) => v.per[k] != null).length;
      }
    } catch (e) { v = null; }
    if (w) w.terminate();
    if (S !== me) return;
    S.lab = Object.assign(blankLab(), v || {}, { tried: true, name: S.pname || '' }); S.step = 'review'; draw();
  }
  function saveLabel() {
    const v = S.lab, b = labBase(v), name = S.box.querySelector('#lbn').value.trim(); v.name = name;
    if (!name) return U.toast('제품 이름을 넣어 주세요'); if (!(b > 0) || v.per.kcal == null || !(v.eat > 0)) return U.toast('기준량, 열량, 먹은 양을 확인해 주세요');
    const it = { name: name, co: '', db: false, amt: v.eat, u: v.u, base: b, ratio: 1, per: v.per, src: S.code ? 'barcode' : 'label', est: false };
    if (S.code) { const P = products(); P[S.code] = { name: name, u: v.u, base: b, per: v.per, total: v.total }; try { localStorage.setItem(PK, JSON.stringify(P)); } catch (e) { /* 무시 */ } }
    commit([it]);
  }

  // ---------- 바코드 ----------
  const PK = 'esa.products.v1';
  const products = () => { try { return JSON.parse(localStorage.getItem(PK) || '{}') || {}; } catch (e) { return {}; } };
  function validCode(c) { // 마지막 검사 숫자 확인 (EAN-13, EAN-8, UPC-A)
    if (!/^(\d{8}|\d{12}|\d{13})$/.test(c)) return false;
    const d = c.split('').map(Number), k = d.pop(); let s = 0; d.reverse().forEach((x, i) => { s += x * (i % 2 ? 1 : 3); }); return (10 - s % 10) % 10 === k;
  }
  function barcodeView() {
    if (S.step === 'work') return '<div id="mpprog">' + progress(S.prog[0], S.prog[1]) + '</div>';
    if (S.step === 'cam') return '<div class="card"><b class="h2">바코드를 화면 가운데에 맞춰 주세요</b><div class="mpcam"><video id="mpv" playsinline muted></video><i></i></div>' + btn('camx', '그만하기') + '</div>';
    if (S.step === 'none') return '<div class="card mpfail" role="alert"><b class="h2">' + (S.net ? '제품 정보를 확인하지 못했어요' : '등록된 제품 정보가 없어요') + '</b><p>바코드 ' + esc(S.code) + '. 포장지의 영양성분표를 찍어 두면 다음부터는 이 기기에서 바로 찾아져요.</p><div class="grid2 btns">' + file('label', '📷 영양성분표 촬영', true, 'on') + btn('lman', '✏️ 직접 입력') + '</div><div class="row">' + btn('find', '🔍 음식 검색') + btn('again', '다시 스캔') + '</div></div>';
    if (S.step === 'got') {
      const f = S.prod;
      return '<div class="card"><b class="h2">' + esc(f.name) + '</b><p class="hint">' + (f.mine ? '이 기기에 저장해 둔 제품이에요.' : '여러 나라 이용자가 함께 만드는 자료(Open Food Facts, ODbL)예요. 포장지와 비교해 주세요.') + '</p>' + lf('eat', '먹은 양', f.u, f.eat) + (f.total ? '<div class="mpr">' + RATIOS.map(([v, n]) => btn('peat', n, '', ' data-v="' + v + '"')).join('') + '</div><p class="hint">총 내용량 ' + r1(f.total) + ' ' + f.u + '</p>' : '') + '<div id="lbout">' + prodOut() + '</div><button type="button" class="big" data-mp="psave">확인했어요, 식사에 저장</button><div class="row">' + btn('pfix', '값이 달라요') + btn('again', '다시 스캔') + '</div></div>';
    }
    return '<div class="card"><b class="h2">바코드로 찾기</b><div class="grid2 btns">' + btn('cam', '📱 바코드 스캔', 'on') + file('code', '🖼️ 바코드 사진') + '</div><label class="field"><span>숫자로 입력</span><span class="inp"><input id="mpcode" type="text" inputmode="numeric" maxlength="13" placeholder="바코드 아래 숫자"></span></label>' + btn('codego', '찾기') + (S.msg ? '<p class="warn">' + esc(S.msg) + '</p>' : '') + '<p class="hint">바코드 숫자만 제품 자료 사이트(Open Food Facts)로 보내 찾아요. 사진은 보내지 않아요. 우리나라 제품은 없을 수 있어요.</p></div>';
  }
  function prodOut() {
    const f = S.prod; if (!(f.eat > 0)) return '<p class="hint">먹은 양을 넣어 주세요.</p>'; const m = f.eat / f.base;
    return '<div class="big-num">' + fmt(f.per.kcal * m) + '<small> kcal</small></div><table class="tb num">' + NUT.slice(1).map(([k, n, u]) => '<tr><td>' + n + '</td><td>' + (f.per[k] == null ? '자료 없음' : (k === 'na' ? fmt(f.per[k] * m) : r1(f.per[k] * m)) + ' ' + u) + '</td></tr>').join('') + '</table>';
  }
  let detP = null;
  function detector() {
    detP = detP || (async () => {
      const fm = ['ean_13', 'ean_8', 'upc_a'];
      try { if (window.BarcodeDetector && (await window.BarcodeDetector.getSupportedFormats()).includes('ean_13')) return new window.BarcodeDetector({ formats: fm }); } catch (e) { /* 아래 프로그램 사용 */ }
      if (!window.BarcodeDetectionAPI) await loadScript(base + 'lib/barcode/barcode-detector.js');
      window.BarcodeDetectionAPI.prepareZXingModule({ overrides: { locateFile: (p, pre) => (p.endsWith('.wasm') ? base + 'lib/barcode/' + p : pre + p) } });
      return new window.BarcodeDetectionAPI.BarcodeDetector({ formats: fm });
    })().catch((e) => { detP = null; throw e; });
    return detP;
  }
  const pickCode = (l) => { const c = l.map((x) => x.rawValue).find(validCode); return c || null; };
  function stopCam() { if (S && S.stream) { S.stream.getTracks().forEach((t) => t.stop()); S.stream = null; } }
  async function openCam() {
    const me = S; S.msg = '';
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      if (S !== me || !S.box.isConnected) { st.getTracks().forEach((t) => t.stop()); return; }
      S.stream = st; S.step = 'cam'; draw(); const v = S.box.querySelector('#mpv'); v.srcObject = st; await v.play();
      const d = await detector();
      while (S === me && S.step === 'cam' && S.stream === st) {
        if (!S.box.isConnected) return stopCam();
        const c = v.readyState >= 2 ? pickCode(await d.detect(v).catch(() => [])) : null;
        if (c) { stopCam(); if (navigator.vibrate) navigator.vibrate(60); return lookup(c); }
        await new Promise((r) => setTimeout(r, 180));
      }
    } catch (e) { stopCam(); if (S !== me) return; S.step = 'start'; S.msg = '카메라를 열지 못했어요. 바코드 사진이나 숫자로 찾아 주세요.'; draw(); }
  }
  async function runCode(f) {
    const me = S; S.step = 'work'; S.prog = ['바코드를 찾는 중이에요…', 40]; draw(); let c = null;
    try { const [im, u] = await fileToImage(f); URL.revokeObjectURL(u); const d = await detector(); c = pickCode(await d.detect(toCanvas(im, 1600))) || pickCode(await d.detect(toCanvas(im, 900))); } catch (e) { /* 아래에서 안내 */ }
    if (S !== me) return; if (c) return lookup(c); S.step = 'start'; S.msg = '바코드를 읽지 못했어요. 더 가까이 찍거나 숫자로 입력해 주세요.'; draw();
  }
  function fromOFF(p) {
    const n = p.nutriments || {}, g = (k, m) => { const v = num(n[k + '_100g']); return v == null || v < 0 ? null : v * (m || 1); };
    let kc = g('energy-kcal'); if (kc == null) { const kj = g('energy-kj'); kc = kj == null ? null : kj / 4.184; }
    const name = (p.product_name_ko || p.product_name || '').trim(); if (kc == null || !name) return null;
    const q = num(p.product_quantity), u = /ml|cl|\bl\b/i.test(p.product_quantity_unit || p.quantity || '') ? 'mL' : 'g';
    return { name: name, u: u, base: 100, total: q > 0 ? q : null, eat: num(p.serving_quantity) || (q > 0 ? q : 100), per: { kcal: kc, c: g('carbohydrates'), p: g('proteins'), f: g('fat'), sf: g('saturated-fat'), sg: g('sugars'), fb: g('fiber'), na: g('sodium', 1000) } };
  }
  async function lookup(c) {
    const me = S; S.code = c; S.net = false; const mine = products()[c];
    if (mine) { S.prod = Object.assign({ mine: true, eat: mine.total || mine.base }, mine); S.step = 'got'; return draw(); }
    S.step = 'work'; S.prog = ['제품 정보를 찾는 중이에요…', 60]; draw(); S.prod = null;
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 12000);
    try {
      const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + c + '.json?fields=product_name,product_name_ko,quantity,product_quantity,product_quantity_unit,serving_quantity,nutriments', { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (r.ok) { const j = await r.json(); if (j && j.product) S.prod = fromOFF(j.product); } else if (r.status !== 404) S.net = true;
    } catch (e) { S.net = true; }
    clearTimeout(tm); if (S !== me) return; S.step = S.prod ? 'got' : 'none'; draw();
  }

  // ---------- 저장 (학생이 확인 버튼을 눌렀을 때만) ----------
  function commit(list) {
    const n = window.Coach.addFoods(S.ctx.date, list.map((f) => Object.assign({}, f, { meal: S.ctx.meal, rsrc: 'user' })));
    if (n !== list.length) return U.toast('저장하지 못한 음식이 있어요. 양과 칼로리를 확인해 주세요');
    stopCam(); if (S.url) URL.revokeObjectURL(S.url); const done = S.ctx.done; S.box.remove(); S = null; U.toast(n + '가지를 저장했어요'); if (done) done();
  }

  // ---------- 누르기 · 입력 ----------
  function onClick(e) {
    const b = e.target.closest('[data-mp]'); if (!b || !S) return; const d = b.dataset, x = d.i ? get(d.i) : null;
    const ta = S.box.querySelector('#mpai'); if (ta) S.aiopen = ta.open; const nu = S.box.querySelector('#mpnut'); if (nu) S.nopen = nu.open;
    switch (d.mp) {
      case 'tap': return tap(e);
      case 'find': return openFind(null, '');
      case 'swap': return openFind(x.id, x.ai || '');
      case 'closep': S.panel = ''; S.sel = null; return draw();
      case 'manual': if (S.mode !== 'photo') { S.mode = 'photo'; S.nophoto = true; } if (S.step === 'start') { S.step = 'review'; S.nophoto = true; } S.panel = 'manual'; S.focus = '#mpmn'; return draw();
      case 'row': {
        const row = S.rows[+d.r], t = S.sel ? get(S.sel) : add({ keep: true }); const from = t.at || t.ai; setFood(t, row, from ? 'photo' : 'search'); if (from) t.food.est = true; aiAmt(t); t.picked = -1; t.keep = true;
        S.step = 'review'; S.panel = ''; S.sel = null; S.q = ''; S.fail = ''; S.focus = '#mpi' + t.id + ' input'; return draw();
      }
      case 'addman': {
        const v = (k) => num(S.box.querySelector('#mpm_' + k).value), name = S.box.querySelector('#mpmn').value.trim(), per = {};
        NUT.forEach(([k]) => { const q = v(k); per[k] = q != null && q >= 0 ? q : null; });
        if (!name || per.kcal == null) return U.toast('이름과 칼로리를 넣어 주세요');
        const t = add({ keep: true }); t.food = { name: name, co: '', db: false, amt: 1, u: '인분', base: 1, ratio: 1, per: per, src: 'manual', est: false };
        S.step = 'review'; S.panel = ''; S.q = ''; S.fail = ''; return draw();
      }
      case 'del': S.items = S.items.filter((y) => y !== x); if (!S.items.length && S.url) S.fail = 'none'; return draw();
      case 'open': x.open = !x.open; return draw();
      case 'cand': {
        const c = x.cands[+d.k], row = c.db && rowByName(c.db);
        if (!row) return openFind(x.id, c.name);
        setFood(x, row, 'photo'); x.picked = +d.k; aiAmt(x); return draw();
      }
      case 'ratio': x.food.ratio = +d.v; return draw();
      case 'share': return share();
      case 'paste': return paste();
      case 'save': if (b.getAttribute('aria-disabled')) return U.toast('고르지 않은 음식을 먼저 골라 주세요'); if (S.items.some((y) => !(y.food.amt > 0))) return U.toast('담긴 양을 확인해 주세요'); return commit(S.items.map((y) => y.food));
      case 'lman': S.mode = 'label'; S.lab = blankLab(); S.step = 'review'; return draw();
      case 'basis': S.lab.basis = d.v; keepName(); return draw();
      case 'lu': S.lab.u = d.v; keepName(); return draw();
      case 'lsave': return saveLabel();
      case 'cam': return openCam();
      case 'camx': case 'again': stopCam(); S.step = 'start'; S.msg = ''; S.code = null; return draw();
      case 'codego': { const c = S.box.querySelector('#mpcode').value.replace(/\D/g, ''); if (!validCode(c)) return U.toast('바코드 숫자를 다시 확인해 주세요'); return lookup(c); }
      case 'peat': S.prod.eat = S.prod.total * +d.v; return draw();
      case 'pfix': { const p = S.prod; S.lab = { per: Object.assign({}, p.per), total: p.total, serv: p.base === 100 ? null : p.base, basis: p.base === 100 ? '100' : 'serv', u: p.u, eat: p.eat, n: 0, name: p.name }; S.mode = 'label'; S.step = 'review'; return draw(); }
      case 'psave': { const p = S.prod; if (!(p.eat > 0)) return U.toast('먹은 양을 넣어 주세요'); return commit([{ name: p.name, co: '', db: false, amt: p.eat, u: p.u, base: p.base, ratio: 1, per: p.per, src: 'barcode', est: false }]); }
    }
  }
  const keepName = () => { const n = S.box.querySelector('#lbn'); if (n) S.lab.name = n.value; };
  function onInput(e) {
    const t = e.target, k = t.dataset.mpn; if (!S) return;
    if (t.id === 'mpq') { S.q = t.value; S.box.querySelector('#mpl').innerHTML = listHtml(); return; }
    if (t.id === 'lbn') { S.lab.name = t.value; return; }
    if (k === 'agree') { S.agree = t.checked; return; }
    if (k === 'lab') { const v = num(t.value), q = t.dataset.k, o = S.step === 'got' ? S.prod : S.lab; if (NUT.some((n) => n[0] === q)) o.per[q] = v != null && v >= 0 ? v : null; else o[q] = v; S.box.querySelector('#lbout').innerHTML = S.step === 'got' ? prodOut() : labelOut(); return; }
    if (k === 'amt' || k === 'ratio') {
      const x = get(t.dataset.i), v = num(t.value), f = x.food;
      if (k === 'amt') f.amt = v > 0 ? Math.min(3000, v) : 0; else { f.ratio = Math.max(0, Math.min(100, v || 0)) / 100; S.box.querySelectorAll('[data-mp="ratio"][data-i="' + x.id + '"]').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.v - f.ratio) < 0.001)); }
      S.box.querySelector('[data-k="' + x.id + '"]').innerHTML = (f.per.kcal == null ? '–' : fmt(f.per.kcal * f.amt * f.ratio / f.base)) + '<small> kcal</small>';
      const nu = S.box.querySelector('#mpnut'); S.nopen = nu && nu.open; S.box.querySelector('#mptot').innerHTML = totalInner();
    }
  }
  function onFile(e) {
    const a = e.target.dataset.mpf, f = e.target.files && e.target.files[0]; if (!a || !f) return; e.target.value = '';
    if (a === 'photo') { S.mode = 'photo'; return runPhoto(f); }
    if (a === 'label') { S.mode = 'label'; return runLabel(f); }
    if (a === 'code') return runCode(f);
  }

  window.CoachMealInputs = window.CoachMealInputs || [];
  if (window.FoodVision) window.CoachMealInputs.push({ id: 'photo', label: '음식 사진', icon: '📷', open: (ctx) => start(ctx, 'photo') });
  window.CoachMealInputs.push({ id: 'label', label: '영양성분표', icon: '🧾', open: (ctx) => start(ctx, 'label') });
  window.CoachMealInputs.push({ id: 'barcode', label: '바코드', icon: '📱', open: (ctx) => start(ctx, 'barcode') });
  window.MealPhoto = { parseMeal: parseMeal, parseLabel: parseLabel, validCode: validCode, fromOFF: fromOFF };
})();
