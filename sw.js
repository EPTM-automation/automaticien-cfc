/* Service worker : garde une copie du site dans l'appareil pour qu'il marche sans réseau.
   La page est demandée d'abord au réseau (mises à jour immédiates), sinon prise dans la copie.
   Les polices, KaTeX et les icônes ne changent pas : copie d'abord, réseau ensuite.
   Si un de ces fichiers change un jour, changer le nom de CACHE. */
const CACHE = 'cfc-v1';
const CORE = [
  './', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'assets/katex/katex.min.js',
  'assets/fonts/archivo-latin.woff2', 'assets/fonts/inter-latin.woff2', 'assets/fonts/inter-greek.woff2',
  'assets/fonts/jetbrains-mono-latin.woff2', 'assets/fonts/jetbrains-mono-greek.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(page(e)); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => m || fetch(r).then(res => {
    if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(r, c))); }
    return res;
  })));
});

// Réseau d'abord ; la copie si le réseau échoue ou ne répond pas en 4 s.
function page(e) {
  const key = new URL(e.request.url); key.search = ''; key.hash = '';
  const copy = () => caches.match(key.href).then(m => m || caches.match('./'));
  return new Promise(resolve => {
    let done = false;
    const end = x => { if (!done && x) { done = true; resolve(x); } };
    const t = setTimeout(() => copy().then(end), 4000);
    fetch(e.request).then(res => {
      if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(key.href, c))); }
      clearTimeout(t); end(res);
    }).catch(() => copy().then(m => { clearTimeout(t); end(m || Response.error()); }));
  });
}
