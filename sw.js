// Gerado por tools/build-pwa.py. Não edite à mão.
const VERSAO = 'c030c0467d';
const CACHE = 'banana-rosa-' + VERSAO;
const ARQUIVOS = ["./", "index.html", "css/style.css", "js/config.js", "js/util.js", "js/store.js", "js/calc.js", "js/msgs.js", "js/ui.js", "js/dashboard.js", "js/agenda.js", "js/clientes.js", "js/servicos.js", "js/financeiro.js", "js/whatsapp.js", "js/fidelidade.js", "js/relatorios.js", "js/configuracoes.js", "js/horarios.js", "js/mais.js", "js/main.js", "js/pwa.js", "manifest.webmanifest", "img/logo.webp", "img/icon-192.png", "img/icon-512.png", "img/apple-touch-icon.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('banana-rosa-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const mesma = new URL(e.request.url).origin === location.origin;
  e.respondWith(fetch(e.request, mesma ? { cache: 'no-cache' } : {}).then(r => {          // rede primeiro: sempre a versão mais nova
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(ch => ch.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || (mesma ? caches.match('index.html') : undefined))));   // sem internet: o que está guardado
});
