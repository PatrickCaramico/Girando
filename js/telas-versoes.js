/* Vem Girar! — máquina do tempo, aviso de versão nova e o app guardado para abrir sem internet. */
(function () {
  'use strict';
  const { app, core } = globalThis.GA;
  const { $, esc, plural, dataHora, abrir, confirmar, salvar, gravar, trocarEstado, armazem, ganchos, ACOES, JANELAS } = app;
  const { GA } = globalThis;
  const est = () => app.estado;

  let versaoNova = ''; // publicada depois que esta página abriu
  const viagem = globalThis.GAViagem;
  const raizDoSite = viagem.arquivada ? '../../' : '';
  const peloArquivo = location.protocol === 'file:';
  let versoes = globalThis.GA_VERSOES;
  let destino = null;
  let registro = null; // do sw.js

  function abrirVersoes() {
    $('versoes').innerHTML = versoes.map((v) => {
      const atual = v.versao === GA.VERSAO_APP;
      const [a, m, d] = v.data.split('-');
      return `<li class="${atual ? 'atual' : ''}"><div class="tempo-topo"><h3>${esc(viagem.curta(v.versao))}</h3><time datetime="${esc(v.data)}">${d}/${m}/${a}</time>${atual ? '<span class="aqui">Você está aqui</span>' : ''}</div><ul>${v.mudancas.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${atual ? '' : `<button class="btn mini" type="button" data-versao="${esc(v.versao)}" aria-label="Usar esta versão: ${esc(viagem.curta(v.versao))}">Usar esta versão</button>`}</li>`;
    }).join('');
    const c = core.lerCopia(armazem);
    $('bloco-copia').hidden = !c;
    if (c) $('texto-copia').textContent = `Guardada em ${dataHora(c.exportadoEm)}, antes da última troca de versão, com ${plural(c.total, 'item', 'itens')}.`;
    abrir('dlg-versoes');
  }
  $('versoes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-versao]');
    if (!b) return;
    $('dlg-versoes').close();
    prepararViagem(versoes.find((v) => v.versao === b.dataset.versao));
  });

  function prepararViagem(v) {
    destino = v;
    const nome = viagem.curta(v.versao);
    const antiga = v.formato < core.VERSAO;
    const minhas = est().definicoes.filter((d) => !core.ehOriginal(d.id)).length;
    $('viagem-cabeca').textContent = `Ir para a versão ${nome}?`;
    $('viagem-texto').textContent = antiga
      ? `A ${nome} abre com uma cópia separada das roletas Juntos, Só Eu e Jogos${minhas ? ', sem as que você criou, porque ela não as conhece' : ''}. O que você mudar lá fica só lá. Aqui nada muda: ao voltar, está tudo como você deixou.`
      : 'Ela usa as mesmas listas que você tem aqui.';
    const mudou = antiga && core.visitaMudou(armazem);
    $('viagem-escolha').hidden = !mudou;
    if (mudou) $('form-viagem').elements.copia.value = 'manter';
    $('viagem-erro').hidden = true;
    $('viagem-ir').textContent = `Ir para a ${nome}`;
    abrir('dlg-viagem');
  }
  $('form-viagem').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = destino;
    const maisNova = v.versao === versoes[0].versao;
    const url = raizDoSite + (maisNova ? '' : `versoes/${v.versao}/`) + (peloArquivo ? 'index.html' : '') || './';
    const erro = (msg) => { $('viagem-erro').textContent = msg; $('viagem-erro').hidden = false; };
    $('viagem-ir').disabled = true;
    try {
      if (!peloArquivo && !(await fetch(url)).ok) throw new Error('fora');
    } catch (_) {
      return erro(navigator.onLine ? 'Esta versão não está disponível neste endereço.' : 'Sem internet: esta versão ainda não foi aberta neste aparelho. Tente de novo com conexão.');
    } finally { $('viagem-ir').disabled = false; }
    try {
      salvar();
      gravar();
      core.guardarCopia(armazem, est());
      if (v.formato < core.VERSAO) core.prepararVisita(armazem, est(), !$('viagem-escolha').hidden && ev.target.elements.copia.value === 'manter');
    } catch (_) {
      return erro('O navegador está sem espaço para guardar a cópia de segurança, então não fiz a troca. Baixe um backup e apague o que não usa mais.');
    }
    $('dlg-viagem').close();
    const voltando = core.compararVersoes(v.versao, GA.VERSAO_APP) < 0;
    viagem.ir({ url, voltando, texto: `${voltando ? 'Voltando' : 'Atualizando'} para a versão ${viagem.curta(v.versao)}…` });
  });

  async function restaurarCopia() {
    const c = core.lerCopia(armazem);
    $('dlg-versoes').close();
    if (!c || !await confirmar('Restaurar a cópia de segurança?', `Todas as roletas, históricos e configurações voltam a ser como em ${dataHora(c.exportadoEm)}.`, 'Restaurar')) return;
    trocarEstado(c.estado, 'Cópia restaurada');
  }

  /** Vê se publicaram uma versão nova enquanto esta página está aberta. Nunca recarrega sozinho. */
  async function procurarVersaoNova() {
    if (peloArquivo || document.hidden) return;
    try {
      const t = await (await fetch(raizDoSite + 'js/versoes.js', { cache: 'no-store' })).text();
      const lista = JSON.parse(t.slice(t.indexOf('[', t.indexOf('||')), t.lastIndexOf(']') + 1));
      if (core.compararVersoes(lista[0].versao, versoes[0].versao) <= 0) return;
      versoes = lista;
      if (viagem.arquivada) return; // a faixa do topo já oferece voltar
      versaoNova = lista[0].versao;
      $('texto-versao').textContent = `Nova versão ${viagem.curta(versaoNova)} disponível`;
      $('aviso-versao').hidden = app.girando;
    } catch (_) { /* sem internet: tenta depois */ }
  }
  setTimeout(procurarVersaoNova, 4000);
  setInterval(procurarVersaoNova, 3600000);
  document.addEventListener('visibilitychange', procurarVersaoNova);

  // Pelo endereço (http/https): permite instalar e guarda o app para abrir sem internet.
  // Pelo arquivo isso não existe, e o manifesto só geraria erro no console.
  if (location.protocol.startsWith('http') && 'serviceWorker' in navigator && !viagem.arquivada) {
    const m = document.createElement('link');
    m.rel = 'manifest';
    m.href = 'manifest.json';
    document.head.append(m);
    // Depois de tudo pronto, para não disputar a rede com a abertura. Mexendo no código-fonte no próprio computador ele só atrapalharia.
    const noCodigo = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !document.documentElement.dataset.pacote;
    if (!noCodigo) {
      const registrar = () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { registro = r; }, () => { /* sem ele o app só não abre offline */ });
      if (document.readyState === 'complete') registrar(); else addEventListener('load', registrar);
    }
  }
  /** O sw.js abre o app pelo que está guardado: antes de recarregar, espera a versão nova terminar de chegar. */
  async function baixarNova() {
    if (!registro) return;
    await registro.update();
    const novo = registro.installing || registro.waiting;
    if (novo) await new Promise((ok) => { const ver = () => { if (/activated|redundant/.test(novo.state)) ok(); }; novo.addEventListener('statechange', ver); ver(); });
  }

  Object.assign(ACOES, {
    atualizar: () => { salvar(); viagem.ir({ url: raizDoSite || './', antes: Promise.race([baixarNova().catch(() => {}), new Promise((ok) => setTimeout(ok, 15000))]), texto: `Atualizando para a versão ${viagem.curta(versaoNova)}…` }); },
    adiar: () => { versaoNova = ''; $('aviso-versao').hidden = true; },
    'restaurar-copia': restaurarCopia
  });
  JANELAS.versoes = abrirVersoes;
  ganchos.desenhar.push(() => { $('aviso-versao').hidden = !versaoNova || app.girando; });
  $('selo-versao').textContent = viagem.curta(GA.VERSAO_APP);
  $('selo-versao').closest('button').setAttribute('aria-label', `Versões do aplicativo, ${viagem.curta(GA.VERSAO_APP)}`);
})();
