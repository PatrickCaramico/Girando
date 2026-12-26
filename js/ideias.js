/* Vem Girar! — ideias: busca no catálogo, preenchimento, sugestões que aprendem com o gosto, coleções, modelos e nomes.
   Sem DOM e sem rede: tudo é calculado aqui, com o que já está neste aparelho. Testado no Node. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const { normalizar, criarItem } = GA.core;
  const { lista, porId } = GA.catalogo;
  const { chave, principal } = GA.generos;
  const DIA = 86400000;

  /* ---------- Busca tolerante ---------- */
  const VAZIAS = new Set(['o', 'a', 'os', 'as', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'um', 'uma', 'the', 'of', 'and', 'no', 'na']);
  const separadas = new Map(); // os nomes do catálogo são comparados a cada letra digitada
  const palavras = (t) => {
    if (separadas.has(t)) return separadas.get(t);
    const todas = normalizar(t).split(' ').filter(Boolean);
    const fortes = todas.filter((p) => !VAZIAS.has(p));
    if (separadas.size > 5000) separadas.clear();
    separadas.set(t, fortes.length ? fortes : todas);
    return separadas.get(t);
  };
  /** Distância de edição com troca de letras vizinhas; para assim que passa do limite. */
  function distancia(a, b, limite) {
    if (Math.abs(a.length - b.length) > limite) return limite + 1;
    let [antes2, antes] = [[], Array.from({ length: b.length + 1 }, (_, i) => i)];
    for (let i = 1; i <= a.length; i++) {
      const linha = [i];
      for (let j = 1; j <= b.length; j++) {
        const troca = a[i - 1] === b[j - 1] ? 0 : 1;
        linha[j] = Math.min(antes[j] + 1, linha[j - 1] + 1, antes[j - 1] + troca);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) linha[j] = Math.min(linha[j], antes2[j - 2] + 1);
      }
      if (Math.min(...linha) > limite) return limite + 1;
      [antes2, antes] = [antes, linha];
    }
    return antes[b.length];
  }
  function parecida(p, alvo, ultima) {
    if (p === alvo) return 1;
    if (/^\d+$/.test(p) || /^\d+$/.test(alvo)) return 0; // "Parte 1" e "Parte 2" não são erro de digitação
    if (ultima && p.length > 1 && alvo.startsWith(p)) return 0.9; // ainda escrevendo
    const limite = p.length >= 8 ? 2 : p.length >= 4 ? 1 : 0;
    const d = limite ? distancia(p, alvo, limite) : 9;
    return d <= limite ? 0.85 - 0.1 * (d - 1) : 0;
  }
  function pontuar(busca, nome) {
    const [q, n] = [palavras(busca), palavras(nome)];
    if (!q.length) return 0;
    const livres = n.slice();
    let achou = 0;
    let total = 0;
    q.forEach((p, i) => {
      total += p.length;
      let melhor = [0, -1];
      livres.forEach((alvo, k) => { const s = parecida(p, alvo, i === q.length - 1); if (s > melhor[0]) melhor = [s, k]; });
      if (melhor[1] >= 0) { achou += melhor[0] * p.length; livres.splice(melhor[1], 1); }
    });
    const tamanho = n.join('').length;
    const coberto = tamanho ? (tamanho - livres.join('').length) / tamanho : 0;
    return 0.75 * (achou / total) + 0.25 * coberto;
  }
  /** Que tipos do catálogo servem para esta roleta. */
  const tiposDe = (def) => (def.subtipo === 'tabuleiro' ? ['tabuleiro'] : def.tipo === 'jogos' ? ['jogos'] : def.subtipo === 'series' ? ['series', 'filmes'] : def.tipo === 'filmes' ? ['filmes', 'series'] : []);

  function buscar(texto, tipos, max = 6) {
    if (normalizar(texto).length < 2) return [];
    const alvo = normalizar(texto);
    return lista.filter((x) => tipos.includes(x.tipo)).map((x) => {
      const igual = x.nomes.findIndex((n) => normalizar(n) === alvo);
      const pontos = igual === 0 ? 1.2 : igual > 0 ? 1.1 : Math.max(...x.nomes.map((n) => pontuar(texto, n)));
      return { x, pontos: pontos + (x.tipo === tipos[0] ? 0.02 : 0) };
    }).filter((r) => r.pontos >= 0.7).sort((a, b) => b.pontos - a.pontos || a.x.titulo.localeCompare(b.x.titulo, 'pt-BR')).slice(0, max);
  }

  /** O único título do catálogo escrito exatamente assim. É o mesmo que `reconhecer` acharia, sem comparar com todos. */
  function exato(texto, tipos) {
    const alvo = normalizar(texto);
    const iguais = lista.filter((x) => tipos.includes(x.tipo) && normalizar(x.titulo) === alvo);
    return iguais.length === 1 ? iguais[0] : null;
  }

  /** `certo` só quando não há dúvida; havendo mais de um parecido, devolve as opções e quem escolhe é a pessoa. */
  function reconhecer(texto, tipos) {
    const ano = (String(texto).match(/\((\d{4})\)\s*$/) || [])[1];
    const limpo = ano ? String(texto).replace(/\s*\(\d{4}\)\s*$/, '') : texto;
    let r = buscar(limpo, tipos);
    if (ano && r.some((k) => k.x.ano === Number(ano))) r = r.filter((k) => k.x.ano === Number(ano));
    const [a, b] = r;
    if (!a) return { certo: null, opcoes: [] };
    const titulo = normalizar(a.x.titulo) === normalizar(limpo);
    const mesmoTitulo = titulo && b && normalizar(b.x.titulo) === normalizar(limpo);
    // "Duna" sozinho serve para as duas partes: é dúvida, mesmo que uma delas tenha esse apelido.
    const serveOutro = r.slice(1).some((k) => k.x.nomes.some((n) => normalizar(n).startsWith(normalizar(limpo) + ' ')));
    const certo = !mesmoTitulo && (titulo || (!serveOutro && a.pontos >= 0.85 && (!b || a.pontos - b.pontos >= 0.15)));
    return { certo: certo ? a.x : null, opcoes: r.map((k) => k.x) };
  }

  /* ---------- Preenchimento ---------- */
  /** Só o que falta no item; o que a pessoa já escreveu nunca é trocado. `minhas`: plataformas que ela usa. */
  function completar(item, x, minhas = [], tenho = []) {
    const novo = {};
    if (!(item.tags || []).length) novo.tags = x.tags.slice();
    if (!item.duracao && x.duracao) novo.duracao = x.duracao;
    if (!item.plataforma && x.plataformas.length) {
      const serve = x.plataformas.filter((p) => minhas.some((m) => normalizar(m) === normalizar(p)));
      const p = serve.find((s) => tenho.some((m) => normalizar(m) === normalizar(s))) || (serve.length === 1 || x.tipo !== 'jogos' ? serve[0] : '');
      if (p) novo.plataforma = minhas.find((m) => normalizar(m) === normalizar(p));
    }
    if (!item.ano && x.ano) novo.ano = x.ano;
    if (!item.audio && x.audio) novo.audio = x.audio;
    if (!item.saga && x.saga) { novo.saga = x.saga; novo.ordem = x.ordem; }
    if (!item.jogMin && !item.jogMax) for (const k of ['jogMin', 'jogMax', 'melhorCom']) if (x[k]) novo[k] = x[k];
    if (novo.duracao && x.durMin) { novo.durMin = x.durMin; novo.durMax = x.durMax; }
    for (const k of ['complexidade', 'idade']) if (!item[k] && x[k]) novo[k] = x[k];
    if (!item.catalogo) novo.catalogo = x.id;
    return novo;
  }
  const paraItem = (x, minhas, tenho, origem) => criarItem({ titulo: x.titulo, ...completar({}, x, minhas, tenho), origem, criadoEm: new Date().toISOString() });
  /** Uma vez só por conjunto de dados: classifica os filmes da lista inicial que ainda estão na Juntos.
      Mexe apenas em gênero e duração vazios; na lista recém-criada (`nova`), diz também a saga. Filme da lista sem plataforma
      fica sem: o Patrick preferiu preencher depois. Devolve os itens que mudaram. */
  function classificarInicial(estado, nova = false) {
    if (estado.config.listaClassificada) return [];
    estado.config.listaClassificada = true;
    const iniciais = new Set(GA.core.lerLista(GA.LISTA_INICIAL, GA.PLATAFORMAS.filmes).map((i) => normalizar(i.titulo)));
    return estado.roletas.juntos.itens.filter((item) => {
      if (!iniciais.has(normalizar(item.titulo))) return false;
      const certo = exato(item.titulo, ['filmes']) || reconhecer(item.titulo, ['filmes']).certo;
      if (!certo) return false;
      const { tags, duracao, saga, ordem } = completar(item, certo);
      const novo = Object.fromEntries(Object.entries({ tags, duracao, ...(nova && { saga, ordem }) }).filter(([, v]) => v));
      Object.assign(item, novo);
      return Object.keys(novo).length > 0;
    });
  }
  /* ----- Destruição Final 1 e 2 -----
     Até 26/12/2026 a lista inicial tinha um único "Destruição Final". Quem já usava recebe a correção uma vez. */
  const { MARCA_JUNTOS } = GA.core;
  const ID_DOIS = 'juntos-destruicao-final-2'; // igual em todo aparelho: dois que se corrigem sozinhos têm o mesmo item, não dois
  const NOME_ANTIGO = 'destruicao final';
  const parte = (n) => lista.find((x) => x.saga === 'Destruição Final' && x.ordem === n);
  const ehAntigo = (i) => normalizar(i.titulo) === NOME_ANTIGO;
  const criarDois = () => criarItem({ ...paraItem(parte(2), GA.PLATAFORMAS.filmes, [], 'lista'), id: ID_DOIS, criadoEm: '2026-12-26T00:00:00.000Z' });
  const acharParte = (itens, x) => itens.find((i) => !ehAntigo(i) && (i.catalogo === x.id || x.nomes.some((n) => normalizar(n) === normalizar(i.titulo))));
  /** Renomeia o item que já existe e completa só o que está vazio. Devolve true se renomeou. */
  function renomearUm(itens) {
    let um = acharParte(itens, parte(1));
    const antigo = !um && itens.find(ehAntigo);
    if (antigo) { um = antigo; um.titulo = parte(1).titulo; }
    if (um) Object.assign(um, completar(um, parte(1), GA.PLATAFORMAS.filmes));
    return !!antigo;
  }
  /** Uma vez só por roleta. Não remove nada, e quem apagar o 2 depois não o vê voltar. Devolve true se a lista mudou. */
  function acertarJuntos(estado) {
    const { itens, config } = estado.roletas.juntos;
    if (config[MARCA_JUNTOS]) return false;
    config[MARCA_JUNTOS] = true;
    if (!itens.length) return false; // lista esvaziada de propósito
    const renomeou = renomearUm(itens);
    const dois = itens.find((i) => i.id === ID_DOIS) || acharParte(itens, parte(2));
    if (dois) { Object.assign(dois, completar(dois, parte(2), GA.PLATAFORMAS.filmes)); return renomeou; }
    itens.splice(itens.indexOf(acharParte(itens, parte(1))) + 1, 0, criarDois());
    return true;
  }
  /** O 2 como a correção o criou, sem nenhuma mudança da pessoa? */
  function doisIntocado(item) {
    const novo = criarDois();
    const campos = new Set([...Object.keys(novo), ...Object.keys(item)]);
    campos.delete('quem');
    for (const k of ['nota', 'comentario']) if (!(k in item)) campos.delete(k); // na roleta compartilhada vão à parte
    return [...campos].every((k) => JSON.stringify(item[k]) === JSON.stringify(novo[k]));
  }

  const doItem = (item) => porId.get(item.catalogo) || null;

  /* ---------- Gosto ---------- */
  const familia = (tipo) => (tipo === 'jogos' || tipo === 'tabuleiro' ? tipo : 'telas'); // filmes e séries contam para o mesmo gosto
  /** Quanto cada gênero agrada, só com notas, aceites, vetos e recusas daqui. */
  function gosto(estado, tipo) {
    const g = new Map();
    const soma = (tag, n, nota) => {
      const k = chave(tag);
      const v = g.get(k) || { nome: tag, pontos: 0, cinco: 0, notas: [], vetos: 0 };
      v.pontos += n;
      if (nota) v.notas.push(nota);
      if (nota === 5) v.cinco++;
      if (n < 0 && !nota) v.vetos++;
      g.set(k, v);
    };
    const espalhar = (tags, n, nota) => (tags || []).slice(0, 3).forEach((t, i) => soma(t, i ? n / 2 : n, i ? 0 : nota));
    const duracoes = [];
    for (const d of estado.definicoes) {
      if (d.tipo === 'livre' || familia(d.subtipo || d.tipo) !== familia(tipo)) continue;
      const r = estado.roletas[d.id];
      const itens = new Map(r.itens.map((i) => [i.id, i]));
      for (const i of r.itens) {
        if (i.partidas && d.subtipo === 'tabuleiro') { // a diversão de cada partida; voltar para a mesa também é elogio
          const n = i.partidas.map((p) => p.nota).filter(Boolean);
          const media = n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0;
          espalhar(i.tags, (media ? media - 2.5 : 0.4) + Math.min(1, (i.partidas.length - 1) * 0.2), Math.round(media));
        }
        if (!i.feitoEm) continue;
        espalhar(i.tags, i.nota ? i.nota - 2.5 : 0.4, i.nota);
        if (i.duracao && (!i.nota || i.nota >= 4) && d.subtipo !== 'series') duracoes.push(i.duracao);
      }
      for (const h of r.historico) {
        const i = itens.get(h.itemId);
        if (i && h.acao === 'vetado') espalhar(i.tags, -0.8);
        else if (i && h.acao === 'aceito') espalhar(i.tags, 0.5);
      }
    }
    for (const id of Object.keys((estado.ideias && estado.ideias.recusados) || {})) {
      const x = porId.get(id);
      if (x && familia(x.tipo) === familia(tipo)) espalhar(x.tags, -0.6);
    }
    duracoes.sort((a, b) => a - b);
    return { generos: g, duracao: duracoes.length >= 3 ? duracoes[duracoes.length >> 1] : null };
  }

  /** Títulos que já estão em alguma roleta, vistos ou não. */
  function conhecidos(estado) {
    const s = new Set();
    for (const r of Object.values(estado.roletas)) for (const i of r.itens) { s.add(normalizar(i.titulo)); if (i.catalogo) s.add('#' + i.catalogo); }
    return s;
  }
  const disponivel = (x, estado, vistos, agora) => {
    const { recusados = {}, depois = {} } = estado.ideias || {};
    return !vistos.has('#' + x.id) && !x.nomes.some((n) => vistos.has(normalizar(n))) && !Object.hasOwn(recusados, x.id) &&
      !(Object.hasOwn(depois, x.id) && new Date(depois[x.id]) > agora);
  };

  function sorteFixa(t) { // número de 0 a 1 que só depende do texto: a mesma lista o dia todo, outra amanhã
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  }
  const PLURAL = { terror: 'filmes de terror', romance: 'romances', comedia: 'comédias', drama: 'dramas', acao: 'ação', suspense: 'suspenses', animacao: 'animações', aventura: 'aventuras', musical: 'musicais', documentario: 'documentários' };
  const NA_MESA = { party: 'jogos de festa', cooperativo: 'jogos cooperativos', familia: 'jogos em família', cartas: 'jogos de cartas', dados: 'jogos de dados', deducao: 'jogos de dedução', abstrato: 'jogos abstratos' };
  const emPlural = (tag, tipo) => (tipo === 'tabuleiro' ? NA_MESA[chave(tag)] || `jogos de ${tag.toLowerCase()}` : (tipo !== 'jogos' && PLURAL[chave(tag)]) || tag.toLowerCase());

  /**
   * Ideias em ordem. O resultado só depende dos dados e do dia: sem sorteio escondido.
   * filtros: { tipos, colecao, agora, max }
   */
  function sugerir(estado, { tipos, colecao, agora = new Date(), max = 12, roleta, jogadores } = {}) {
    const vistos = conhecidos(estado);
    const tenho = (estado.config.tenho || []).map(normalizar);
    const gostos = {};
    const dia = Math.floor((agora - agora.getTimezoneOffset() * 60000) / DIA);
    const saida = [];
    for (const x of lista) {
      if (!tipos.includes(x.tipo) || (colecao && !naColecao(x, colecao)) || !disponivel(x, estado, vistos, agora)) continue;
      if (x.tipo === 'tabuleiro' && !GA.core.serveParaJogadores(x, jogadores)) continue;
      // Continuação só depois que a parte anterior existir por aqui: ninguém começa pelo capítulo dois.
      if (x.saga && x.ordem > 1) {
        const antes = lista.filter((y) => y.saga === x.saga && y.ordem < x.ordem);
        if (antes.length && !antes.some((y) => vistos.has('#' + y.id) || y.nomes.some((n) => vistos.has(normalizar(n))))) continue;
      }
      const g = gostos[familia(x.tipo)] || (gostos[familia(x.tipo)] = gosto(estado, x.tipo));
      const motivos = [];
      let pontos = sorteFixa(`${x.id}:${dia}`) * 1.5;
      x.tags.slice(0, 3).forEach((t, i) => {
        const v = g.generos.get(chave(t));
        if (!v) return;
        const forca = Math.max(-4, Math.min(4, v.pontos)) * (i ? 0.4 : 0.8);
        pontos += forca;
        if (forca <= 0.3) return;
        const nome = emPlural(t, x.tipo);
        motivos.push([forca, v.cinco ? `${v.cinco > 1 ? `${v.cinco} notas máximas` : 'Vocês deram 5 estrelas'} para ${nome}` : `Vocês costumam gostar de ${nome}`]);
      });
      const minha = x.plataformas.find((p) => tenho.includes(normalizar(p)));
      if (minha) { pontos += 1.2; motivos.push([1.2, `Provável no ${minha}, que vocês têm`]); }
      if (g.duracao && x.duracao && x.tipo === 'filmes' && Math.abs(x.duracao - g.duracao) <= 20) { pontos += 0.5; motivos.push([0.5, 'Tem a duração que vocês costumam gostar']); }
      if (x.tipo === 'filmes' && x.duracao && x.duracao <= 120) motivos.push([0.2, x.duracao <= 95 ? 'Cabe em uma hora e meia' : 'Dura até 2h']);
      if (x.tipo === 'jogos' && x.colecoes.includes('coop')) motivos.push([0.3, 'Dá para jogar em dois']);
      if (x.tipo === 'jogos' && x.duracao && x.duracao <= 6) motivos.push([0.25, 'Dá para zerar em um fim de semana']);
      if (x.tipo === 'tabuleiro') {
        if (jogadores && x.melhorCom === jogadores) { pontos += 0.8; motivos.push([0.8, `Melhor com ${jogadores}, que é o que vocês são hoje`]); } else if (jogadores) motivos.push([0.4, jogadores === 1 ? 'Dá para jogar solo' : `Funciona com ${jogadores} jogadores`]);
        if (x.duracao && x.duracao <= 30) motivos.push([0.25, 'Partida de até meia hora']);
        else if (x.duracao >= 90) motivos.push([0.15, 'Para uma noite sem pressa']);
        else if (x.complexidade === 'leve') motivos.push([0.15, 'Regras que se explicam em minutos']);
      }
      if (roleta) motivos.push([0.1, `Combina com a roleta ${roleta}`]);
      motivos.sort((a, b) => b[0] - a[0]);
      saida.push({ x, pontos, motivos: motivos.slice(0, 2).map((m) => m[1]) });
    }
    saida.sort((a, b) => b.pontos - a.pontos || a.x.id.localeCompare(b.x.id));
    // Variedade: no máximo três seguidas do mesmo gênero principal entre as primeiras.
    const escolhidas = [];
    const sobra = [];
    const conta = new Map();
    for (const s of saida) {
      const k = chave(principal(s.x));
      const n = conta.get(k) || 0;
      if (n < Math.max(3, Math.ceil(max / 3))) { escolhidas.push(s); conta.set(k, n + 1); } else sobra.push(s);
    }
    return { ideias: [...escolhidas, ...sobra].slice(0, max), total: saida.length };
  }

  /** "Surpreenda-me": sorteio entre as melhores ideias, com mais chance para as primeiras. */
  function surpresa(estado, op, rnd = GA.core.aleatorio) {
    const { ideias } = sugerir(estado, { ...op, max: 25 });
    if (!ideias.length) return null;
    return ideias[Math.min(ideias.length - 1, Math.floor(rnd() ** 1.6 * ideias.length))];
  }

  /* ---------- Coleções ---------- */
  const COLECOES = [
    { id: 'natal', nome: 'Natal', sub: 'Pisca-pisca e pipoca', icone: 'estrela', cor: 'coral', tipo: 'filmes' },
    { id: 'halloween', nome: 'Halloween', sub: 'Luz acesa é permitida', icone: 'lua', cor: 'ambar', tipo: 'filmes' },
    { id: 'chorar', nome: 'Para chorar', sub: 'Lenço do lado', icone: 'coracao', cor: 'azul', tipo: 'filmes' },
    { id: 'classicos', nome: 'Clássicos que faltam', sub: 'Todo mundo viu, menos vocês', icone: 'filme', cor: 'ambar', tipo: 'filmes' },
    { id: 'curtos', nome: 'Jogos curtos', sub: 'Para zerar no fim de semana', icone: 'jogo', cor: 'verde', tipo: 'jogos' },
    { id: 'coop', nome: 'Coop para dois', sub: 'Mesmo sofá, dois controles', icone: 'coracao', cor: 'rosa', tipo: 'jogos' }
  ];
  const naColecao = (x, id) => x.colecoes.includes(id);
  const daColecao = (id) => lista.filter((x) => naColecao(x, id));

  /* ---------- Modelos de roleta ---------- */
  const doCatalogo = (teste, n) => lista.filter(teste).slice(0, n).map((x) => x.titulo);
  const MODELOS = [
    { nome: 'Séries com a Lara', sub: 'Só mais um episódio', tipo: 'series', cor: 'rosa', icone: 'tv', itens: ['Ninguém Quer', 'Only Murders in the Building', 'O Urso', 'Bridgerton', 'Wandinha', 'Dark'] },
    { nome: 'Noite de tabuleiro', sub: 'Mesa posta, dados na mão', tipo: 'tabuleiro', cor: 'lima', icone: 'dado', itens: GA.EXEMPLOS.tabuleiro.map((x) => x.titulo) },
    { nome: 'Só Terror', sub: 'Luz acesa é permitida', tipo: 'filmes', cor: 'coral', icone: 'lua', itens: ['Corra!', 'Invocação do Mal', 'Um Lugar Silencioso', 'O Iluminado', 'Hereditário', 'Pânico', 'It: A Coisa'] },
    { nome: 'Animes', sub: 'Do clássico ao da moda', tipo: 'series', cor: 'ciano', icone: 'estrela', itens: ['Fullmetal Alchemist: Brotherhood', 'Death Note', 'Demon Slayer', 'Attack on Titan'] },
    { nome: 'Jogos Coop', sub: 'Dois controles', tipo: 'jogos', cor: 'verde', icone: 'jogo', itens: ['It Takes Two', 'Split Fiction', 'Overcooked! 2', 'A Way Out', 'Unravel Two', 'Portal 2'] },
    { nome: 'Zerar o Backlog', sub: 'Agora vai', tipo: 'jogos', cor: 'azul', icone: 'eliminar', itens: ['Hades', 'Celeste', 'INSIDE', 'What Remains of Edith Finch', 'Stray'] },
    { nome: 'Filmes de Natal', sub: 'Pisca-pisca e pipoca', tipo: 'filmes', cor: 'ambar', icone: 'estrela', itens: doCatalogo((x) => x.colecoes.includes('natal') && !(x.ordem > 1), 9) },
    { nome: 'Restaurantes', sub: 'Onde vamos comer?', tipo: 'livre', cor: 'ambar', icone: 'garfo', itens: ['Pizza', 'Comida japonesa', 'Hambúrguer', 'Massa', 'Churrasco', 'Comida árabe', 'Um lugar novo'] },
    { nome: 'O que fazer no fim de semana', sub: 'Menos sofá, talvez', tipo: 'livre', cor: 'roxo', icone: 'coracao', itens: ['Cinema', 'Trilha ou parque', 'Cozinhar algo novo', 'Noite de jogos de tabuleiro', 'Visitar amigos', 'Passeio sem destino', 'Maratona no sofá'] }
  ];

  /* ---------- Gerador de nomes ---------- */
  const TEMAS = {
    filmes: ['Cinema', 'Sessão', 'Noite', 'Pipoca', 'Matinê'],
    series: ['Maratona', 'Temporada', 'Episódio', 'Noite'],
    jogos: ['Backlog', 'Partida', 'Controle', 'Fase', 'Modo'],
    tabuleiro: ['Mesa', 'Noite', 'Rodada', 'Tabuleiro'],
    livre: ['Plano', 'Rolê', 'Ideia', 'Dia']
  };
  const CLIMAS = {
    romantico: ['a Dois', 'de Mãos Dadas', 'com Vela'], terror: ['de Terror', 'do Medo', 'de Luz Acesa'], leve: ['Leve', 'sem Pressa', 'de Pijama'],
    animado: ['Turbo', 'em Festa', 'no Volume Máximo'], preguica: ['Preguiça', 'do Sofá', 'com Cobertor']
  };
  const PRONTOS = {
    'filmes:romantico': ['Cinema a Dois'], 'filmes:terror': ['Noite de Terror'], 'filmes:leve': ['Sessão Pipoca'], 'filmes:preguica': ['Sessão Cobertor'],
    'series:leve': ['Só Mais Um'], 'jogos:animado': ['Modo Backlog'], 'jogos:romantico': ['Player Dois'], 'tabuleiro:romantico': ['Mesa para Dois'], 'tabuleiro:animado': ['Mesa Cheia'], 'tabuleiro:leve': ['Só Mais Uma Partida'], 'livre:animado': ['Bora!']
  };
  /** Nome novo a cada pedido; `usados` são os que a pessoa já viu ou já tem. */
  function sugerirNome(tipo, clima, usados = [], rnd = GA.core.aleatorio) {
    const climas = Object.hasOwn(CLIMAS, clima) ? [clima] : Object.keys(CLIMAS);
    const todos = climas.flatMap((c) => [...(PRONTOS[`${tipo}:${c}`] || []), ...(TEMAS[tipo] || TEMAS.livre).flatMap((t) => CLIMAS[c].map((k) => `${t} ${k}`))]);
    const ja = new Set(usados.map(normalizar));
    const livres = todos.filter((n) => !ja.has(normalizar(n)));
    const l = livres.length ? livres : todos;
    return l[Math.floor(rnd() * l.length)];
  }

  GA.ideias = {
    buscar, exato, reconhecer, tiposDe, completar, classificarInicial, acertarJuntos, renomearUm, doisIntocado, ID_DOIS, paraItem, doItem, gosto, conhecidos, disponivel, sugerir, surpresa,
    COLECOES, daColecao, MODELOS, CLIMAS: Object.keys(CLIMAS), sugerirNome
  };
})();
