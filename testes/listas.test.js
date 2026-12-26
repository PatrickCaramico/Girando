// Climas, questionário, fichas, chance inteligente, sagas, importação e saúde da lista.
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['data', 'cores', 'core', 'generos', 'catalogo', 'ideias', 'decisao', 'listas']) require(`../js/${f}.js`);
const { core: c, decisao: k, listas: l, ideias: d } = globalThis.GA;
const agora = new Date(2026, 11, 20, 21);
const ha = (dias) => new Date(agora - dias * 86400000).toISOString();
const F = globalThis.GA.PLATAFORMAS.filmes;
const nova = (itens) => { const e = c.limparEstado({}); e.roletas.juntos.itens = itens.map((i) => c.criarItem(i)); e.roletas.juntos.config.naoRepetir = 0; return [e, e.roletas.juntos, e.definicoes[0]]; };
const nomes = (r, f, v) => c.participantes(r, c.limparFiltros(f || {}), v || []).lista.map((i) => i.titulo);

test('climas aplicam os filtros certos e respeitam roleta e tipo', () => {
  const [e, r, def] = nova([{ titulo: 'R', tags: ['Romance'], duracao: 100 }, { titulo: 'R longo', tags: ['Romance'], duracao: 150 }, { titulo: 'T', tags: ['Terror'], duracao: 80 }]);
  const usar = (id) => nomes(r, k.filtrosDoPreset(k.PRONTOS.find((p) => p.id === id), def));
  assert.deepEqual(usar('lara'), ['R']);
  assert.deepEqual(usar('terror'), ['T']);
  assert.deepEqual(usar('rapida'), ['T']);
  // Me surpreenda: quem já saiu continua na roda, só que quem nunca saiu tem o dobro de chance.
  r.historico = [{ id: 'h', itemId: r.itens[0].id, titulo: 'R', em: '2026-12-26T12:00:00.000Z', acao: 'aceito' }];
  assert.equal(usar('surpresa').length, 3);
  const chance = k.chances(e, r, { surpresa: true });
  assert.deepEqual(r.itens.map((i) => chance(i).peso), [1, 2, 2]);
  const antigo = c.limparPreset({ id: 'surpresa', nome: 'Me surpreenda', filtros: { semRepetir: 10 } }); // guardado até a 2.2.1
  assert.deepEqual([antigo.filtros.surpresa, nomes(r, antigo.filtros).length], [true, 3]);
  assert.ok(!k.presetsDe(e, e.definicoes[2]).some((p) => p.id === 'lara'), 'o de filmes não aparece em Jogos');
  e.presets = [...k.PRONTOS, c.limparPreset({ nome: 'Meu', roleta: 'solo', filtros: { plataformas: ['Netflix'] } })];
  assert.ok(k.presetsDe(e, e.definicoes[1]).some((p) => p.nome === 'Meu') && !k.presetsDe(e, def).some((p) => p.nome === 'Meu'));
  assert.deepEqual(c.lerBackup(JSON.stringify(c.criarBackup(e))).estado.presets, e.presets);
});

test('questionário monta o filtro e afrouxa só quando nada serve', () => {
  const [, r, def] = nova([{ titulo: 'A', tags: ['Suspense'], duracao: 85 }, { titulo: 'B', tags: ['Terror'], duracao: 88 }, { titulo: 'C', tags: ['Comédia'], duracao: 100 }, { titulo: 'D', tags: ['Drama'] }]);
  const p = (tempo, humor, quem) => { const x = k.responder({ tempo, humor, quem }, def, r, []); return [nomes(r, x.filtros), !!x.aviso]; };
  assert.deepEqual(p('pouco', 'tenso', 'dois'), [['A', 'B'], false]);
  assert.deepEqual(p('livre', 'leve', 'dois')[0], ['C']);
  const [semNada, aviso] = p('pouco', 'engracado', 'turma');
  assert.ok(semNada.length >= 1 && aviso);
  assert.deepEqual(k.responder({ tempo: 'pouco', humor: 'leve', quem: 'sozinho' }, def, c.criarRoleta(), []).filtros, c.filtrosVazios());
});

test('fichas de veto: uma por pessoa por noite, que só vira às 5h', () => {
  const [e] = nova([]);
  assert.equal(k.fichas(e, agora), null);
  e.config.dois = { ligado: true, nomes: ['Patrick', 'Lara'], vetos: 1 };
  k.usarFicha(e, 'Lara', agora);
  assert.deepEqual(k.fichas(e, agora).map((f) => f.restam), [1, 0]);
  assert.deepEqual(k.fichas(e, new Date(2026, 11, 21, 2)).map((f) => f.restam), [1, 0], 'de madrugada ainda é a mesma noite');
  assert.deepEqual(k.fichas(e, new Date(2026, 11, 21, 20)).map((f) => f.restam), [1, 1]);
  k.usarFicha(e, 'Lara', agora, -1); // desfazer
  assert.equal(k.fichas(e, agora)[1].restam, 1);
});

test('chance inteligente: explica, muda a fatia e o sorteio juntos, e desligada volta ao sorteio puro', () => {
  const [e, r] = nova([{ titulo: 'Novo', tags: ['Drama'], criadoEm: ha(1) }, { titulo: 'Antigo', tags: ['Drama'], criadoEm: ha(95) }, { titulo: 'Vetado', tags: ['Drama'], criadoEm: ha(1) }]);
  r.historico = [1, 2].map((n) => ({ id: 'h' + n, itemId: r.itens[2].id, titulo: 'Vetado', em: ha(n), acao: 'vetado' }));
  const de = k.chances(e, r, { inteligente: true, agora });
  const [novo, antigo, vetado] = r.itens.map(de);
  assert.deepEqual([novo.peso, novo.motivos], [1, []]);
  assert.ok(antigo.peso > 1.3 && /na fila há 3 meses/.test(antigo.motivos[0]), antigo.motivos[0]);
  assert.ok(vetado.peso < 0.7 && /vetado 2 vezes/.test(vetado.motivos[0]));
  assert.ok(k.chances(e, r, { esquecidos: true, agora })(r.itens[1]).peso > antigo.peso);
  const usar = (i) => de(i).peso;
  const f = c.fatias(r.itens, usar);
  const vezes = [0, 0, 0];
  for (let i = 0; i < 3000; i++) vezes[c.sortear(r.itens, usar, () => (i + 0.5) / 3000)]++;
  f.forEach((x, i) => assert.ok(Math.abs((x.fim - x.ini) / c.TAU - vezes[i] / 3000) < 0.001, 'fatia e chance iguais'));
  assert.deepEqual(c.fatias(r.itens, false).map((x) => ((x.fim - x.ini) / c.TAU).toFixed(3)), ['0.333', '0.333', '0.333']);
});

test('sagas: a continuação espera a anterior, a não ser que se force', () => {
  const [e, r] = nova([{ titulo: 'Duna: Parte 2', saga: 'Duna', ordem: 2 }, { titulo: 'Duna: Parte 1', saga: 'duna', ordem: 1 }, { titulo: 'Outro' }]);
  assert.deepEqual(nomes(r), ['Duna: Parte 1', 'Outro']);
  assert.equal(c.participantes(r, c.filtrosVazios(), []).esperando, 1);
  assert.equal(l.saude(r, 'filmes', agora).foraDeOrdem[0].antes.titulo, 'Duna: Parte 1');
  r.config.sagas = false;
  assert.equal(nomes(r).length, 3);
  delete r.config.sagas;
  r.itens[1].feitoEm = ha(0);
  assert.deepEqual(nomes(r), ['Duna: Parte 2', 'Outro']);
  assert.equal(l.proximaParte(r.itens[1], e), null, 'a parte 2 já está na lista');
  r.itens.shift();
  assert.equal(l.proximaParte(r.itens[0], e).titulo, 'Duna: Parte 2');
});

test('andamento e áudio filtram; quem já começou não espera a saga', () => {
  const [, r] = nova([{ titulo: 'S', andamento: { temporada: 2, episodio: 3 } }, { titulo: 'N', audio: 'dub' }, { titulo: 'L', audio: 'leg' }]);
  assert.deepEqual([nomes(r, { andamento: 'sim' }), nomes(r, { andamento: 'nao' }), nomes(r, { dublado: true })], [['S'], ['N', 'L'], ['N']]);
  assert.ok(c.temFiltro(c.limparFiltros({ dublado: true })));
});

test('importar: texto, links e CSV do Letterboxd viram linhas conferíveis', () => {
  const [e, r] = nova([{ titulo: 'Saltburn' }]);
  e.roletas.solo.itens.push(c.criarItem({ titulo: 'Interestelar' }));
  const op = { itens: r.itens, plataformas: F, tipos: ['filmes', 'series'], estado: e };
  const t = l.importar('Saltburn\ninterestelar (Prime)\nAnora\nanora\nCoisa Desconhecida\nDuna', op);
  assert.deepEqual(t.linhas.map((x) => x.repetido), ['Já está nesta roleta', '', '', 'Repetido no texto', '', '']);
  assert.deepEqual([t.linhas[1].tambem, t.linhas[1].plataforma, t.linhas[1].extra.tags[0]], ['Só Eu', 'Prime Video', 'Ficção científica']);
  assert.ok(t.linhas[5].opcoes.length > 1 && !t.linhas[5].x);
  const csv = l.importar('Date,Name,Year,Letterboxd URI,Rating\n2025-01-02,"Arrival",2016,https://boxd.it/x,4.5\n2025-01-03,"Me, ""Myself""",2000,https://boxd.it/y,\n', op);
  assert.ok(csv.csv);
  assert.deepEqual(csv.linhas.map((x) => [x.titulo, x.ano, x.nota, !!x.feitoEm]), [['Arrival', 2016, 5, true], ['Me, "Myself"', 2000, 0, false]]);
  assert.equal(csv.linhas[0].x.titulo, 'A Chegada');
  const dez = l.importar('Título;Nota;Assistido em\nX;8;2024-05-06\nY;3;', op);
  assert.deepEqual(dez.linhas.map((x) => x.nota), [4, 2]);
  assert.equal(new Date(dez.linhas[0].feitoEm).getDate(), 6);
  const lido = (s) => { const x = l.lerCompartilhado(s, F); return [x.titulo, x.plataforma]; };
  assert.deepEqual(lido('Veja "O Poço" na Netflix https://www.netflix.com/title/81128579?s=a'), ['O Poço', 'Netflix']);
  assert.deepEqual(lido('Assista a Reacher no Prime Video: https://www.primevideo.com/detail/xyz'), ['Reacher', 'Prime Video']);
  assert.deepEqual(lido('https://letterboxd.com/film/everything-everywhere-all-at-once/'), ['Everything Everywhere All At Once', '']);
  assert.equal(l.lerCompartilhado('https://www.netflix.com/title/81128579', F), null, 'link sem nome não vira título inventado');
  assert.equal(l.lerCompartilhado('Casablanca, 1942', F).titulo, 'Casablanca, 1942');
  assert.doesNotThrow(() => l.importar('"aspas sem fim, a\nb', op));
});

test('saúde da lista encontra repetidos, esquecidos e sempre vetados', () => {
  const [, r] = nova([{ titulo: 'Bagagem de Risco', tags: ['Ação'], criadoEm: ha(120) }, { titulo: 'Bagagem de Rsico' }, { titulo: 'Rocky 2' }, { titulo: 'Rocky 3' }, { titulo: 'Chato', tags: ['Drama'] }]);
  r.historico = [1, 2, 3].map((n) => ({ id: 'h' + n, itemId: r.itens[4].id, titulo: 'Chato', em: ha(n), acao: 'vetado' }));
  const s = l.saude(r, 'filmes', agora);
  assert.deepEqual(s.parecidos.map((p) => p.map((i) => i.titulo)), [['Bagagem de Risco', 'Bagagem de Rsico']]);
  assert.deepEqual(s.esquecidos.map((i) => i.titulo), ['Bagagem de Risco']);
  assert.deepEqual(s.vetados.map((i) => i.titulo), ['Chato']);
  assert.deepEqual([s.semGenero.length, s.incompletos.length], [3, 5]);
});

test('retrospectiva e conquistas somam todas as roletas', () => {
  const [e, r] = nova([1, 2, 3].map((n) => ({ titulo: 'F' + n, duracao: 100, tags: ['Terror'], nota: n + 2, feitoEm: ha(0) })));
  e.roletas.jogos.itens.push(c.criarItem({ titulo: 'J', duracao: 10, tags: ['RPG'], feitoEm: ha(400) }));
  const x = l.retrospectiva(e, new Date(2026, 11, 1), new Date(2027, 0, 1));
  assert.deepEqual([x.total, x.filmes, x.jogos, x.media, x.minutos, x.generos[0].nome, x.melhor.titulo, x.noite.n], [3, 3, 0, 4, 300, 'Terror', 'F3', 3]);
  assert.deepEqual(l.conquistas(e).filter((q) => q.ok).map((q) => q.nome), ['Estreia', 'Maratona']);
  assert.ok(r && d);
});
