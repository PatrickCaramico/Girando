/* Vem Girar! — guarda o app para abrir sem internet.
   Com internet busca sempre a versão nova; o que está guardado só entra se a rede falhar ou demorar. */
const VERSAO = '2.1.0';
const APP = 'vemgirar-app-' + VERSAO;
const FONTES = 'vemgirar-fontes';
const ANTIGAS = 'vemgirar-versoes'; // versões arquivadas que a pessoa visitou; não some ao atualizar
const ESPERA = 4000;
const ARQUIVOS = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/versoes.js', 'js/viagem.js', 'js/data.js', 'js/cores.js', 'js/core.js', 'js/generos.js', 'js/wheel.js', 'js/fx.js', 'js/viva.js', 'js/app.js',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(APP)
    .then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('vemgirar-app-') && n !== APP).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function redePrimeiro(req, arquivada) {
  const guardado = await caches.open(arquivada ? ANTIGAS : APP);
  const corte = new AbortController();
  const relogio = setTimeout(() => corte.abort(), ESPERA);
  try {
    const r = await fetch(req.url, { cache: 'no-cache', signal: corte.signal });
    if (r.ok && !r.redirected) await guardado.put(req, r.clone());
    // Uma navegação não aceita resposta redirecionada (o Netlify faz isso com index.html): devolve uma cópia limpa.
    return r.redirected ? new Response(r.body, { status: r.status, headers: r.headers }) : r;
  } catch (erro) {
    const achado = await guardado.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' && !arquivada && await guardado.match('index.html'));
    if (achado) return achado;
    throw erro;
  } finally {
    clearTimeout(relogio);
  }
}

async function fonte(req) {
  const guardado = await caches.open(FONTES);
  const achado = await guardado.match(req);
  if (achado) return achado;
  try {
    const r = await fetch(req);
    if (r.ok || r.type === 'opaque') await guardado.put(req, r.clone());
    return r;
  } catch (_) {
    return new Response('', { headers: { 'Content-Type': 'text/css' } }); // segue com as fontes do sistema
  }
}

self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET') return;
  const url = new URL(ev.request.url);
  if (url.origin === location.origin) ev.respondWith(redePrimeiro(ev.request, url.pathname.startsWith(new URL('versoes/', self.registration.scope).pathname)));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) ev.respondWith(fonte(ev.request));
});
