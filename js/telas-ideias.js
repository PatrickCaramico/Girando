/* Vem Girar! — telas para decidir: ideias, coleções, modelos de roleta, climas e as três perguntas. */
(function () {
  'use strict';
  const { app, core, ideias, decisao, catalogo, generos, cores } = globalThis.GA;
  const { $, esc, icone, plural, toast, mudou, janela, abrir, trocarHtml, ACOES, JANELAS, ganchos, info, definicao, rol, ses } = app;
  const est = () => app.estado;
  const minhas = (d) => est().plataformas[d.tipo];

  /* ================= Ideias ================= */
  janela('dlg-ideias', 'Ideias pra vocês', `<div class="ideias-topo"><label class="campo"><span>Adicionar em</span><select id="ideias-roleta"></select></label><button class="btn cheio" type="button" data-acao="surpreenda">${icone('dado')}Surpreenda-me</button></div>
    <div class="chips" id="ideias-colecoes" role="group" aria-label="Coleções"></div><div id="ideias-colecao"></div><ul class="cartoes" id="ideias"></ul><p class="rodape-ideias">Escolhidas à mão e guardadas no app: funcionam sem internet, e o que vocês gostam não sai deste aparelho. Plataformas de ${app.telas.curadoria}, conferir antes.</p>`);
  let colecao = '';
  const destino = () => est().definicoes.find((d) => d.id === $('ideias-roleta').value) || definicao();
  function tiposDoDestino() {
    const c = ideias.COLECOES.find((x) => x.id === colecao);
    const t = ideias.tiposDe(destino());
    if (c) return c.tipo === 'jogos' ? ['jogos'] : ['filmes', 'series'];
    return destino().subtipo === 'series' ? ['series'] : t.slice(0, 1); // cada roleta recebe o que ela é
  }
  function abrirIdeias() {
    const servem = est().definicoes.filter((d) => ideias.tiposDe(d).length);
    $('ideias-roleta').innerHTML = servem.map((d) => `<option value="${d.id}">${esc(d.nome)}</option>`).join('');
    $('ideias-roleta').value = servem.some((d) => d.id === est().aba) ? est().aba : 'juntos';
    colecao = '';
    desenharIdeias();
    abrir('dlg-ideias');
  }
  JANELAS.ideias = abrirIdeias;
  function desenharIdeias() {
    const d = destino();
    const { ideias: l, total } = ideias.sugerir(est(), { tipos: tiposDoDestino(), colecao, roleta: d.nome, max: colecao ? 40 : 12 });
    trocarHtml($('ideias-colecoes'), `<button class="chip" type="button" data-colecao="" data-chave="col:" aria-pressed="${!colecao}">Para vocês</button>` +
      ideias.COLECOES.map((c) => `<button class="chip" type="button" data-colecao="${c.id}" data-chave="col:${c.id}" aria-pressed="${colecao === c.id}">${esc(c.nome)}</button>`).join(''));
    const c = ideias.COLECOES.find((x) => x.id === colecao);
    $('ideias-colecao').innerHTML = c ? `<div class="colecao"><p>${esc(c.sub)}. ${plural(total, 'título novo', 'títulos novos')} para vocês.</p><button class="btn mini" type="button" data-acao="colecao-roleta">Virar roleta</button></div>` : '';
    const bt = (acao, nome, x, cheio) => `<button class="btn mini${cheio ? ' cheio' : ''}" type="button" data-ideia="${acao}" data-id="${x.id}" data-chave="${acao}:${x.id}" aria-label="${nome}: ${esc(x.titulo)}">${nome}</button>`;
    trocarHtml($('ideias'), l.length ? l.map(({ x, motivos }) => app.telas.cartao(x, bt('adicionar', 'Adicionar', x, true) + bt('visto', x.tipo === 'jogos' ? 'Já joguei' : 'Já vi', x) + bt('depois', 'Depois', x) + bt('nao', 'Não quero', x),
      `<p>${esc(x.porque)}</p>${motivos.length ? `<p class="motivo">${icone('coracao')}${motivos.map(esc).join(' · ')}</p>` : ''}`)).join('')
      : `<li class="lista-vazia"><strong>Vocês zeraram as ideias${c ? ' desta coleção' : ''}</strong><p>${c ? 'Tudo dela já está nas roletas, foi visto ou recusado.' : 'O que era para sugerir já está nas roletas, foi visto ou recusado. As próximas versões trazem mais.'}</p></li>`);
  }
  ganchos.desenhar.push(() => { if ($('dlg-ideias').open) desenharIdeias(); });
  $('ideias-roleta').addEventListener('change', desenharIdeias);
  $('ideias-colecoes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-colecao]');
    if (!b) return;
    colecao = b.dataset.colecao;
    const c = ideias.COLECOES.find((x) => x.id === colecao);
    // Coleção de jogos com destino de filmes (ou o contrário): aponta para uma roleta que serve.
    if (c && (destino().tipo === 'jogos') !== (c.tipo === 'jogos')) $('ideias-roleta').value = c.tipo === 'jogos' ? 'jogos' : 'juntos';
    desenharIdeias();
  });
  const memoria = () => est().ideias || (est().ideias = { recusados: {}, depois: {} });
  /** Põe na roleta escolhida sem sair da que está aberta. */
  function porNaRoleta(x, d, origem) {
    const item = ideias.paraItem(x, minhas(d), est().config.tenho, origem);
    const r = est().roletas[d.id];
    r.itens.unshift(item);
    return { item, desfazer: () => { r.itens = r.itens.filter((i) => i !== item); } };
  }
  $('ideias').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ideia]');
    if (!b) return;
    const x = catalogo.porId.get(b.dataset.id);
    const d = destino();
    const m = memoria();
    if (b.dataset.ideia === 'adicionar') {
      const { desfazer } = porNaRoleta(x, d, 'ideia');
      mudou();
      toast(`${x.titulo} entrou em ${d.nome}`, desfazer);
    } else if (b.dataset.ideia === 'visto') {
      const { item, desfazer } = porNaRoleta(x, d, 'ideia');
      item.feitoEm = new Date().toISOString();
      mudou();
      app.abrirNota(item, () => toast(`${x.titulo} foi para os ${core.descrever(d).feitos.toLowerCase()}`, desfazer));
    } else {
      const onde = b.dataset.ideia === 'nao' ? m.recusados : m.depois;
      onde[x.id] = b.dataset.ideia === 'nao' ? new Date().toISOString() : new Date(Date.now() + 5 * 86400000).toISOString();
      mudou();
      toast(b.dataset.ideia === 'nao' ? `${x.titulo} não aparece mais` : `${x.titulo} volta daqui a uns dias`, () => { delete onde[x.id]; });
    }
  });
  ACOES.surpreenda = () => {
    const d = destino();
    const s = ideias.surpresa(est(), { tipos: tiposDoDestino(), colecao });
    if (!s) return toast('Não sobrou nenhuma ideia nova para esta roleta');
    const { desfazer } = porNaRoleta(s.x, d, 'surpresa');
    mudou();
    toast(`${s.x.titulo} entrou em ${d.nome}. ${s.x.porque}`, desfazer);
  };
  function novaRoleta(dados, itens) {
    const def = core.adicionarRoleta(est(), dados);
    if (!def) { toast(`Já são ${core.LIMITE_ROLETAS} roletas, o máximo. Exclua uma que não usa mais para criar outra.`); return null; }
    est().roletas[def.id].itens = itens;
    app.irPara(def.id);
    return def;
  }
  ACOES['colecao-roleta'] = () => {
    const c = ideias.COLECOES.find((x) => x.id === colecao);
    const vistos = ideias.conhecidos(est());
    const agora = new Date();
    const lista = ideias.daColecao(c.id).filter((x) => ideias.disponivel(x, est(), vistos, agora) && !(x.ordem > 1 && !ideias.daColecao(c.id).some((y) => y.saga === x.saga && y.ordem < x.ordem)));
    if (!lista.length) return toast('Não há títulos novos nesta coleção');
    const antes = est().aba;
    const def = novaRoleta({ nome: c.nome, sub: c.sub, tipo: c.tipo, cor: c.cor, icone: c.icone }, lista.map((x) => ideias.paraItem(x, est().plataformas[c.tipo], est().config.tenho, 'colecao')));
    if (!def) return;
    $('dlg-ideias').close();
    mudou();
    toast(`Roleta ${def.nome} criada com ${plural(lista.length, 'título', 'títulos')}`, () => { core.excluirRoleta(est(), def.id); est().aba = est().roletas[antes] ? antes : 'juntos'; });
  };

  /* ================= Modelos e nomes na janela de nova roleta ================= */
  const { fRoleta, marcar } = app;
  const TIPO_CLIMA = { romantico: 'Romântico', terror: 'De medo', leve: 'Leve', animado: 'Animado', preguica: 'Preguiça' };
  $('gerador-clima').innerHTML = '<option value="">Qualquer clima</option>' + ideias.CLIMAS.map((c) => `<option value="${c}">${TIPO_CLIMA[c]}</option>`).join('');
  $('modelos').innerHTML = ideias.MODELOS.map((m, i) => `<button class="chip" type="button" data-modelo="${i}">${icone(m.icone)}${esc(m.nome)}</button>`).join('');
  let nomesVistos = [];
  const abrirRoleta = app.abrirRoleta;
  function abrirRoletaCompleta(def) {
    abrirRoleta(def);
    if (!$('dlg-roleta').open) return;
    for (const id of ['roleta-modelos', 'roleta-itens']) $(id).hidden = !!def;
    $('roleta-ordem').hidden = !def;
    fRoleta.elements.itens.value = '';
    nomesVistos = est().definicoes.map((d) => d.nome);
  }
  ACOES['nova-roleta'] = () => abrirRoletaCompleta(null);
  ACOES['editar-roleta'] = () => abrirRoletaCompleta(definicao());
  $('modelos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-modelo]');
    if (!b) return;
    const m = ideias.MODELOS[b.dataset.modelo];
    const c = fRoleta.elements;
    c.nome.value = m.nome;
    c.sub.value = m.sub;
    c.itens.value = m.itens.join('\n');
    marcar('tipo', m.tipo);
    marcar('cor', m.cor);
    marcar('icone', m.icone);
    c.nome.focus();
    $('anuncio').textContent = `Modelo ${m.nome} aplicado. Tudo pode ser mudado antes de criar.`;
  });
  ACOES['gerar-nome'] = () => {
    const c = fRoleta.elements;
    const def = $('roleta-tipos').hidden ? definicao() : null;
    const n = ideias.sugerirNome(def ? def.subtipo || def.tipo : c.tipo.value, $('gerador-clima').value, nomesVistos);
    nomesVistos.push(n);
    c.nome.value = n;
    $('anuncio').textContent = n;
  };
  // Depois que o app.js cria a roleta, os itens escritos aqui entram nela já com os dados do catálogo.
  let itensNovos = '';
  fRoleta.addEventListener('submit', () => { itensNovos = $('roleta-itens').hidden || !fRoleta.elements.nome.value.trim() ? '' : fRoleta.elements.itens.value; }, true);
  $('dlg-roleta').addEventListener('close', () => {
    const lista = core.lerLista(itensNovos, app.plataformas());
    itensNovos = '';
    if (!lista.length) return;
    const criados = lista.slice(0, 200).map((l) => {
      const p = app.preencher(l).preenchido;
      return core.criarItem({ ...p, origem: 'modelo' });
    });
    app.adicionar(criados);
  });

  /* ================= Climas ================= */
  const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function desenharClimas() {
    const d = definicao();
    const caixa = $('climas');
    caixa.hidden = !!app.disputa();
    if (caixa.hidden) return;
    const f = core.limparFiltros(ses().filtros);
    const chip = (attr, nome, on, cor) => `<button class="chip clima" type="button" ${attr} data-chave="${esc(attr)}"${on === undefined ? '' : ` aria-pressed="${on}"`}${cor ? ` style="--cor:${cor}"` : ''}>${nome}</button>`;
    const temAndamento = rol().itens.some((i) => i.andamento && !i.feitoEm);
    const vivos = rol().itens.length > 0;
    trocarHtml(caixa, (ideias.tiposDe(d).length ? chip('data-abre="ideias"', `${icone('ideia')}Ideias pra vocês`) : '') + (vivos ? chip('data-abre="perguntas"', 'Não sei o que quero') +
      (temAndamento ? chip('data-continuar="sim"', 'Continuar', f.andamento === 'sim') + chip('data-continuar="nao"', 'Começar algo novo', f.andamento === 'nao') : '') +
      decisao.presetsDe(est(), d).map((p) => chip(`data-clima="${esc(p.id)}"`, esc(p.nome), iguais(decisao.filtrosDoPreset(p, d), f) && core.temFiltro(f), app.tinta(p.cor).destaque)).join('') +
      chip('data-abre="climas"', `${icone('editar')}Editar`) : ''));
  }
  ganchos.desenhar.push(desenharClimas);
  function aplicarEGirar(filtros, aviso) {
    ses().filtros = filtros;
    mudou();
    if (aviso) toast(aviso);
    if (app.participantes().lista.length) app.girar();
    else toast('Nada nesta roleta combina com esse clima. Dá para completar os gêneros em Cuidar da lista.', null, { rotulo: 'Completar', fazer: () => ACOES.completar() });
  }
  $('climas').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || app.girando) return;
    if (b.dataset.continuar) {
      const f = ses().filtros;
      ses().filtros = core.limparFiltros({ ...f, andamento: f.andamento === b.dataset.continuar ? '' : b.dataset.continuar });
      return mudou();
    }
    if (!b.dataset.clima) return;
    if (b.getAttribute('aria-pressed') === 'true') { ses().filtros = core.filtrosVazios(); return mudou(); }
    const p = decisao.presets(est()).find((x) => x.id === b.dataset.clima);
    aplicarEGirar(decisao.filtrosDoPreset(p, definicao()));
  });

  /* ----- Editar climas ----- */
  janela('dlg-climas', 'Climas de um toque', '<p>Cada um aplica os filtros e já gira. Para criar o seu, ajuste os filtros da roleta e salve aqui.</p><ul class="previa" id="climas-lista"></ul><div class="linha-botoes"><button class="btn cheio" type="button" data-acao="clima-novo">Salvar o filtro atual</button><button class="btn" type="button" data-acao="climas-padrao">Voltar aos originais</button></div>', { pequena: true });
  janela('dlg-clima', 'Clima', `<label class="campo"><span>Nome</span><input name="nome" type="text" maxlength="40" required></label><fieldset class="campo"><legend>Cor</legend><div class="amostras" id="clima-cor"></div></fieldset>
    <label class="campo"><span>Vale para</span><select name="onde"></select></label><p id="clima-filtros"></p><label class="marca-op" id="clima-linha-filtros"><input type="checkbox" name="trocar"><span>Trocar pelos filtros que estão na roleta agora</span></label>`, { pequena: true, form: 'form-clima', rodape: '<button class="btn perigo" type="button" data-acao="clima-excluir" id="clima-excluir">Excluir</button><button class="btn cheio" type="submit">Salvar</button>' });
  function descreverFiltros(f, tipo) {
    const nomeTag = (t) => Object.keys(generos.GENEROS).find((g) => core.normalizar(g) === t) || t;
    return [f.tags.map(nomeTag).join(' ou '), f.plataformas.join(' ou '), f.duracaoMax && `até ${core.formatarDuracao(f.duracaoMax, tipo)}`, f.dublado && 'só dublado', f.andamento === 'sim' ? 'só o que já começou' : f.andamento && 'só novidades', f.esquecidos && 'esquecidos com mais chance', f.semRepetir && `sem repetir os últimos ${f.semRepetir}`, f.incluirFeitos && 'inclui os já vistos'].filter(Boolean).join(', ') || 'a lista toda';
  }
  function listarClimas() {
    const d = definicao();
    trocarHtml($('climas-lista'), decisao.presets(est()).map((p) => `<li><span><b>${esc(p.nome)}</b><small>${esc(descreverFiltros(decisao.filtrosDoPreset(p, d), p.tipo || d.tipo))}</small></span><button class="btn mini" type="button" data-editar-clima="${esc(p.id)}" data-chave="c:${esc(p.id)}" aria-label="Editar ${esc(p.nome)}">Editar</button></li>`).join('') || '<li>Nenhum clima salvo.</li>');
  }
  JANELAS.climas = () => { listarClimas(); abrir('dlg-climas'); };
  let climaEditado = null;
  function abrirClima(p) {
    climaEditado = p;
    const c = $('form-clima').elements;
    $('dlg-clima-cabeca').textContent = p ? `Editar ${p.nome}` : 'Novo clima';
    c.nome.value = p ? p.nome : '';
    $('clima-cor').innerHTML = Object.entries(cores.CORES).map(([k, n]) => `<label title="${n}"><input type="radio" name="cor" value="${k}" aria-label="${n}"${(p ? p.cor : 'roxo') === k ? ' checked' : ''}><span style="--amostra:${app.tinta(k).destaque}"></span></label>`).join('');
    const nomes = { '': 'Todas as roletas', 'tipo:filmes': 'Roletas de filmes e séries', 'tipo:jogos': 'Roletas de jogos', 'tipo:livre': 'Roletas livres' };
    c.onde.innerHTML = Object.entries(nomes).map(([k, n]) => `<option value="${k}">${n}</option>`).join('') + est().definicoes.map((d) => `<option value="${d.id}">Só ${esc(d.nome)}</option>`).join('');
    c.onde.value = p ? p.roleta || (p.tipo && 'tipo:' + p.tipo) : '';
    c.trocar.checked = !p;
    $('clima-linha-filtros').hidden = !p;
    $('clima-excluir').hidden = !p;
    $('clima-filtros').textContent = `Filtro: ${descreverFiltros(p ? decisao.filtrosDoPreset(p, definicao()) : ses().filtros, info().tipo)}.`;
    abrir('dlg-clima');
    c.nome.focus();
  }
  const guardarClimas = (l) => { const antes = est().presets; est().presets = l; mudou(); listarClimas(); return () => { if (antes) est().presets = antes; else delete est().presets; setTimeout(listarClimas); }; };
  $('climas-lista').addEventListener('click', (ev) => { const b = ev.target.closest('[data-editar-clima]'); if (b) abrirClima(decisao.presets(est()).find((p) => p.id === b.dataset.editarClima)); });
  ACOES['clima-novo'] = () => (core.temFiltro(ses().filtros) ? abrirClima(null) : toast('Escolha antes algum filtro na roleta: gênero, plataforma, duração'));
  ACOES['climas-padrao'] = () => { const v = guardarClimas(undefined); delete est().presets; mudou(); listarClimas(); toast('Climas originais de volta', v); };
  ACOES['clima-excluir'] = () => { $('dlg-clima').close(); const v = guardarClimas(decisao.presets(est()).filter((p) => p !== climaEditado)); toast(`${climaEditado.nome} excluído`, v); };
  $('form-clima').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = ev.target.elements;
    if (!c.nome.value.trim()) return c.nome.focus();
    const onde = c.onde.value;
    const novo = core.limparPreset({ ...(climaEditado || {}), nome: c.nome.value, cor: c.cor.value, roleta: onde.startsWith('tipo:') ? '' : onde, tipo: onde.startsWith('tipo:') ? onde.slice(5) : '', filtros: c.trocar.checked ? ses().filtros : climaEditado.filtros });
    const l = decisao.presets(est());
    $('dlg-clima').close();
    guardarClimas(climaEditado ? l.map((p) => (p === climaEditado ? novo : p)) : [...l, novo]);
    toast(`${novo.nome} salvo`);
  });

  /* ================= Não sei o que quero ================= */
  janela('dlg-perguntas', 'Não sei o que quero', '<p id="perguntas-passo"></p><h3 id="pergunta-atual" tabindex="-1"></h3><div class="respostas" id="respostas"></div>', { pequena: true });
  let respostas = {};
  function perguntar() {
    const t = info().subtipo || info().tipo;
    const passos = [['tempo', 'Quanto tempo vocês têm?', decisao.TEMPOS[t].map(([k, n]) => [k, n])], ['humor', 'Que clima?', Object.entries(decisao.HUMOR).map(([k, h]) => [k, h.nome])], ['quem', 'Com quem?', Object.entries(decisao.COMPANHIA)]];
    const n = Object.keys(respostas).length;
    if (n === 3) {
      $('dlg-perguntas').close();
      const { filtros, aviso } = decisao.responder(respostas, definicao(), rol(), ses().vetos);
      return aplicarEGirar(filtros, aviso);
    }
    const [k, titulo, ops] = passos[n];
    $('perguntas-passo').textContent = `${n + 1} de 3`;
    $('pergunta-atual').textContent = titulo;
    $('respostas').innerHTML = ops.map(([v, nome]) => `<button class="btn" type="button" data-resposta="${v}" data-pergunta="${k}">${nome}</button>`).join('');
    if (n) $('pergunta-atual').focus();
  }
  JANELAS.perguntas = () => { respostas = {}; perguntar(); abrir('dlg-perguntas'); };
  $('respostas').addEventListener('click', (ev) => { const b = ev.target.closest('[data-resposta]'); if (b) { respostas[b.dataset.pergunta] = b.dataset.resposta; perguntar(); } });

  /* ================= Por que as chances mudaram ================= */
  janela('dlg-chances', 'Chances de cada um', '<p>A fatia tem exatamente o tamanho da chance. Para voltar ao sorteio puro, desligue Chance inteligente ou limpe os filtros.</p><ul class="previa" id="chances"></ul><div class="linha-botoes"><button class="btn" type="button" data-acao="sorteio-puro">Voltar ao sorteio puro</button></div>');
  JANELAS.chances = () => {
    const c = app.chances();
    const { lista } = app.participantes();
    if (!c || !lista.length) return;
    const total = lista.reduce((s, i) => s + c(i).peso, 0);
    $('chances').innerHTML = lista.map((i) => ({ i, ...c(i) })).sort((a, b) => b.peso - a.peso).slice(0, 100)
      .map(({ i, peso, motivos }) => `<li><span><b>${esc(i.titulo)}</b><small>${motivos.map(esc).join(' · ') || 'chance normal'}</small></span><span>${((peso / total) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span></li>`).join('');
    abrir('dlg-chances');
  };
  ACOES['sorteio-puro'] = () => { rol().config.pesoInteligente = false; ses().filtros.esquecidos = false; $('dlg-chances').close(); mudou(); toast('Sorteio puro: a chance volta a ser igual, fora as prioridades'); };

  app.desenharTudo();
})();
