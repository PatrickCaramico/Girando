/* Vem Girar! — jogos de tabuleiro: partidas, vitórias, quem joga e os textos de cada jogo. Só regras; as telas ficam em telas-tabuleiro.js. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const { core } = GA;
  const data = (iso) => new Date(iso).toLocaleDateString('pt-BR');
  const vezes = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const gente = (n) => (n >= 10 ? '10 ou mais jogadores' : vezes(n, 'jogador', 'jogadores'));

  /** O complemento do contador: por que parte da prateleira ficou de fora. */
  function porque(p, jogadores) {
    if (!jogadores || !(p.foraDaMesa || p.semJogadores)) return '';
    return ` <span class="porque">— ${[p.foraDaMesa && `${p.foraDaMesa} não ${p.foraDaMesa === 1 ? 'serve' : 'servem'} para ${gente(jogadores)}`,
      p.semJogadores && `${p.semJogadores} sem número de jogadores`].filter(Boolean).join(' e ')}</span>`;
  }
  /** O que está escrito na caixa. `curta` é a da lista: só o que ajuda a escolher. */
  const ficha = (i, curta) => [core.textoJogadores(i), !curta && i.melhorCom && `melhor com ${i.melhorCom}`, core.textoDuracao(i, 'tabuleiro'), core.COMPLEXIDADES[i.complexidade],
    !curta && i.idade && `${i.idade}+ anos`, core.SITUACOES[i.situacao]].filter(Boolean);
  /** O que vocês fizeram com ele. */
  const vivencia = (i) => [i.expansoes && `com ${i.expansoes}`, i.partidas && `jogado ${vezes(i.partidas.length, 'vez', 'vezes')}, a última em ${data(i.partidas[0].em)}`].filter(Boolean);

  /* ----- Partidas ----- */
  /** Quem ganhou uma partida: no cooperativo vencido, todos; no empate, ninguém. */
  const vencedores = (p) => (p.fim === 'todos' ? p.quem : p.fim === 'ninguem' ? [] : p.venceu);
  const textoFim = (p) => (p.fim === 'todos' ? 'todo mundo venceu' : p.fim === 'ninguem' ? 'ninguém venceu' : p.venceu.length ? `${p.venceu.join(' e ')} ${p.venceu.length > 1 ? 'venceram' : 'venceu'}` : '');
  function registrar(item, dados) {
    const nova = { id: core.novoId(), ...dados };
    item.partidas = core.limparPartidas([nova, ...(item.partidas || [])]);
    return item.partidas.find((p) => p.id === nova.id) || null;
  }
  function apagar(item, id) {
    item.partidas = (item.partidas || []).filter((p) => p.id !== id);
    if (!item.partidas.length) delete item.partidas;
  }
  const todas = (itens) => itens.flatMap((item) => (item.partidas || []).map((p) => ({ item, p }))).sort((a, b) => b.p.em.localeCompare(a.p.em));

  /** Quem já jogou, dos mais recentes para os mais antigos. `ultimos` é o grupo da última partida. */
  function pessoas(estado, extras = []) {
    const l = todas(estado.definicoes.filter(GA.decisao.ehMesa).flatMap((d) => estado.roletas[d.id].itens));
    const dois = estado.config.dois && estado.config.dois.ligado ? estado.config.dois.nomes : [];
    const m = new Map();
    for (const n of [...extras, ...l.flatMap((x) => x.p.quem), ...dois]) if (n && !m.has(core.normalizar(n))) m.set(core.normalizar(n), n);
    const ultima = l.find((x) => x.p.quem.length);
    return { nomes: [...m.values()].slice(0, 20), ultimos: ultima ? ultima.p.quem : [] };
  }

  /* ----- Números ----- */
  function estatisticas(roleta, agora = new Date()) {
    const l = todas(roleta.itens);
    const mes = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const noMes = l.filter((x) => new Date(x.p.em) >= mes && new Date(x.p.em) <= new Date(agora.getTime() + 86400000)).length;
    const placar = new Map();
    for (const { p } of l) {
      const ganhou = new Set(vencedores(p).map(core.normalizar));
      for (const n of p.quem) {
        const k = core.normalizar(n);
        const v = placar.get(k) || { nome: n, vitorias: 0, partidas: 0 };
        v.partidas++;
        if (ganhou.has(k)) v.vitorias++;
        placar.set(k, v);
      }
    }
    const jogados = roleta.itens.filter((i) => i.partidas).sort((a, b) => b.partidas.length - a.partidas.length || b.partidas[0].em.localeCompare(a.partidas[0].em));
    const naPrateleira = roleta.itens.filter((i) => i.ativo && !i.situacao);
    const notas = l.map((x) => x.p.nota).filter(Boolean);
    const divertidos = jogados.map((i) => ({ titulo: i.titulo, n: i.partidas.map((p) => p.nota).filter(Boolean) })).filter((x) => x.n.length)
      .map((x) => ({ titulo: x.titulo, media: x.n.reduce((a, b) => a + b, 0) / x.n.length })).sort((a, b) => b.media - a.media);
    return {
      partidas: l.length, noMes,
      minutos: l.reduce((s, x) => s + (x.item.duracao || 0), 0), semTempo: l.filter((x) => !x.item.duracao).length,
      mais: jogados.slice(0, 5).map((i) => ({ titulo: i.titulo, n: i.partidas.length })),
      vitorias: [...placar.values()].sort((a, b) => b.vitorias - a.vitorias || a.partidas - b.partidas || a.nome.localeCompare(b.nome, 'pt-BR')),
      media: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null,
      divertidos: divertidos.slice(0, 3),
      esquecido: jogados.length < 2 ? null : naPrateleira.filter((i) => i.partidas).sort((a, b) => a.partidas[0].em.localeCompare(b.partidas[0].em))[0] || null,
      estreias: naPrateleira.filter((i) => !i.partidas).length
    };
  }

  /* ----- Campos do formulário (recebe form.elements, sem depender da tela) ----- */
  const textoFaixa = (i) => (i.durMin && i.durMax ? `${i.durMin}–${i.durMax}` : i.duracao ? String(i.duracao) : '');
  function preencherForm(c, i) {
    for (const k of ['jogMin', 'jogMax', 'melhorCom', 'idade', 'expansoes']) c[k].value = i[k] || '';
    c.faixa.value = textoFaixa(i);
    c.solo.checked = i.jogMin === 1;
    for (const k of ['complexidade', 'situacao']) for (const r of c[k]) r.checked = r.value === (i[k] || '');
  }
  function lerForm(c) {
    const n = (k) => Number(c[k].value) || null;
    return { ...core.lerFaixa(c.faixa.value), jogMin: n('jogMin') || (n('jogMax') ? 1 : null), jogMax: n('jogMax'), melhorCom: n('melhorCom'), idade: n('idade'),
      complexidade: c.complexidade.value || null, situacao: c.situacao.value || null, expansoes: c.expansoes.value || null };
  }

  GA.tabuleiro = { gente, porque, ficha, vivencia, vencedores, textoFim, registrar, apagar, todas, pessoas, estatisticas, textoFaixa, preencherForm, lerForm };
})();
