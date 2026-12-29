/* 서비스 워커 (글자 인식 프로그램 lib/ 폴더는 처음 쓸 때만 내려받아 저장합니다): 앱 파일을 기기에 저장해 두어 인터넷이 없어도 열리게 합니다.
   - 인터넷이 되면 항상 최신 파일을 받아 쓰고, 안 되면 저장본을 씁니다.
   - 앱을 고칠 때 아래 VERSION 숫자도 함께 올려 주세요 (예: v0.1.1). */
const VERSION = 'v0.6.0';
const CACHE = 'esa-' + VERSION;
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './css/ai-coach.css',
  './css/classroom.css',
  './css/cloud.css',
  './fonts/Jua.woff2',
  './icons/classroom.webp',
  './js/config.js',
  './js/avatar.js',
  './js/ui.js',
  './js/data/exercises.js',
  './js/progress.js',
  './js/calc.js',
  './js/body-criteria.js',
  './js/body.js',
  './js/coach-data.js',
  './js/data/coach-foods.js',
  './js/coach.js',
  './js/coach-export.js',
  './js/coach-view.js',
  './js/food-vision.js',
  './js/meal-photo.js',
  './js/ai-coach-settings.js',
  './js/ai-coach-data.js',
  './js/ai-coach.js',
  './js/cloud-config.js',
  './js/cloud.js',
  './js/cloud-view.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/schools/gdu.png',
  './icons/schools/ku.png',
  './icons/schools/nsu.png',
  './icons/schools/hsu.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('esa-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 음식 사진 인식 모델(약 100 MB)은 js/food-vision.js가 따로 한 번만 저장하므로 여기서는 건드리지 않음
  if (url.pathname.includes('/lib/foodvision/model-')) return;

  // 글꼴(Google Fonts): 한 번 받으면 저장해 두고 사용
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open('fonts-esa').then((c) =>
        c.match(req).then((hit) => hit || fetch(req).then((res) => { c.put(req, res.clone()); return res; }))
      )
    );
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 앱 파일: 인터넷 먼저(받으면 저장본도 갱신), 안 되면 저장본
  // cache:'no-cache' = 브라우저의 임시 저장(최대 10분)을 건너뛰고 서버에 새 파일이 있는지 매번 확인
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
