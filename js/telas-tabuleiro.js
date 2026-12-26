/* Vem Girar! — telas dos jogos de tabuleiro: campos do jogo, registrar partida, quem começa e os números da mesa. */
(function () {
  'use strict';
  const { app, core, tabuleiro, fx, viva } = globalThis.GA;
  const { $, esc, icone, plural, toast, mudou, janela, abrir, trocarHtml, ACOES, JANELAS, ganchos, info, rol, fItem } = app;
  const est = () => app.estado;
  const num = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  /* ================= Campos no formulário do item ================= */
  const radios = (nome, ops) => Object.entries(ops).map(([k, n]) => `<label><input type="radio" name="${nome}" value="${k}"><span>${n}</span></label>`).join('');
  $('item-complexidade').innerHTML = radios('complexidade', { '': 'Não sei', ...core.COMPLEXIDADES });
  $('item-situacao').innerHTML = radios('situacao', { '': 'Tenho em casa', ...core.SITUACOES });
  { // "Solo" e "mínimo 1" são a mesma informação
    const c = fItem.elements;
    c.solo.addEventListener('change', () => { c.jogMin.value = c.solo.checked ? 1 : 2; });
    c.jogMin.addEventListener('input', () => { c.solo.checked = c.jogMin.value === '1'; });
  }

  /* ================= Quem está na mesa ================= */
  // Vale para as duas janelas: quem foi marcado em uma já aparece marcado na outra. Só o que entra numa partida fica guardado.
  let naMesa = null;
  let novos = [];
  function mesaAtual() {
    const { nomes, ultimos } = tabuleiro.pessoas(est(), [...novos, app.meuNome ? app.meuNome() : '']);
    if (!naMesa) naMesa = ultimos.slice();
    return nomes;
  }
  const mesmo = (a, b) => core.normalizar(a) === core.normalizar(b);
  const htmlPessoas = (id) => `<fieldset class="campo"><legend>Quem está na mesa</legend><div class="chips" id="${id}-nomes"></div>
    <div class="rapido"><input type="text" id="${id}-novo" maxlength="30" placeholder="Outro nome" aria-label="Acrescentar uma pessoa"><button class="btn" type="button" id="${id}-por">Pôr</button></div></fieldset>`;
  function ligarPessoas(id, aoMudar) {
    const desenhar = () => {
      const nomes = mesaAtual();
      trocarHtml($(id + '-nomes'), nomes.map((n) => `<button class="chip" type="button" data-nome="${esc(n)}" data-chave="p:${esc(n)}" aria-pressed="${naMesa.some((x) => mesmo(x, n))}">${esc(n)}</button>`).join('') || '<p>Escreva os nomes uma vez; depois é só tocar.</p>');
      aoMudar();
    };
    $(id + '-nomes').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-nome]');
      if (!b) return;
      const n = b.dataset.nome;
      if (naMesa.some((x) => mesmo(x, n))) naMesa = naMesa.filter((x) => !mesmo(x, n));
      else if (naMesa.length >= 12) return toast('Cabem até 12 pessoas na mesa');
      else naMesa.push(n);
      desenhar();
    });
    const por = () => {
      const campo = $(id + '-novo');
      const nome = core.texto(campo.value.replace(/[,;]/g, ' '), 30);
      campo.value = '';
      campo.focus();
      if (!nome) return;
      const ja = mesaAtual().find((x) => mesmo(x, nome));
      if (!ja) novos.push(nome);
      if (!naMesa.some((x) => mesmo(x, nome)) && naMesa.length < 12) naMesa.push(ja || nome);
      desenhar();
    };
    $(id + '-por').addEventListener('click', por);
    $(id + '-novo').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); por(); } });
    return { desenhar, por, pendente: () => $(id + '-novo').value.trim() };
  }

  /* ================= Registrar partida ================= */
  janela('dlg-partida', 'Registrar partida', `<label class="campo"><span>Quando</span><input name="data" type="date" required></label>${htmlPessoas('partida')}
    <fieldset class="campo" id="partida-venceu"><legend>Quem venceu (opcional)</legend><div class="chips" id="partida-vencedores"></div></fieldset>
    <fieldset class="campo"><legend>Foi divertido? (opcional)</legend><div class="estrelas" id="partida-nota" role="group" aria-label="Nota de diversão"></div></fieldset>
    <section class="bloco" id="partida-antes"></section>`, { pequena: true, form: 'form-partida', rodape: '<button class="btn" type="button" data-fechar>Cancelar</button><button class="btn cheio" type="submit">Salvar partida</button>' });
  let atual = null; // { id, giro, aba, venceu, fim, nota }
  const pessoasDaPartida = ligarPessoas('partida', desenharVencedores);
  function desenharVencedores() {
    if (!atual) return;
    atual.venceu = atual.venceu.filter((n) => naMesa.some((x) => mesmo(x, n)));
    if (!naMesa.length && atual.fim === 'todos') atual.fim = '';
    const chip = (attr, nome, on) => `<button class="chip" type="button" ${attr} data-chave="${esc(attr)}" aria-pressed="${on}">${esc(nome)}</button>`;
    trocarHtml($('partida-vencedores'), naMesa.map((n) => chip(`data-venceu="${esc(n)}"`, n, atual.venceu.some((x) => mesmo(x, n)))).join('') +
      (naMesa.length ? chip('data-fim="todos"', 'Todo mundo', atual.fim === 'todos') : '') + chip('data-fim="ninguem"', 'Ninguém ou empate', atual.fim === 'ninguem'));
  }
  $('partida-vencedores').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const on = b.getAttribute('aria-pressed') === 'true';
    if (b.dataset.fim) { atual.fim = on ? '' : b.dataset.fim; atual.venceu = []; } else {
      atual.fim = '';
      atual.venceu = on ? atual.venceu.filter((n) => !mesmo(n, b.dataset.venceu)) : [...atual.venceu, b.dataset.venceu]; // mais de um: jogo em equipe
    }
    desenharVencedores();
  });
  function desenharNota() {
    trocarHtml($('partida-nota'), [1, 2, 3, 4, 5].map((n) => `<button type="button" data-nota="${n}" data-chave="d${n}" class="${n <= atual.nota ? 'cheia' : ''}" aria-pressed="${n === atual.nota}" aria-label="${plural(n, 'estrela', 'estrelas')}">${icone('estrela')}</button>`).join(''));
  }
  $('partida-nota').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-nota]');
    if (!b) return;
    const n = Number(b.dataset.nota);
    atual.nota = n === atual.nota ? 0 : n;
    desenharNota();
  });
  function desenharAnteriores() {
    const item = app.achar(atual.id);
    const l = (item && item.partidas) || [];
    $('partida-antes').hidden = !l.length;
    $('partida-antes').innerHTML = l.length ? `<h3>${plural(l.length, 'partida registrada', 'partidas registradas')}</h3><ul class="previa">${l.map((p) => `<li><span><b>${app.dataCurta(p.em)}</b><small>${[p.quem.join(', '), tabuleiro.textoFim(p), p.nota && `diversão ${p.nota} de 5`].filter(Boolean).map(esc).join(' · ') || 'sem detalhes'}</small></span><button class="icone" type="button" data-apagar="${esc(p.id)}" aria-label="Apagar a partida de ${app.dataCurta(p.em)}" title="Apagar">${icone('lixo')}</button></li>`).join('')}</ul>` : '';
  }
  $('partida-antes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-apagar]');
    if (!b) return;
    const item = app.achar(atual.id);
    const antes = item.partidas.slice();
    tabuleiro.apagar(item, b.dataset.apagar);
    mudou();
    desenharAnteriores();
    toast('Partida apagada', () => { item.partidas = antes; setTimeout(() => { if (atual && $('dlg-partida').open) desenharAnteriores(); }); });
  });
  ganchos.partida.push((item, giro) => {
    atual = { id: item.id, giro: giro || null, aba: est().aba, venceu: [], fim: '', nota: 0 };
    $('dlg-partida-cabeca').textContent = `Registrar partida: ${item.titulo}`;
    const c = $('form-partida').elements;
    c.data.value = c.data.max = app.diaLocal(new Date().toISOString());
    pessoasDaPartida.desenhar();
    desenharNota();
    desenharAnteriores();
    abrir('dlg-partida');
  });
  $('form-partida').addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (pessoasDaPartida.pendente()) pessoasDaPartida.por(); // nome escrito e não confirmado também conta
    const r = est().roletas[atual.aba];
    const item = r && r.itens.find((i) => i.id === atual.id);
    if (!item) return $('dlg-partida').close();
    const dia = ev.target.elements.data.value;
    const agora = new Date();
    const hoje = app.diaLocal(agora.toISOString());
    const em = !dia || dia >= hoje ? agora : new Date(dia + 'T12:00:00');
    const era = { exemplo: item.exemplo, acao: atual.giro && atual.giro.acao };
    const partida = tabuleiro.registrar(item, { em: em.toISOString(), quem: naMesa.slice(), venceu: atual.venceu, fim: atual.fim, nota: atual.nota });
    item.exemplo = false; // jogo com partida deixou de ser exemplo: "Apagar exemplos" não o leva
    const giro = atual.giro && r.historico.find((h) => h.id === atual.giro.id);
    if (giro) giro.acao = 'feito';
    $('dlg-partida').close();
    mudou();
    toast(`Partida de ${item.titulo} registrada. Ele continua na roleta.`, () => {
      const i = r.itens.find((x) => x.id === item.id);
      if (i) { tabuleiro.apagar(i, partida.id); i.exemplo = era.exemplo; }
      if (giro) giro.acao = era.acao;
    });
  });

  /* ================= Quem começa? ================= */
  janela('dlg-comeca', 'Quem começa?', `${htmlPessoas('comeca')}<canvas class="dado-comeca" id="comeca-dado" aria-hidden="true"></canvas><p class="comeca-nome" id="comeca-nome" role="status"></p>`, { pequena: true, form: 'form-comeca', rodape: '<button class="btn" type="button" data-fechar>Fechar</button><button class="btn cheio" type="submit" id="comeca-ok">Rolar o dado</button>' });
  let vez = 0; // muda a cada rolagem ou fechamento e aposenta a animação anterior
  const pessoasDoComeco = ligarPessoas('comeca', () => { vez++; $('comeca-ok').disabled = naMesa.length < 2; $('comeca-nome').textContent = naMesa.length < 2 ? 'Marque pelo menos duas pessoas' : ''; });
  function pintarDado(t, face) {
    const cv = $('comeca-dado');
    const e = Math.min(devicePixelRatio || 1, 2);
    const [w, h] = [cv.clientWidth, cv.clientHeight];
    if (!w) return;
    cv.width = w * e;
    cv.height = h * e;
    const g = cv.getContext('2d');
    g.scale(e, e);
    const s = 1 - (1 - t) ** 2;
    const l = h * 0.5;
    viva.dado(g, -l + (w / 2 + l) * s, h * 0.64 - Math.abs(Math.cos(s * Math.PI * 2.5)) * h * 0.3 * (1 - s), l, Math.PI * 4 * (1 - s), face, '#ffffff');
  }
  ganchos.comeca.push(() => {
    abrir('dlg-comeca');
    pessoasDoComeco.desenhar();
    pintarDado(1, 5);
    if (naMesa.length >= 2) $('comeca-ok').focus();
  });
  $('dlg-comeca').addEventListener('close', () => { vez++; });
  $('form-comeca').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (pessoasDoComeco.pendente()) pessoasDoComeco.por();
    if (naMesa.length < 2) return;
    const minha = ++vez;
    const quem = naMesa[core.sortear(naMesa, false)]; // chances iguais
    const face = 1 + Math.floor(core.aleatorio() * 6);
    const { som, volume } = est().config;
    fx.acordar();
    viva.rolar({ ctx: fx.contexto(), volume: som ? volume : 0 });
    $('comeca-nome').textContent = '';
    if (!app.reduzido()) {
      const inicio = performance.now();
      await new Promise((ok) => {
        const fim = setTimeout(ok, 1500); // com a aba escondida não há quadros: o resultado sai do mesmo jeito
        const quadro = (agora) => {
          const t = Math.min(1, Math.max(0, agora - inicio) / 950);
          if (vez !== minha) return ok();
          pintarDado(t, t < 1 ? 1 + (Math.floor(t * 16) + face) % 6 : face);
          if (t < 1) requestAnimationFrame(quadro); else { clearTimeout(fim); ok(); }
        };
        requestAnimationFrame(quadro);
      });
    }
    if (vez !== minha) return;
    pintarDado(1, face);
    $('comeca-nome').textContent = `${quem} começa!`;
    $('comeca-ok').textContent = 'Rolar de novo';
  });
  ganchos.trocouEstado.push(() => { naMesa = null; novos = []; });

  /* ================= Estatísticas ================= */
  const numerosDeSempre = JANELAS.estatisticas;
  JANELAS.estatisticas = () => {
    if (!app.ehMesa()) return numerosDeSempre();
    const e = tabuleiro.estatisticas(rol());
    $('estat-cabeca').textContent = `Números: ${info().nome}`;
    const quadro = (valor, nome, nota) => `<div class="quadro"><b>${valor}</b><span>${nome}</span>${nota ? `<small>${nota}</small>` : ''}</div>`;
    const barras = (l, n, dado) => { const maior = Math.max(...l.map(n), 1); return `<ul class="barras">${l.map((x) => `<li><span>${esc(x.titulo || x.nome)}</span><span class="dado">${dado(x)}</span><i style="width:${(n(x) / maior) * 100}%"></i></li>`).join('')}</ul>`; };
    $('estat').innerHTML = !e.partidas ? '<div class="lista-vazia"><strong>Ainda sem partidas</strong><p>Depois de jogar, toque em Registrar partida. O placar de vocês, o tempo de mesa e o jogo esquecido aparecem aqui.</p></div>' : `
      <div class="quadros">
        ${quadro(e.partidas, e.partidas === 1 ? 'partida' : 'partidas', `${e.noMes} neste mês`)}
        ${quadro(e.minutos ? core.formatarDuracao(e.minutos, 'tabuleiro') : '–', 'de mesa', e.semTempo ? `estimado; ${e.semTempo} sem duração` : 'estimado')}
        ${quadro(e.media ? num(e.media) : '–', 'diversão média', e.media ? 'de 5' : 'dê notas para ver')}
      </div>
      <section class="bloco"><h3>Mais jogados</h3>${barras(e.mais, (x) => x.n, (x) => plural(x.n, 'partida', 'partidas'))}</section>
      <section class="bloco"><h3>Vitórias</h3>${e.vitorias.length ? barras(e.vitorias, (x) => x.vitorias, (x) => `${x.vitorias} em ${plural(x.partidas, 'partida', 'partidas')}`) : '<p>Diga quem jogou ao registrar uma partida para ver o placar.</p>'}</section>
      ${e.divertidos.length ? `<section class="bloco"><h3>Os mais divertidos</h3><ul class="favoritos">${e.divertidos.map((x) => `<li><span>${esc(x.titulo)}</span><span class="nota">${num(x.media)} de 5</span></li>`).join('')}</ul></section>` : ''}
      ${e.esquecido ? `<p>O que está há mais tempo sem ir à mesa é <strong>${esc(e.esquecido.titulo)}</strong>, desde ${app.dataCurta(e.esquecido.partidas[0].em)}.</p>` : ''}
      ${e.estreias ? `<p>${plural(e.estreias, 'jogo da prateleira ainda espera', 'jogos da prateleira ainda esperam')} a estreia.</p>` : ''}`;
    abrir('dlg-estat');
  };
  app.desenharTudo();
})();
