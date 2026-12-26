/* Vem Girar! — formulário completo de um item e a janela de nota. */
(function () {
  'use strict';
  const { app, core, generos, decisao, tabuleiro } = globalThis.GA;
  const { $, esc, icone, etiqueta, plural, alfabetica, diaLocal, tema, toast, abrir, trocarHtml, avisar, mudou, rol, info, ehMesa, plataformas, adicionar, podeAdicionar, preencher, resumoDo, eu, ganchos, fItem } = app;
  const est = () => app.estado;

  /* ----- Formulário completo ----- */
  let editando = null;

  function abrirItem(item) {
    editando = item || null;
    const jogos = info().tipo === 'jogos';
    $('item-cabeca').textContent = item ? 'Editar item' : `Adicionar em ${info().nome}`;
    $('item-salvar').textContent = item ? 'Salvar' : 'Adicionar';
    $('item-rotulo-duracao').textContent = jogos ? 'Horas estimadas' : info().subtipo === 'series' ? 'Minutos por episódio' : 'Duração em minutos';
    const c = fItem.elements;
    const atual = item ? item.plataforma : '';
    const ops = plataformas().slice();
    if (atual && !ops.includes(atual)) ops.push(atual);
    $('item-rotulo-onde').textContent = info().onde;
    c.plataforma.innerHTML = `<option value="">${info().semOnde}</option>` +
      ops.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('') + `<option value="+nova">${info().tipo === 'livre' ? 'Novo local…' : 'Nova plataforma…'}</option>`;
    c.plataforma.value = atual;
    c.novaPlataforma.value = '';
    $('campo-nova-plataforma').hidden = true;
    c.titulo.value = item ? item.titulo : '';
    c.duracao.value = item && item.duracao ? item.duracao : '';
    const livre = info().tipo === 'livre';
    $('item-rotulo-genero').textContent = livre || ehMesa() ? 'Categoria principal' : 'Gênero principal';
    $('item-rotulo-outros').textContent = livre || ehMesa() ? 'Outras categorias' : 'Outros gêneros';
    c.genero.value = item ? generos.principal(item) : '';
    c.outros.value = item ? item.tags.slice(1).join(', ') : '';
    // Sugestões: as conhecidas do tipo e as que a pessoa já usou em roletas parecidas.
    const usados = est().definicoes.filter((d) => d.tipo === info().tipo && decisao.ehMesa(d) === ehMesa()).flatMap((d) => est().roletas[d.id].itens.flatMap((x) => x.tags));
    const vistos = new Map([...(generos.POR_TIPO[info().especie] || generos.POR_TIPO[info().tipo]), ...usados].map((g) => [core.normalizar(g), g]).reverse());
    $('lista-generos').innerHTML = [...vistos.values()].sort(alfabetica).map((g) => `<option value="${esc(g)}"></option>`).join('');
    generoVisto = null;
    mostrarCorDoItem();
    c.peso.value = String(item ? item.peso : 1);
    c.obs.value = item ? item.obs : '';
    const a = (item && item.andamento) || {};
    const jogo = info().tipo === 'jogos';
    c.ano.value = (item && item.ano) || '';
    c.saga.value = (item && item.saga) || '';
    c.ordem.value = (item && item.ordem) || '';
    c.audio.value = (item && item.audio) || '';
    c.comecou.checked = !!(item && item.andamento);
    for (const k of ['temporada', 'episodio', 'horas', 'progresso']) c[k].value = a[k] || '';
    $('campo-audio').hidden = jogo || livre;
    $('andamento-serie').hidden = jogo || livre;
    $('andamento-horas').hidden = !jogo;
    $('linha-comecou').hidden = livre || !!(item && item.feitoEm);
    $('campos-andamento').hidden = $('linha-comecou').hidden || !c.comecou.checked;
    $('item-mais').open = !!(item && (item.andamento || item.saga || item.audio));
    $('item-mais').hidden = livre || ehMesa();
    $('linha-comecou').hidden = $('linha-comecou').hidden || ehMesa();
    $('campos-mesa').hidden = !ehMesa();
    $('linha-onde').hidden = ehMesa();
    if (ehMesa()) tabuleiro.preencherForm(c, item || {});
    $('lista-sagas').innerHTML = [...new Set(rol().itens.map((x) => x.saga).filter(Boolean))].sort(alfabetica).map((s) => `<option value="${esc(s)}"></option>`).join('');
    erroItem('');
    abrir('dlg-item');
    avisar('abriuItem', item || null);
    c.titulo.focus();
  }
  fItem.elements.comecou.addEventListener('change', (ev) => { $('campos-andamento').hidden = !ev.target.checked; });
  let generoVisto = null;
  const generoDoForm = () => fItem.elements.genero.value.split(',')[0].trim();
  function mostrarCorDoItem() {
    const c = fItem.elements;
    const g = generoDoForm();
    const k = g && generos.chave(g);
    // Ao trocar de gênero, mostra a letra que já vale para ele.
    if (k !== generoVisto) {
      generoVisto = k;
      const salva = (k && est().config.letras[k]) || '';
      for (const r of c.letra) r.checked = r.value === salva; // c.letra.value = '' não marca nada no Chromium
    }
    $('item-letra').hidden = !g;
    $('item-amostra').innerHTML = g ? etiqueta(g, c.letra.value) : '';
    $('item-cor').style.setProperty('--g', g ? generos.cor(g, tema()) : 'transparent');
  }
  fItem.elements.genero.addEventListener('input', mostrarCorDoItem);
  $('item-letra').addEventListener('change', mostrarCorDoItem);
  function erroItem(msg) {
    $('item-erro').textContent = msg;
    $('item-erro').hidden = !msg;
    fItem.elements.titulo.setAttribute('aria-invalid', String(!!msg));
  }
  fItem.elements.plataforma.addEventListener('change', (ev) => {
    const nova = ev.target.value === '+nova';
    $('campo-nova-plataforma').hidden = !nova;
    if (nova) fItem.elements.novaPlataforma.focus();
  });
  fItem.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const c = fItem.elements;
    const titulo = c.titulo.value.trim();
    if (!titulo) { erroItem('Escreva o título para continuar.'); return c.titulo.focus(); }
    erroItem('');
    // Só pergunta sobre repetido quando o título é novo ou mudou.
    const mudouTitulo = !editando || core.normalizar(editando.titulo) !== core.normalizar(titulo);
    if (mudouTitulo && !await podeAdicionar(titulo, editando && editando.id)) return;
    let plataforma = c.plataforma.value;
    if (plataforma === '+nova') plataforma = incluirPlataforma(c.novaPlataforma.value);
    const dados = {
      titulo, plataforma, tags: `${c.genero.value},${c.outros.value}`, duracao: String(c.duracao.value).replace(',', '.'),
      peso: Number(c.peso.value), obs: c.obs.value,
      ano: c.ano.value || null, audio: c.audio.value || null, saga: c.saga.value || null, ordem: String(c.ordem.value).replace(',', '.') || null,
      andamento: !$('linha-comecou').hidden && c.comecou.checked ? { temporada: c.temporada.value, episodio: c.episodio.value, horas: String(c.horas.value).replace(',', '.'), progresso: c.progresso.value, desde: editando && editando.andamento && editando.andamento.desde } : null
    };
    if (ehMesa()) Object.assign(dados, tabuleiro.lerForm(c), { tags: [generos.nomeOficial(generoDoForm()), c.outros.value].join(',') });
    const generoDaLetra = generoDoForm();
    if (generoDaLetra) {
      const k = generos.chave(generoDaLetra);
      if (c.letra.value) est().config.letras[k] = c.letra.value; else delete est().config.letras[k];
    }
    const alvo = editando;
    $('dlg-item').close();
    if (alvo) {
      // Trocar o título desfaz o vínculo com o catálogo: agora é outra obra.
      const limpo = core.criarItem({ ...alvo, ...dados, ...(mudouTitulo ? { catalogo: null } : {}), exemplo: false });
      for (const k of Object.keys(alvo)) if (!(k in limpo)) delete alvo[k];
      Object.assign(alvo, limpo);
      mudou();
      toast('Alterações salvas');
    } else {
      // O que a pessoa mexeu no formulário vence, inclusive o que ela deixou vazio de propósito.
      const { certo, preenchido } = preencher(dados);
      if (certo) for (const k of tocados) if (k in preenchido) preenchido[k] = dados[k];
      const novo = core.criarItem(preenchido);
      adicionar([novo]);
      toast(certo && resumoDo(novo) ? `${novo.titulo} entrou com ${resumoDo(novo)}` : `${novo.titulo} entrou na roleta`, null, certo ? { rotulo: 'Corrigir', fazer: () => abrirItem(novo) } : null);
    }
  });

  const tocados = new Set();
  const CAMPO = { genero: 'tags', outros: 'tags', plataforma: 'plataforma', novaPlataforma: 'plataforma', duracao: 'duracao', ano: 'ano', audio: 'audio', saga: 'saga', ordem: 'ordem',
    jogMin: 'jogMin jogMax', jogMax: 'jogMin jogMax', solo: 'jogMin jogMax', melhorCom: 'melhorCom', faixa: 'duracao durMin durMax', idade: 'idade', complexidade: 'complexidade' };
  for (const tipo of ['input', 'change']) fItem.addEventListener(tipo, (ev) => { if (ev.isTrusted && CAMPO[ev.target.name]) CAMPO[ev.target.name].split(' ').forEach((k) => tocados.add(k)); });
  ganchos.abriuItem.push(() => tocados.clear());

  function incluirPlataforma(nome) {
    const limpo = nome.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!limpo) return '';
    const existe = plataformas().find((p) => core.normalizar(p) === core.normalizar(limpo));
    if (!existe) plataformas().push(limpo);
    return existe || limpo;
  }

  /* ----- Nota ----- */
  let avaliando = null;
  let notas = [0]; // uma, ou duas no modo de duas pessoas
  const avaliadores = () => (eu() ? [eu()] : est().config.dois && est().config.dois.ligado ? est().config.dois.nomes : null);
  let aoFecharNota = null;

  function abrirNota(item, depois) {
    avaliando = item;
    const dois = avaliadores();
    notas = dois ? dois.map((n) => (item.notas ? item.notas[n] || 0 : item.nota)) : [item.nota];
    aoFecharNota = depois || null;
    $('nota-cabeca').textContent = item.titulo;
    $('nota-rotulo-data').textContent = `Dia em que foi ${info().feito}`;
    const c = $('form-nota').elements;
    c.comentario.value = item.comentario;
    c.data.value = diaLocal(item.feitoEm);
    c.data.max = diaLocal(new Date().toISOString());
    desenharEstrelas();
    abrir('dlg-nota');
  }
  function desenharEstrelas() {
    const dois = avaliadores();
    $('nota-legenda').textContent = dois && dois.length > 1 ? 'Nota de cada um' : 'Sua nota';
    const media = notas.filter(Boolean);
    trocarHtml($('estrelas'), notas.map((nota, p) => `<div class="estrelas-linha">${dois && dois.length > 1 ? `<span>${esc(dois[p])}</span>` : ''}<div class="estrelas" role="group"${dois ? ` aria-label="Nota de ${esc(dois[p])}"` : ''}>${[1, 2, 3, 4, 5].map((n) =>
      `<button type="button" data-pessoa="${p}" data-nota="${n}" data-chave="n${p}-${n}" class="${n <= nota ? 'cheia' : ''}" aria-pressed="${n === nota}" aria-label="${plural(n, 'estrela', 'estrelas')}">${icone('estrela')}</button>`).join('')}</div></div>`).join('') +
      (dois && media.length === 2 ? `<p>Média de vocês: ${((media[0] + media[1]) / 2).toLocaleString('pt-BR')}</p>` : ''));
  }
  $('estrelas').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-nota]');
    if (!b) return;
    const [p, n] = [Number(b.dataset.pessoa), Number(b.dataset.nota)];
    notas[p] = n === notas[p] ? 0 : n; // tocar de novo tira a nota
    desenharEstrelas();
  });
  $('form-nota').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = ev.target.elements;
    const dois = avaliadores();
    const dadas = notas.filter(Boolean);
    const media = (l) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0);
    avaliando.nota = media(dadas);
    if (dois) {
      const todas = Object.fromEntries(Object.entries({ ...avaliando.notas, ...Object.fromEntries(dois.map((n, i) => [n, notas[i]])) }).filter((x) => x[1]));
      if (Object.keys(todas).length) avaliando.notas = todas; else delete avaliando.notas;
      if (eu()) avaliando.nota = media(Object.values(todas));
    } else if (avaliando.notas && avaliando.nota) delete avaliando.notas; // nota única dada depois substitui as separadas
    avaliando.comentario = c.comentario.value.trim();
    // Só troca a data se ela foi alterada, para não perder a hora original.
    if (c.data.value && c.data.value !== diaLocal(avaliando.feitoEm)) avaliando.feitoEm = new Date(c.data.value + 'T12:00:00').toISOString();
    $('dlg-nota').close();
    mudou();
  });
  $('dlg-nota').addEventListener('close', () => { const f = aoFecharNota; aoFecharNota = null; if (f) f(); });

  Object.assign(app, { abrirItem, abrirNota, desenharEstrelas, incluirPlataforma });
})();
