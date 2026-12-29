/* 화면 공통 부품 (모든 메뉴에서 함께 씀) */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (d, stroke, fill) => '<svg width="24" height="24" viewBox="0 0 24 24" fill="' + (fill || 'none') + '" stroke="' + (stroke || '#23264A') + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  let toastTimer;
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  const app = () => document.getElementById('app');
  function subHeader(title, backHref) {
    app().innerHTML = '<header class="subbar"><a class="back" href="' + backHref + '" aria-label="뒤로">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#23264A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>' +
      '<h1>' + esc(title) + '</h1></header><main class="screen sub" id="vbody"></main>';
  }
  const body = () => document.getElementById('vbody');
  const empty = (msg) => '<div class="card empty">' + esc(msg) + '</div>';
  // 강도 구간 막대: zones = [[이름, 시작%, 끝%], ...]
  function zoneBar(zones, lo, hi) {
    const col = ['#DCEBFF', '#D9F6EE', '#FFF1C7', '#FFE1DA', '#E5E0FF'];
    const L = Math.max(0, Math.min(100, lo)), H = Math.max(L, Math.min(100, hi));
    return '<div class="zbar" aria-hidden="true">' + zones.map(([n, a, b], i) => '<span style="flex:' + (b - a) + ';background:' + col[i % 5] + '">' + (b - a >= 12 ? esc(n) : '') + '</span>').join('') +
      '<i style="left:' + L + '%;width:' + (H - L) + '%"></i></div>';
  }
  const metLevel = (m) => m < 1.6 ? '좌식 수준' : m < 3 ? '저강도' : m < 6 ? '중강도' : '고강도';
  window.UI = { esc, icon, toast, subHeader, body, empty, zoneBar, metLevel };
})();
