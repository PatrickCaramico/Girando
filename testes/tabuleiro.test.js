'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const m of ['data', 'cores', 'core', 'generos', 'catalogo', 'ideias', 'decisao', 'tabuleiro', 'listas', 'partilha']) require(`../js/${m}.js`);
const { GA } = globalThis;
const { core: c, tabuleiro: t, decisao, ideias, partilha } = GA;
const copia = (o) => JSON.parse(JSON.stringify(o));
const jogo = (titulo, extra) => c.criarItem({ titulo, ...extra });
/** Estado com uma roleta de tabuleiro e estes jogos. */
function prateleira(...itens) {
  const e = c.limparEstado({});
  const def = c.adicionarRoleta(e, { nome: 'Prateleira', tipo: 'tabuleiro' });
  e.roletas[def.id].itens = itens;
  return { e, id: def.id, r: e.roletas[def.id], def };
}
const naRoda = (r, filtros) => c.participantes(r, c.limparFiltros(filtros || {}), []);
const nomes = (p) => p.lista.map((i) => i.titulo);

test('tipo: grava como jogos mais subtipo, e o que a versão antiga apaga volta', () => {
  const { e, id, def } = prateleira(jogo('Azul', { jogMin: 2, jogMax: 4, complexidade: 'leve', partidas: [{ em: '2026-12-01T12:00:00Z', quem: ['Ana', 'Beto'], venceu: ['Ana'] }] }));
  assert.deepEqual([def.tipo, def.subtipo], ['jogos', 'tabuleiro']);
  assert.ok(decisao.ehMesa(def));
  // A 2.2.x não conhece o subtipo nem o ícone: descarta os dois e mantém o resto.
  const antiga = copia(e);
  const d = antiga.definicoes.find((x) => x.id === id);
  delete d.subtipo;
  d.icone = '';
  const volta = c.limparEstado(antiga);
  const dv = volta.definicoes.find((x) => x.id === id);
  assert.ok(decisao.ehMesa(dv));
  assert.deepEqual(volta.roletas[id].itens[0], e.roletas[id].itens[0]);
});

test('jogadores: bordas do mínimo e do máximo, solo e grupo grande', () => {
  const { r } = prateleira(jogo('Solo', { jogMin: 1, jogMax: 1 }), jogo('Dupla', { jogMin: 2, jogMax: 2 }), jogo('Quarteto', { jogMin: 2, jogMax: 4 }), jogo('Festa', { jogMin: 4, jogMax: 12 }), jogo('Sem limite', { jogMin: 3 }), jogo('Sem dados', {}));
  assert.deepEqual(nomes(naRoda(r, { jogadores: 1 })), ['Solo']);
  assert.deepEqual(nomes(naRoda(r, { jogadores: 2 })), ['Dupla', 'Quarteto']);
  assert.deepEqual(nomes(naRoda(r, { jogadores: 4 })), ['Quarteto', 'Festa', 'Sem limite']);
  assert.deepEqual(nomes(naRoda(r, { jogadores: 5 })), ['Festa', 'Sem limite']);
  assert.deepEqual(nomes(naRoda(r, { jogadores: 10 })), ['Festa', 'Sem limite']);
  assert.equal(naRoda(r).lista.length, 6);
  const p = naRoda(r, { jogadores: 2 });
  assert.deepEqual([p.foraDaMesa, p.semJogadores], [3, 1]);
  assert.match(t.porque(p, 2), /3 não servem para 2 jogadores e 1 sem número de jogadores/);
  assert.equal(t.porque(naRoda(r), null), '');
});

test('emprestado e quero comprar ficam fora, a não ser que se peça', () => {
  const { r } = prateleira(jogo('Em casa'), jogo('Com a prima', { situacao: 'emprestado' }), jogo('Sonho', { situacao: 'comprar' }));
  assert.deepEqual(nomes(naRoda(r)), ['Em casa']);
  assert.equal(naRoda(r).foraDeCasa, 2);
  assert.equal(naRoda(r, { incluirFora: true }).lista.length, 3);
});

test('registrar partida não tira da roleta; apagar a única limpa o campo', () => {
  const azul = jogo('Azul');
  const { r } = prateleira(azul);
  const p = t.registrar(azul, { em: '2026-12-20T15:00:00Z', quem: ['Ana', 'Beto'], venceu: ['Beto'], fim: '', nota: 4 });
  assert.ok(p && p.id);
  assert.equal(azul.feitoEm, null);
  assert.deepEqual(nomes(naRoda(r)), ['Azul']);
  assert.match(t.vivencia(azul).join(), /jogado 1 vez/);
  t.apagar(azul, p.id);
  assert.ok(!('partidas' in azul));
});

test('vitórias por pessoa, mês, tempo, esquecido e estreias', () => {
  const por = (em, quem, venceu, fim) => ({ em, quem, venceu: venceu || [], fim: fim || '' });
  const { r, e } = prateleira(
    jogo('Azul', { duracao: 40, partidas: [por('2026-12-20T15:00:00Z', ['Ana', 'Beto'], ['Ana']), por('2026-11-01T15:00:00Z', ['ana', 'Beto'], ['ana'])] }),
    jogo('Pandemic', { duracao: 45, partidas: [por('2026-12-22T15:00:00Z', ['Ana', 'Beto', 'Caio'], [], 'todos')] }),
    jogo('Truco', { partidas: [por('2026-10-02T15:00:00Z', ['Beto', 'Caio'], [], 'ninguem')] }),
    jogo('Catan', { duracao: 90 }), jogo('War', { situacao: 'comprar' }));
  const s = t.estatisticas(r, new Date('2026-12-26T12:00:00Z'));
  assert.deepEqual([s.partidas, s.noMes, s.minutos, s.semTempo, s.estreias], [4, 2, 125, 1, 1]);
  assert.equal(s.mais[0].titulo, 'Azul');
  assert.equal(s.esquecido.titulo, 'Truco');
  const placar = Object.fromEntries(s.vitorias.map((v) => [v.nome.toLowerCase(), [v.vitorias, v.partidas]]));
  assert.deepEqual(placar, { ana: [3, 3], beto: [1, 4], caio: [1, 2] });
  const p = t.pessoas(e);
  assert.deepEqual([p.nomes.length, p.ultimos], [3, ['Ana', 'Beto', 'Caio']]);
});

test('formulário: faixa, solo e campos vazios', () => {
  const campo = (value) => ({ value });
  const form = (o) => Object.fromEntries(['jogMin', 'jogMax', 'melhorCom', 'idade', 'expansoes', 'faixa', 'complexidade', 'situacao'].map((k) => [k, campo(o[k] || '')]));
  const i = jogo('X', t.lerForm(form({ jogMin: '2', jogMax: '4', faixa: '30–60', complexidade: 'medio', idade: '10' })));
  assert.deepEqual([i.jogMin, i.jogMax, i.durMin, i.durMax, i.complexidade, i.idade], [2, 4, 30, 60, 'medio', 10]);
  assert.ok(i.duracao >= 30 && i.duracao <= 60);
  assert.equal(t.textoFaixa(i), '30–60');
  assert.ok(!('situacao' in i));
  assert.equal(jogo('Y', t.lerForm(form({ jogMax: '4' }))).jogMin, 1);
});

test('climas da mesa não aparecem nos outros tipos e filtram o que prometem', () => {
  const { e, def } = prateleira();
  const daMesa = decisao.presetsDe(e, def).map((p) => p.nome);
  for (const n of ['Só nós dois', 'Grupo cheio', 'Partida rápida', 'Todo mundo junto', 'Pra rir', 'Quebra-cabeça']) assert.ok(daMesa.includes(n), n);
  const outros = decisao.presetsDe(e, e.definicoes.find((d) => d.id === 'jogos')).map((p) => p.nome);
  assert.ok(!outros.includes('Só nós dois') && !outros.includes('Quebra-cabeça'));
  const f = (n) => decisao.filtrosDoPreset(decisao.presets(e).find((p) => p.nome === n), def);
  assert.deepEqual([f('Só nós dois').jogadores, f('Grupo cheio').jogadores, f('Partida rápida').duracaoMax], [2, 5, 30]);
  assert.deepEqual([...f('Quebra-cabeça').complexidade].sort(), ['medio', 'pesado']);
});

test('ideias: só para o número escolhido e nunca o que já está na prateleira', () => {
  const { e } = prateleira(jogo('Catan'), jogo('Azul'));
  const l = ideias.sugerir(e, { tipos: ['tabuleiro'], max: 60, jogadores: 6 }).ideias.map((i) => i.x);
  assert.ok(l.length > 3);
  for (const x of l) assert.ok(c.serveParaJogadores(x, 6), x.titulo);
  const todos = ideias.sugerir(e, { tipos: ['tabuleiro'], max: 99 }).ideias.map((i) => i.x.titulo);
  assert.ok(!todos.includes('Catan') && !todos.includes('Azul'));
  assert.ok(!ideias.sugerir(e, { tipos: ['jogos'], max: 99 }).ideias.some((i) => i.x.tipo === 'tabuleiro'));
});

test('backup devolve tudo igual e link leva os campos do jogo, sem as partidas', async () => {
  const { e, id, r, def } = prateleira(jogo('Ticket to Ride', { jogMin: 2, jogMax: 5, durMin: 30, durMax: 60, duracao: 45, complexidade: 'leve', expansoes: 'Europa', situacao: 'emprestado', partidas: [{ em: '2026-12-20T15:00:00Z', quem: ['Ana'], venceu: [] }] }));
  assert.deepEqual(c.limparEstado(copia(e)).roletas[id], r);
  const veio = partilha.ler(await partilha.desempacotar(await partilha.empacotar(partilha.daRoleta(def, r))));
  const [i] = veio.itens;
  assert.deepEqual([i.jogMin, i.jogMax, i.durMin, i.durMax, i.complexidade], [2, 5, 30, 60, 'leve']);
  assert.ok(!JSON.stringify(veio).includes('Ana'));
});
