/* Vem Girar! — configurações, instalar como aplicativo, backup e lista em texto. */
(function () {
  'use strict';
  const { app, core, fx } = globalThis.GA;
  const { $, esc, icone, plural, dataHora, diaLocal, toast, abrir, confirmar, baixar, trocarHtml, mudou, trocarEstado, rol, info, ehMesa, plataformas, incluirPlataforma, alternar, ACOES, JANELAS } = app;
  const est = () => app.estado;

  const { GA } = globalThis;

  /* ----- Instalar como aplicativo ----- */
  let convite = null; // evento do navegador que permite abrir o pedido de instalação
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); convite = ev; desenharInstalar(); });
  window.addEventListener('appinstalled', () => { convite = null; desenharInstalar(); });
  function desenharInstalar() {
    const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('btn-instalar').hidden = !convite;
    $('texto-instalar').textContent = instalado ? 'Já está instalado e funciona sem internet.'
      : !location.protocol.startsWith('http') ? 'Disponível quando o app é aberto por um endereço na internet, não pelo arquivo.'
        : convite ? 'Fica com ícone próprio e funciona sem internet.'
          : apple ? 'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.'
            : 'Procure Instalar ou Adicionar à tela inicial no menu do navegador.';
  }
  async function instalar() {
    if (!convite) return;
    const c = convite;
    convite = null; // cada convite só pode ser usado uma vez
    c.prompt();
    await c.userChoice;
    desenharInstalar();
  }

  /* ----- Configurações ----- */
  function abrirAjustes() {
    desenharInstalar();
    $('versao-app').textContent = `Vem Girar! ${GA.VERSAO_APP}`;
    const r = rol();
    $('ajustes-roleta').textContent = `Roleta ${info().nome}`;
    document.querySelector(`[name="duracaoGiro"][value="${r.config.duracao}"]`).checked = true;
    $('cfg-repetir').value = r.config.naoRepetir;
    $('cfg-pesos').checked = r.config.usarPesos;
    $('cfg-inteligente').checked = r.config.pesoInteligente === true;
    $('linha-estreia').hidden = !ehMesa();
    $('cfg-estreia').checked = r.config.pesoEstreia === true;
    $('bloco-cfg-plataformas').hidden = ehMesa();
    const dois = est().config.dois || { ligado: false, nomes: ['Eu', 'Lara'], vetos: 1 };
    $('cfg-dois').checked = dois.ligado;
    $('cfg-dois-campos').hidden = !dois.ligado;
    dois.nomes.forEach((n, i) => { $('cfg-nome-' + i).value = n; });
    $('cfg-vetos').value = dois.vetos;
    $('ajuda-tenho').hidden = info().tipo === 'livre';
    $('cfg-som').checked = est().config.som;
    $('cfg-volume').value = Math.round(est().config.volume * 100);
    $('cfg-confete').checked = est().config.confete;
    $('cfg-cores').checked = est().config.coresGenero;
    $('cfg-viva').checked = est().config.viva;
    for (const n of ['tema', 'densidade']) document.querySelector(`[name="${n}"][value="${est().config[n]}"]`).checked = true;
    desenharPlataformas();
    abrir('dlg-ajustes');
  }
  function desenharPlataformas() {
    $('plataformas-cabeca').textContent = { filmes: 'Plataformas de filmes e séries', jogos: 'Plataformas de jogos', livre: 'Locais das roletas livres' }[info().tipo];
    $('cfg-plataformas').innerHTML = plataformas().map((p, i) =>
      `<span class="chip">${info().tipo === 'livre' ? '' : `<button class="icone tenho" type="button" data-tenho="${esc(p)}" data-chave="tenho:${esc(p)}" aria-pressed="${(est().config.tenho || []).includes(p)}" aria-label="Temos ${esc(p)}" title="Temos esta">${icone('estrela')}</button>`}${esc(p)}<button class="icone" type="button" data-tirar="${i}" aria-label="Tirar ${esc(p)} das sugestões">${icone('fechar')}</button></span>`).join('');
  }
  $('dlg-ajustes').addEventListener('change', (ev) => {
    const a = ev.target;
    const c = rol().config;
    if (a.name === 'duracaoGiro') c.duracao = a.value;
    else if (a.name === 'tema' || a.name === 'densidade') est().config[a.name] = a.value;
    else if (a.id === 'cfg-repetir') { c.naoRepetir = Math.min(50, Math.max(0, Math.round(Number(a.value)) || 0)); a.value = c.naoRepetir; }
    else if (a.id === 'cfg-pesos') c.usarPesos = a.checked;
    else if (a.id === 'cfg-inteligente') c.pesoInteligente = a.checked;
    else if (a.id === 'cfg-estreia') c.pesoEstreia = a.checked;
    else if (/^cfg-(dois|nome-\d|vetos)$/.test(a.id)) {
      est().config.dois = { ligado: $('cfg-dois').checked, nomes: [$('cfg-nome-0').value, $('cfg-nome-1').value], vetos: Number($('cfg-vetos').value) };
      est().config.dois = core.limparEstado({ config: { dois: est().config.dois } }).config.dois;
      mudou();
      return abrirAjustes();
    }
    else if (a.id === 'cfg-som') est().config.som = a.checked;
    else if (a.id === 'cfg-volume') { est().config.volume = Number(a.value) / 100; fx.acordar(); fx.clique(est().config.volume); }
    else if (a.id === 'cfg-confete') est().config.confete = a.checked;
    else if (a.id === 'cfg-viva') est().config.viva = a.checked;
    else if (a.id === 'cfg-cores') est().config.coresGenero = a.checked;
    else return;
    mudou();
  });
  $('form-plataforma').addEventListener('submit', (ev) => {
    ev.preventDefault();
    incluirPlataforma($('cfg-nova-plataforma').value);
    $('cfg-nova-plataforma').value = '';
    mudou();
    desenharPlataformas();
  });
  $('cfg-plataformas').addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-tenho]');
    if (t) {
      est().config.tenho = alternar(est().config.tenho || [], t.dataset.tenho);
      mudou();
      desenharPlataformas();
      return [...$('cfg-plataformas').querySelectorAll('[data-tenho]')].find((x) => x.dataset.tenho === t.dataset.tenho).focus();
    }
    const b = ev.target.closest('[data-tirar]');
    if (!b) return;
    plataformas().splice(Number(b.dataset.tirar), 1); // itens que já usam o nome não mudam
    mudou();
    desenharPlataformas();
    $('cfg-nova-plataforma').focus();
  });

  /* ----- Backup ----- */
  function abrirBackup() {
    $('texto-cabeca').textContent = `Lista ${info().nome} em texto`;
    $('btn-copiar').textContent = 'Copiar';
    $('linha-texto-plataforma').hidden = ehMesa();
    abrir('dlg-backup');
  }
  function listaEmTexto() {
    const comPlataforma = $('texto-plataforma').checked;
    return rol().itens.filter((i) => !i.feitoEm)
      .map((i) => i.titulo + (comPlataforma && i.plataforma ? ` (${i.plataforma})` : '')).join('\r\n');
  }
  async function copiarTexto() {
    const t = listaEmTexto();
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (_) {
      // Fora de https (arquivo local em alguns navegadores): cópia pelo método antigo.
      const a = document.createElement('textarea');
      a.value = t;
      $('dlg-backup').append(a);
      a.select();
      ok = document.execCommand('copy');
      a.remove();
    }
    $('btn-copiar').textContent = ok ? 'Copiado' : 'Não deu para copiar';
  }
  $('arquivo').addEventListener('change', async (ev) => {
    const arq = ev.target.files[0];
    ev.target.value = '';
    if (!arq) return;
    let b;
    try { b = core.lerBackup(await arq.text()); } catch (_) { b = { ok: false, erro: 'Não consegui ler este arquivo.' }; }
    $('dlg-backup').close();
    if (!b.ok) return toast(b.erro + ' Nada foi alterado.');
    const quando = b.exportadoEm ? ` de ${dataHora(b.exportadoEm)}` : '';
    const ruins = b.ignorados > 0 ? ` ${plural(b.ignorados, 'item inválido será ignorado', 'itens inválidos serão ignorados')}.` : '';
    const perdidas = est().definicoes.filter((d) => !core.ehOriginal(d.id) && !b.estado.definicoes.some((x) => x.id === d.id)).map((d) => d.nome);
    const sumiriam = perdidas.length ? ` Atenção: ${perdidas.length === 1 ? 'esta roleta sua não está no backup e vai sumir' : 'estas roletas suas não estão no backup e vão sumir'}: ${perdidas.join(', ')}.` : '';
    if (!await confirmar('Substituir todos os dados?', `O backup${quando} tem ${plural(b.total, 'item', 'itens')}. Ele troca todas as roletas, os históricos e as configurações deste aparelho.${sumiriam}${ruins}`, 'Substituir')) return;
    trocarEstado(b.estado, 'Backup restaurado');
  });

  Object.assign(ACOES, {
    instalar,
    'exportar-json': () => baixar(`vem-girar-backup-${diaLocal(new Date().toISOString())}.json`, JSON.stringify(core.criarBackup(estado), null, 2), 'application/json'),
    'exportar-texto': () => baixar(`vem-girar-${core.normalizar(info().nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lista'}.txt`, '\uFEFF' + listaEmTexto(), 'text/plain;charset=utf-8'),
    'copiar-texto': copiarTexto,
    importar: () => $('arquivo').click()
  });
  Object.assign(JANELAS, { ajustes: abrirAjustes, backup: abrirBackup });
})();
