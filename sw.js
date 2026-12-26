/* Vem Girar! — guarda o app para abrir sem internet.
   Com internet busca sempre a versão nova; o que está guardado só entra se a rede falhar ou demorar. */
const VERSAO = '2.2.3';
const APP = 'vemgirar-app-' + VERSAO;
const FONTES = 'vemgirar-fontes';
const ANTIGAS = 'vemgirar-versoes'; // versões arquivadas que a pessoa visitou; não some ao atualizar
const ESPERA = 4000;
const ARQUIVOS = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/versoes.js', 'js/viagem.js', 'js/data.js', 'js/cores.js', 'js/core.js', 'js/generos.js', 'js/catalogo.js', 'js/ideias.js', 'js/decisao.js', 'js/tabuleiro.js', 'js/listas.js', 'js/qr.js', 'js/partilha.js', 'js/config.js', 'js/sinc.js',
  'js/wheel.js', 'js/fx.js', 'js/viva.js', 'js/app.js', 'js/telas-item.js', 'js/telas-roleta.js', 'js/telas-numeros.js', 'js/telas-versoes.js', 'js/telas-ajustes.js', 'js/telas-listas.js', 'js/telas-ideias.js', 'js/telas-tabuleiro.js', 'js/telas-partilha.js', 'js/telas-sinc.js',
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

const semRede = new Set(); // páginas abertas do que estava guardado: o resto delas vem de lá também, para não misturar versões

async function redePrimeiro(req, arquivada, pagina, aberta) {
  const guardado = await caches.open(arquivada ? ANTIGAS : APP);
  if (semRede.has(pagina) && !/versoes\.js$/.test(req.url)) {
    const achado = await guardado.match(req, { ignoreSearch: true });
    if (achado) return achado;
  }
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
    if (achado && aberta) semRede.add(aberta);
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

/** O que outro aplicativo compartilhou fica guardado aqui, sem ir à rede, até o app levar para a caixa de entrada. */
async function receber(req) {
  try {
    const f = await req.formData();
    const partes = [];
    for (const k of ['titulo', 'texto', 'endereco']) {
      const t = String(f.get(k) || '').replace(/\s+/g, ' ').trim();
      if (t && !partes.some((p) => p.includes(t))) partes.push(t);
    }
    if (partes.length) await (await caches.open('vemgirar-entrada')).put(`./entrada-${Date.now()}`, new Response(partes.join(' ').slice(0, 2000)));
  } catch (_) { /* nada aproveitável: só abre o app */ }
  return Response.redirect(new URL('./#entrada', self.registration.scope).href, 303);
}

self.addEventListener('fetch', (ev) => {
  if (ev.request.method === 'POST' && ev.request.url === new URL('compartilhar', self.registration.scope).href) return ev.respondWith(receber(ev.request));
  if (ev.request.method !== 'GET') return;
  const url = new URL(ev.request.url);
  if (url.origin === location.origin) ev.respondWith(redePrimeiro(ev.request, url.pathname.startsWith(new URL('versoes/', self.registration.scope).pathname), ev.clientId, ev.resultingClientId));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) ev.respondWith(fonte(ev.request));
});
