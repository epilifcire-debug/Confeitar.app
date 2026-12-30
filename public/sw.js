// Guarda só a casca do app. Pedidos, contas e fotos de produtos nunca vão para o cache. A versão entra pelo servidor.
const CACHE = 'avelu-__VERSAO__';
const CASCA = ['/', '/app.css', '/otp.css', '/app.js', '/anima.js', '/regras.js', '/versao.js', '/boot.js', '/logo.js', '/cake.js', '/qr.js', '/manifest.webmanifest', '/icons/simbolo.svg', '/icons/simbolo-claro.svg', '/icons/icon-192.png', '/gif/biscoito.gif', '/gif/biscoito.png',
  '/fontes/marcellus-latin-400-normal.woff2', '/fontes/montserrat-latin-400-normal.woff2', '/fontes/montserrat-latin-500-normal.woff2', '/fontes/montserrat-latin-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('avelu-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.origin === location.origin && !u.search && CASCA.includes(u.pathname)) e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request)));
});
