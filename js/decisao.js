/* Vem Girar! — decidir mais rápido: climas prontos, três perguntas, fichas de veto e chance inteligente. Sem DOM, testado no Node. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const { normalizar, limparFiltros, limparPreset, participantes } = GA.core;
  const { chave } = GA.generos;
  const DIA = 86400000;

  /* ---------- Climas ---------- */
  const PRONTOS = [
    { id: 'lara', nome: 'Noite com a Lara', cor: 'rosa', tipo: 'filmes', filtros: { tags: ['romance', 'comedia'], duracaoMax: 120 } },
    { id: 'terror', nome: 'Sexta do Terror', cor: 'coral', tipo: '', filtros: { tags: ['terror'] } },
    { id: 'rapida', nome: 'Sessão rápida', cor: 'ciano', tipo: '', filtros: {} }, // a duração depende do tipo da roleta
    { id: 'backlog', nome: 'Zerar o backlog', cor: 'verde', tipo: '', filtros: { esquecidos: true } },
    { id: 'surpresa', nome: 'Me surpreenda', cor: 'ambar', tipo: '', filtros: { surpresa: true } }
  ].map((p) => limparPreset(p));
  // Em jogos a duração do app é a da campanha: até 4 h é o que dá para começar e terminar em uma ou duas noites.
  const RAPIDO = { filmes: 90, series: 30, jogos: 4, livre: 60 };

  const presets = (estado) => estado.presets || PRONTOS;
  /** Os que servem para a roleta aberta: os dela, os do tipo dela e os que valem para tudo. */
  const presetsDe = (estado, def) => presets(estado).filter((p) => (p.roleta ? p.roleta === def.id : !p.tipo || p.tipo === def.tipo));
  const filtrosDoPreset = (p, def) => limparFiltros({ ...p.filtros, ...(p.id === 'rapida' && !p.filtros.duracaoMax ? { duracaoMax: RAPIDO[def.subtipo || def.tipo] } : {}) });

  /* ---------- "Não sei o que quero" ---------- */
  const HUMOR = {
    leve: { nome: 'Leve', filmes: ['Comédia', 'Romance', 'Animação', 'Musical', 'Aventura'], jogos: ['Aventura', 'Plataforma', 'Puzzle', 'Simulação', 'Musical', 'Corrida'] },
    tenso: { nome: 'Tenso', filmes: ['Suspense', 'Terror', 'Mistério', 'Crime'], jogos: ['Terror', 'Tiro', 'Roguelike', 'Mistério'] },
    emocionante: { nome: 'Emocionante', filmes: ['Drama', 'Ação', 'Aventura', 'Ficção científica', 'Guerra', 'Romance'], jogos: ['Aventura', 'Ação', 'RPG', 'Metroidvania'] },
    engracado: { nome: 'Engraçado', filmes: ['Comédia', 'Animação'], jogos: ['Simulação', 'Plataforma', 'Comédia'] }
  };
  const TEMPOS = {
    filmes: [['pouco', 'Até 1h30', 90], ['medio', 'Até 2h', 120], ['livre', 'A noite toda', null]],
    series: [['pouco', 'Meia hora', 30], ['medio', 'Uma hora', 60], ['livre', 'A noite toda', null]],
    jogos: [['pouco', 'Algo curto', 6], ['medio', 'Uma semana', 15], ['livre', 'Sem pressa', null]]
  };
  TEMPOS.livre = TEMPOS.filmes;
  const COMPANHIA = { sozinho: 'Sozinho(a)', dois: 'A dois', turma: 'Com a turma' };
  // O que não combina com cada companhia; o resto continua valendo.
  const FORA = { sozinho: [], dois: ['Guerra', 'Documentário'], turma: ['Drama', 'Romance', 'Documentário', 'RPG'] };

  /** Do filtro mais fiel às respostas ao mais solto; vale o primeiro que deixar opções na roleta. */
  function filtrosDasRespostas({ tempo, humor, quem }, def) {
    const t = (TEMPOS[def.subtipo || def.tipo].find((x) => x[0] === tempo) || [])[2] || null;
    const generos = (HUMOR[humor] || HUMOR.leve)[def.tipo === 'jogos' ? 'jogos' : 'filmes'];
    const tags = generos.filter((g) => !FORA[quem].includes(g)).map(normalizar);
    const todas = generos.map(normalizar);
    const etapas = [[{ tags, duracaoMax: t }, ''], [{ tags, duracaoMax: t, semDuracao: true }, 'Incluí o que está sem duração informada'],
      [{ tags }, 'Não achei nada nesse tempo, então deixei a duração livre'], [{ tags: todas }, 'Abri para mais gêneros desse clima'],
      [{ duracaoMax: t, semDuracao: true }, 'Nada nesse clima por aqui: vale tudo que cabe no tempo'], [{}, 'Nada combinou, então vale a lista toda']];
    return etapas.map(([f, aviso]) => ({ filtros: limparFiltros(f), aviso }));
  }
  function responder(respostas, def, roleta, vetos) {
    const etapas = filtrosDasRespostas(respostas, def);
    const quantos = (e) => participantes(roleta, e.filtros, vetos).lista.length;
    const noClima = etapas.slice(0, 4); // uma opção no clima pedido vale mais que várias fora dele
    return noClima.find((e) => quantos(e) >= 2) || noClima.find(quantos) || etapas.slice(4).find(quantos) || etapas.at(-1);
  }

  /* ---------- Fichas de veto ---------- */
  /** A noite vira às 5 da manhã: a sessão das 23h e a da 1h são a mesma. */
  function diaDaNoite(agora = new Date()) {
    const d = new Date(agora.getTime() - 5 * 3600000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  /** Quantas fichas restam para cada pessoa hoje, ou null com o modo de duas pessoas desligado. */
  function fichas(estado, agora) {
    const d = estado.config.dois;
    if (!d || !d.ligado) return null;
    const usadas = estado.noite && estado.noite.dia === diaDaNoite(agora) ? estado.noite.usadas : {};
    return d.nomes.map((nome) => ({ nome, restam: Math.max(0, d.vetos - (usadas[nome] || 0)) }));
  }
  function usarFicha(estado, nome, agora, n = 1) {
    const dia = diaDaNoite(agora);
    if (!estado.noite || estado.noite.dia !== dia) estado.noite = { dia, usadas: {} };
    estado.noite.usadas[nome] = Math.max(0, (estado.noite.usadas[nome] || 0) + n);
  }

  /* ---------- Chance inteligente ----------
     Multiplica a prioridade do item. Desenho da roda e sorteio usam o mesmo número, então o tamanho da fatia é sempre a chance real. */
  function tempoDeFila(item, agora) {
    const dias = item.criadoEm ? Math.floor((agora - new Date(item.criadoEm)) / DIA) : 0;
    return dias < 45 ? `${dias} dias` : dias < 365 ? `${Math.round(dias / 30)} meses` : 'mais de um ano';
  }
  function chances(estado, roleta, { esquecidos, inteligente, surpresa, agora = new Date() }) {
    const vetos = new Map();
    for (const h of roleta.historico) if (h.acao === 'vetado' && agora - new Date(h.em) < 90 * DIA) vetos.set(h.itemId, (vetos.get(h.itemId) || 0) + 1);
    const sairam = new Set(surpresa ? roleta.historico.map((h) => h.itemId) : []);
    const def = estado.definicoes.find((d) => estado.roletas[d.id] === roleta);
    const g = inteligente && def ? GA.ideias.gosto(estado, def.tipo).generos : new Map();
    const guardado = new Map();
    return (item) => {
      if (guardado.has(item)) return guardado.get(item);
      let peso = roleta.config.usarPesos ? item.peso : 1;
      const motivos = [];
      const dias = item.criadoEm ? (agora - new Date(item.criadoEm)) / DIA : 0;
      if (surpresa && !sairam.has(item.id)) { peso *= 2; motivos.push('chance maior: ainda não saiu nenhuma vez'); }
      if (dias > 30 && (esquecidos || inteligente)) {
        peso *= 1 + Math.min(1, (dias - 30) / 150) * (esquecidos ? 3 : 1);
        motivos.push(`chance maior: na fila há ${tempoDeFila(item, agora)}`);
      }
      if (inteligente) {
        const v = item.tags.length && g.get(chave(item.tags[0]));
        const n = v ? v.notas : [];
        const media = n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0;
        if (media >= 4) { peso *= 1.3; motivos.push(`chance maior: ${item.tags[0]} costuma agradar`); }
        const vezes = vetos.get(item.id) || 0;
        if (vezes) { peso *= Math.max(0.4, 0.75 ** vezes); motivos.push(`chance menor: vetado ${vezes === 1 ? 'uma vez' : vezes + ' vezes'} nos últimos meses`); }
      }
      const r = { peso, motivos };
      guardado.set(item, r);
      return r;
    };
  }

  GA.decisao = { PRONTOS, presets, presetsDe, filtrosDoPreset, HUMOR, TEMPOS, COMPANHIA, responder, diaDaNoite, fichas, usarFicha, chances, tempoDeFila };
})();
