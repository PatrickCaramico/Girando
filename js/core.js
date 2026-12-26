/* Vem Girar! — regras puras (sem DOM): formato dos dados, validação, filtros e sorteio.
   Por não tocar na tela, este arquivo é testado no Node: `node --test testes/`. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const TAU = Math.PI * 2;

  /* ---------- Armazenamento ----------
     A versão aparece na chave e dentro dos dados. Para mudar o formato:
     1) suba VERSAO; 2) troque CHAVE e guarde a antiga em CHAVES_ANTIGAS;
     3) escreva MIGRACOES[versaoAntiga] devolvendo o formato seguinte. */
  // "giraai" e "gira-ai" vêm do nome da versão 1.0 (Gira Aí!). Não troque: é por eles
  // que o app encontra as listas já salvas e reconhece os backups antigos.
  const VERSAO = 2;
  // A chave nova deixa a da 1.0/2.0 intacta: uma aba antiga ainda aberta não apaga roletas que não conhece.
  const CHAVE = 'giraai:v2';
  const CHAVES_ANTIGAS = ['giraai:v1'];
  const MIGRACOES = {
    // 1.0 e 2.0 tinham só as três roletas fixas; limparEstado completa as definições.
    1: (dados) => ({ ...dados, versao: 2 })
  };

  const DURACOES_GIRO = ['rapido', 'normal', 'lento'];
  const LIMITE_HISTORICO = 300;
  const LIMITE_ROLETAS = 12;

  /* ---------- Utilidades ---------- */
  function aleatorio() {
    // crypto evita os vieses do Math.random; o resultado fica em [0, 1).
    return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  }
  function novoId() {
    const b = crypto.getRandomValues(new Uint8Array(9));
    return Array.from(b, (n) => n.toString(36).padStart(2, '0')).join('');
  }
  const mod = (a, n) => ((a % n) + n) % n;

  /** Forma de comparação: sem acentos, caixa, pontuação ou espaços repetidos. */
  const normais = new Map(); // os mesmos títulos e gêneros passam por aqui milhares de vezes
  function normalizar(texto) {
    if (normais.has(texto)) return normais.get(texto);
    const bruto = String(texto == null ? '' : texto).toLowerCase().trim();
    const limpo = bruto.normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (normais.size > 20000) normais.clear();
    normais.set(texto, limpo || bruto);
    return limpo || bruto; // títulos só com símbolos continuam comparáveis
  }

  function texto(v, max) {
    return typeof v === 'string' || typeof v === 'number'
      ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '';
  }
  function dataValida(v) {
    if (typeof v !== 'string') return null;
    const d = new Date(v);
    return isNaN(d) ? null : d.toISOString();
  }
  const inteiro = (v, min, max, padrao) =>
    Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : padrao;

  function lerTags(entrada) {
    const lista = Array.isArray(entrada) ? entrada : String(entrada || '').split(/[,;]/);
    const vistas = new Set();
    return lista.map((t) => texto(t, 40)).filter((t) => {
      const n = normalizar(t);
      if (!n || vistas.has(n)) return false;
      vistas.add(n);
      return true;
    }).slice(0, 12);
  }

  /* ---------- Formato dos dados ----------
     Campos que esta versão não conhece são mantidos: se uma versão futura gravar algo a mais,
     abrir e salvar aqui não apaga. */
  const PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
  function comExtras(bruto, limpo) {
    const extras = {};
    if (bruto && typeof bruto === 'object' && !Array.isArray(bruto)) {
      for (const k of Object.keys(bruto)) if (!Object.hasOwn(limpo, k) && !PROIBIDAS.has(k)) extras[k] = bruto[k];
    }
    return { ...extras, ...limpo };
  }

  const mapa = (o, limpar, max) => (o && typeof o === 'object' && !Array.isArray(o)
    ? Object.fromEntries(Object.entries(o).filter(([k]) => k && !PROIBIDAS.has(k)).map(([k, v]) => [texto(k, 120), limpar(v)]).filter((x) => x[1] != null).slice(-max)) : {});

  /** Situação de uma série ou de um jogo já começado. */
  function limparAndamento(a) {
    if (!a || typeof a !== 'object') return null;
    const n = (v, max) => (Number(v) > 0 ? Math.min(max, Math.round(Number(v) * 10) / 10) : 0);
    return { temporada: Math.round(n(a.temporada, 99)), episodio: Math.round(n(a.episodio, 9999)), horas: n(a.horas, 9999), progresso: Math.round(n(a.progresso, 100)), desde: dataValida(a.desde) || new Date().toISOString() };
  }
  /* Campos da 2.2. São opcionais e só existem quando têm valor: assim a 2.1, que guarda o que não
     conhece, abre e salva as mesmas listas sem perder nada, e o formato continua sendo o 2. */
  const OPCIONAIS = {
    ano: (v) => (Number.isInteger(Number(v)) && v >= 1880 && v <= 2100 ? Number(v) : null),
    audio: (v) => (v === 'dub' || v === 'leg' ? v : null),
    saga: (v) => texto(v, 60) || null,
    ordem: (v) => (Number(v) > 0 && Number(v) < 100 ? Number(v) : null),
    andamento: limparAndamento,
    origem: (v) => texto(v, 30) || null,
    catalogo: (v) => (typeof v === 'string' && /^[\p{L}\p{N}-]{3,160}$/u.test(v) ? v : null),
    criadoEm: dataValida,
    quem: (v) => texto(v, 30) || null,
    notas: (v) => { const m = mapa(v, (n) => inteiro(n, 0, 5, 0) || null, 10); return Object.keys(m).length ? m : null; }
  };
  /* Jogos de tabuleiro (2.2.3). Também opcionais, e a duração típica continua em `duracao`, em minutos. */
  const pessoas = (v) => (Number(v) >= 1 && Number(v) <= 99 ? Math.round(Number(v)) : null);
  const minutos = (v) => (Number(v) > 0 && Number(v) < 10000 ? Math.round(Number(v)) : null);
  const COMPLEXIDADES = { leve: 'Leve', medio: 'Médio', pesado: 'Pesado' };
  const SITUACOES = { emprestado: 'Emprestado', comprar: 'Quero comprar' }; // sem situação = tenho em casa
  Object.assign(OPCIONAIS, {
    jogMin: pessoas, jogMax: pessoas, melhorCom: pessoas, durMin: minutos, durMax: minutos, idade: pessoas,
    complexidade: (v) => (Object.hasOwn(COMPLEXIDADES, v) ? v : null),
    situacao: (v) => (Object.hasOwn(SITUACOES, v) ? v : null),
    expansoes: (v) => texto(v, 300) || null,
    partidas: (v) => { const l = limparPartidas(v); return l.length ? l : null; }
  });
  function limparPartidas(v) {
    const vistos = new Set();
    return (Array.isArray(v) ? v : []).map((p) => {
      const em = p && typeof p === 'object' && dataValida(p.em);
      if (!em) return null;
      const id = typeof p.id === 'string' && /^[\w-]{1,64}$/.test(p.id) ? p.id : 'p' + Date.parse(em).toString(36);
      if (vistos.has(id)) return null;
      vistos.add(id);
      const nomes = (l) => lerTags((Array.isArray(l) ? l : []).map((n) => texto(n, 30).replace(/[,;]/g, ' ')));
      const quem = nomes(p.quem);
      return comExtras(p, {
        id, em, quem, venceu: nomes(p.venceu).filter((n) => quem.includes(n)),
        fim: p.fim === 'todos' || p.fim === 'ninguem' ? p.fim : '', nota: inteiro(p.nota, 0, 5, 0)
      });
    }).filter(Boolean).sort((a, b) => b.em.localeCompare(a.em)).slice(0, 500);
  }
  /** Em tabuleiro "já jogado" não tira ninguém da fila: a marca que uma versão antiga deixar vira uma partida. */
  function acertarMesa(item) {
    if (!item.feitoEm) return item;
    item.partidas = limparPartidas([...(item.partidas || []), { id: 'f' + Date.parse(item.feitoEm).toString(36), em: item.feitoEm, nota: item.nota }]);
    item.feitoEm = null;
    item.nota = 0;
    return item;
  }

  /** Copiado para outro tipo de roleta: horas não viram minutos, e o que é só da mesa fica para trás. */
  function adaptarItem(item, de, para) {
    if ((de === 'jogos') !== (para === 'jogos')) for (const k of ['duracao', 'durMin', 'durMax']) { if (k === 'duracao') item[k] = null; else delete item[k]; }
    if (para === 'tabuleiro') { item.plataforma = ''; acertarMesa(item); } else { delete item.situacao; delete item.partidas; }
    return item;
  }

  function comOpcionais(item) {
    for (const [k, limpar] of Object.entries(OPCIONAIS)) {
      if (!Object.hasOwn(item, k)) continue;
      const v = item[k] == null ? null : limpar(item[k]);
      if (v == null) delete item[k]; else item[k] = v;
    }
    if (item.jogMin && item.jogMax && item.jogMin > item.jogMax) [item.jogMin, item.jogMax] = [item.jogMax, item.jogMin];
    // Faixa pela metade, ou que não contém mais a duração (mudaram só ela numa versão antiga), não vale.
    if ((item.durMin || item.durMax) && !(item.durMin < item.durMax && item.duracao >= item.durMin && item.duracao <= item.durMax)) { delete item.durMin; delete item.durMax; }
    return item;
  }

  function criarItem(bruto) {
    if (!bruto || typeof bruto !== 'object') return null;
    const titulo = texto(bruto.titulo, 200);
    if (!titulo) return null;
    const duracao = Number(bruto.duracao);
    return comOpcionais(comExtras(bruto, {
      id: typeof bruto.id === 'string' && /^[\w-]{1,64}$/.test(bruto.id) ? bruto.id : novoId(),
      titulo,
      plataforma: texto(bruto.plataforma, 60),
      tags: lerTags(bruto.tags),
      duracao: duracao > 0 && duracao < 100000 ? duracao : null,
      peso: inteiro(bruto.peso, 1, 3, 1),
      obs: texto(bruto.obs, 500),
      ativo: bruto.ativo !== false,
      feitoEm: dataValida(bruto.feitoEm),
      nota: inteiro(bruto.nota, 0, 5, 0),
      comentario: texto(bruto.comentario, 300),
      exemplo: bruto.exemplo === true
    }));
  }

  function criarRoleta() {
    return {
      itens: [],
      historico: [],
      config: { duracao: 'normal', naoRepetir: 0, descansoOpcional: true, usarPesos: true },
      eliminacao: null,
      duelo: null // melhor de 3: { ids: [a, b], placar: [0, 0], historicoId }
    };
  }

  const ACOES = ['pendente', 'aceito', 'vetado', 'regirado', 'feito', 'removido'];

  function limparRoleta(bruta) {
    const r = criarRoleta();
    if (!bruta || typeof bruta !== 'object') return r;
    const ids = new Set();
    for (const b of Array.isArray(bruta.itens) ? bruta.itens : []) {
      const item = criarItem(b);
      if (!item) continue;
      if (ids.has(item.id)) item.id = novoId();
      ids.add(item.id);
      r.itens.push(item);
    }
    for (const h of Array.isArray(bruta.historico) ? bruta.historico : []) {
      if (!h || typeof h !== 'object') continue;
      const titulo = texto(h.titulo, 200);
      const em = dataValida(h.em);
      if (!titulo || !em) continue;
      r.historico.push(comExtras(h, {
        id: typeof h.id === 'string' && /^[\w-]{1,64}$/.test(h.id) ? h.id : novoId(),
        itemId: typeof h.itemId === 'string' ? h.itemId : '',
        titulo,
        plataforma: texto(h.plataforma, 60),
        em,
        acao: ACOES.includes(h.acao) ? h.acao : 'pendente'
      }));
    }
    r.historico.length = Math.min(r.historico.length, LIMITE_HISTORICO);
    const c = bruta.config || {};
    r.config = comExtras(c, {
      duracao: DURACOES_GIRO.includes(c.duracao) ? c.duracao : 'normal',
      // Até a 2.2.1 o descanso vinha ligado sem ninguém pedir. A marca acompanha a roleta (backup e nuvem também):
      // sem ela, o valor é daquela época e zera uma vez; com ela, é escolha da pessoa.
      naoRepetir: c.descansoOpcional === true ? inteiro(c.naoRepetir, 0, 50, 0) : 0,
      descansoOpcional: true,
      usarPesos: c.usarPesos !== false
    });
    const e = bruta.eliminacao;
    if (e && Array.isArray(e.ids) && Array.isArray(e.fora)) {
      const dentro = e.ids.filter((id) => ids.has(id));
      if (dentro.length) {
        r.eliminacao = {
          ids: dentro,
          fora: e.fora.filter((id) => ids.has(id)),
          historicoId: typeof e.historicoId === 'string' ? e.historicoId : null
        };
      }
    }
    const d = bruta.duelo;
    if (!r.eliminacao && d && Array.isArray(d.ids) && Array.isArray(d.placar) &&
        d.ids.length === 2 && d.ids[0] !== d.ids[1] && d.ids.every((id) => ids.has(id))) {
      const placar = [0, 1].map((i) => inteiro(d.placar[i], 0, 2, 0));
      r.duelo = {
        ids: d.ids.slice(),
        placar: placar[0] + placar[1] > 3 ? [0, 0] : placar,
        historicoId: typeof d.historicoId === 'string' ? d.historicoId : null
      };
    }
    return comExtras(bruta, r);
  }

  function limparPlataformas(lista, padrao) {
    if (!Array.isArray(lista)) return padrao.slice();
    const vistas = new Set();
    return lista.map((p) => texto(p, 60)).filter((p) => {
      const n = normalizar(p);
      if (!n || vistas.has(n)) return false;
      vistas.add(n);
      return true;
    });
  }

  /* ---------- Definições das roletas ---------- */
  const ehOriginal = (id) => Object.hasOwn(GA.ROLETAS, id);
  const novoIdRoleta = () => 'r-' + novoId(); // o prefixo impede colisão com juntos, solo e jogos

  function criarDefinicao(b) {
    const base = ehOriginal(b.id) ? GA.ROLETAS[b.id] : null;
    const pedido = [b.tipo === 'jogos' && b.modo, b.subtipo, b.tipo].find((x) => typeof x === 'string' && Object.hasOwn(GA.TIPOS, x)) || 'livre';
    const como = GA.TIPOS[pedido].comoTipo;
    const icone = [b.icone, b.desenho].find((x) => typeof x === 'string' && Object.hasOwn(GA.ICONES, x)) || '';
    const def = comExtras(b, {
      id: base || (typeof b.id === 'string' && /^r-[a-z0-9]{6,40}$/.test(b.id)) ? b.id : novoIdRoleta(),
      nome: texto(b.nome, 40) || (base ? base.nome : 'Roleta sem nome'),
      sub: typeof b.sub === 'string' ? texto(b.sub, 40) : (base ? base.sub : ''),
      tipo: base ? base.tipo : (como || pedido),
      subtipo: !base && como ? pedido : '',
      cor: Object.hasOwn(GA.cores.CORES, b.cor) ? b.cor : (base ? base.cor : 'roxo'),
      icone
    });
    if (def.subtipo === 'tabuleiro') def.modo = 'tabuleiro';
    if (GA.ICONES_NOVOS.includes(icone)) def.desenho = icone; else delete def.desenho;
    return def;
  }

  /** Textos completos de uma roleta: os do tipo, os próprios das originais e o que a pessoa mudou. */
  function descrever(def) {
    return {
      pergunta: `${def.nome}: o que vai ser hoje?`,
      convite: `A roleta ${def.nome} decidiu! Hoje é dia de:`,
      ...GA.TIPOS[def.subtipo || def.tipo],
      ...(ehOriginal(def.id) ? GA.ROLETAS[def.id] : {}),
      ...def,
      especie: def.subtipo || def.tipo,
      original: ehOriginal(def.id)
    };
  }

  /** A ordem do vetor é a ordem das abas. Devolve também o id antigo de cada uma, para achar os itens. */
  function limparDefinicoes(b) {
    const brutas = Array.isArray(b.definicoes) ? b.definicoes : [];
    const roletas = b.roletas && typeof b.roletas === 'object' ? b.roletas : {};
    const vistos = new Set();
    const lista = [];
    const incluir = (d) => {
      if (!d || typeof d !== 'object' || vistos.has(d.id)) return;
      vistos.add(d.id);
      lista.push({ de: d.id, def: criarDefinicao(d) });
    };
    // Com as três originais presentes vale a ordem em que a pessoa arrastou; faltando alguma, elas voltam para o começo.
    const originais = Object.keys(GA.ROLETAS).map((id) => brutas.find((d) => d && d.id === id) || { id });
    if (originais.some((d) => !brutas.includes(d))) originais.forEach(incluir);
    brutas.forEach(incluir);
    // Itens sem definição (arquivo danificado) viram uma roleta, em vez de sumir calados.
    for (const id of Object.keys(roletas)) {
      const r = roletas[id];
      if (!vistos.has(id) && !PROIBIDAS.has(id) && r && Array.isArray(r.itens) && r.itens.length) incluir({ id, nome: 'Roleta recuperada' });
    }
    return lista;
  }

  function adicionarRoleta(estado, dados, roleta) {
    if (estado.definicoes.length >= LIMITE_ROLETAS) return null;
    const def = criarDefinicao({ ...dados, id: novoIdRoleta() });
    estado.definicoes.push(def);
    estado.roletas[def.id] = roleta || criarRoleta();
    return def;
  }
  /** Cópia como ponto de partida: mesmos itens, todos de volta à fila, sem histórico. */
  function duplicarRoleta(estado, id, nome) {
    const def = estado.definicoes.find((d) => d.id === id);
    const r = estado.roletas[id];
    const nova = criarRoleta();
    nova.config = { ...r.config };
    nova.itens = r.itens.map((i) => criarItem({ ...i, id: novoId(), tags: i.tags.slice(), feitoEm: null, nota: 0, comentario: '', andamento: null, notas: null, partidas: null }));
    return adicionarRoleta(estado, { ...def, nome }, nova);
  }
  /** Devolve a função que desfaz, ou null para as originais. */
  function excluirRoleta(estado, id) {
    const pos = estado.definicoes.findIndex((d) => d.id === id);
    if (pos < 0 || ehOriginal(id)) return null;
    const [def] = estado.definicoes.splice(pos, 1);
    const roleta = estado.roletas[id];
    delete estado.roletas[id];
    if (estado.aba === id) estado.aba = 'juntos';
    return () => {
      estado.definicoes.splice(pos, 0, def);
      estado.roletas[id] = roleta;
      estado.aba = id;
    };
  }

  /** Reconstrói o estado campo a campo: nada malformado passa adiante. */
  function limparEstado(bruto) {
    const b = bruto && typeof bruto === 'object' ? bruto : {};
    const c = b.config || {};
    const p = b.plataformas || {};
    const defs = limparDefinicoes(b);
    const aba = defs.find((d) => d.de === b.aba);
    const estado = comExtras(b, {
      versao: VERSAO,
      aba: aba ? aba.def.id : 'juntos',
      config: comExtras(c, {
        som: c.som !== false,
        volume: Number.isFinite(c.volume) ? Math.min(1, Math.max(0, c.volume)) : 0.4,
        confete: c.confete !== false,
        coresGenero: c.coresGenero !== false,
        letras: Object.fromEntries(Object.entries(c.letras && typeof c.letras === 'object' ? c.letras : {})
          .filter(([k, v]) => k && !PROIBIDAS.has(k) && (v === 'preta' || v === 'branca')).slice(0, 300)),
        viva: c.viva !== false,
        tema: ['neon', 'pastel', 'auto'].includes(c.tema) ? c.tema : 'neon',
        densidade: ['compacto', 'confortavel', 'grande'].includes(c.densidade) ? c.densidade : 'confortavel'
      }),
      definicoes: defs.map((d) => d.def),
      plataformas: comExtras(p, {
        filmes: limparPlataformas(p.filmes, GA.PLATAFORMAS.filmes),
        jogos: limparPlataformas(p.jogos, GA.PLATAFORMAS.jogos),
        livre: limparPlataformas(p.livre, GA.PLATAFORMAS.livre)
      }),
      roletas: {}
    });
    limparNovidades(estado);
    for (const { de, def } of defs) {
      const existe = b.roletas && typeof b.roletas === 'object' && Object.hasOwn(b.roletas, de);
      estado.roletas[def.id] = limparRoleta(existe ? b.roletas[de] : null);
      if (def.subtipo === 'tabuleiro') estado.roletas[def.id].itens.forEach(acertarMesa);
    }
    return estado;
  }

  /** Partes da 2.2 guardadas no estado. Como nos itens, só ficam quando existem. */
  function limparNovidades(e) {
    const vetor = (v) => (Array.isArray(v) ? v : []);
    const por = (k, limpar) => { if (Object.hasOwn(e, k)) { const v = limpar(e[k]); if (v == null) delete e[k]; else e[k] = v; } };
    por('ideias', (v) => v && typeof v === 'object' ? { recusados: mapa(v.recusados, dataValida, 2000), depois: mapa(v.depois, dataValida, 500) } : null);
    por('entrada', (v) => vetor(v).map((x) => ({ id: x && typeof x.id === 'string' && /^[\w-]{1,64}$/.test(x.id) ? x.id : novoId(), texto: texto(x && x.texto, 500), em: dataValida(x && x.em) || new Date().toISOString() })).filter((x) => x.texto).slice(0, 100));
    por('naoReconhecidos', (v) => vetor(v).map((x) => texto(x, 200)).filter(Boolean).slice(0, 200));
    // Os climas de tabuleiro moram à parte: as versões antigas cortariam os filtros que não conhecem.
    for (const k of ['presets', 'presetsMesa']) por(k, (v) => (Array.isArray(v) ? v.map(limparPreset).filter(Boolean).slice(0, 30) : null));
    por('noite', (v) => (v && /^\d{4}-\d\d-\d\d$/.test(v.dia) ? { dia: v.dia, usadas: mapa(v.usadas, (n) => inteiro(n, 0, 99, 0), 10) } : null));
    const c = e.config;
    if (Object.hasOwn(c, 'tenho')) c.tenho = limparPlataformas(c.tenho, []);
    if (Object.hasOwn(c, 'dois')) {
      const d = c.dois || {};
      const nomes = [0, 1].map((i) => texto(vetor(d.nomes)[i], 20) || ['Eu', 'Lara'][i]);
      if (normalizar(nomes[0]) === normalizar(nomes[1])) nomes[1] += ' 2';
      c.dois = { ligado: d.ligado === true, nomes, vetos: inteiro(d.vetos, 0, 5, 1) };
    }
  }
  function limparPreset(p) {
    const nome = p && texto(p.nome, 40);
    if (!nome) return null;
    return {
      id: typeof p.id === 'string' && /^[\w-]{1,64}$/.test(p.id) ? p.id : novoId(), nome,
      cor: Object.hasOwn(GA.cores.CORES, p.cor) ? p.cor : 'roxo',
      roleta: typeof p.roleta === 'string' && /^[\w-]{1,64}$/.test(p.roleta) ? p.roleta : '',
      tipo: ['filmes', 'jogos', 'livre', 'tabuleiro'].includes(p.tipo) ? p.tipo : '',
      filtros: limparFiltros(p.filtros)
    };
  }

  function migrar(dados) {
    let d = dados;
    while (d && d.versao < VERSAO && MIGRACOES[d.versao]) d = MIGRACOES[d.versao](d);
    return d;
  }

  /** Marca de que a Juntos já tem o Destruição Final 1 e 2. Mora na roleta, para seguir com ela no backup e na nuvem. */
  const MARCA_JUNTOS = 'destruicaoFinal2';

  function estadoInicial() {
    const e = limparEstado({});
    e.roletas.juntos.config[MARCA_JUNTOS] = true;
    e.roletas.juntos.itens = lerLista(GA.LISTA_INICIAL, GA.PLATAFORMAS.filmes).map((i) => criarItem(i));
    return e;
  }

  /** Lê o armazenamento. Dados ilegíveis são copiados para outra chave, nunca jogados fora. */
  function carregar(armazem) {
    let recuperado = false;
    for (const chave of [CHAVE, ...CHAVES_ANTIGAS]) {
      const cru = armazem.getItem(chave);
      if (cru == null) continue;
      try {
        const dados = JSON.parse(cru);
        if (!dados || typeof dados !== 'object' || !dados.roletas) throw new Error('formato');
        return { estado: limparEstado(migrar(dados)), novo: false, recuperado, migrado: chave !== CHAVE };
      } catch (_) {
        armazem.setItem('giraai:ilegivel:' + Date.now(), cru);
        recuperado = true; // tenta a chave da versão anterior antes de recomeçar
      }
    }
    return { estado: estadoInicial(), novo: true, recuperado, migrado: false };
  }

  /* ---------- Backup ---------- */
  const criarBackup = (estado) =>
    ({ app: 'gira-ai', versao: VERSAO, exportadoEm: new Date().toISOString(), dados: estado });

  function lerBackup(conteudo) {
    let j;
    try { j = JSON.parse(conteudo); } catch (_) {
      return { ok: false, erro: 'Este arquivo não é um JSON válido.' };
    }
    const d = j && j.dados;
    if (!j || j.app !== 'gira-ai' || !d || typeof d !== 'object' || !d.roletas || typeof d.roletas !== 'object') {
      return { ok: false, erro: 'Este arquivo não é um backup do Vem Girar!' };
    }
    if (Number(d.versao) > VERSAO) {
      return { ok: false, erro: 'Este backup foi feito em uma versão mais nova do app.' };
    }
    const estado = limparEstado(migrar(d));
    const contar = (roletas) => Object.values(roletas).reduce((n, r) =>
      n + (r && Array.isArray(r.itens) ? r.itens.length : 0), 0);
    const total = contar(estado.roletas);
    return { ok: true, estado, total, ignorados: contar(d.roletas) - total, exportadoEm: dataValida(j.exportadoEm) };
  }

  /* ---------- Troca de versão ----------
     A 1.0 e a 2.0 descartam o que não conhecem. Por isso elas nunca veem a CHAVE atual: abrem uma
     cópia, na chave antiga, só com as três roletas originais. O que for mudado lá fica lá. */
  const CHAVE_COPIA = 'giraai:copia';
  const CHAVE_VISITA = 'giraai:visita'; // o que foi entregue à versão antiga, para saber se mudou

  function paraFormato1(estado) {
    const e = JSON.parse(JSON.stringify(estado));
    const originais = Object.keys(GA.ROLETAS);
    delete e.roletas.juntos.config[MARCA_JUNTOS]; // a versão antiga a descartaria, e isso pareceria uma mudança da pessoa
    return {
      versao: 1,
      aba: originais.includes(e.aba) ? e.aba : 'juntos',
      config: { som: e.config.som, volume: e.config.volume, confete: e.config.confete },
      plataformas: { filmes: e.plataformas.filmes, jogos: e.plataformas.jogos },
      roletas: Object.fromEntries(originais.map((id) => [id, e.roletas[id]]))
    };
  }
  /** A pessoa mudou listas na última visita a uma versão antiga? */
  function visitaMudou(armazem) {
    const conteudo = (chave) => {
      try { return JSON.stringify(limparEstado(JSON.parse(armazem.getItem(chave))).roletas); } catch (_) { return ''; }
    };
    return armazem.getItem(CHAVE_VISITA) != null && armazem.getItem(CHAVES_ANTIGAS[0]) != null &&
      conteudo(CHAVE_VISITA) !== conteudo(CHAVES_ANTIGAS[0]);
  }
  /** Prepara a cópia para a versão antiga. `manter` continua da última visita. */
  function prepararVisita(armazem, estado, manter) {
    if (manter) return;
    const antigo = armazem.getItem(CHAVES_ANTIGAS[0]);
    // Dados que a própria 2.0 gravou antes da atualização: guarda à parte, uma vez.
    if (antigo != null && armazem.getItem(CHAVE_VISITA) == null) armazem.setItem('giraai:v1:original', antigo);
    const cru = JSON.stringify(paraFormato1(estado));
    armazem.setItem(CHAVES_ANTIGAS[0], cru);
    armazem.setItem(CHAVE_VISITA, cru);
  }
  /** Cópia de segurança automática, feita antes de cada troca. Só a última fica. */
  const guardarCopia = (armazem, estado) => armazem.setItem(CHAVE_COPIA, JSON.stringify(criarBackup(estado)));
  function lerCopia(armazem) {
    const cru = armazem.getItem(CHAVE_COPIA);
    const c = cru ? lerBackup(cru) : { ok: false };
    return c.ok ? c : null;
  }

  /** Negativo se a versão `a` vem antes de `b`. */
  function compararVersoes(a, b) {
    const [x, y] = [a, b].map((v) => v.split('.').map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  }

  /* ---------- Leitura de "Título (Plataforma)" ---------- */
  const APELIDOS = {
    prime: 'Prime Video', 'amazon prime': 'Prime Video', 'amazon prime video': 'Prime Video', primevideo: 'Prime Video',
    hbo: 'HBO Max', max: 'HBO Max', hbomax: 'HBO Max',
    disney: 'Disney+', 'disney plus': 'Disney+',
    xbox: 'Xbox/Game Pass', 'game pass': 'Xbox/Game Pass', gamepass: 'Xbox/Game Pass',
    pc: 'PC/Steam', steam: 'PC/Steam',
    playstation: 'PlayStation', ps4: 'PlayStation', ps5: 'PlayStation', ps: 'PlayStation'
  };

  function reconhecerPlataforma(nome, plataformas) {
    const n = normalizar(nome);
    const achar = (alvo) => plataformas.find((p) => normalizar(p) === normalizar(alvo));
    return achar(n) || (Object.hasOwn(APELIDOS, n) && achar(APELIDOS[n])) || texto(nome, 60);
  }

  const SEM_ONDE = Object.freeze([]); // roletas sem plataforma: aí "(…)" faz parte do título
  function lerLinha(linha, plataformas) {
    // Tira marcadores de lista colados junto: "* ", "- ", "• ", "1. "
    const limpa = texto(linha, 300).replace(/^(?:[*•–-]|\d{1,3}[.)])\s+/, '');
    if (!limpa) return null;
    const m = limpa.match(/^(.*\S)\s*\(([^()]+)\)$/);
    // "(2021)" no fim é ano, não plataforma.
    if (plataformas !== SEM_ONDE && m && m[2].trim() && !/^\d{4}$/.test(m[2].trim())) {
      return { titulo: texto(m[1], 200), plataforma: reconhecerPlataforma(m[2], plataformas) };
    }
    return { titulo: texto(limpa, 200), plataforma: '' };
  }
  const lerLista = (conteudo, plataformas) =>
    String(conteudo).split(/\r?\n/).map((l) => lerLinha(l, plataformas)).filter(Boolean);

  function acharDuplicado(itens, titulo, ignorarId) {
    const n = normalizar(titulo);
    return itens.find((i) => (!ignorarId || i.id !== ignorarId) && normalizar(i.titulo) === n) || null;
  }

  /* ---------- Quem participa do giro ---------- */
  const filtrosVazios = () => limparFiltros({});
  function limparFiltros(b) {
    const f = b && typeof b === 'object' ? b : {};
    const textos = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string').map((x) => x.slice(0, 60)).slice(0, 60) : []);
    return {
      plataformas: textos(f.plataformas), tags: textos(f.tags),
      duracaoMax: Number(f.duracaoMax) > 0 ? Number(f.duracaoMax) : null, semDuracao: !!f.semDuracao, incluirFeitos: !!f.incluirFeitos,
      dublado: !!f.dublado,
      andamento: f.andamento === 'sim' || f.andamento === 'nao' ? f.andamento : '', // só o que já começou, ou só novidades
      esquecidos: !!f.esquecidos, // quem espera há mais tempo ganha chance
      jogadores: Number(f.jogadores) >= 1 ? Math.min(10, Math.round(Number(f.jogadores))) : null, // 10 vale por "10 ou mais"
      complexidade: textos(f.complexidade).filter((x) => Object.hasOwn(COMPLEXIDADES, x)),
      incluirFora: !!f.incluirFora, // emprestados e os que ainda vão comprar
      surpresa: !!f.surpresa || f.semRepetir > 0 // quem nunca saiu ganha chance; até a 2.2.1 tirava os últimos da roda (semRepetir)
    };
  }

  const temFiltro = (f) =>
    !!(f.plataformas.length || f.tags.length || f.duracaoMax || f.incluirFeitos || f.dublado || f.andamento || f.esquecidos || f.surpresa || f.jogadores || f.complexidade.length || f.incluirFora);

  /** O jogo aceita esse número de pessoas? null quando ninguém informou. */
  function serveParaJogadores(i, n) {
    if (!n) return true;
    if (!i.jogMin && !i.jogMax) return null;
    const max = i.jogMax || Infinity;
    return n >= 10 ? max >= 10 : n >= (i.jogMin || 1) && n <= max;
  }

  /** Continuações cuja parte anterior está na mesma roleta e ainda não foi vista: Map id → parte que falta. */
  function esperandoSaga(itens) {
    const falta = new Map();
    const pendentes = itens.filter((i) => i.saga && i.ordem && !i.feitoEm);
    for (const i of pendentes) {
      if (i.andamento) continue; // já começou: a ordem não importa mais
      const antes = pendentes.filter((x) => x.ordem < i.ordem && normalizar(x.saga) === normalizar(i.saga)).sort((a, b) => a.ordem - b.ordem)[0];
      if (antes) falta.set(i.id, antes);
    }
    return falta;
  }

  /**
   * Única fonte da verdade sobre quem está na roleta: desenho e sorteio usam a mesma lista.
   * Devolve também os motivos de quem ficou de fora, para a tela explicar.
   */
  function participantes(roleta, filtros, vetos) {
    if (roleta.duelo) {
      // Os dois se alternam em seis fatias iguais: 50% para cada, e a roda continua bonita.
      const par = roleta.duelo.ids.map((id) => roleta.itens.find((i) => i.id === id && i.ativo)).filter(Boolean);
      return { lista: par.length === 2 ? [...par, ...par, ...par] : [], base: par, semDuracao: 0, vetados: 0, recentes: 0, esperando: 0, foraDaMesa: 0, semJogadores: 0, foraDeCasa: 0 };
    }
    if (roleta.eliminacao) {
      const { ids, fora } = roleta.eliminacao;
      const dentro = new Set(ids);
      const saiu = new Set(fora);
      const grupo = roleta.itens.filter((i) => dentro.has(i.id) && i.ativo);
      return { lista: grupo.filter((i) => !saiu.has(i.id)), base: grupo, semDuracao: 0, vetados: 0, recentes: 0, esperando: 0, foraDaMesa: 0, semJogadores: 0, foraDeCasa: 0 };
    }
    const ativos = roleta.itens.filter((i) => i.ativo && (filtros.incluirFeitos || !i.feitoEm));
    const base = ativos.filter((i) => filtros.incluirFora || !i.situacao);
    const tags = new Set(filtros.tags);
    let semDuracao = 0;
    let foraDaMesa = 0;
    let semJogadores = 0;
    const falta = roleta.config.sagas === false ? new Map() : esperandoSaga(roleta.itens);
    const naOrdem = base.filter((i) => !falta.has(i.id));
    const filtrados = naOrdem.filter((i) => {
      const serve = serveParaJogadores(i, filtros.jogadores);
      if (!serve) { if (serve === null) semJogadores++; else foraDaMesa++; return false; }
      if (filtros.complexidade.length && !filtros.complexidade.includes(i.complexidade)) return false;
      if (filtros.dublado && i.audio !== 'dub') return false;
      if (filtros.andamento && (filtros.andamento === 'sim') !== !!i.andamento) return false;
      if (filtros.plataformas.length && !filtros.plataformas.includes(i.plataforma)) return false;
      if (tags.size && !i.tags.some((t) => tags.has(normalizar(t)))) return false;
      if (filtros.duracaoMax) {
        if (!i.duracao) { if (!filtros.semDuracao) { semDuracao++; return false; } }
        else if (i.duracao > filtros.duracaoMax) return false;
      }
      return true;
    });
    const vetado = new Set(vetos);
    const livres = filtrados.filter((i) => !vetado.has(i.id));

    // Só para quem ligou "Descansar os últimos sorteados": tira os últimos N, mas deixa ao menos 2 opções na roda.
    const recentes = new Set();
    const ultimos = roleta.config.naoRepetir;
    const maximo = Math.min(ultimos, Math.max(0, livres.length - 2));
    const naRoda = new Set(livres.map((i) => i.id));
    for (const h of roleta.historico.slice(0, ultimos)) {
      if (recentes.size >= maximo) break;
      if (naRoda.has(h.itemId)) recentes.add(h.itemId);
    }
    return {
      lista: livres.filter((i) => !recentes.has(i.id)),
      base, semDuracao,
      vetados: filtrados.length - livres.length,
      recentes: recentes.size,
      esperando: base.length - naOrdem.length,
      foraDaMesa, semJogadores, foraDeCasa: ativos.length - base.length
    };
  }

  /* ---------- Sorteio e geometria ----------
     Ângulo 0 = direita, onde fica o ponteiro. Girar no sentido horário soma ângulo. */
  /** No duelo as chances são sempre iguais, mesmo com prioridades diferentes. */
  const usaPesos = (roleta) => roleta.config.usarPesos && !roleta.duelo;
  /** `usar`: false para chances iguais, true para as prioridades, ou uma função que devolve o peso (chance inteligente). */
  const pesoDe = (item, usar) => (typeof usar === 'function' ? usar(item) : usar ? item.peso : 1);

  function sortear(lista, usarPesos, rnd) {
    const total = lista.reduce((s, i) => s + pesoDe(i, usarPesos), 0);
    let r = (rnd || aleatorio)() * total;
    for (let i = 0; i < lista.length; i++) {
      r -= pesoDe(lista[i], usarPesos);
      if (r < 0) return i;
    }
    return lista.length - 1;
  }

  function fatias(lista, usarPesos) {
    const total = lista.reduce((s, i) => s + pesoDe(i, usarPesos), 0);
    let soma = 0;
    return lista.map((item) => {
      const ini = (soma / total) * TAU;
      soma += pesoDe(item, usarPesos);
      return { item, ini, fim: (soma / total) * TAU };
    });
  }

  /** Lê qual fatia está sob o ponteiro numa dada rotação. */
  function sobPonteiro(lista, rotacao) {
    const local = mod(-rotacao, TAU);
    let a = 0;
    let b = lista.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (local < lista[m].fim) b = m; else a = m + 1;
    }
    return a;
  }

  /** Rotação final que deixa o ponteiro num ponto qualquer do miolo da fatia (nunca na borda). */
  function rotacaoAlvo(fatia, atual, voltas, rnd) {
    const ponto = fatia.ini + (0.1 + 0.8 * (rnd || aleatorio)()) * (fatia.fim - fatia.ini);
    return atual + mod(-ponto - atual, TAU) + voltas * TAU;
  }

  /** Curva do giro: arranque curto e desaceleração longa. f(0)=0, f(1)=1, sem tranco. */
  const ARRANQUE = 0.09;
  const FREIO = 2.6;
  const V = 1 / (ARRANQUE / 2 + (1 - ARRANQUE) / (FREIO + 1));
  function curva(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < ARRANQUE) return (V * t * t) / (2 * ARRANQUE);
    const resto = 1 - (t - ARRANQUE) / (1 - ARRANQUE);
    return (V * ARRANQUE) / 2 + ((V * (1 - ARRANQUE)) / (FREIO + 1)) * (1 - Math.pow(resto, FREIO + 1));
  }

  function embaralhar(lista, rnd) {
    const l = lista.slice();
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor((rnd || aleatorio)() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }

  /* ---------- Cor ---------- */
  /** Cor da fatia i de n; ajusta a última para não encostar numa vizinha igual. */
  function corDaFatia(i, n, paleta) {
    const c = i % paleta.length;
    if (i === n - 1 && n > 2 && c === 0) return paleta[3];
    return paleta[c];
  }

  function formatarDuracao(valor, tipo) {
    if (!valor) return '';
    if (tipo === 'jogos') return String(valor).replace('.', ',') + ' h';
    const h = Math.floor(valor / 60);
    const m = Math.round(valor % 60);
    if (!h) return m + ' min';
    return h + 'h' + (m ? String(m).padStart(2, '0') : '');
  }

  /** "30-60", "30 a 60 min", "1h30" ou "45": a faixa e o valor típico, que é o que os filtros usam. */
  function lerFaixa(entrada) {
    const n = String(entrada || '').toLowerCase().replace(/(\d+)\s*h(?:oras?)?\s*(\d{1,2})?/g, (_, h, m) => ` ${Number(h) * 60 + Number(m || 0)} `)
      .match(/\d+/g);
    const [a, b] = (n || []).map(Number).filter((x) => x > 0 && x < 10000);
    if (!a) return { duracao: null, durMin: null, durMax: null };
    if (!b || a === b) return { duracao: a, durMin: null, durMax: null };
    const [min, max] = a < b ? [a, b] : [b, a];
    return { duracao: Math.min(max, Math.max(min, Math.round((min + max) / 10) * 5)), durMin: min, durMax: max };
  }
  const textoDuracao = (i, tipo) => (i.durMin && i.durMax ? `${i.durMin}–${i.durMax} min` : formatarDuracao(i.duracao, tipo));
  function textoJogadores(i) {
    const { jogMin: a, jogMax: b } = i;
    if (!a && !b) return '';
    if (a === b) return a === 1 ? 'Solo' : `${a} jogadores`;
    return `${!a ? `Até ${b}` : !b ? `${a}+` : `${a}–${b}`} jogadores${a === 1 ? ', dá solo' : ''}`;
  }

  /* ---------- Melhor de 3 ---------- */
  function pontuar(duelo, itemId) {
    duelo.placar[duelo.ids.indexOf(itemId)]++;
    return vencedorDuelo(duelo);
  }
  function vencedorDuelo(duelo) {
    const i = duelo.placar.indexOf(2);
    return i < 0 ? null : duelo.ids[i];
  }

  /* ---------- Compartilhar ---------- */
  function linkWhatsApp(item, info) {
    const extra = [item.plataforma, textoJogadores(item), textoDuracao(item, info.subtipo || info.tipo)].filter(Boolean).join(', ');
    // O asterisco vira negrito no WhatsApp; os do próprio título atrapalhariam.
    const msg = `${info.convite}\n*${item.titulo.replace(/\*/g, '')}*${extra ? ` (${extra})` : ''}`;
    return 'https://wa.me/?text=' + encodeURIComponent(msg);
  }

  /* ---------- Estatísticas ---------- */
  function estatisticas(roleta, agora) {
    const hoje = agora || new Date();
    const feitos = roleta.itens.filter((i) => i.feitoEm);
    const media = (l) => {
      const n = l.filter((i) => i.nota);
      return n.length ? n.reduce((s, i) => s + i.nota, 0) / n.length : null;
    };
    const meses = Array.from({ length: 6 }, (_, k) => {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - 5 + k, 1);
      return { inicio: d, n: feitos.filter((i) => {
        const f = new Date(i.feitoEm);
        return f.getFullYear() === d.getFullYear() && f.getMonth() === d.getMonth();
      }).length };
    });
    const generos = new Map();
    for (const i of feitos) {
      for (const tag of i.tags) {
        const n = normalizar(tag);
        if (!generos.has(n)) generos.set(n, { nome: tag, itens: [] });
        generos.get(n).itens.push(i);
      }
    }
    const vezes = new Map();
    for (const h of roleta.historico) {
      const v = vezes.get(h.itemId) || { titulo: h.titulo, n: 0 };
      v.n++;
      vezes.set(h.itemId, v);
    }
    const insistente = [...vezes.values()].sort((a, b) => b.n - a.n)[0];
    return {
      feitos: feitos.length,
      fila: roleta.itens.length - feitos.length,
      media: media(feitos),
      tempo: feitos.reduce((s, i) => s + (i.duracao || 0), 0),
      semTempo: feitos.filter((i) => !i.duracao).length,
      meses,
      generos: [...generos.values()].map((g) => ({ nome: g.nome, n: g.itens.length, media: media(g.itens) }))
        .sort((a, b) => b.n - a.n || (b.media || 0) - (a.media || 0) || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 5),
      favoritos: feitos.filter((i) => i.nota >= 4)
        .sort((a, b) => b.nota - a.nota || b.feitoEm.localeCompare(a.feitoEm)).slice(0, 3),
      sorteios: roleta.historico.length,
      insistente: insistente && insistente.n > 1 ? insistente : null
    };
  }

  GA.core = {
    TAU, VERSAO, CHAVE, MARCA_JUNTOS, LIMITE_HISTORICO, aleatorio, novoId, normalizar, lerTags, criarItem, criarRoleta,
    limparEstado, estadoInicial, carregar, criarBackup, lerBackup, lerLinha, lerLista, acharDuplicado,
    filtrosVazios, limparFiltros, limparPreset, limparAndamento, esperandoSaga, texto, reconhecerPlataforma, temFiltro, participantes, sortear, fatias, sobPonteiro, rotacaoAlvo, curva, embaralhar,
    corDaFatia, LIMITE_ROLETAS, descrever, ehOriginal, criarDefinicao,
    prepararVisita, visitaMudou, guardarCopia, lerCopia, compararVersoes, VERSAO,
    adicionarRoleta, duplicarRoleta, excluirRoleta, formatarDuracao,
    COMPLEXIDADES, SITUACOES, SEM_ONDE, limparPartidas, acertarMesa, adaptarItem, serveParaJogadores, lerFaixa, textoDuracao, textoJogadores,
    usaPesos, pontuar, vencedorDuelo, linkWhatsApp, estatisticas
  };
})();
