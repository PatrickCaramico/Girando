/* Vem Girar! — guarda o app no aparelho: abre na hora e sem internet.
   Os arquivos da versão atual saem sempre do que está guardado. Quando publicam outra versão, o navegador percebe que este
   arquivo mudou, baixa a nova inteira em segundo plano e ela vale a partir da próxima abertura (ou do botão "Atualizar agora"). */
const VERSAO = '2.2.4';
const CONTEUDO = ''; // ferramentas/publicar.mjs põe aqui a marca do pacote: publicar de novo a mesma versão também atualiza
const APP = 'vemgirar-app-' + VERSAO + (CONTEUDO && '-' + CONTEUDO);
const FONTES = 'vemgirar-fontes';
const ANTIGAS = 'vemgirar-versoes'; // versões arquivadas que a pessoa visitou; não some ao atualizar
const ESPERA = 4000;
const ARQUIVOS = [
  './', 'manifest.json', 'css/style.css',
  'js/versoes.js', 'js/viagem.js', 'js/data.js', 'js/cores.js', 'js/core.js', 'js/generos.js', 'js/catalogo.js', 'js/ideias.js', 'js/decisao.js', 'js/tabuleiro.js', 'js/listas.js', 'js/qr.js', 'js/partilha.js', 'js/config.js', 'js/sinc.js',
  'js/copias.js', 'js/wheel.js', 'js/fx.js', 'js/viva.js', 'js/app.js', 'js/telas-item.js', 'js/telas-roleta.js', 'js/telas-numeros.js', 'js/telas-versoes.js', 'js/telas-ajustes.js', 'js/telas-copias.js', 'js/telas-listas.js', 'js/telas-ideias.js', 'js/telas-tabuleiro.js', 'js/telas-partilha.js', 'js/telas-sinc.js', 'js/telas-novidades.js',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'
];

/** Uma navegação não aceita resposta redirecionada (o Netlify faz isso com index.html): devolve uma cópia limpa. */
const limpa = (r) => (r.redirected ? new Response(r.body, { status: r.status, headers: r.headers }) : r);

async function guardarTudo() {
  const guardado = await caches.open(APP);
  try {
    await Promise.all(ARQUIVOS.map(async (a) => {
      // O nome dos arquivos de pacote/ muda com o conteúdo: o que a página acabou de baixar serve.
      const r = await fetch(new Request(a, { cache: a.startsWith('pacote/') ? 'default' : 'reload' }));
      if (!r.ok) throw new Error(a);
      // No meio de uma publicação a página ainda pode ser a anterior: melhor tentar de novo depois do que misturar versões.
      if (a === './') {
        const html = await r.clone().text();
        if (!html.includes(`data-versao="${VERSAO}"`) || !html.includes(CONTEUDO)) throw new Error('página de outra versão');
      }
      await guardado.put(a, limpa(r));
    }));
  } catch (erro) {
    await caches.delete(APP);
    throw erro;
  }
}
self.addEventListener('install', (ev) => ev.waitUntil(guardarTudo().then(() => self.skipWaiting())));

/** A versão logo antes desta fica: uma página dela, ainda abrindo, encontra os arquivos que faltam. */
const doApp = async () => (await caches.keys()).filter((n) => n.startsWith('vemgirar-app-') && n !== APP);
self.addEventListener('activate', (ev) => {
  ev.waitUntil(doApp()
    .then((nomes) => Promise.all(nomes.slice(0, -1).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function buscar(req, guardado) {
  const corte = new AbortController();
  const relogio = setTimeout(() => corte.abort(), ESPERA);
  try {
    const r = limpa(await fetch(req.url, { cache: 'no-cache', signal: corte.signal }));
    if (r.ok && guardado) await guardado.put(req, r.clone());
    return r;
  } finally { clearTimeout(relogio); }
}

/** `caminho`: a partir da raiz do app, vazio para a página. */
async function responder(ev, caminho) {
  const req = ev.request;
  const antiga = caminho.startsWith('versoes/');
  const guardado = await caches.open(antiga ? ANTIGAS : APP);
  // O app pergunta se há versão nova com `no-store`: só isso precisa vir da rede primeiro.
  if (req.cache === 'no-store') {
    try { return await buscar(req); } catch (erro) {
      const r = await guardado.match(req, { ignoreSearch: true });
      if (r) return r;
      throw erro;
    }
  }
  const chave = caminho === '' || caminho === 'index.html' ? './' : req;
  let achado = await guardado.match(chave, { ignoreSearch: true });
  if (achado) {
    // Podem mudar sem mudar a versão: a pessoa edita o config.js, e uma versão antiga pode ser guardada de novo.
    if (antiga || caminho === 'js/config.js') ev.waitUntil(buscar(req, guardado).catch(() => {}));
    return achado;
  }
  if (!antiga) for (const n of (await doApp()).reverse()) if ((achado = await (await caches.open(n)).match(req, { ignoreSearch: true }))) return achado;
  try { return await buscar(req, antiga && guardado); } catch (erro) {
    achado = req.mode === 'navigate' && !antiga && await guardado.match('./');
    if (achado) return achado;
    throw erro;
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
  const raiz = self.registration.scope;
  if (ev.request.method === 'POST' && ev.request.url === new URL('compartilhar', raiz).href) return ev.respondWith(receber(ev.request));
  if (ev.request.method !== 'GET') return;
  const url = new URL(ev.request.url);
  if (url.href.startsWith(raiz)) ev.respondWith(responder(ev, url.pathname.slice(new URL(raiz).pathname.length)));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) ev.respondWith(fonte(ev.request));
});
