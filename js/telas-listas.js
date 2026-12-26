/* Vem Girar! — telas para cuidar das listas: preenchimento ao digitar, importar, completar, saúde, caixa de entrada, organizar e busca geral. */
(function () {
  'use strict';
  const { app, core, ideias, listas, catalogo, generos } = globalThis.GA;
  const { $, esc, icone, plural, toast, mudou, janela, abrir, trocarHtml, ACOES, JANELAS, ganchos, info, definicao, rol, plataformas, fItem } = app;
  const est = () => app.estado;
  const tiposAqui = () => ideias.tiposDe(definicao());
  const curadoria = catalogo.CURADORIA.split('-').reverse().join('/');
  /** Aviso discreto quando a curadoria envelhece: o que está em cada plataforma muda todo mês. */
  const meses = catalogo.mesesDaCuradoria();
  const curadoriaVelha = meses >= 3 ? ` Já faz ${meses} meses e muita coisa pode ter mudado de lugar.` : '';
  const NOME_TIPO = { filmes: 'filme', series: 'série', jogos: 'jogo', tabuleiro: 'jogo de tabuleiro' };
  const { tabuleiro } = globalThis.GA;

  /** Cartão de um título do catálogo. `botoes` é HTML pronto. */
  function cartao(x, botoes, extra = '') {
    return `<li class="cartao"><div><b>${esc(x.titulo)}</b> <small>${[x.ano, NOME_TIPO[x.tipo], ...(x.tipo === 'tabuleiro' ? tabuleiro.ficha(x) : []), x.tipo !== 'tabuleiro' && x.duracao && core.formatarDuracao(x.duracao, x.tipo) + (x.tipo === 'series' ? ' por episódio' : '')].filter(Boolean).join(' · ')}</small>
      <p class="cartao-etiquetas">${app.etiqueta(x.tags[0])}${x.tags.slice(1).map((t) => ` <span class="mini-chip">${esc(t)}</span>`).join('')}${x.plataformas.map((p) => ` <span class="mini-chip provavel" title="Provável em ${curadoria}, conferir na plataforma">${esc(p)}?</span>`).join('')}</p>${extra}</div><div class="cartao-botoes">${botoes}</div></li>`;
  }

  /* ================= Preenchimento ao digitar ================= */
  const ondeAssistir = (titulo) => {
    const q = encodeURIComponent(titulo);
    const jogo = info().tipo === 'jogos';
    if (app.ehMesa()) return `<a class="btn mini" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${q}%20jogo%20de%20tabuleiro">${icone('busca')}Pesquisar o jogo</a>`;
    return `<a class="btn mini" target="_blank" rel="noopener noreferrer" href="${jogo ? `https://www.google.com/search?q=${q}%20jogo%20onde%20jogar` : `https://www.justwatch.com/br/busca?q=${q}`}">${icone('busca')}${jogo ? 'Pesquisar onde jogar' : 'Pesquisar onde assistir'}</a>`;
  };
  function sugestoes(caixa, titulo, { acao, ignorar }) {
    const tipos = tiposAqui();
    const limpo = titulo.trim();
    if (!tipos.length || limpo.length < 2) { caixa.hidden = true; caixa.innerHTML = ''; return; }
    const lido = core.lerLinha(limpo, plataformas()) || { titulo: '' };
    const { certo, opcoes } = ideias.reconhecer(lido.titulo, tipos);
    const l = (certo ? [certo, ...opcoes.filter((o) => o !== certo).slice(0, 1)] : opcoes.slice(0, 3)).filter((x) => x.id !== ignorar);
    caixa.hidden = !l.length && limpo.length < 4;
    if (caixa.hidden) { caixa.innerHTML = ''; return; }
    trocarHtml(caixa, l.length
      ? `<p>${certo ? 'É este?' : 'Será um destes?'}${app.ehMesa() ? '' : ` <small>Plataforma provável em ${curadoria}, conferir.${curadoriaVelha}</small>`}</p><ul>${l.map((x) => cartao(x, `<button class="btn mini cheio" type="button" data-${acao}="${x.id}" data-chave="u:${x.id}">Usar</button>`)).join('')}</ul>`
      : `<p>Não conheço este título. Dá para salvar assim mesmo e completar depois.</p><div class="linha-botoes">${ondeAssistir(lido.titulo)}<button class="btn mini" type="button" data-preencher-mao>Preencher na mão</button></div>`);
  }
  const rapido = $('campo-rapido');
  const atrasar = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(f, ms, ...a); }; };
  const olharRapido = () => sugestoes($('achados-rapido'), rapido.value, { acao: 'usar' });
  rapido.addEventListener('input', atrasar(olharRapido, 90));
  ganchos.desenhar.push(() => { if (!rapido.value) $('achados-rapido').hidden = true; });
  $('achados-rapido').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const lido = core.lerLinha(rapido.value, plataformas()) || { titulo: '', plataforma: '' };
    if ('preencherMao' in b.dataset) {
      rapido.value = '';
      app.naoReconhecido(lido.titulo);
      app.abrirItem(null);
      fItem.elements.titulo.value = lido.titulo;
      $('achados-rapido').hidden = true;
      return;
    }
    const x = catalogo.porId.get(b.dataset.usar);
    const igual = x && x.nomes.map((n) => core.acharDuplicado(rol().itens, n)).find(Boolean);
    if (igual) return toast(`${igual.titulo} já está nesta roleta`);
    if (!x) return;
    rapido.value = '';
    const novo = core.criarItem({ titulo: x.titulo, plataforma: lido.plataforma, ...ideias.completar(lido, x, plataformas(), est().config.tenho), origem: 'busca' });
    app.adicionar([novo]);
    rapido.focus();
    toast(`${novo.titulo} entrou com ${app.resumoDo(novo)}`, null, { rotulo: 'Corrigir', fazer: () => app.abrirItem(novo) });
  });

  /* No formulário, "Usar" só completa os campos vazios. */
  let emEdicao = null;
  ganchos.abriuItem.push((item) => { emEdicao = item; $('achados-item').hidden = true; if (item && listas.temFalta(item, info().especie)) olharForm(); });
  const olharForm = () => sugestoes($('achados-item'), fItem.elements.titulo.value, { acao: 'completar', ignorar: emEdicao && emEdicao.catalogo && !listas.temFalta(emEdicao, info().especie) ? emEdicao.catalogo : '' });
  fItem.elements.titulo.addEventListener('input', atrasar(olharForm, 90));
  $('achados-item').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const c = fItem.elements;
    if ('preencherMao' in b.dataset) { $('achados-item').hidden = true; return c.genero.focus(); }
    const x = catalogo.porId.get(b.dataset.completar);
    if (!x) return;
    const atual = { ...(app.ehMesa() ? tabuleiro.lerForm(c) : {}), tags: core.lerTags(`${c.genero.value},${c.outros.value}`), duracao: app.ehMesa() ? core.lerFaixa(c.faixa.value).duracao : c.duracao.value, plataforma: c.plataforma.value, ano: c.ano.value, audio: c.audio.value, saga: c.saga.value };
    const n = ideias.completar(atual, x, plataformas(), est().config.tenho);
    if (n.tags) { c.genero.value = n.tags[0]; c.outros.value = n.tags.slice(1).join(', '); c.genero.dispatchEvent(new Event('input', { bubbles: true })); }
    for (const k of ['duracao', 'plataforma', 'ano', 'audio', 'saga', 'ordem']) if (n[k]) c[k].value = n[k];
    if (app.ehMesa()) tabuleiro.preencherForm(c, { ...atual, ...n });
    c.titulo.value = x.titulo;
    const partes = [n.tags && (app.ehMesa() ? 'categoria' : 'gênero'), n.jogMin && 'jogadores', n.complexidade && 'complexidade', n.duracao && 'duração', n.plataforma && 'plataforma provável', n.ano && 'ano', n.saga && 'saga'].filter(Boolean);
    $('achados-item').innerHTML = `<p role="status">${partes.length ? `Preenchi ${partes.join(', ')}. Confira antes de salvar.` : 'Tudo já estava preenchido; não mudei nada.'}</p>`;
  });

  /* ================= Importar ================= */
  let linhas = [];
  let lido = ''; // texto que gerou as linhas; se só os títulos da prévia mudaram, elas não são refeitas
  let desvio = null; // quando a caixa de entrada usa a mesma tela
  function lerImportacao() {
    lido = $('massa-texto').value;
    const r = listas.importar($('massa-texto').value, { itens: rol().itens, plataformas: plataformas(), tipos: tiposAqui(), estado: est(), tenho: est().config.tenho });
    linhas = r.linhas.map((l) => ({ ...l, ligado: true }));
    desenharImportacao();
  }
  const entra = (l) => l.ligado && l.titulo.trim() && ($('massa-forcar').checked || !l.repetido);
  function desenharImportacao() {
    const n = linhas.filter(entra).length;
    const conhecidas = linhas.filter((l) => l.x).length;
    $('massa-forcar-linha').hidden = !linhas.some((l) => l.repetido);
    $('massa-resumo').textContent = linhas.length ? `${plural(linhas.length, 'linha lida', 'linhas lidas')}, ${conhecidas} com dados do catálogo. Dá para corrigir os títulos aqui.` : '';
    trocarHtml($('massa-previa'), linhas.slice(0, 300).map((l, i) => {
      const { extra } = l;
      const tags = (l.tags && l.tags.length ? l.tags : extra.tags) || [];
      const dados = [tags[0], (l.duracao || extra.duracao) && (app.ehMesa() ? core.textoDuracao({ ...extra, ...(l.duracao ? l : {}) }, 'tabuleiro') : core.formatarDuracao(l.duracao || extra.duracao, info().tipo)), core.textoJogadores(extra), l.plataforma || extra.plataforma, l.nota && `nota ${l.nota}`, l.feitoEm && info().feito].filter(Boolean).map(esc).join(' · ');
      const fora = l.repetido && !$('massa-forcar').checked;
      return `<li class="${fora ? 'repetido' : ''}"><input type="checkbox" class="marca" data-linha="${i}" data-chave="l${i}" aria-label="Incluir ${esc(l.titulo)}"${entra(l) ? ' checked' : ''}${fora ? ' disabled' : ''}>
        <span><input type="text" data-titulo="${i}" data-chave="t${i}" maxlength="200" value="${esc(l.titulo)}" aria-label="Título da linha ${i + 1}">
        <small>${tags[0] ? app.ponto(tags[0]) + ' ' : ''}${fora ? l.repetido : dados || 'Sem dados: entra assim e você completa depois'}${l.tambem ? ` · também em ${esc(l.tambem)}` : ''}</small>
        ${l.opcoes.length ? `<select data-opcao="${i}" data-chave="o${i}" aria-label="Qual destes é ${esc(l.titulo)}?"><option value="">Parecidos: escolha ou deixe assim</option>${l.opcoes.map((x) => `<option value="${x.id}">${esc(x.titulo)}${x.ano ? ` (${x.ano})` : ''}</option>`).join('')}</select>` : ''}</span></li>`;
    }).join('') + (linhas.length > 300 ? `<li>e mais ${linhas.length - 300}, que entram junto</li>` : ''));
    $('massa-salvar').textContent = n ? `Adicionar ${n}` : 'Adicionar';
    $('massa-salvar').disabled = !n;
  }
  function reler(i, titulo, id) {
    const x = id && catalogo.porId.get(id);
    const [nova] = listas.importar(x && x.ano ? `${x.titulo} (${x.ano})` : titulo, { itens: rol().itens, plataformas: plataformas(), tipos: tiposAqui(), estado: est(), tenho: est().config.tenho }).linhas;
    if (nova) linhas[i] = { ...linhas[i], titulo: x ? x.titulo : titulo, x: nova.x, extra: nova.extra, opcoes: nova.opcoes, repetido: nova.repetido, tambem: nova.tambem, plataforma: linhas[i].plataforma || nova.plataforma };
    else linhas[i].titulo = '';
    desenharImportacao();
  }
  $('massa-texto').addEventListener('input', atrasar(lerAgora, 150));
  $('massa-forcar').addEventListener('change', desenharImportacao);
  $('massa-previa').addEventListener('change', (ev) => {
    const d = ev.target.dataset;
    if (d.linha) { linhas[d.linha].ligado = ev.target.checked; desenharImportacao(); }
    if (d.titulo) reler(Number(d.titulo), ev.target.value.trim());
    if (d.opcao) reler(Number(d.opcao), '', ev.target.value);
  });
  // Enter em um título confere a linha, sem enviar o formulário.
  $('massa-previa').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.dataset.titulo) { ev.preventDefault(); ev.target.blur(); } });
  $('massa-arquivo').addEventListener('change', async (ev) => {
    const arq = ev.target.files[0];
    ev.target.value = '';
    if (!arq) return;
    if (arq.size > 2000000) return toast('Arquivo grande demais: o limite é 2 MB.');
    $('massa-texto').value = await arq.text();
    lerImportacao();
  });
  $('form-massa').addEventListener('submit', (ev) => {
    ev.preventDefault();
    lerAgora();
    const lista = linhas.filter(entra);
    if (!lista.length) return;
    const novos = lista.map((l) => core.criarItem({
      titulo: l.titulo, plataforma: l.plataforma, tags: l.tags, ano: l.ano, nota: l.nota, feitoEm: l.feitoEm, ...l.extra, origem: 'importado'
    })).filter(Boolean);
    lista.forEach((l) => { if (!l.x && !l.opcoes.length && tiposAqui().length) app.naoReconhecido(l.titulo); });
    const pulados = linhas.length - novos.length;
    $('dlg-massa').close();
    const aba = est().aba;
    const antes = est().entrada;
    if (desvio) { est().entrada = (antes || []).filter((x) => !desvio.has(x.id)); desvio = null; }
    app.adicionar(novos);
    toast(plural(novos.length, 'item adicionado', 'itens adicionados') + (pulados ? `, ${plural(pulados, 'repetido ignorado', 'repetidos ignorados')}` : ''), () => {
      const ids = new Set(novos.map((i) => i.id));
      est().roletas[aba].itens = est().roletas[aba].itens.filter((i) => !ids.has(i.id));
      if (antes) est().entrada = antes;
    });
  });
  function lerAgora() { // quem envia logo depois de colar não espera o atraso da digitação
    if ($('massa-texto').value !== lido) lerImportacao();
  }
  function abrirImportar(texto = '') {
    $('massa-texto').value = texto;
    $('massa-forcar').checked = false;
    $('massa-ajuda').textContent = app.ehMesa() ? 'Um jogo por linha. Os conhecidos já entram com jogadores, duração, categoria e complexidade.' : 'Um título por linha, com a plataforma entre parênteses se quiser. Também aceita links e planilhas CSV, como a do Letterboxd.';
    lerImportacao();
    abrir('dlg-massa');
    $('massa-texto').focus();
  }
  $('dlg-massa').addEventListener('close', () => { desvio = null; });
  ACOES.massa = () => abrirImportar();
  ACOES['massa-arquivo'] = () => $('massa-arquivo').click();
  async function lerAreaDeTransferencia() {
    try { return await navigator.clipboard.readText(); } catch (_) { toast('O navegador não deixou ler. Toque no campo e use Colar.'); return ''; }
  }
  ACOES['massa-colar'] = async () => { const t = await lerAreaDeTransferencia(); if (t) { $('massa-texto').value = t; lerImportacao(); } };

  /* ================= Cuidar da lista ================= */
  janela('dlg-ferramentas', 'Cuidar da lista', '<div class="menu" id="ferramentas"></div><section class="bloco" id="saude"></section>');
  const opcao = (acao, ic, nome, sub, n) => `<button type="button" ${acao}>${icone(ic)}<span><b>${nome}</b><small>${sub}</small></span>${n ? `<em>${n}</em>` : ''}</button>`;
  function desenharFerramentas() {
    const s = listas.saude(rol(), info().especie);
    const mesa = app.ehMesa();
    const entrada = (est().entrada || []).length;
    trocarHtml($('ferramentas'), opcao('data-acao="completar"', 'editar', 'Completar informações', s.incompletos.length ? (mesa ? 'Categoria, jogadores e duração, um cartão por vez' : 'Gênero, duração e plataforma, um cartão por vez') : 'Nada faltando nesta roleta', s.incompletos.length) +
      opcao('data-abre="entrada"', 'caixa', 'Caixa de entrada', 'O que veio de outros aplicativos espera aqui', entrada) +
      opcao('data-acao="organizar"', 'lista', 'Organizar e selecionar vários', mesa ? 'Arrastar para ordenar, mudar categoria ou situação de uma vez' : 'Arrastar para ordenar, mudar gênero, plataforma ou status de uma vez') +
      opcao('data-acao="massa"', 'colar', 'Importar', mesa ? 'Uma lista de nomes, um por linha' : 'Texto, links ou CSV do Letterboxd'));
    const nomes = (l) => l.slice(0, 4).map((i) => esc(i.titulo)).join(', ') + (l.length > 4 ? ` e mais ${l.length - 4}` : '');
    const linha = (quando, texto, botao) => (quando ? `<li><span>${texto}</span>${botao}</li>` : '');
    const bt = (acao, nome) => `<button class="btn mini" type="button" data-saude="${acao}" data-chave="s:${acao}">${nome}</button>`;
    const html = s.parecidos.map(([a, b], i) => linha(true, `<b>Parecem repetidos:</b> ${esc(a.titulo)} e ${esc(b.titulo)}`, bt('repetido:' + i, 'Juntar'))).join('') +
      linha(s.vetados.length, `<b>Sempre vetados:</b> ${nomes(s.vetados)}`, bt('vetados', 'Desativar')) +
      linha(s.esquecidos.length, `<b>Esperando há mais de três meses, sem sair:</b> ${nomes(s.esquecidos)}`, bt('esquecidos', 'Dar chance')) +
      s.foraDeOrdem.slice(0, 5).map(({ item, antes }) => linha(true, `<b>Continuação:</b> ${esc(item.titulo)} espera ${esc(antes.titulo)}`, '')).join('') +
      linha(s.semGenero.length, `<b>Sem ${mesa ? 'categoria' : 'gênero'}, sem cor na roda:</b> ${nomes(s.semGenero)}`, '<button class="btn mini" type="button" data-acao="completar" data-chave="s:completar">Completar</button>');
    $('saude').innerHTML = `<h3>Saúde da lista</h3>${html ? `<ul class="saude">${html}</ul>` : '<p>Tudo em ordem por aqui.</p>'}`;
    $('saude').dados = s;
  }
  JANELAS.ferramentas = () => { desenharFerramentas(); abrir('dlg-ferramentas'); };
  $('saude').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-saude]');
    if (!b) return;
    const s = $('saude').dados;
    const [acao, i] = b.dataset.saude.split(':');
    if (acao === 'repetido') {
      const [a, z] = s.parecidos[i];
      const fica = z.feitoEm && !a.feitoEm ? z : a;
      const sai = fica === a ? z : a;
      const antes = { ...fica };
      for (const k of ['plataforma', 'duracao', 'obs', 'ano', 'saga', 'ordem', 'audio', 'catalogo', 'nota', 'comentario', 'jogMin', 'jogMax', 'melhorCom', 'durMin', 'durMax', 'complexidade', 'idade', 'expansoes']) if (!fica[k] && sai[k]) fica[k] = sai[k];
      if (!fica.tags.length) fica.tags = sai.tags;
      if (sai.partidas) fica.partidas = core.limparPartidas([...(fica.partidas || []), ...sai.partidas]);
      const r = rol();
      const pos = r.itens.indexOf(sai);
      r.itens.splice(pos, 1);
      mudou();
      toast(`Ficou só ${fica.titulo}`, () => { for (const k of Object.keys(fica)) delete fica[k]; Object.assign(fica, antes); r.itens.splice(pos, 0, sai); });
    } else if (acao === 'vetados') {
      s.vetados.forEach((x) => { x.ativo = false; });
      mudou();
      toast(plural(s.vetados.length, 'item desativado', 'itens desativados'), () => s.vetados.forEach((x) => { x.ativo = true; }));
    } else {
      const antes = app.ses().filtros;
      app.ses().filtros = core.limparFiltros({ esquecidos: true });
      $('dlg-ferramentas').close();
      mudou();
      toast('Quem espera há mais tempo ganhou fatia maior', () => { app.ses().filtros = antes; });
    }
  });

  /* ================= Completar informações ================= */
  janela('dlg-completar', 'Completar informações', '<div id="completar"></div>', { pequena: true, form: 'form-completar', rodape: '<button class="btn" type="button" data-acao="completar-pular">Pular</button><button class="btn cheio" type="submit" id="completar-ok">Aprovar</button>' });
  let fila = [];
  let feitos = 0;
  let total = 0;
  ACOES.completar = () => {
    fila = rol().itens.filter((i) => listas.temFalta(i, info().especie)).map((i) => i.id);
    total = fila.length;
    feitos = 0;
    if (!total) return toast('Nada para completar nesta roleta');
    $('dlg-ferramentas').close();
    abrir('dlg-completar');
    desenharCompletar();
  };
  const daVez = () => app.achar(fila[0]);
  function proposta(item, x) {
    return { ...item, ...(x ? ideias.completar(item, x, plataformas(), est().config.tenho) : {}) };
  }
  let escolhido = null; // título do catálogo proposto para o item da vez
  function desenharCompletar() {
    while (fila.length && !daVez()) fila.shift();
    const i = daVez();
    if (!i) {
      $('dlg-completar').close();
      return toast(feitos ? `Pronto: ${plural(feitos, 'item completado', 'itens completados')}` : 'Revisão encerrada, nada mudou');
    }
    const r = ideias.reconhecer(i.titulo, tiposAqui());
    escolhido = ideias.doItem(i) || r.certo;
    formCompletar(i, r.opcoes);
  }
  function formCompletar(i, opcoes) {
    const p = proposta(i, escolhido);
    const andou = total - fila.length;
    const ops = plataformas();
    const sugeridos = generos.POR_TIPO[info().especie] || generos.POR_TIPO[info().tipo] || [];
    $('completar').innerHTML = `<div class="progresso" role="progressbar" aria-label="Progresso da revisão" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${andou}"><i style="width:${(andou / total) * 100}%"></i></div>
      <p>${andou + 1} de ${total}</p><h3 class="completar-titulo">${esc(i.titulo)}</h3>
      ${!escolhido && opcoes.length ? `<div class="chips" role="group" aria-label="Parecidos no catálogo">${opcoes.slice(0, 3).map((x) => `<button class="chip" type="button" data-parecido="${x.id}">${esc(x.titulo)} <small>${x.ano || ''}</small></button>`).join('')}</div>` : ''}
      ${escolhido ? `<p>${esc(escolhido.titulo)}${escolhido.ano ? `, ${escolhido.ano}` : ''}, do catálogo. ${app.ehMesa() ? 'Confira com a caixa: as edições variam.' : `Confira a plataforma: ela é de ${curadoria}.${curadoriaVelha}`}</p>` : opcoes.length ? '<p>É um destes? Se não for, preencha ou pule.</p>' : `<p>Não está no catálogo. Preencha o que souber, ou pule.</p><div class="linha-botoes">${ondeAssistir(i.titulo)}</div>`}
      <label class="campo"><span>${info().tipo === 'livre' || app.ehMesa() ? 'Categoria' : 'Gênero principal'}</span><input name="genero" type="text" maxlength="40" list="lista-completar" value="${esc(p.tags[0] || '')}"></label>
      <datalist id="lista-completar">${sugeridos.map((g) => `<option value="${esc(g)}"></option>`).join('')}</datalist>
      ${app.ehMesa() ? `<div class="tripla"><label class="campo"><span>Mínimo</span><input name="jogMin" type="number" min="1" max="99" inputmode="numeric" aria-label="Mínimo de jogadores" value="${p.jogMin || ''}"></label><label class="campo"><span>Máximo</span><input name="jogMax" type="number" min="1" max="99" inputmode="numeric" aria-label="Máximo de jogadores" value="${p.jogMax || ''}"></label>
      <label class="campo"><span>Minutos</span><input name="faixa" type="text" maxlength="20" placeholder="45 ou 30–60" value="${tabuleiro.textoFaixa(p)}"></label></div>
      <label class="campo"><span>Complexidade</span><select name="complexidade"><option value="">Não sei</option>${Object.entries(core.COMPLEXIDADES).map(([k, n]) => `<option value="${k}"${p.complexidade === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : `<div class="dupla"><label class="campo"><span>${info().onde}</span><select name="plataforma"><option value="">${info().semOnde}</option>${[...new Set([...ops, p.plataforma].filter(Boolean))].map((o) => `<option${o === p.plataforma ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
      <label class="campo"><span>${info().tipo === 'jogos' ? 'Horas' : 'Minutos'}</span><input name="duracao" type="number" min="0" step="any" inputmode="decimal" value="${p.duracao || ''}"></label></div>`}`;
  }
  $('completar').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-parecido]');
    if (b) { escolhido = catalogo.porId.get(b.dataset.parecido); formCompletar(daVez(), []); $('completar-ok').focus(); }
  });
  $('form-completar').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const i = daVez();
    const c = ev.target.elements;
    const p = proposta(i, escolhido);
    const g = c.genero.value.trim();
    const tags = g ? [g, ...p.tags.filter((t) => core.normalizar(t) !== core.normalizar(g))] : [];
    const antes = JSON.stringify(i);
    const n = (k) => Number(c[k].value) || null;
    Object.assign(i, core.criarItem({ ...p, tags, ...(app.ehMesa() ? { ...core.lerFaixa(c.faixa.value), jogMin: n('jogMin') || (n('jogMax') ? 1 : null), jogMax: n('jogMax'), complexidade: c.complexidade.value || null } : { plataforma: c.plataforma.value, duracao: c.duracao.value }) }));
    if (JSON.stringify(i) !== antes) feitos++;
    fila.shift();
    mudou();
    desenharCompletar();
  });
  ACOES['completar-pular'] = () => { fila.shift(); desenharCompletar(); };

  /* ================= Caixa de entrada ================= */
  janela('dlg-entrada', 'Caixa de entrada', '<p>O que você compartilha de outros aplicativos ou cola aqui espera a sua decisão. Nada entra na lista sozinho.</p><div class="linha-botoes"><button class="btn mini" type="button" data-acao="entrada-colar">Colar da área de transferência</button></div><label class="campo em-linha"><span>Adicionar em</span><select id="entrada-roleta"></select></label><ul class="previa entrada" id="entrada"></ul>');
  function guardarNaEntrada(texto) {
    const l = est().entrada || (est().entrada = []);
    const novos = String(texto).split(/\r?\n/).map((t) => core.texto(t, 500)).filter((t) => t && !l.some((x) => x.texto === t));
    l.unshift(...novos.map((t) => ({ id: core.novoId(), texto: t, em: new Date().toISOString() })));
    l.length = Math.min(l.length, 100);
    return novos.length;
  }
  function desenharEntrada() {
    const l = est().entrada || [];
    const atual = $('entrada-roleta').value;
    $('entrada-roleta').innerHTML = est().definicoes.map((d) => `<option value="${d.id}">${esc(d.nome)}</option>`).join('');
    $('entrada-roleta').value = est().roletas[atual] ? atual : est().aba;
    trocarHtml($('entrada'), l.length ? l.map((x) => {
      const lido = listas.lerCompartilhado(x.texto, [...est().plataformas.filmes, ...est().plataformas.jogos]);
      return `<li><span><b>${esc(lido ? lido.titulo : 'Link sem título')}</b><small>${esc(x.texto)}</small></span><span class="linha-botoes"><button class="btn mini cheio" type="button" data-entrar="${x.id}" data-chave="e:${x.id}">Conferir</button><button class="icone" type="button" data-descartar="${x.id}" aria-label="Descartar">${icone('lixo')}</button></span></li>`;
    }).join('') : '<li><span>Vazia. No celular com o app instalado, use Compartilhar em outro aplicativo e escolha Vem Girar!</span></li>');
  }
  JANELAS.entrada = () => { $('dlg-ferramentas').close(); desenharEntrada(); abrir('dlg-entrada'); };
  ACOES['entrada-colar'] = async () => { const t = await lerAreaDeTransferencia(); if (t && !guardarNaEntrada(t)) toast('Isso já estava aqui'); mudou(); };
  $('entrada').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const id = b.dataset.entrar || b.dataset.descartar;
    const x = (est().entrada || []).find((k) => k.id === id);
    if (!x) return;
    if (b.dataset.descartar) {
      const antes = est().entrada;
      est().entrada = antes.filter((k) => k !== x);
      mudou();
      return toast('Descartado', () => { est().entrada = antes; });
    }
    const destino = $('entrada-roleta').value;
    $('dlg-entrada').close();
    app.trocarAba(destino);
    const lido = listas.lerCompartilhado(x.texto, plataformas());
    abrirImportar(lido ? `${lido.titulo}${lido.plataforma ? ` (${lido.plataforma})` : ''}` : x.texto);
    desvio = new Set([id]);
  });
  /** O sw.js guarda o que outro aplicativo compartilhou; aqui passa para a caixa de entrada. */
  async function receberCompartilhado() {
    if (!('caches' in globalThis)) return;
    try {
      const c = await caches.open('vemgirar-entrada');
      let n = 0;
      for (const req of await c.keys()) { n += guardarNaEntrada(await (await c.match(req)).text()); await c.delete(req); }
      if (n) { mudou(); JANELAS.entrada(); }
    } catch (_) { /* sem armazenamento: nada a receber */ }
  }

  /* ================= Organizar ================= */
  function organizar(sim) {
    app.organizando = sim ? new Set() : null;
    $('dlg-ferramentas').close();
    if (sim) app.mostrarLista(true);
    app.desenharLista();
    desenharBarra();
    if (sim) $('barra-organizar').querySelector('button').focus();
  }
  ACOES.organizar = () => organizar(true);
  ACOES['organizar-fim'] = () => organizar(false);
  ACOES['organizar-todos'] = () => {
    const ids = [...$('lista').querySelectorAll('.item')].map((li) => li.dataset.id);
    const todos = ids.every((id) => app.organizando.has(id));
    ids.forEach((id) => (todos ? app.organizando.delete(id) : app.organizando.add(id)));
    app.desenharLista();
    desenharBarra();
  };
  function desenharBarra() {
    const b = $('barra-organizar');
    b.hidden = !app.organizando;
    if (b.hidden) return;
    for (const id of app.organizando) if (!app.achar(id)) app.organizando.delete(id);
    const n = app.organizando.size;
    trocarHtml(b, `<p role="status">${n ? plural(n, 'selecionado', 'selecionados') : 'Arraste pela alça ou marque vários'}</p><div class="linha-botoes"><button class="btn mini" type="button" data-acao="organizar-todos" data-chave="o:todos">Marcar todos</button>${n ? '<button class="btn mini cheio" type="button" data-acao="organizar-mudar" data-chave="o:mudar">Mudar</button>' : ''}<button class="btn mini" type="button" data-acao="organizar-fim" data-chave="o:fim">Concluir</button></div>`);
  }
  ganchos.desenhar.push(desenharBarra);
  janela('dlg-varios', 'Mudar vários', `<p id="varios-texto"></p><label class="campo"><span id="varios-genero-rotulo">Gênero principal</span><input name="genero" type="text" maxlength="40" list="lista-generos" placeholder="Não mudar"></label>
    <label class="campo"><span id="varios-onde"></span><select name="plataforma"></select></label>
    <label class="campo"><span>Status</span><select name="status"></select></label>`, { pequena: true, form: 'form-varios', rodape: '<button class="btn perigo" type="button" data-acao="varios-excluir">Excluir</button><button class="btn cheio" type="submit">Aplicar</button>' });
  ACOES['organizar-mudar'] = () => {
    const c = $('form-varios').elements;
    $('varios-texto').textContent = `Vale para ${plural(app.organizando.size, 'item', 'itens')}. O que ficar em “Não mudar” continua como está.`;
    $('varios-onde').textContent = info().onde;
    c.genero.value = '';
    $('varios-genero-rotulo').textContent = app.ehMesa() ? 'Categoria principal' : 'Gênero principal';
    c.plataforma.closest('label').hidden = app.ehMesa();
    c.plataforma.innerHTML = `<option value="*">Não mudar</option><option value="">${info().semOnde}</option>${plataformas().map((p) => `<option>${esc(p)}</option>`).join('')}`;
    c.status.innerHTML = app.ehMesa() ? '<option value="">Não mudar</option><option value="ativo">Na roleta (temos em casa)</option><option value="emprestado">Emprestado</option><option value="comprar">Quero comprar</option><option value="pausado">Desativado</option>' : `<option value="">Não mudar</option><option value="ativo">Na roleta</option><option value="pausado">Desativado</option><option value="feito">${esc(info().feito[0].toUpperCase() + info().feito.slice(1))}</option>`;
    abrir('dlg-varios');
  };
  $('form-varios').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = ev.target.elements;
    const itens = rol().itens.filter((i) => app.organizando.has(i.id));
    const antes = itens.map((i) => ({ ...i }));
    const g = core.texto(c.genero.value.split(',')[0], 40);
    for (const i of itens) {
      if (g) i.tags = core.lerTags([g, ...i.tags]);
      if (c.plataforma.value !== '*') i.plataforma = c.plataforma.value;
      if (app.ehMesa() && c.status.value) {
        if (c.status.value === 'pausado') i.ativo = false;
        else { i.ativo = true; delete i.situacao; if (c.status.value !== 'ativo') i.situacao = c.status.value; }
      } else if (c.status.value === 'feito') { if (!i.feitoEm) i.feitoEm = new Date().toISOString(); } else if (c.status.value) { i.feitoEm = null; i.ativo = c.status.value === 'ativo'; }
    }
    $('dlg-varios').close();
    app.organizando.clear();
    mudou();
    toast(`${plural(itens.length, 'item alterado', 'itens alterados')}`, () => itens.forEach((i, n) => { for (const k of Object.keys(i)) delete i[k]; Object.assign(i, antes[n]); }));
  });
  ACOES['varios-excluir'] = async () => {
    const ids = [...app.organizando];
    if (!await app.confirmar(`Excluir ${plural(ids.length, 'item', 'itens')}?`, 'Eles saem da lista. Dá para desfazer logo em seguida.', 'Excluir')) return;
    $('dlg-varios').close();
    app.organizando.clear();
    app.excluir(ids, plural(ids.length, 'item excluído', 'itens excluídos'));
  };

  /* ----- Arrastar, com mouse, dedo ou setas ----- */
  /** `aoSoltar(origem, vizinho, depois)` recebe os elementos; `espera` em ms evita brigar com a rolagem no toque. */
  function arrastavel(caixa, seletor, { alca, horizontal, espera = 0, aoSoltar }) {
    caixa.addEventListener('pointerdown', (ev) => {
      if (ev.button || app.girando) return;
      const pega = ev.target.closest(alca || seletor);
      const el = pega && pega.closest(seletor);
      if (!el) return;
      const inicio = { x: ev.clientX, y: ev.clientY };
      let ativo = false;
      let alvo = null;
      let rolar = 0;
      const atraso = ev.pointerType === 'mouse' ? 0 : espera;
      let liberado = !atraso;
      const relogio = atraso && setTimeout(() => { liberado = true; comecar(); }, atraso);
      const comecar = () => { ativo = true; el.classList.add('arrastando'); try { el.setPointerCapture(ev.pointerId); } catch (_) { /* ponteiro já solto */ } };
      const passo = () => { if (ativo && rolar) { (caixa.scrollHeight > caixa.clientHeight + 4 ? caixa : document.scrollingElement).scrollTop += rolar; requestAnimationFrame(passo); } };
      const mover = (e) => {
        if (e.pointerId !== ev.pointerId) return;
        const [dx, dy] = [e.clientX - inicio.x, e.clientY - inicio.y];
        if (!ativo) {
          if (Math.hypot(dx, dy) < 7) return;
          if (!liberado) return fim(e, true); // era rolagem
          comecar();
        }
        e.preventDefault();
        el.style.transform = horizontal ? `translateX(${dx}px)` : `translateY(${dy}px)`;
        caixa.querySelectorAll('.cai-antes, .cai-depois').forEach((x) => x.classList.remove('cai-antes', 'cai-depois'));
        const outros = [...caixa.querySelectorAll(seletor)].filter((x) => x !== el);
        alvo = null;
        for (const o of outros) {
          const r = o.getBoundingClientRect();
          const p = horizontal ? e.clientX : e.clientY;
          const [a, b] = horizontal ? [r.left, r.right] : [r.top, r.bottom];
          if (p >= a && p <= b) alvo = { el: o, depois: p > (a + b) / 2 };
        }
        if (alvo) alvo.el.classList.add(alvo.depois ? 'cai-depois' : 'cai-antes');
        const antes = rolar;
        rolar = horizontal ? 0 : e.clientY < 70 ? -9 : e.clientY > innerHeight - 70 ? 9 : 0;
        if (rolar && !antes) requestAnimationFrame(passo);
      };
      const bloquear = (e) => { if (ativo) e.preventDefault(); };
      const fim = (e, cancelou) => {
        clearTimeout(relogio);
        rolar = 0;
        removeEventListener('pointermove', mover);
        removeEventListener('pointerup', soltar);
        removeEventListener('pointercancel', cancelar);
        caixa.removeEventListener('touchmove', bloquear);
        el.classList.remove('arrastando');
        el.style.transform = '';
        caixa.querySelectorAll('.cai-antes, .cai-depois').forEach((x) => x.classList.remove('cai-antes', 'cai-depois'));
        if (!ativo) return;
        addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true }); // soltar não é clicar
        setTimeout(() => dispatchEvent(new Event('click')), 0);
        if (!cancelou && alvo) aoSoltar(el, alvo.el, alvo.depois);
        ativo = false;
      };
      const soltar = (e) => e.pointerId === ev.pointerId && fim(e);
      const cancelar = (e) => e.pointerId === ev.pointerId && fim(e, true);
      addEventListener('pointermove', mover, { passive: false });
      addEventListener('pointerup', soltar);
      addEventListener('pointercancel', cancelar);
      caixa.addEventListener('touchmove', bloquear, { passive: false });
    });
  }
  function moverItem(id, vizinho, depois) {
    const l = rol().itens;
    const antes = l.slice();
    const [i] = l.splice(l.findIndex((x) => x.id === id), 1);
    l.splice(l.findIndex((x) => x.id === vizinho) + (depois ? 1 : 0), 0, i);
    const r = rol();
    mudou();
    return () => { const pos = new Map(antes.map((x, n) => [x.id, n])); r.itens.sort((a, b) => (pos.get(a.id) ?? -1) - (pos.get(b.id) ?? -1)); };
  }
  arrastavel($('lista'), '.item', { alca: '[data-alca]', aoSoltar: (a, b, depois) => { const volta = moverItem(a.dataset.id, b.dataset.id, depois); toast('Ordem alterada', volta); } });
  $('lista').addEventListener('keydown', (ev) => {
    const alca = ev.target.closest('[data-alca]');
    const passo = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
    if (!alca || !passo) return;
    ev.preventDefault();
    const lis = [...$('lista').querySelectorAll('.item')].filter((x) => x.querySelector('[data-alca]'));
    const vizinho = lis[lis.indexOf(alca.closest('.item')) + passo];
    if (!vizinho) return;
    const { id } = alca.closest('.item').dataset;
    moverItem(id, vizinho.dataset.id, passo > 0);
    $('anuncio').textContent = `${app.achar(id).titulo} movido`;
  });
  function moverRoleta(id, vizinho, depois) {
    const l = est().definicoes;
    const antes = l.slice();
    const [d] = l.splice(l.findIndex((x) => x.id === id), 1);
    l.splice(l.findIndex((x) => x.id === vizinho) + (depois ? 1 : 0), 0, d);
    mudou();
    return () => { est().definicoes = antes.filter((x) => est().roletas[x.id]).concat(est().definicoes.filter((x) => !antes.includes(x))); };
  }
  arrastavel($('abas'), '.aba', { horizontal: true, espera: 350, aoSoltar: (a, b, depois) => toast('Roletas reordenadas', moverRoleta(a.dataset.id, b.dataset.id, depois)) });
  const deslocar = (passo) => {
    const l = est().definicoes;
    const v = l[l.findIndex((d) => d.id === est().aba) + passo];
    if (!v) return toast('Já está na ponta');
    moverRoleta(est().aba, v.id, passo > 0);
  };
  ACOES['roleta-antes'] = () => deslocar(-1);
  ACOES['roleta-depois'] = () => deslocar(1);

  /* ================= Busca em todas as roletas ================= */
  janela('dlg-busca', 'Buscar em todas as roletas', '<label class="busca"><svg class="i" aria-hidden="true"><use href="#i-busca"/></svg><input type="search" id="busca-geral" placeholder="Título, gênero, plataforma ou saga" aria-label="Buscar em todas as roletas"></label><ul class="previa achados-gerais" id="achados-gerais" aria-live="polite"></ul>');
  function buscarEmTudo() {
    const alvo = core.normalizar($('busca-geral').value);
    const achados = [];
    if (alvo) for (const d of est().definicoes) for (const i of est().roletas[d.id].itens) {
      const titulo = core.normalizar(i.titulo);
      const tudo = core.normalizar([i.titulo, ...i.tags, i.plataforma, i.obs, i.saga || ''].join(' '));
      if (alvo.split(' ').every((p) => tudo.includes(p))) achados.push({ d, i, ordem: titulo.startsWith(alvo) ? 0 : titulo.includes(alvo) ? 1 : 2 });
    }
    achados.sort((a, b) => a.ordem - b.ordem || app.alfabetica(a.i.titulo, b.i.titulo));
    $('achados-gerais').innerHTML = achados.length ? achados.slice(0, 60).map(({ d, i }) => `<li><button type="button" data-ir="${d.id}" data-id="${i.id}"><span><b>${esc(i.titulo)}</b><small>${[i.tags[0], i.plataforma].filter(Boolean).map(esc).join(' · ')}</small></span><span>${esc(d.nome)}${i.feitoEm ? `, ${core.descrever(d).feito}` : i.situacao ? `, ${core.SITUACOES[i.situacao].toLowerCase()}` : i.ativo ? '' : ', desativado'}</span></button></li>`).join('') + (achados.length > 60 ? `<li>e mais ${achados.length - 60}</li>` : '')
      : `<li>${alvo ? 'Nada encontrado em nenhuma roleta.' : 'Comece a escrever.'}</li>`;
  }
  JANELAS['busca-geral'] = () => { $('busca-geral').value = ''; buscarEmTudo(); abrir('dlg-busca'); $('busca-geral').focus(); };
  $('busca-geral').addEventListener('input', buscarEmTudo);
  $('dlg-busca').addEventListener('keydown', (ev) => {
    const bs = [...$('achados-gerais').querySelectorAll('button')];
    const n = bs.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); (bs[n + 1] || bs[0] || $('busca-geral')).focus(); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); (bs[n - 1] || $('busca-geral')).focus(); } else if (ev.key === 'Enter' && n < 0 && bs[0]) { ev.preventDefault(); bs[0].click(); }
  });
  $('achados-gerais').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ir]');
    if (!b) return;
    $('dlg-busca').close();
    app.trocarAba(b.dataset.ir);
    const i = app.achar(b.dataset.id);
    if (i) app.abrirItem(i);
  });
  document.addEventListener('keydown', (ev) => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'k') return;
    ev.preventDefault(); // no navegador, Ctrl+K iria para a barra de endereço
    if (!app.girando && !document.querySelector('dialog[open]')) JANELAS['busca-geral']();
  });

  /* ================= Próxima parte da saga ================= */
  ganchos.feito.push((item) => {
    const x = listas.proximaParte(item, est());
    if (!x) return;
    const id = est().aba;
    $('dlg-nota').addEventListener('close', () => toast(`${x.titulo} vem depois. Colocar na fila?`, null, { rotulo: 'Adicionar', fazer: () => {
      app.trocarAba(id);
      app.adicionar([ideias.paraItem(x, plataformas(), est().config.tenho, 'saga')]);
    } }), { once: true });
  });

  ganchos.desenhar.push(() => {
    const n = rol().itens.filter((i) => listas.temFalta(i, info().especie)).length + (est().entrada || []).length;
    $('conta-lista').hidden = !n;
    $('conta-lista').textContent = n;
    if ($('dlg-ferramentas').open) desenharFerramentas();
    if ($('dlg-entrada').open) desenharEntrada();
  });
  app.telas = { cartao, guardarNaEntrada, receberCompartilhado, curadoria, curadoriaVelha };
  receberCompartilhado();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) receberCompartilhado(); });
  app.desenharTudo();
})();
