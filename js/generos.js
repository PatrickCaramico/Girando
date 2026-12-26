/* Vem Girar! — gêneros: nome, cor da fatia e efeito da Roleta Viva. Sem DOM, testado no Node. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const { hsl, legivel } = GA.cores;
  const { normalizar, corDaFatia } = GA.core;

  // nome: [matiz, saturação, luz no neon, efeito, outros nomes, [saturação, luz] no pastel quando a regra geral confunde]
  const GENEROS = {
    'Romance': [335, 90, 70, 'romance', ['romântico', 'comédia romântica']],
    'Terror': [0, 0, 0, 'terror', ['horror'], [0, 0]],
    'Ação': [24, 95, 56, 'acao', ['luta']],
    'Comédia': [50, 96, 60, 'comedia', ['humor']],
    'Drama': [214, 78, 44, 'drama', []],
    'Suspense': [246, 52, 36, 'suspense', ['thriller']],
    'Ficção científica': [186, 85, 58, 'ficcao', ['ficção', 'sci-fi', 'scifi', 'fc']],
    'Fantasia': [268, 85, 68, 'magia', []],
    'Aventura': [138, 62, 36, 'aventura', []],
    'Animação': [166, 78, 60, 'magia', ['anime', 'desenho', 'infantil']],
    'Crime': [356, 58, 25, 'suspense', ['policial'], [38, 76]],
    'Mistério': [196, 85, 22, 'suspense', ['investigação'], [40, 72]],
    'Guerra': [72, 48, 26, 'acao', ['confronto', 'guerra confronto']],
    'Musical': [312, 88, 62, '', ['música', 'ritmo']],
    'Documentário': [34, 30, 66, '', []],
    'Faroeste': [28, 58, 30, '', ['western']],
    'Corrida': [6, 88, 60, 'corrida', []],
    'Tiro': [14, 72, 34, 'tiro', ['fps', 'shooter', 'tiro em primeira pessoa']],
    'Plataforma': [98, 72, 56, 'plataforma', []],
    'Puzzle': [176, 60, 28, 'puzzle', ['quebra-cabeça', 'quebra cabeças']],
    'RPG': [282, 62, 42, 'aventura', ['jrpg', 'mmorpg', 'rpg de ação']],
    'Roguelike': [340, 72, 36, 'aventura', ['roguelite']],
    'Metroidvania': [226, 88, 72, 'aventura', []],
    'Esporte': [150, 75, 24, '', ['esportes', 'futebol']],
    'Estratégia': [206, 45, 62, '', []],
    'Simulação': [84, 45, 70, '', ['simulador']],
    // Jogos de tabuleiro. Estratégia, Aventura e Guerra já estão acima.
    'Família': [44, 82, 38, '', ['familiar']],
    'Party': [322, 84, 62, 'comedia', ['festa', 'party festa', 'party game', 'festivo']],
    'Cooperativo': [158, 72, 48, '', ['coop', 'cooperação']],
    'Cartas': [4, 74, 46, '', ['baralho', 'carteado']],
    'Dados': [192, 70, 34, '', []],
    'Dedução': [262, 58, 46, 'suspense', ['dedução social', 'blefe']],
    'Abstrato': [228, 40, 78, '', ['abstratos']]
  };
  const POR_TIPO = {
    filmes: ['Ação', 'Animação', 'Aventura', 'Comédia', 'Crime', 'Documentário', 'Drama', 'Fantasia', 'Faroeste', 'Ficção científica', 'Guerra', 'Mistério', 'Musical', 'Romance', 'Suspense', 'Terror'],
    jogos: ['Ação', 'Aventura', 'Corrida', 'Esporte', 'Estratégia', 'Metroidvania', 'Musical', 'Plataforma', 'Puzzle', 'Roguelike', 'RPG', 'Simulação', 'Terror', 'Tiro'],
    tabuleiro: ['Abstrato', 'Aventura', 'Cartas', 'Cooperativo', 'Dados', 'Dedução', 'Estratégia', 'Família', 'Guerra', 'Party'],
    livre: []
  };
  const CONHECIDOS = new Map();
  for (const [nome, g] of Object.entries(GENEROS)) for (const n of [nome, ...g[4]]) CONHECIDOS.set(normalizar(n), nome);

  /** Gênero principal: a primeira etiqueta. */
  const principal = (item) => item.tags[0] || '';
  /** Mesma chave = mesma cor: "FPS" e "Tiro" contam como o mesmo gênero na roleta. */
  const chave = (tag) => normalizar(CONHECIDOS.get(normalizar(tag)) || tag);

  /** Nome oficial de um gênero conhecido; o resto fica como a pessoa escreveu. */
  const nomeOficial = (tag) => CONHECIDOS.get(normalizar(tag)) || tag;

  function base(tag, tema) {
    const g = GENEROS[CONHECIDOS.get(normalizar(tag))];
    if (g) return tema === 'pastel' ? [g[0], ...(g[5] || [Math.min(82, Math.max(52, g[1])), 81])] : g.slice(0, 3);
    // Desconhecido: a cor sai do nome (FNV-1a), então é a mesma em qualquer aparelho.
    let h = 2166136261;
    for (const c of normalizar(tag)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    const matiz = h % 360;
    return tema === 'pastel' ? [matiz, 58, 80] : [matiz, 58 + ((h >>> 9) % 24), [30, 40, 62, 70][(h >>> 15) % 4]];
  }
  const VARIACOES = { neon: [0, 13, -9], pastel: [0, 8, -8] };
  const prontas = new Map(); // a mesma cor é pedida centenas de vezes por desenho
  function cor(tag, tema, variacao) {
    const k = `${tema || 'neon'}${variacao || 0}${tag}`;
    if (prontas.has(k)) return prontas.get(k);
    const [h, s, l] = base(tag, tema);
    const v = VARIACOES[tema || 'neon'][variacao || 0];
    const c = legivel(hsl(h, s, l + v < 0 ? l - 2 * v : l + v), tema); // preto não escurece: o terceiro tom clareia mais
    prontas.set(k, c);
    return c;
  }

  const tagDaFatia = (item, filtro) => item.tags.find((x) => filtro.includes(normalizar(x))) || principal(item);
  /** Letra escolhida para o gênero de cada fatia; vazio = automática. */
  const letrasDasFatias = (lista, { porGenero, letras, filtro = [] }) => lista.map((i) => (porGenero && letras[chave(tagDaFatia(i, filtro))]) || '');

  const TOM_UNICO = new Set(['romance']); // sempre o mesmo rosa; quem separa as vizinhas é a linha, em wheel.js

  /**
   * Cor de cada fatia. Vizinhas do mesmo gênero (menos Romance) alternam a luminosidade, inclusive na emenda da última com a primeira.
   * Com gêneros filtrados, cada um fica em um tom só, e vale o gênero que passou no filtro, mesmo que não seja o principal.
   */
  function coresDasFatias(lista, { tema, porGenero, paleta, filtro = [] }) {
    const n = lista.length;
    const tags = lista.map((i) => tagDaFatia(i, filtro));
    const chaves = tags.map((x) => (porGenero ? chave(x) : ''));
    const usada = [];
    return lista.map((item, i) => {
      if (!chaves[i]) return corDaFatia(i, n, paleta);
      if (filtro.length || TOM_UNICO.has(chaves[i])) return cor(tags[i], tema);
      const proibidas = [];
      if (i && chaves[i - 1] === chaves[i]) proibidas.push(usada[i - 1]);
      if (i && i === n - 1 && chaves[0] === chaves[i]) proibidas.push(usada[0]);
      usada[i] = [0, 1, 2].find((v) => !proibidas.includes(v));
      return cor(tags[i], tema, usada[i]);
    });
  }

  /** Gêneros principais da lista, do mais comum ao mais raro. */
  function resumo(lista) {
    const m = new Map();
    for (const i of lista) {
      const p = principal(i);
      const k = chave(p);
      const v = m.get(k) || { nome: CONHECIDOS.get(normalizar(p)) || p, tags: new Set(), n: 0 };
      if (p) v.tags.add(normalizar(p));
      v.n++;
      m.set(k, v);
    }
    return [...m.values()].map((v) => ({ ...v, tags: [...v.tags] }))
      .sort((a, b) => !a.nome - !b.nome || b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  /** Efeito da Roleta Viva para o item, ou '' quando vale a comemoração padrão. */
  const efeito = (item) => (GENEROS[CONHECIDOS.get(normalizar(principal(item)))] || [])[3] || '';

  GA.generos = { GENEROS, POR_TIPO, nomeOficial, principal, chave, cor, coresDasFatias, letrasDasFatias, resumo, efeito };
})();
