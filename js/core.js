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
  const VERSAO = 1;
  const CHAVE = 'giraai:v1';
  const CHAVES_ANTIGAS = [];
  const MIGRACOES = {
    // 1: (dados) => ({ ...dados, versao: 2, campoNovo: ... })
  };

  const DURACOES_GIRO = ['rapido', 'normal', 'lento'];
  const LIMITE_HISTORICO = 300;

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
  function normalizar(texto) {
    const bruto = String(texto == null ? '' : texto).toLowerCase().trim();
    const limpo = bruto.normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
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

  /* ---------- Formato dos dados ---------- */
  function criarItem(bruto) {
    if (!bruto || typeof bruto !== 'object') return null;
    const titulo = texto(bruto.titulo, 200);
    if (!titulo) return null;
    const duracao = Number(bruto.duracao);
    return {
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
    };
  }

  function criarRoleta() {
    return {
      itens: [],
      historico: [],
      config: { duracao: 'normal', naoRepetir: 3, usarPesos: true },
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
      r.historico.push({
        id: typeof h.id === 'string' && /^[\w-]{1,64}$/.test(h.id) ? h.id : novoId(),
        itemId: typeof h.itemId === 'string' ? h.itemId : '',
        titulo,
        plataforma: texto(h.plataforma, 60),
        em,
        acao: ACOES.includes(h.acao) ? h.acao : 'pendente'
      });
    }
    r.historico.length = Math.min(r.historico.length, LIMITE_HISTORICO);
    const c = bruta.config || {};
    r.config = {
      duracao: DURACOES_GIRO.includes(c.duracao) ? c.duracao : 'normal',
      naoRepetir: inteiro(c.naoRepetir, 0, 50, 3),
      usarPesos: c.usarPesos !== false
    };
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
    return r;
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

  /** Reconstrói o estado campo a campo: nada desconhecido ou malformado passa adiante. */
  function limparEstado(bruto) {
    const b = bruto && typeof bruto === 'object' ? bruto : {};
    const c = b.config || {};
    const p = b.plataformas || {};
    const estado = {
      versao: VERSAO,
      aba: Object.hasOwn(GA.ROLETAS, b.aba) ? b.aba : 'juntos',
      config: {
        som: c.som !== false,
        volume: Number.isFinite(c.volume) ? Math.min(1, Math.max(0, c.volume)) : 0.4,
        confete: c.confete !== false
      },
      plataformas: {
        filmes: limparPlataformas(p.filmes, GA.PLATAFORMAS.filmes),
        jogos: limparPlataformas(p.jogos, GA.PLATAFORMAS.jogos)
      },
      roletas: {}
    };
    for (const id of Object.keys(GA.ROLETAS)) {
      estado.roletas[id] = limparRoleta(b.roletas && b.roletas[id]);
    }
    return estado;
  }

  function migrar(dados) {
    let d = dados;
    while (d && d.versao < VERSAO && MIGRACOES[d.versao]) d = MIGRACOES[d.versao](d);
    return d;
  }

  function estadoInicial() {
    const e = limparEstado({});
    e.roletas.juntos.itens = lerLista(GA.LISTA_INICIAL, GA.PLATAFORMAS.filmes).map(criarItem);
    return e;
  }

  /** Lê o armazenamento. Dados ilegíveis são copiados para outra chave, nunca jogados fora. */
  function carregar(armazem) {
    for (const chave of [CHAVE, ...CHAVES_ANTIGAS]) {
      const cru = armazem.getItem(chave);
      if (cru == null) continue;
      try {
        const dados = JSON.parse(cru);
        if (!dados || typeof dados !== 'object' || !dados.roletas) throw new Error('formato');
        return { estado: limparEstado(migrar(dados)), novo: false, recuperado: false };
      } catch (_) {
        armazem.setItem('giraai:ilegivel:' + Date.now(), cru);
        return { estado: estadoInicial(), novo: true, recuperado: true };
      }
    }
    return { estado: estadoInicial(), novo: true, recuperado: false };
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
    const contar = (r) => Object.keys(GA.ROLETAS).reduce((n, id) =>
      n + (r[id] && Array.isArray(r[id].itens) ? r[id].itens.length : 0), 0);
    const total = contar(estado.roletas);
    return { ok: true, estado, total, ignorados: contar(d.roletas) - total, exportadoEm: dataValida(j.exportadoEm) };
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

  function lerLinha(linha, plataformas) {
    // Tira marcadores de lista colados junto: "* ", "- ", "• ", "1. "
    const limpa = texto(linha, 300).replace(/^(?:[*•–-]|\d{1,3}[.)])\s+/, '');
    if (!limpa) return null;
    const m = limpa.match(/^(.*\S)\s*\(([^()]+)\)$/);
    // "(2021)" no fim é ano, não plataforma.
    if (m && m[2].trim() && !/^\d{4}$/.test(m[2].trim())) {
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
  const filtrosVazios = () =>
    ({ plataformas: [], tags: [], duracaoMax: null, semDuracao: false, incluirFeitos: false });

  const temFiltro = (f) =>
    !!(f.plataformas.length || f.tags.length || f.duracaoMax || f.incluirFeitos);

  /**
   * Única fonte da verdade sobre quem está na roleta: desenho e sorteio usam a mesma lista.
   * Devolve também os motivos de quem ficou de fora, para a tela explicar.
   */
  function participantes(roleta, filtros, vetos) {
    if (roleta.duelo) {
      // Os dois se alternam em seis fatias iguais: 50% para cada, e a roda continua bonita.
      const par = roleta.duelo.ids.map((id) => roleta.itens.find((i) => i.id === id && i.ativo)).filter(Boolean);
      return { lista: par.length === 2 ? [...par, ...par, ...par] : [], base: par, semDuracao: 0, vetados: 0, recentes: 0 };
    }
    if (roleta.eliminacao) {
      const { ids, fora } = roleta.eliminacao;
      const dentro = new Set(ids);
      const saiu = new Set(fora);
      const grupo = roleta.itens.filter((i) => dentro.has(i.id) && i.ativo);
      return { lista: grupo.filter((i) => !saiu.has(i.id)), base: grupo, semDuracao: 0, vetados: 0, recentes: 0 };
    }
    const base = roleta.itens.filter((i) => i.ativo && (filtros.incluirFeitos || !i.feitoEm));
    const tags = new Set(filtros.tags);
    let semDuracao = 0;
    const filtrados = base.filter((i) => {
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

    // "Não repetir": tira os últimos N, mas sempre deixa ao menos 2 opções na roda.
    const recentes = new Set();
    const maximo = Math.min(roleta.config.naoRepetir, Math.max(0, livres.length - 2));
    const naRoda = new Set(livres.map((i) => i.id));
    for (const h of roleta.historico.slice(0, roleta.config.naoRepetir)) {
      if (recentes.size >= maximo) break;
      if (naRoda.has(h.itemId)) recentes.add(h.itemId);
    }
    return {
      lista: livres.filter((i) => !recentes.has(i.id)),
      base, semDuracao,
      vetados: filtrados.length - livres.length,
      recentes: recentes.size
    };
  }

  /* ---------- Sorteio e geometria ----------
     Ângulo 0 = direita, onde fica o ponteiro. Girar no sentido horário soma ângulo. */
  /** No duelo as chances são sempre iguais, mesmo com prioridades diferentes. */
  const usaPesos = (roleta) => roleta.config.usarPesos && !roleta.duelo;
  const pesoDe = (item, usar) => (usar ? item.peso : 1);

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
  function luminancia(hex) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contraste(a, b) {
    const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  }
  const TINTAS = ['#FFFFFF', '#0B0A1A'];
  const corDoTexto = (fundo) =>
    contraste(fundo, TINTAS[0]) >= contraste(fundo, TINTAS[1]) ? TINTAS[0] : TINTAS[1];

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
    const extra = [item.plataforma, formatarDuracao(item.duracao, info.tipo)].filter(Boolean).join(', ');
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
    TAU, VERSAO, CHAVE, LIMITE_HISTORICO, aleatorio, novoId, normalizar, lerTags, criarItem, criarRoleta,
    limparEstado, estadoInicial, carregar, criarBackup, lerBackup, lerLinha, lerLista, acharDuplicado,
    filtrosVazios, temFiltro, participantes, sortear, fatias, sobPonteiro, rotacaoAlvo, curva, embaralhar,
    contraste, corDoTexto, corDaFatia, formatarDuracao,
    usaPesos, pontuar, vencedorDuelo, linkWhatsApp, estatisticas
  };
})();
