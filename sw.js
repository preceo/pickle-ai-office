/* JK's AI 오피스 — 오프라인 셸 캐시
 * v3.23.8 — 📥 스냅함 v1.3.2 를 함께 캐시(스냅함이 켜자마자 목록·썸네일을 기기에서 바로 그림 · 캐시 버전 v3.23.8)
 * v3.23.7 — ➡️ 가망 상세 창에서 바로 ‘계약진행으로’ 넘기기(고친 이름·보종·메모를 들고 이동 · 캐시 버전 v3.23.7)
 * v3.23.6 — 🔄 새로고침하면 옛 화면이 남지 않습니다(HTML은 no-cache로 GitHub Pages에서 새로 받기 · 캐시 버전 v3.23.6)
 * v3.23.5 — ✅ 오늘 할 일 치우기를 여러 기기의 AI 오피스끼리만 동기화(Apps Script v3.19 · 틱틱·구글 캘린더는 그대로)
 * v3.23.3 — 🕒 메인 왼쪽 아래 날짜·시계·D-day 카드(네모 칩 + 요일 동그라미 · D-day 직접 추가/수정/삭제)
 * v3.23.2 — 지시칸 파일 첨부 진단·파일 읽기 보강(FileReader 실패 시 arrayBuffer) · 서버 버전 자동 확인 · 설정 [🔍 연동·첨부 진단]
 * v3.23.1 — 가망·계약 카드 단계 칩 인라인 목록(칩을 누르면 카드 안에서 그 단계 고객) · '가망전체 →'는 가망고객 탭
 * v3.23.0 — 대시보드 정리(전역 지시칸·3열 정렬·오늘 할 일 치우기·포스트잇 추가·PDF 출력)
 *   v3.22.0 — 전체 디자인·폰트 전면 개편(Pretendard 본문 · 슬레이트/에메랄드 토큰 · 사이드바 정돈).
 *   v3.21.0 — 🏠 메인 대시보드(가망·청구·자동차만기·오늘 할 일·포스트잇)까지 이 서비스워커 하나가 함께 맡습니다.
 *   같은 주소(pickle-ai-office/) 안에서 서비스워커가 둘이면 마지막에 등록된 쪽만 남아
 *   오피스 오프라인 셸이 스냅함 화면으로 바뀌는 문제가 생겨서, 스냅함의 공유받기(share_target)까지
 *   여기로 합쳤습니다. (stash.html · library.html 은 navigator.serviceWorker.register('sw.js') 로 이 파일을 씁니다)
 */
const CACHE = 'jk-office-v3.23.8';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './stash.html',
  './stash-manifest.webmanifest',
  './stash-icon.svg',
  './library.html',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'stash-share').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 📥 스냅함 — 폰 공유 시트로 들어온 사진·PDF·링크를 잠깐 캐시에 넣고 앱이 읽어 갑니다 */
async function readShared(req) {
  const type = (req.headers.get('content-type') || '').toLowerCase();
  const cache = await caches.open('stash-share');
  if (type.indexOf('multipart/form-data') >= 0 || type.indexOf('x-www-form-urlencoded') >= 0) {
    const form = await req.formData();
    const file = form.get('image');           // share_target files[].name = image (사진·PDF)
    const title = form.get('title') || '';
    const text = form.get('text') || '';
    const link = form.get('url') || '';
    if (file && file.size) {
      const name = file.name || ('share_' + Date.now() + (/pdf/i.test(file.type) ? '.pdf' : '.jpg'));
      const res = new Response(file, { headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(name),
      } });
      await cache.put('/__shared__', res);
      return;
    }
    if (text || link) {
      await cache.put('/__shared_text__', new Response(JSON.stringify({ text, url: link, title }),
        { headers: { 'Content-Type': 'application/json' } }));
    }
    return;
  }
  /* text/uri-list · text/plain 원문으로 오는 공유 */
  if (type.indexOf('text/') >= 0) {
    const body = (await req.text()).trim();
    const first = body.split(/\r?\n/).filter((l) => l && l[0] !== '#')[0] || body;
    if (first) {
      const isUrl = /^https?:\/\//i.test(first);
      await cache.put('/__shared_text__', new Response(JSON.stringify(isUrl ? { url: first } : { text: first }),
        { headers: { 'Content-Type': 'application/json' } }));
    }
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* 공유 시트에서 넘어온 POST — 스냅함으로 되돌려 보냅니다 */
  if (req.method === 'POST' && /\/stash\.html$/.test(url.pathname)) {
    e.respondWith((async () => {
      try { await readShared(req); } catch (err) { /* 무시하고 앱으로 보냄 */ }
      return Response.redirect(new URL('./stash.html?shared=1', self.location).href, 303);
    })());
    return;
  }

  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    /* 새로고침 시 GitHub Pages 의 10분 HTTP 캐시를 건너뛰고 최신 HTML 을 받아옵니다.
       no-cache 요청이 거절되는 브라우저에서는 일반 요청으로 한 번 더 시도합니다. */
    const goFresh = () => {
      try {
        return fetch(req, { cache: 'no-cache' }).catch(() => fetch(req));
      } catch (err) {
        return fetch(req);
      }
    };
    e.respondWith(
      goFresh().then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => hit))
  );
});
