// عامل الخدمة لـ «__TITLE__» — العمل دون إنترنت
// ذاكرة الواجهة خاصة بهذا التطبيق (__P__-shell-…)، أما البيانات وخطوط الصفحات والصوت فذاكرة مشتركة مع رتّلها العام
// (quran-data-v1 وأخواتها)، فما نزّلته في تطبيق يعمل في الباقي. لا يحذف هذا العامل إلا ذاكرة واجهته القديمة.
const SHELL = '__P__-shell-__V__', DATA = 'quran-data-v1', AUDIO = 'quran-audio-v1', CDN = 'quran-cdn-v1', API = 'quran-api-v1';
const SHELL_FILES = ['./', 'index.html', 'manifest.json', 'app/pre.js', 'app/family.js', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png'];
const CDN_HOSTS = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
const AUDIO_HOSTS = ['audio.qurancdn.com', 'verses.quran.com', 'download.quranicaudio.com', 'everyayah.com', 'mirrors.quranicaudio.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('__P__-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function rangeResponse(req, cached) {
  const range = req.headers.get('range');
  if (!range || cached.type === 'opaque') return cached;
  const buf = await cached.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = m[1] ? +m[1] : 0, end = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1),
    'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg', 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (AUDIO_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => { const hit = await (await caches.open(AUDIO)).match(url.href); return hit ? rangeResponse(req, hit) : fetch(req); })());
    return;
  }
  if (url.hostname === 'api.quran.com') {
    e.respondWith((async () => {
      const c = await caches.open(API);
      try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
      catch (err) { const hit = await c.match(req); if (hit) return hit; throw err; }
    })());
    return;
  }
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(CDN);
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
    return;
  }
  if (url.origin !== location.origin) return;
  // البيانات وخطوط الصفحات (من موقع رتّلها العام): من الذاكرة المشتركة أولاً
  if (/\/Aya_Jason\/|\/woff2\//.test(url.pathname)) {
    e.respondWith((async () => {
      const hit = await caches.match(req); if (hit) return hit;
      const r = await fetch(req); if (r.ok) (await caches.open(DATA)).put(req, r.clone()); return r;
    })());
    return;
  }
  // واجهة التطبيق: الشبكة أولاً لتصل التحديثات، ثم الذاكرة
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    try { const r = await fetch(req); if (r.ok && url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) c.put(req.mode === 'navigate' ? 'index.html' : req, r.clone()); return r; }
    catch (err) { return (await c.match(req)) || (req.mode === 'navigate' ? (await c.match('index.html')) || (await c.match('./')) : Response.error()); }
  })());
});
