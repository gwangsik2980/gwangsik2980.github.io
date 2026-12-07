// TIME BANK 오프라인 저장: 화면은 인터넷이 되면 새로 받고(안 되면 저장본), 글꼴은 한 번 받으면 저장본
const V = 'tb-db32c093', PRE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(PRE))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && !k.startsWith('tb-font')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (name, r, res) => { const c = res.clone(); caches.open(name).then(ca => ca.put(r, c)); return res; };
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    e.respondWith(fetch(r).then(res => res.ok ? put(V, r, res) : res).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./'))));
  } else if (/^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => put('tb-font', r, res))));
  }
});
