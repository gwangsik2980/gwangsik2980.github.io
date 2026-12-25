/* GWANG Player — 데이터 없이도 화면이 열리게 앱 화면을 폰에 담아 둠(2026-12-26 회장).
   늘 인터넷 것이 먼저(고친 화면이 바로 보이게), 안 되거나 4초 넘게 걸리면 담아 둔 것.
   곡(gwp-songs)은 index.html이 직접 넣고 꺼냄. OneDrive·로그인·집 PC 서버로 가는 요청은 여기서 손대지 않음 */
const APP = "gwp-app-1";
const SHELL = ["./", "manifest.webmanifest", "apple-touch-icon.png", "favicon-32.png", "icon-192.png"];
const CSS = ["https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css", "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@112..125,500..900&display=swap"];  // index.html <head>와 같은 주소
const FONTS = ["https://cdn.jsdelivr.net", "https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL).then(() => Promise.all(CSS.map(u => fetch(new Request(u, {mode: "no-cors"})).then(r => c.put(u, r)).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("gwp-app-") && k !== APP).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 인터넷 먼저, 안 되면 담아 둔 것. key: 로그인하고 돌아온 주소(?code=…)도 같은 화면 하나로
async function netFirst(e, key){
  const c = await caches.open(APP);
  const net = fetch(e.request).then(r => { if(r.ok) e.waitUntil(c.put(key, r.clone())); return r; });
  net.catch(() => {});
  const old = await c.match(key);
  if(!old) return net;
  return Promise.race([net, new Promise(res => setTimeout(res, 4000, old))]).catch(() => old);
}
// 글꼴은 바뀌지 않으니 담아 둔 것 먼저
async function cacheFirst(e){
  const c = await caches.open(APP), old = await c.match(e.request);
  if(old) return old;
  const r = await fetch(e.request);
  if(r.ok || r.type === "opaque") e.waitUntil(c.put(e.request, r.clone()));
  return r;
}

self.addEventListener("fetch", e => {
  const q = e.request, u = new URL(q.url);
  if(q.method !== "GET") return;
  if(u.origin === location.origin){
    if(q.mode === "navigate") return e.respondWith(netFirst(e, "./"));
    if(!u.search) return e.respondWith(netFirst(e, q.url));  // 물음표가 붙은 것(인터넷 되는지 묻기)은 그대로 보냄
    return;
  }
  if(FONTS.includes(u.origin)) e.respondWith(cacheFirst(e));
});
