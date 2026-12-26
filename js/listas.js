/* Vem Girar! — cuidar das listas: importar texto e CSV, achar o que falta, repetidos e esquecidos. Sem DOM, testado no Node. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const { normalizar, lerLinha, texto, acharDuplicado, esperandoSaga } = GA.core;
  const DIA = 86400000;

  /* ---------- Links colados ou compartilhados ---------- */
  const SITES = [[/(^|\.)netflix\.com$/, 'Netflix'], [/(^|\.)primevideo\.com$/, 'Prime Video'], [/(^|\.)(hbo)?max\.com$/, 'HBO Max'], [/(^|\.)disneyplus\.com$/, 'Disney+'],
    [/(^|\.)steampowered\.com$/, 'PC/Steam'], [/(^|\.)xbox\.com$/, 'Xbox/Game Pass'], [/(^|\.)playstation\.com$/, 'PlayStation']];
  const COM_NOME = /(^|\.)(letterboxd\.com|justwatch\.com|adorocinema\.com|steampowered\.com|backloggd\.com|filmow\.com|rottentomatoes\.com|playstation\.com|xbox\.com|epicgames\.com)$/;
  /** O endereço nunca é aberto: só lemos o que está escrito nele. */
  function lerEndereco(url) {
    let u;
    try { u = new URL(url); } catch (_) { return { plataforma: '', titulo: '' }; }
    const plataforma = (SITES.find(([r]) => r.test(u.hostname)) || [])[1] || '';
    let titulo = '';
    if (COM_NOME.test(u.hostname)) {
      const partes = u.pathname.split('/').map((p) => { try { return decodeURIComponent(p); } catch (_) { return p; } })
        .filter((p) => /[a-z]{2}/i.test(p) && !/^(filme|filmes|film|movie|serie|series|m|tv|games?|app|br|pt-br|title|product|detail|store|p|p\/[a-z])$/i.test(p));
      const nome = (partes.sort((a, b) => b.length - a.length)[0] || '').replace(/\.html?$/, '').replace(/[-_+]+/g, ' ').replace(/ (t?\d{4,})$/, '').trim();
      if (nome && !/^filme \d+$/i.test(nome)) titulo = nome.replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase());
    }
    return { plataforma, titulo };
  }
  /** Uma linha de texto livre, como a que os aplicativos mandam ao compartilhar. */
  function lerCompartilhado(linha, plataformas) {
    const url = (linha.match(/https?:\/\/\S+/) || [])[0];
    let resto = linha.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!url) return lerLinha(resto, plataformas);
    const e = lerEndereco(url);
    const aspas = resto.match(/[“"«']([^”"»']{2,})[”"»']/);
    if (aspas) resto = aspas[1];
    else resto = resto.replace(/^(veja|assista( a)?|confira|olha( só)?|dá uma olhada em|check out|watch|estou assistindo|vou assistir)\s+/i, '')
      .replace(/\s*(,\s*)?(no|na|em|on|at|disponível n[oa]|agora n[oa])\s+(a\s+)?(netflix|prime video|amazon prime video|hbo max|max|disney\+?|steam|letterboxd|justwatch|xbox|playstation)\b.*$/i, '')
      .replace(/[\s:;,.!–—-]+$/, '');
    const lido = lerLinha(resto || e.titulo, plataformas);
    if (!lido) return null;
    return { titulo: lido.titulo, plataforma: lido.plataforma || (e.plataforma && plataformas.find((p) => normalizar(p) === normalizar(e.plataforma))) || '' };
  }

  /* ---------- CSV ---------- */
  function lerCsv(conteudo) {
    const t = conteudo.replace(/^\uFEFF/, '');
    const primeira = t.split(/\r?\n/, 1)[0];
    const sep = [',', ';', '\t'].map((s) => [s, primeira.split(s).length]).sort((a, b) => b[1] - a[1])[0];
    if (sep[1] < 2) return [];
    const linhas = [];
    let campo = '';
    let linha = [];
    let aspas = false;
    for (let i = 0; i <= t.length; i++) {
      const c = t[i];
      if (aspas && c !== undefined) {
        if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c;
      } else if (c === '"' && !campo) aspas = true;
      else if (c === sep[0]) { linha.push(campo); campo = ''; } else if (c === '\n' || c === undefined) {
        linha.push(campo.replace(/\r$/, ''));
        if (linha.some((x) => x.trim())) linhas.push(linha);
        linha = []; campo = '';
      } else campo += c;
    }
    return linhas;
  }
  const COLUNAS = {
    titulo: ['name', 'title', 'titulo', 'nome', 'filme', 'jogo', 'serie', 'game', 'movie'], ano: ['year', 'ano', 'release year', 'lancamento'],
    nota: ['rating', 'your rating', 'nota', 'avaliacao', 'my rating', 'score'], plataforma: ['platform', 'plataforma', 'onde', 'streaming'],
    genero: ['genre', 'genres', 'genero', 'generos'], quando: ['watched date', 'date rated', 'assistido em', 'visto em', 'jogado em', 'data assistido']
  };
  function colunas(cabecalho) {
    const nomes = cabecalho.map(normalizar);
    const achado = {};
    for (const [k, ops] of Object.entries(COLUNAS)) { const i = nomes.findIndex((n) => ops.includes(n)); if (i >= 0) achado[k] = i; }
    return achado.titulo === undefined ? null : achado;
  }
  /** 5 e 10 são as escalas comuns: se alguma nota passa de 5, a planilha usa 10. */
  function lerNotas(linhas, col) {
    if (col.nota === undefined) return () => 0;
    const n = (l) => Number(String(l[col.nota] || '').replace(',', '.')) || 0;
    const escala = Math.max(...linhas.map(n)) > 5 ? 2 : 1;
    return (l) => { const v = n(l); return v > 0 ? Math.min(5, Math.max(1, Math.round(v / escala))) : 0; };
  }

  /**
   * Lê o que foi colado (lista, links ou CSV) e devolve linhas para conferir antes de salvar.
   * `onde`: { itens, plataformas, tipos, estado } da roleta de destino.
   */
  function importar(conteudo, { itens, plataformas, tipos, estado, tenho }) {
    const t = String(conteudo).slice(0, 2000000);
    const csv = lerCsv(t);
    const col = csv.length > 1 && colunas(csv[0]);
    let brutos;
    if (col) {
      const linhas = csv.slice(1);
      const nota = lerNotas(linhas, col);
      const campo = (l, k) => (col[k] === undefined ? '' : texto(l[col[k]] || '', 200));
      brutos = linhas.map((l) => {
        const quando = campo(l, 'quando');
        const d = /^\d{4}-\d\d-\d\d/.test(quando) ? new Date(quando.slice(0, 10) + 'T12:00:00') : null;
        const n = nota(l);
        return { titulo: campo(l, 'titulo'), ano: Number(campo(l, 'ano')) || null, nota: n, plataforma: plataformas !== GA.core.SEM_ONDE && campo(l, 'plataforma') && GA.core.reconhecerPlataforma(campo(l, 'plataforma'), plataformas),
          tags: campo(l, 'genero') ? campo(l, 'genero').split(/[,;|/]/) : [], feitoEm: d && !isNaN(d) ? d.toISOString() : n ? new Date().toISOString() : null };
      }).filter((x) => x.titulo);
    } else brutos = t.split(/\r?\n/).map((l) => lerCompartilhado(l, plataformas)).filter(Boolean);

    const vistos = [];
    return { csv: !!col, linhas: brutos.slice(0, 1000).map((b) => {
      const r = GA.ideias.reconhecer(b.ano ? `${b.titulo} (${b.ano})` : b.titulo, tipos);
      const x = r.certo;
      const nomes = x ? x.nomes : [b.titulo];
      const igual = nomes.map((n) => acharDuplicado(itens, n)).find(Boolean) || (x && itens.find((i) => i.catalogo === x.id));
      const repetidoAqui = nomes.some((n) => acharDuplicado(vistos, n));
      vistos.push({ titulo: b.titulo });
      const outra = !igual && estado ? estado.definicoes.find((d) => estado.roletas[d.id].itens !== itens && nomes.some((n) => acharDuplicado(estado.roletas[d.id].itens, n))) : null;
      return { ...b, x, opcoes: x ? [] : r.opcoes.slice(0, 3), extra: x ? GA.ideias.completar(b, x, plataformas, tenho) : {}, repetido: igual ? 'Já está nesta roleta' : repetidoAqui ? 'Repetido no texto' : '', tambem: outra ? outra.nome : '' };
    }) };
  }

  /* ---------- Saúde ---------- */
  const temFalta = (i, tipo) => !i.feitoEm && (!i.tags.length || (tipo === 'tabuleiro' ? !i.duracao || !(i.jogMin || i.jogMax) : false) || (tipo !== 'livre' && tipo !== 'tabuleiro' && (!i.duracao || !i.plataforma)));
  /** Títulos quase iguais: mesmo item do catálogo ou só um erro de digitação de diferença. */
  function parecidos(itens) {
    const pares = [];
    const limpo = itens.map((i) => normalizar(i.titulo));
    const numeros = limpo.map((x) => x.replace(/\D/g, ''));
    for (let a = 0; a < itens.length; a++) {
      for (let b = a + 1; b < itens.length; b++) {
        const [x, y] = [limpo[a], limpo[b]];
        let igual = x === y || (itens[a].catalogo && itens[a].catalogo === itens[b].catalogo);
        // Números diferentes são continuações, não repetição.
        if (!igual && Math.min(x.length, y.length) >= 6 && Math.abs(x.length - y.length) <= 2 && numeros[a] === numeros[b]) igual = quase(x, y);
        if (igual) pares.push([itens[a], itens[b]]);
      }
    }
    return pares;
  }
  function quase(a, b) { // no máximo duas letras a mais, a menos ou trocadas
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    let j = 0;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= (Math.min(a.length, b.length) >= 10 ? 2 : 1);
  }
  function saude(roleta, tipo, agora = new Date()) {
    const fila = roleta.itens.filter((i) => !i.feitoEm);
    const conta = new Map();
    for (const h of roleta.historico) { const v = conta.get(h.itemId) || { vetos: 0, outros: 0 }; if (h.acao === 'vetado') v.vetos++; else if (h.acao === 'aceito' || h.acao === 'feito') v.outros++; conta.set(h.itemId, v); }
    const espera = esperandoSaga(roleta.itens);
    return {
      parecidos: parecidos(roleta.itens),
      semGenero: fila.filter((i) => !i.tags.length),
      esquecidos: fila.filter((i) => i.ativo && !i.situacao && !i.partidas && i.criadoEm && agora - new Date(i.criadoEm) > 90 * DIA && !conta.has(i.id)),
      vetados: fila.filter((i) => i.ativo && (conta.get(i.id) || {}).vetos >= 3 && !conta.get(i.id).outros),
      foraDeOrdem: fila.filter((i) => espera.has(i.id)).map((i) => ({ item: i, antes: espera.get(i.id) })),
      incompletos: fila.filter((i) => temFalta(i, tipo))
    };
  }
  /** Próxima parte da saga que o catálogo conhece e ainda não está em roleta nenhuma. */
  function proximaParte(item, estado) {
    if (!item.saga || !item.ordem) return null;
    const vistos = GA.ideias.conhecidos(estado);
    return GA.catalogo.lista.filter((x) => x.saga && normalizar(x.saga) === normalizar(item.saga) && x.ordem > item.ordem)
      .sort((a, b) => a.ordem - b.ordem).slice(0, 1).find((x) => !vistos.has('#' + x.id) && !x.nomes.some((n) => vistos.has(normalizar(n)))) || null;
  }

  /* ---------- Retrospectiva ---------- */
  function retrospectiva(estado, inicio, fim) {
    const feitos = [];
    for (const d of estado.definicoes) {
      for (const i of estado.roletas[d.id].itens) {
        const q = i.feitoEm && new Date(i.feitoEm);
        if (q && q >= inicio && q < fim) feitos.push({ ...i, tipo: d.subtipo || d.tipo });
        if (d.subtipo === 'tabuleiro') for (const p of i.partidas || []) if (new Date(p.em) >= inicio && new Date(p.em) < fim) feitos.push({ ...i, tipo: 'tabuleiro', feitoEm: p.em, nota: p.nota });
      }
    }
    const de = (t) => feitos.filter((i) => t.includes(i.tipo));
    const notas = feitos.filter((i) => i.nota);
    const generos = new Map();
    const noites = new Map();
    for (const i of feitos) {
      for (const g of i.tags) { const k = GA.generos.chave(g); const v = generos.get(k) || { nome: g, n: 0 }; v.n++; generos.set(k, v); }
      if (i.tipo === 'filmes' || i.tipo === 'series') { const k = GA.decisao.diaDaNoite(new Date(i.feitoEm)); const v = noites.get(k) || { dia: k, min: 0, n: 0 }; v.min += i.duracao || 0; v.n++; noites.set(k, v); }
    }
    const dias = [...noites.values()];
    const maior = dias.slice().sort((a, b) => b.min - a.min || b.n - a.n)[0];
    return {
      total: feitos.length, filmes: de(['filmes']).length, series: de(['series']).length, jogos: de(['jogos']).length, outros: de(['livre']).length, partidas: de(['tabuleiro']).length, minutosMesa: de(['tabuleiro']).reduce((s, i) => s + (i.duracao || 0), 0),
      media: notas.length ? notas.reduce((s, i) => s + i.nota, 0) / notas.length : null,
      minutos: de(['filmes', 'series']).reduce((s, i) => s + (i.duracao || 0), 0), horas: de(['jogos']).reduce((s, i) => s + (i.duracao || 0), 0),
      generos: [...generos.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 3),
      melhor: notas.sort((a, b) => b.nota - a.nota || b.feitoEm.localeCompare(a.feitoEm))[0] || null,
      noite: maior && maior.min ? maior : null
    };
  }
  function conquistas(estado) {
    const t = retrospectiva(estado, new Date(0), new Date(8.64e15));
    const noites = new Map();
    let zerados = 0;
    const generos = new Set();
    for (const d of estado.definicoes) for (const i of estado.roletas[d.id].itens) {
      if (!i.feitoEm) continue;
      if (d.tipo === 'jogos') zerados++;
      if (i.tags[0]) generos.add(GA.generos.chave(i.tags[0]));
      if (d.tipo === 'filmes') { const k = GA.decisao.diaDaNoite(new Date(i.feitoEm)); noites.set(k, (noites.get(k) || 0) + 1); }
    }
    return [
      { nome: 'Estreia', sub: 'primeiro título marcado', ok: t.total >= 1 },
      { nome: 'Maratona', sub: 'três na mesma noite', ok: [...noites.values()].some((n) => n >= 3) },
      { nome: '10 noites de cinema', sub: `${Math.min(10, noites.size)} de 10`, ok: noites.size >= 10 },
      { nome: 'Backlog menor', sub: `${Math.min(5, zerados)} de 5 jogos`, ok: zerados >= 5 },
      { nome: 'Gosto variado', sub: `${Math.min(8, generos.size)} de 8 gêneros`, ok: generos.size >= 8 }
    ];
  }

  GA.listas = { lerCompartilhado, lerEndereco, importar, temFalta, parecidos, saude, proximaParte, retrospectiva, conquistas };
})();
