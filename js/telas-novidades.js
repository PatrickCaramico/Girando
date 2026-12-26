/* Vem Girar! — três telinhas com o que mudou, uma vez, para quem já usava o app. Ficam também em Versões. */
(function () {
  'use strict';
  const { app, core, cores, generos } = globalThis.GA;
  const { $, icone, janela, abrir, trocarHtml, tema, armazem, ACOES, JANELAS } = app;
  const CHAVE = 'giraai:novidades';
  const VERSAO = '2.2.4'; // muda só quando houver telinhas novas para mostrar

  const fatia = (cor, i) => `<path d="M50 50 L${[0, 1].map((k) => { const a = (i + k) * Math.PI / 4; return `${(50 + 46 * Math.cos(a)).toFixed(1)} ${(50 + 46 * Math.sin(a)).toFixed(1)}`; }).join(' A46 46 0 0 1 ')} Z" fill="${cor}"/>`;
  const rodinha = () => {
    const rosa = generos.cor('Romance', tema());
    const outras = ['Drama', 'Terror', 'Comédia', 'Ação'].map((g) => generos.cor(g, tema()));
    return `<svg class="novo-roda" viewBox="0 0 100 100" aria-hidden="true">${[rosa, rosa, rosa, outras[0], rosa, outras[1], outras[2], outras[3]].map(fatia).join('')}<circle cx="50" cy="50" r="11" fill="${cores.destaque('roxo', tema()).destaque}"/></svg>`;
  };
  const TELAS = [
    [rodinha, 'Romance tem um rosa só', 'Todas as fatias de Romance agora são do mesmo rosa. Uma linha mais forte separa as que ficam lado a lado.'],
    [() => icone('viva'), 'Abre muito mais rápido', 'Da segunda vez em diante o app abre pelo que já está no aparelho, mesmo sem internet. Listas grandes também ficaram leves.'],
    [() => icone('historico'), 'Uma cópia por dia, sozinha', 'O app guarda como suas listas estavam nos últimos 7 dias. Errou feio? Em Configurações, toque em Restaurar.']
  ];
  let passo = 0;
  janela('dlg-novidades', 'Novidades', '<div class="novo" id="novo" aria-live="polite"></div>', { pequena: true, rodape: '<button class="btn" type="button" data-fechar id="novo-pular">Pular</button><button class="btn cheio" type="button" data-acao="novidades-proxima" id="novo-proxima"></button>' });
  function desenhar() {
    const [figura, titulo, texto] = TELAS[passo];
    const fim = passo === TELAS.length - 1;
    trocarHtml($('novo'), `<div class="novo-figura">${figura()}</div><h3>${titulo}</h3><p>${texto}</p><p class="novo-passo">${passo + 1} de ${TELAS.length}</p>`);
    $('novo-pular').hidden = fim;
    $('novo-proxima').textContent = fim ? 'Pronto' : 'Próxima';
  }
  ACOES['novidades-proxima'] = () => { if (passo === TELAS.length - 1) return $('dlg-novidades').close(); passo++; desenhar(); };
  const visto = () => { try { armazem.setItem(CHAVE, VERSAO); } catch (_) { /* mostra de novo na próxima */ } };
  JANELAS.novidades = () => { $('dlg-versoes').close(); passo = 0; desenhar(); abrir('dlg-novidades'); $('novo-proxima').focus(); visto(); };

  const linha = document.createElement('div');
  linha.className = 'linha-botoes';
  linha.innerHTML = `<button class="btn mini" type="button" data-abre="novidades">${icone('viva')}Ver as novidades em 3 telas</button>`;
  $('versoes').before(linha);

  // Quem abre pela primeira vez não tem "novidade" nenhuma, e quem chegou por um link quer ver o link.
  if (app.primeiraVisita) visto();
  else if (core.compararVersoes(armazem.getItem(CHAVE) || '0.0.0', VERSAO) < 0 && !globalThis.GAViagem.arquivada && !location.hash) {
    setTimeout(() => { if (!app.girando && !document.querySelector('dialog[open]')) JANELAS.novidades(); }, 1200);
  }
})();
