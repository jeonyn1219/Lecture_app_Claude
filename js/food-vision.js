/* =========================================================
   음식 사진 인식 부품 (기기 안에서 실행, 인터넷으로 사진을 보내지 않음)
   - 모델: Google SigLIP 2 B/32 256 (Apache 2.0)의 사진 이해 부분을 8비트로 줄인 것
   - 음식 분류: 음식 이름 설명문 + Open Images V7(이름표 CC BY 4.0, 사진 CC BY 2.0) 가운데 이름표를 믿을 수 있는 58종 사진으로 다듬은 분류표
   - 다른 모델로 바꾸려면 lib/foodvision/ 의 파일과 이 파일만 바꾸면 됩니다.
     바깥에서 쓰는 이름: mb, cached(), load(진행), detect(캔버스, 진행), at(캔버스, 위치)
     결과 형식: [{ at:[x,y](0~1), sure:확실한지, cands:[{ name, db(식약처 음식 이름 또는 null), p }] }]
   ========================================================= */
(function () {
  const base = new URL('./', document.baseURI).href, DIR = base + 'lib/foodvision/';
  const CACHE = 'foodvision-' + 'b4de2934', FLAG = 'esa.foodvision';
  let M = null, loading = null;
  const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('load')); }; document.head.appendChild(s); });
  // 한 번 받은 모델 조각은 기기에 저장해 두고 다시 받지 않음
  async function part(url, onBytes) {
    let c = null; try { c = await caches.open(CACHE); const h = await c.match(url); if (h) { const b = new Uint8Array(await h.arrayBuffer()); onBytes(b.length); return b; } } catch (e) { /* 저장소를 못 쓰면 그냥 받음 */ }
    const r = await fetch(url); if (!r.ok) throw new Error('model ' + r.status);
    const rd = r.body.getReader(), ch = []; let n = 0;
    for (;;) { const x = await rd.read(); if (x.done) break; ch.push(x.value); n += x.value.length; onBytes(x.value.length); }
    const b = new Uint8Array(n); let o = 0; ch.forEach((x) => { b.set(x, o); o += x.length; });
    try { if (c) await c.put(url, new Response(b)); } catch (e) { /* 저장 공간이 부족하면 다음에 다시 받음 */ }
    return b;
  }
  function load(progress) {
    if (M) return Promise.resolve(M);
    const say = progress || (() => {});
    loading = loading || (async () => {
      const info = await (await fetch(DIR + 'info.json')).json();
      let got = 0; const bump = (n) => { got += n; say('인식 프로그램을 준비하는 중이에요…', Math.min(92, got / info.bytes * 92)); };
      if (!window.ort) await loadScript(base + 'lib/ort/ort.wasm.min.js');
      ort.env.wasm.wasmPaths = base + 'lib/ort/'; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
      let model = new Uint8Array(info.bytes), o = 0;
      for (const f of info.parts) { const b = await part(DIR + f + '?v=' + info.version, bump); model.set(b, o); o += b.length; }
      if (o !== info.bytes) throw new Error('size');
      const W = new Float32Array(await (await fetch(DIR + 'head.bin?v=' + info.version)).arrayBuffer());
      say('인식 프로그램을 준비하는 중이에요…', 95);
      const s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] }); model = null;
      M = { info: info, W: W, s: s, n: info.labels.length, d: info.dim };
      try { localStorage.setItem(FLAG, info.version); caches.keys().then((k) => k.filter((x) => x.startsWith('foodvision-') && x !== CACHE).forEach((x) => caches.delete(x))); } catch (e) { /* 무시 */ }
      return M;
    })().catch((e) => { loading = null; throw e; });
    return loading;
  }
  // 사진의 한 부분(정사각형으로 맞춤)을 읽어 음식별 확률을 구함
  async function scores(cv, x, y, w, h) {
    const N = M.info.size, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(cv, x, y, w, h, 0, 0, N, N);
    const p = g.getImageData(0, 0, N, N).data, a = new Float32Array(3 * N * N), q = N * N;
    for (let i = 0; i < q; i++) { a[i] = p[i * 4] / 127.5 - 1; a[q + i] = p[i * 4 + 1] / 127.5 - 1; a[2 * q + i] = p[i * 4 + 2] / 127.5 - 1; }
    const t = new ort.Tensor('float32', a, [1, 3, N, N]), out = await M.s.run({ x: t }), e = out.e.data, z = new Float32Array(M.n); let mx = -1e9;
    for (let k = 0; k < M.n; k++) { let v = M.W[M.n * M.d + k]; const r = k * M.d; for (let j = 0; j < M.d; j++) v += M.W[r + j] * e[j]; z[k] = v; if (v > mx) mx = v; }
    let sm = 0; for (let k = 0; k < M.n; k++) { z[k] = Math.exp(z[k] - mx); sm += z[k]; } for (let k = 0; k < M.n; k++) z[k] /= sm;
    return z;
  }
  const top = (z, n) => Array.from(z.keys()).sort((a, b) => z[b] - z[a]).slice(0, n);
  const isFood = (k) => k < M.info.foods; // 뒤쪽 이름은 '음식 아님'(접시, 사람, 풍경 등)
  function result(z, at) {
    const o = top(z, 12); if (!isFood(o[0])) return null;
    const f = o.filter(isFood); if (z[f[0]] < M.info.maybe) return null;
    return { at: at, p: z[f[0]], k: f[0], sure: z[f[0]] >= M.info.sure, cands: f.slice(0, 5).map((k) => ({ name: M.info.labels[k][0], db: M.info.labels[k][1], p: z[k] })) };
  }
  // 전체와 여러 구역을 차례로 살펴 음식들을 찾음
  async function detect(cv, prog) {
    const W = cv.width, H = cv.height, boxes = [[0, 0, W, H, 1]], m = Math.min(W, H);
    [[0.62, 0.65], [0.42, 0.75]].forEach(([r, g]) => { const s = m * r, nx = Math.max(2, Math.round((W - s) / (s * g)) + 1), ny = Math.max(2, Math.round((H - s) / (s * g)) + 1); for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) boxes.push([(W - s) * j / (nx - 1), (H - s) * i / (ny - 1), s, s, r]); });
    const L = [];
    for (let i = 0; i < boxes.length; i++) { const b = boxes[i], z = await scores(cv, b[0], b[1], b[2], b[3]), r = result(z, [(b[0] + b[2] / 2) / W, (b[1] + b[3] / 2) / H]); if (r) { r.b = b; L.push(r); } prog((i + 1) / boxes.length * 100); await new Promise((q) => setTimeout(q, 0)); }
    return merge(L);
  }
  // 여러 구역의 결과를 음식별로 하나씩 정리. 작은 구역은 '확실할 때'만 받아들임
  function merge(L) {
    const whole = L.find((x) => x.b[4] === 1), vote = {}, keep = [];
    L.forEach((x) => { if (x.b[4] < 1 && x.p >= M.info.crop) { const v = vote[x.k] = vote[x.k] || { n: 0, best: x, w: 0, x: 0, y: 0 }; v.n++; v.w += x.p; v.x += x.at[0] * x.p; v.y += x.at[1] * x.p; if (x.p > v.best.p) v.best = x; } });
    // 전체 사진이 한 음식으로 확실하면 구역 결과는 더 엄격하게, 아니면(여러 음식 상차림) 너그럽게 받아들임
    const single = whole && whole.sure;
    const v = Object.values(vote).filter((q) => !single || q.best.k === whole.k || (q.n >= 2 && q.best.p >= M.info.solo) || q.best.p >= 0.85).sort((a, b) => (b.best.p + b.n * 0.05) - (a.best.p + a.n * 0.05));
    if (whole && whole.sure && !v.some((q) => q.best.k === whole.k)) keep.push(whole);
    v.forEach((q) => {
      const at = [q.x / q.w, q.y / q.w], near = (r) => { const d = Math.hypot(at[0] - r.at[0], at[1] - r.at[1]); return d < 0.17 || (d < 0.3 && r.cands.some((c) => c.name === M.info.labels[q.best.k][0])); };
      if (keep.length < 7 && !keep.some(near)) keep.push(Object.assign({}, q.best, { at: at, sure: q.best.p >= M.info.solo || (q.n >= 2 && q.best.p >= M.info.sure) }));
    });
    // 전체 사진의 답이 확실하지 않아도, 구역에서 찾은 것과 다르면 '확인이 필요한 음식'으로 남김
    if (whole && !whole.sure && !keep.some((r) => whole.cands.some((c) => c.name === r.cands[0].name))) keep.unshift(whole);
    return keep;
  }
  async function at(cv, p) {
    const W = cv.width, H = cv.height, m = Math.min(W, H); let best = null;
    for (const r of [0.35, 0.55]) { const s = m * r, x = Math.max(0, Math.min(W - s, p[0] * W - s / 2)), y = Math.max(0, Math.min(H - s, p[1] * H - s / 2)), q = result(await scores(cv, x, y, s, s), p); if (q && (!best || q.p > best.p)) best = q; }
    return best;
  }
  window.FoodVision = { mb: 120, cached: () => { try { return localStorage.getItem(FLAG) === 'b4de2934'; } catch (e) { return false; } }, load: load, detect: detect, at: at };
})();
