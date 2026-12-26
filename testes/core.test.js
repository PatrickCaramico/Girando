// Testes das regras do app. Rode com: node --test testes/core.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/data.js');
require('../js/cores.js');
require('../js/core.js');
require('../js/generos.js');
require('../js/viva.js');
require('../js/catalogo.js');
require('../js/ideias.js');
const { GA } = globalThis;
const c = GA.core;
const F = GA.PLATAFORMAS.filmes;
const J = GA.PLATAFORMAS.jogos;

const roleta = (n, extra) => {
  const r = c.criarRoleta();
  r.itens = Array.from({ length: n }, (_, i) => c.criarItem({ titulo: 'Item ' + i, ...(extra ? extra(i) : {}) }));
  return r;
};
const ver = (r, f, v) => c.participantes(r, { ...c.filtrosVazios(), ...f }, v || []);
const hist = (item) => ({ id: c.novoId(), itemId: item.id, titulo: item.titulo, em: new Date().toISOString(), acao: 'aceito' });

test('lista inicial: 39 filmes, plataformas separadas', () => {
  const e = c.estadoInicial();
  const l = e.roletas.juntos.itens;
  assert.equal(l.length, 39);
  assert.ok(l.every((i) => !/[()]/.test(i.titulo)));
  assert.equal(l.find((i) => i.titulo === 'Resident Evil').plataforma, 'HBO Max');
  assert.deepEqual(l.filter((i) => !i.plataforma).map((i) => i.titulo),
    ['Um Verdadeiro Cavalheiro', 'Paixão Sufocante', 'Karatê Kid: Lendas', 'O Bad Boy e Eu', 'Destruição Final']);
  assert.equal(e.roletas.solo.itens.length + e.roletas.jogos.itens.length, 0);
});

test('leitura de "Título (Plataforma)"', () => {
  const t = (s, p) => { const r = c.lerLinha(s, p || F); return r && [r.titulo, r.plataforma]; };
  assert.deepEqual(t('Duna: Parte 1 (Prime Video)'), ['Duna: Parte 1', 'Prime Video']);
  assert.deepEqual(t('  * Cinzas (netflix) '), ['Cinzas', 'Netflix']);
  assert.deepEqual(t('Duna (2021)'), ['Duna (2021)', '']);
  assert.deepEqual(t('Duna (2021) (max)'), ['Duna (2021)', 'HBO Max']);
  assert.deepEqual(t('(500) Dias com Ela'), ['(500) Dias com Ela', '']);
  assert.deepEqual(t('72 Horas em Miami'), ['72 Horas em Miami', '']);
  assert.deepEqual(t('Halo (game pass)', J), ['Halo', 'Xbox/Game Pass']);
  assert.deepEqual(t('Ainda Estou Aqui (Globoplay)'), ['Ainda Estou Aqui', 'Globoplay']);
  assert.equal(t('   '), null);
  assert.equal(c.lerLista('A\r\n\r\nB (Netflix)\n', F).length, 2);
});

test('duplicados ignoram acento, caixa e pontuação', () => {
  const l = [c.criarItem({ titulo: 'Você + Eu' }), c.criarItem({ titulo: '東京' })];
  assert.ok(c.acharDuplicado(l, 'voce  eu'));
  assert.ok(!c.acharDuplicado(l, '大阪'));
  assert.ok(c.acharDuplicado([{ titulo: 'Her' }], 'her'), 'linhas coladas ainda não têm id');
  assert.ok(!c.acharDuplicado(l, 'Você + Eu', l[0].id));
});

test('o ponteiro sempre lê a fatia sorteada (30 mil giros)', () => {
  for (const n of [1, 2, 3, 7, 39, 150, 400]) {
    const fs = c.fatias(roleta(n, (i) => ({ peso: 1 + (i % 3) })).itens, true);
    assert.ok(Math.abs(fs.at(-1).fim - c.TAU) < 1e-9);
    let rot = 0;
    for (let k = 0; k < 4300; k++) {
      const alvo = c.sortear(fs.map((f) => f.item), true);
      const novo = c.rotacaoAlvo(fs[alvo], rot % c.TAU, 6);
      assert.equal(c.sobPonteiro(fs, novo), alvo);
      rot = novo;
    }
  }
});

test('sorteio justo e proporcional ao peso', () => {
  const l = roleta(4, (i) => ({ peso: i === 0 ? 3 : 1 })).itens;
  const conta = (usar) => {
    const q = [0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) q[c.sortear(l, usar)]++;
    return q.map((x) => x / 60000);
  };
  conta(false).forEach((p) => assert.ok(Math.abs(p - 0.25) < 0.015));
  const p = conta(true);
  assert.ok(Math.abs(p[0] - 0.5) < 0.015 && Math.abs(p[1] - 1 / 6) < 0.015);
});

test('filtros, vetos, desativados e feitos', () => {
  const r = roleta(6, (i) => ({
    plataforma: i % 2 ? 'Netflix' : 'Cinema', tags: i < 2 ? ['Comédia'] : [], duracao: i < 4 ? 80 + i * 20 : null
  }));
  assert.equal(ver(r, { plataformas: ['Netflix'] }).lista.length, 3);
  assert.equal(ver(r, { tags: ['comedia'] }).lista.length, 2);
  const d = ver(r, { duracaoMax: 120 });
  assert.equal(d.lista.length, 3); assert.equal(d.semDuracao, 2);
  assert.equal(ver(r, { duracaoMax: 120, semDuracao: true }).lista.length, 5);
  r.itens[0].ativo = false; r.itens[1].feitoEm = new Date().toISOString();
  assert.equal(ver(r).lista.length, 4);
  assert.equal(ver(r, { incluirFeitos: true }).lista.length, 5);
  assert.equal(ver(r, {}, [r.itens[2].id]).lista.length, 3);
  assert.equal(ver(r, { plataformas: ['Nada'] }).lista.length, 0);
});

test('quem foi sorteado continua na roleta; só sai marcado, desativado, excluído, vetado ou filtrado', () => {
  const r = c.criarRoleta();
  r.itens = [1, 2, 3, 4].map((n) => c.criarItem({ titulo: `Item ${n}` }));
  assert.equal(r.config.naoRepetir, 0);
  for (let n = 0; n < 30; n++) {
    const { lista, recentes } = ver(r);
    assert.deepEqual([lista.length, recentes], [4, 0]);
    const i = lista[c.sortear(lista, true)];
    r.historico.unshift({ ...hist(i), acao: ['aceito', 'regirado', 'pendente'][n % 3] });
  }
  r.itens[0].feitoEm = '2026-12-26T12:00:00.000Z';
  assert.equal(ver(r).lista.length, 3);
  r.itens[1].ativo = false;
  assert.equal(ver(r).lista.length, 2);
  assert.equal(ver(r, {}, [r.itens[2].id]).lista.length, 1);
});

test('descanso: a 2.2.2 zera uma vez só, e quem religa continua com a escolha', () => {
  const velho = c.estadoInicial();
  for (const r of Object.values(velho.roletas)) { r.config.naoRepetir = 3; delete r.config.descansoOpcional; }
  const e = c.limparEstado(JSON.parse(JSON.stringify(velho)));
  assert.ok(Object.values(e.roletas).every((r) => r.config.naoRepetir === 0));
  e.roletas.juntos.config.naoRepetir = 5;
  const volta = () => c.limparEstado(JSON.parse(JSON.stringify(e)));
  assert.equal(volta().roletas.juntos.config.naoRepetir, 5);
  assert.equal(c.lerBackup(JSON.stringify(c.criarBackup(e))).estado.roletas.juntos.config.naoRepetir, 5);
  assert.equal(c.lerBackup(JSON.stringify(c.criarBackup(velho))).estado.roletas.solo.config.naoRepetir, 0);
});

test('descansar os últimos N, para quem liga, nunca trava a roleta', () => {
  const r = roleta(5);
  r.historico = [r.itens[0], r.itens[1], r.itens[2], r.itens[3]].map(hist);
  r.config.naoRepetir = 2;
  assert.deepEqual(ver(r).lista.map((i) => i.titulo), ['Item 2', 'Item 3', 'Item 4']);
  r.config.naoRepetir = 0; assert.equal(ver(r).lista.length, 5);
  r.config.naoRepetir = 50; assert.equal(ver(r).lista.length, 2);
  const um = roleta(1); um.historico = [hist(um.itens[0])]; assert.equal(ver(um).lista.length, 1);
});

test('eliminação usa só o grupo congelado', () => {
  const r = roleta(5);
  r.eliminacao = { ids: r.itens.slice(0, 3).map((i) => i.id), fora: [r.itens[1].id], historicoId: null };
  assert.deepEqual(ver(r).lista.map((i) => i.titulo), ['Item 0', 'Item 2']);
});

test('backup: ida e volta, e recusa de arquivos errados', () => {
  const e = c.estadoInicial();
  e.roletas.jogos.itens.push(c.criarItem({ titulo: '<b>"Olá"</b> & ção', nota: 4, feitoEm: '2026-01-02T12:00:00Z' }));
  const b = c.lerBackup(JSON.stringify(c.criarBackup(e)));
  assert.ok(b.ok); assert.deepEqual(b.estado, e); assert.equal(b.total, 40);
  for (const ruim of ['', 'oi', 'null', '[]', '{}', '{"app":"gira-ai"}', '{"app":"gira-ai","dados":{"versao":99,"roletas":{}}}']) {
    assert.equal(c.lerBackup(ruim).ok, false, ruim);
  }
  const sujo = c.lerBackup(JSON.stringify({ app: 'gira-ai', dados: { roletas: { solo: { itens: [null, 3, { titulo: '' }, { titulo: 'Bom', id: '"><x', peso: 99 }] } } } }));
  assert.equal(sujo.total, 1); assert.equal(sujo.ignorados, 3);
  assert.match(sujo.estado.roletas.solo.itens[0].id, /^[\w-]+$/);
  assert.equal(sujo.estado.roletas.solo.itens[0].peso, 3);
});

test('carregar: não refaz a lista inicial e guarda cópia do ilegível', () => {
  const m = new Map();
  const a = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  const e = c.carregar(a).estado;
  e.roletas.juntos.itens = [];
  a.setItem(c.CHAVE, JSON.stringify(e));
  assert.equal(c.carregar(a).estado.roletas.juntos.itens.length, 0);
  a.setItem(c.CHAVE, '{quebrado');
  assert.ok(c.carregar(a).recuperado);
  assert.ok([...m.keys()].some((k) => k.startsWith('giraai:ilegivel:')));
});

test('contraste do texto >= 4.5 e vizinhas com cores diferentes', () => {
  const { cores } = GA;
  for (const tema of ['neon', 'pastel']) for (const k of Object.keys(cores.CORES)) {
    const r = cores.destaque(k, tema);
    r.paleta.forEach((cor) => assert.ok(cores.contraste(cor, cores.corDoTexto(cor, tema)) >= 4.5, `${tema} ${k} ${cor}`));
    assert.ok(cores.contraste(r.texto, tema === 'pastel' ? '#F7EBF6' : '#171B34') >= 4.5, `${tema} ${k} texto`);
    assert.ok(cores.contraste(r.destaque, tema === 'pastel' ? '#000000' : '#0B0A1A') >= 4.5, `${tema} ${k} botão`);
    for (let n = 2; n < 160; n++) {
      const cs = Array.from({ length: n }, (_, i) => c.corDaFatia(i, n, r.paleta));
      cs.forEach((x, i) => assert.notEqual(x, cs[(i + 1) % n], `n=${n}`));
    }
  }
});

test('curva do giro é contínua, crescente e termina em 1', () => {
  let a = 0;
  for (let t = 0.001; t < 1; t += 0.001) { const v = c.curva(t); assert.ok(v >= a && v - a < 0.02); a = v; }
  assert.ok(1 - c.curva(0.9999) < 1e-6);
});

test('melhor de 3: chances iguais, placar e vencedor', () => {
  const r = roleta(5, (i) => ({ peso: i === 0 ? 3 : 1 }));
  const [a, b] = r.itens;
  r.duelo = { ids: [a.id, b.id], placar: [0, 0], historicoId: null };
  const { lista } = ver(r);
  assert.equal(lista.length, 6);
  assert.equal(c.usaPesos(r), false);
  let n = 0;
  for (let i = 0; i < 40000; i++) if (lista[c.sortear(lista, c.usaPesos(r))] === a) n++;
  assert.ok(Math.abs(n / 40000 - 0.5) < 0.015);
  assert.equal(c.pontuar(r.duelo, a.id), null);
  assert.equal(c.pontuar(r.duelo, b.id), null);
  assert.equal(c.pontuar(r.duelo, b.id), b.id);
  b.ativo = false;
  assert.equal(ver(r).lista.length, 0);
});

// Estado como a 1.0/2.0 gravava: versão 1, três roletas fixas, sem definições.
function estadoAntigo() {
  const e = JSON.parse(JSON.stringify(c.estadoInicial()));
  e.versao = 1;
  delete e.definicoes;
  delete e.plataformas.livre;
  e.roletas.juntos.itens[0].nota = 5;
  e.roletas.juntos.itens[0].feitoEm = '2026-12-01T12:00:00.000Z';
  e.roletas.juntos.historico = [hist(e.roletas.juntos.itens[1])];
  e.roletas.jogos.itens = [{ titulo: 'Hades', tags: ['Roguelike'], duracao: 22 }];
  return e;
}
const armazem = (inicial) => {
  const m = new Map(Object.entries(inicial || {}));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('migração da 1.0/2.0: nada se perde e a chave antiga fica intacta', () => {
  const cru = JSON.stringify(estadoAntigo());
  const a = armazem({ 'giraai:v1': cru });
  const { estado, novo, migrado } = c.carregar(a);
  assert.deepEqual([novo, migrado, estado.versao], [false, true, 2]);
  assert.deepEqual(estado.definicoes.map((d) => [d.id, d.nome, d.tipo]), [['juntos', 'Juntos', 'filmes'], ['solo', 'Só Eu', 'filmes'], ['jogos', 'Jogos', 'jogos']]);
  assert.equal(estado.roletas.juntos.itens.length, 39);
  assert.equal(estado.roletas.juntos.itens[0].nota, 5);
  assert.equal(estado.roletas.juntos.historico.length, 1);
  assert.equal(estado.roletas.jogos.itens[0].titulo, 'Hades');
  a.setItem(c.CHAVE, JSON.stringify(estado));
  assert.equal(a.getItem('giraai:v1'), cru);
  assert.equal(c.carregar(a).migrado, false);
  a.setItem(c.CHAVE, '{quebrado');
  const r = c.carregar(a);
  assert.ok(r.recuperado && r.estado.roletas.juntos.itens[0].nota === 5, 'cai para a versão anterior legível');
});

test('roletas personalizadas: criar, duplicar, excluir, desfazer e limite', () => {
  const e = c.estadoInicial();
  const d = c.adicionarRoleta(e, { nome: 'Séries com a Lara', tipo: 'filmes', cor: 'rosa', icone: 'tv', id: 'juntos' });
  assert.match(d.id, /^r-/);
  const i = c.descrever(d);
  assert.deepEqual([i.feito, i.original], ['assistido', false]);
  assert.ok(i.pergunta.includes('Séries com a Lara') && i.convite.includes('Séries com a Lara'));
  assert.equal(c.descrever(c.criarDefinicao({ nome: 'X', tipo: 'livre' })).feitos, 'Concluídos');
  e.roletas[d.id].itens.push(c.criarItem({ titulo: 'Dark', nota: 5, feitoEm: '2026-01-01T12:00:00Z', tags: ['Mistério'] }));
  e.roletas[d.id].historico.push(hist(e.roletas[d.id].itens[0]));
  const k = c.duplicarRoleta(e, d.id, 'Cópia');
  assert.deepEqual([e.roletas[k.id].itens[0].titulo, e.roletas[k.id].itens[0].feitoEm, e.roletas[k.id].historico.length], ['Dark', null, 0]);
  e.roletas[k.id].itens[0].tags.push('x');
  assert.equal(e.roletas[d.id].itens[0].tags.length, 1);
  const antes = JSON.stringify(e.definicoes);
  e.aba = d.id;
  const desfazer = c.excluirRoleta(e, d.id);
  assert.equal(e.aba, 'juntos'); assert.equal(e.roletas[d.id], undefined);
  desfazer();
  assert.equal(JSON.stringify(e.definicoes), antes); assert.equal(e.roletas[d.id].itens.length, 1);
  for (const id of ['juntos', 'solo', 'jogos', 'nada']) assert.equal(c.excluirRoleta(e, id), null);
  while (e.definicoes.length < c.LIMITE_ROLETAS) assert.ok(c.adicionarRoleta(e, { nome: 'R' }));
  assert.equal(c.adicionarRoleta(e, { nome: 'R' }), null);
  // vai e volta pelo armazenamento e pelo backup
  const limpo = c.limparEstado(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(limpo.definicoes, e.definicoes);
  assert.deepEqual(c.limparEstado(JSON.parse(JSON.stringify(limpo))), limpo);
  const b = c.lerBackup(JSON.stringify(c.criarBackup(e)));
  assert.deepEqual(b.estado, limpo);
});

test('backup antigo abre e campos desconhecidos sobrevivem', () => {
  const b = c.lerBackup(JSON.stringify({ app: 'gira-ai', versao: 1, dados: estadoAntigo() }));
  assert.ok(b.ok); assert.equal(b.total, 40); assert.equal(b.ignorados, 0); assert.equal(b.estado.definicoes.length, 3);
  const e = JSON.parse(JSON.stringify(c.estadoInicial()));
  e.futuro = { a: 1 }; e.config.futuro = 2; e.definicoes[0].futuro = 3; e.roletas.juntos.futuro = 4;
  e.roletas.juntos.config.futuro = 5; e.roletas.juntos.itens[0].futuro = 6;
  assert.deepEqual(c.limparEstado(e), e);
});

test('definições malformadas não travam nem perdem itens', () => {
  const item = { titulo: 'Vale' };
  const e = c.limparEstado({
    aba: 'xx', definicoes: [null, 3, { id: 'juntos', nome: '  Nós  ', tipo: 'jogos', cor: 'zzz' }, { id: 'id estranho', nome: 'Minha', tipo: '??' }, { id: 'r-abcdef1' }, { id: 'r-abcdef1', nome: 'dup' }],
    roletas: { 'id estranho': { itens: [item] }, 'r-abcdef1': 7, orfa: { itens: [item] }, solo: 'x' }
  });
  assert.deepEqual(e.definicoes.map((d) => d.nome), ['Nós', 'Só Eu', 'Jogos', 'Minha', 'Roleta sem nome', 'Roleta recuperada']);
  assert.deepEqual([e.definicoes[0].tipo, e.definicoes[0].cor, e.definicoes[3].tipo, e.aba], ['filmes', 'roxo', 'livre', 'juntos']);
  assert.equal(e.roletas[e.definicoes[3].id].itens[0].titulo, 'Vale');
  assert.equal(e.roletas[e.definicoes[5].id].itens[0].titulo, 'Vale');
  for (const ruim of [null, [], 'x', { definicoes: 'x', roletas: [] }, JSON.parse('{"definicoes":[{"id":"__proto__"}],"roletas":{"__proto__":{"itens":[{"titulo":"x"}]}}}')]) assert.ok(c.limparEstado(ruim).definicoes.length >= 3);
});

test('cor do gênero: determinística, legível e sem fundir vizinhas', () => {
  const { generos: g, cores } = GA;
  assert.equal(g.cor('Ação'), g.cor(' acao '));
  assert.equal(g.cor('FPS'), g.cor('Tiro'));
  assert.equal(g.cor('Novelão mexicano'), '#731B7E'); // valor fixo: não pode mudar entre aparelhos ou versões
  assert.notEqual(g.cor('Novelão mexicano'), g.cor('Culinária'));
  const nomes = [...Object.keys(g.GENEROS), 'Novelão mexicano', 'Culinária', 'Italiano', 'Japonês', 'Lanche', 'x', '🍕'];
  for (const tema of ['neon', 'pastel']) for (const n of nomes) {
    const tons = [0, 1, 2].map((v) => g.cor(n, tema, v));
    tons.forEach((c1) => assert.ok(cores.contraste(c1, cores.corDoTexto(c1, tema)) >= 4.5, `${tema} ${n} ${c1}`));
    const luz = tons.map((c1) => cores.paraHsl(c1)[2]);
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) assert.ok(Math.abs(luz[a] - luz[b]) >= 4, `${tema} ${n} ${luz}`);
  }
  for (const tema of ['neon', 'pastel']) assert.deepEqual([g.cor('Terror', tema), g.cor('horror', tema), cores.corDoTexto('#000000', tema)], ['#000000', '#000000', '#FFFFFF']);
  const paleta = cores.destaque('roxo').paleta;
  const item = (tag) => c.criarItem({ titulo: 'a', tags: tag ? [tag] : [] });
  for (const n of [2, 3, 4, 5, 9]) {
    const cs = g.coresDasFatias(Array.from({ length: n }, () => item('Drama')), { tema: 'neon', porGenero: true, paleta });
    cs.forEach((x, i) => assert.notEqual(x, cs[(i + 1) % n], `n=${n} i=${i}`));
  }
  assert.equal(g.coresDasFatias([item(''), item('Drama')], { porGenero: true, paleta })[0], paleta[0]);
  assert.equal(g.coresDasFatias([item('Drama')], { porGenero: false, paleta })[0], paleta[0]);
  // Com filtro de gênero, um tom só, inclusive para quem tem o gênero como segundo.
  const filtradas = g.coresDasFatias([item('Romance'), item('Romance'), { ...item('Drama'), tags: ['Drama', 'Romance'] }], { tema: 'pastel', porGenero: true, paleta, filtro: ['romance'] });
  assert.deepEqual(new Set(filtradas), new Set([g.cor('Romance', 'pastel')]));
  assert.deepEqual(g.resumo([item(''), item('FPS'), item('Tiro'), item('Drama')]).map((x) => [x.nome, x.n]), [['Tiro', 2], ['Drama', 1], ['', 1]]);
});

test('Romance tem um rosa só: vizinhas iguais nos dois temas, e os outros gêneros continuam alternando', () => {
  const { generos: g, cores } = GA;
  const { paleta } = cores.destaque('roxo');
  const item = (...tags) => c.criarItem({ titulo: 'a', tags });
  for (const tema of ['neon', 'pastel']) {
    const op = { tema, porGenero: true, paleta };
    const rosa = g.cor('Romance', tema);
    for (const n of [1, 2, 3, 5, 8]) {
      const nomes = ['Romance', 'romântico', 'Comédia romântica'];
      const cs = g.coresDasFatias(Array.from({ length: n }, (_, i) => item(nomes[i % 3], 'Drama')), op);
      assert.deepEqual(new Set(cs), new Set([rosa]), `${tema} n=${n}`);
    }
    // Na emenda da última com a primeira também, e o vizinho de outro gênero não perde a alternância.
    const cs = g.coresDasFatias([item('Romance'), item('Drama'), item('Drama'), item('Romance'), item('Romance')], op);
    assert.deepEqual([cs[0], cs[3], cs[4]], [rosa, rosa, rosa]);
    assert.notEqual(cs[1], cs[2]);
    const dramas = g.coresDasFatias([item('Drama'), item('Drama'), item('Drama')], op);
    assert.equal(new Set(dramas).size, 3);
    assert.deepEqual(new Set(g.coresDasFatias([item('Romance'), item('Drama', 'Romance')], { ...op, filtro: ['romance'] })), new Set([rosa]));
  }
});

test('letra por gênero: escolha, contorno quando some e limpeza dos dados', () => {
  const { generos: g, cores } = GA;
  const e = c.limparEstado({ config: { letras: { terror: 'preta', drama: 'azul', romance: 'branca', '': 'preta' } } });
  assert.deepEqual(e.config.letras, { terror: 'preta', romance: 'branca' });
  assert.deepEqual(c.limparEstado({}).config.letras, {});
  assert.deepEqual(c.lerBackup(JSON.stringify(c.criarBackup(e))).estado.config.letras, e.config.letras);
  const item = (...tags) => c.criarItem({ titulo: 'a', tags });
  const lista = [item('Horror'), item('Drama', 'Romance'), item()];
  assert.deepEqual(g.letrasDasFatias(lista, { porGenero: true, letras: e.config.letras }), ['preta', '', '']);
  assert.deepEqual(g.letrasDasFatias(lista, { porGenero: true, letras: e.config.letras, filtro: ['romance'] }), ['preta', 'branca', '']);
  assert.deepEqual(g.letrasDasFatias(lista, { porGenero: false, letras: e.config.letras }), ['', '', '']);
  assert.equal(cores.tinta('', '#000000', 'pastel'), '#FFFFFF');
  assert.equal(cores.contorno(cores.tinta('preta', '#000000', 'pastel'), '#000000'), '#FFFFFF');
  assert.equal(cores.contorno('#FFFFFF', g.cor('Comédia', 'pastel')), '#000000');
  assert.equal(cores.contorno('#FFFFFF', '#000000'), '');
});

test('Roleta Viva: gênero principal escolhe o efeito e todo efeito existe', () => {
  const { generos: g, viva } = GA;
  const de = (...tags) => g.efeito(c.criarItem({ titulo: 'a', tags }));
  assert.deepEqual([de('Terror', 'Romance'), de('Horror'), de('acao'), de('Romance'), de('Comédia'), de('Sci-Fi'), de('Suspense'), de('Mistério'), de('Drama'), de('Animação'), de('Fantasia')],
    ['terror', 'terror', 'acao', 'romance', 'comedia', 'ficcao', 'suspense', 'suspense', 'drama', 'magia', 'magia']);
  assert.deepEqual([de('Corrida'), de('Tiro'), de('Puzzle'), de('Plataforma'), de('RPG'), de('Aventura')], ['corrida', 'tiro', 'puzzle', 'plataforma', 'aventura', 'aventura']);
  assert.deepEqual([de(), de('Culinária'), de('Esporte'), de('constructor')], ['', '', '', '']);
  for (const n of Object.keys(g.GENEROS)) if (de(n)) assert.ok(viva.EFEITOS[de(n)], n);
  // Todo desenho roda do começo ao fim com o canvas em estado normal, sem valores quebrados.
  const ruins = [];
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) ruins.push(k); return { addColorStop() {} }; }),
    set: (o, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) ruins.push(k); o[k] = v; return true; }
  });
  for (const [id, e] of Object.entries(viva.EFEITOS)) {
    assert.ok(e.dur >= 1000 && e.dur <= 3200, id);
    if (e.confete) continue;
    for (const [l, a] of [[375, 700], [1920, 950]]) { const d = e.cena(l, a); for (let t = 0; t < 1; t += 0.05) d(ctx, t); }
    assert.deepEqual(ruins, [], id);
  }
});

/* ---------- Versões ---------- */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');
require('../js/versoes.js');
const VERSOES = globalThis.GA_VERSOES;

/** O core de verdade de uma versão arquivada, isolado. */
function coreDa(versao) {
  const g = vm.createContext({ crypto: globalThis.crypto, console });
  for (const f of ['data.js', 'core.js']) vm.runInContext(ler(`versoes/${versao}/js/${f}`), g);
  return vm.runInContext('GA.core', g);
}

test('tipo Séries: textos próprios e ida e volta pela 2.1.0 sem virar outro tipo', () => {
  const e = c.limparEstado({});
  const d = c.adicionarRoleta(e, { nome: 'Maratona', tipo: 'series', cor: 'rosa' });
  e.roletas[d.id].itens.push(c.criarItem({ titulo: 'Dark', plataforma: 'Netflix', duracao: 55 }));
  assert.deepEqual([d.tipo, d.subtipo, c.descrever(d).nomeTipo], ['filmes', 'series', 'Séries']);
  assert.match(c.linkWhatsApp(e.roletas[d.id].itens[0], c.descrever(d)), /s%C3%A9rie/);
  const copia = c.duplicarRoleta(e, d.id, 'Cópia');
  assert.equal(copia.subtipo, 'series');
  assert.equal(c.criarDefinicao({ ...d, nome: 'Outro nome' }).subtipo, 'series');
  assert.equal(c.criarDefinicao({ id: 'juntos', tipo: 'series' }).subtipo, '');
  assert.equal(c.criarDefinicao({ nome: 'x', subtipo: '__proto__', tipo: 'jogos' }).tipo, 'jogos');
  assert.deepEqual(c.lerBackup(JSON.stringify(c.criarBackup(e))).estado.definicoes, e.definicoes);

  const velha = vm.createContext({ crypto });
  for (const f of ['data.js', 'cores.js', 'core.js']) vm.runInContext(ler(`versoes/2.1.0/js/${f}`), velha);
  velha.cru = JSON.stringify(e);
  const la = JSON.parse(vm.runInContext('JSON.stringify(GA.core.limparEstado(JSON.parse(cru)))', velha));
  assert.equal(la.definicoes[3].tipo, 'filmes'); // lá aparece como filmes
  const volta = c.limparEstado(la);
  assert.deepEqual(volta.definicoes, e.definicoes);
  assert.equal(volta.roletas[d.id].itens[0].titulo, 'Dark');
});

test('ida à 1.0 e à 2.0 e volta: a roleta personalizada continua lá', () => {
  for (const versao of ['1.0.0', '2.0.0']) {
    const a = armazem({ 'giraai:v1': JSON.stringify(estadoAntigo()) });
    const { estado } = c.carregar(a); // atualizou da 2.0 para a 2.1
    const d = c.adicionarRoleta(estado, { nome: 'Só Terror', tipo: 'filmes', cor: 'coral' });
    estado.roletas[d.id].itens.push(c.criarItem({ titulo: 'O Iluminado', tags: ['Terror'] }));
    estado.aba = d.id;
    a.setItem(c.CHAVE, JSON.stringify(estado));
    const daqui = a.getItem(c.CHAVE);

    c.guardarCopia(a, estado);
    c.prepararVisita(a, estado, false);
    assert.ok(a.getItem('giraai:v1:original'), 'dados gravados pela versão antiga ficam guardados');
    const velha = coreDa(versao);
    const la = velha.carregar(a);
    assert.equal(la.novo, false);
    assert.equal(la.estado.roletas.juntos.itens.length, 39);
    assert.equal(la.estado.roletas.juntos.itens[0].nota, 5);
    a.setItem(velha.CHAVE, JSON.stringify(la.estado)); // abrir e salvar sem mudar nada
    assert.equal(c.visitaMudou(a), false);
    la.estado.roletas.juntos.itens.pop(); // mexe lá
    a.setItem(velha.CHAVE, JSON.stringify(la.estado));

    assert.equal(a.getItem(c.CHAVE), daqui, 'a versão antiga não toca nos dados novos');
    const volta = c.carregar(a).estado;
    assert.equal(volta.roletas[d.id].itens[0].titulo, 'O Iluminado');
    assert.equal(volta.roletas.juntos.itens.length, 39);
    assert.deepEqual(c.lerCopia(a).estado, volta);

    assert.equal(c.visitaMudou(a), true);
    c.prepararVisita(a, volta, true); // continuar de onde parou
    assert.equal(velha.carregar(a).estado.roletas.juntos.itens.length, 38);
    c.prepararVisita(a, volta, false); // começar de novo
    assert.equal(velha.carregar(a).estado.roletas.juntos.itens.length, 39);
  }
});

test('versões arquivadas são as das tags e a linha do tempo bate com o CHANGELOG', async (ctx) => {
  assert.equal(VERSOES[0].versao, GA.VERSAO_APP);
  assert.equal(VERSOES[0].formato, c.VERSAO);
  const titulos = [...ler('CHANGELOG.md').matchAll(/^## (\S+) — (\d\d)\/(\d\d)\/(\d{4})/gm)].map((m) => [m[1], `${m[4]}-${m[3]}-${m[2]}`]);
  assert.deepEqual(VERSOES.map((v) => [v.versao, v.data]), titulos);
  for (let i = 1; i < VERSOES.length; i++) assert.ok(c.compararVersoes(VERSOES[i - 1].versao, VERSOES[i].versao) > 0);
  // O app aberto lê este arquivo como texto para descobrir uma versão nova.
  const js = ler('js/versoes.js');
  assert.equal(JSON.stringify(JSON.parse(js.slice(js.indexOf('[', js.indexOf('||')), js.lastIndexOf(']') + 1))), JSON.stringify(VERSOES));
  const { arquivosDaTag } = await import('../ferramentas/arquivar.mjs');
  for (const { versao } of VERSOES.slice(1)) {
    const html = ler(`versoes/${versao}/index.html`);
    assert.ok(html.indexOf(`viagem.js" data-versao="${versao}"`) > 0 && html.indexOf('viagem.js') < html.indexOf('js/data.js'), versao);
    let arquivos;
    try { arquivos = arquivosDaTag(versao); } catch (_) { ctx.diagnostic(`sem a tag v${versao}: conteúdo não comparado`); continue; }
    for (const [f, conteudo] of arquivos) {
      const igual = fs.readFileSync(path.join(raiz, 'versoes', versao, f)).toString('latin1').replace(/\r\n/g, '\n') === conteudo.toString('latin1').replace(/\r\n/g, '\n');
      assert.ok(igual, `${versao}/${f} difere da tag`);
    }
  }
});

test('tema salvo é aplicado antes do primeiro desenho', () => {
  const codigo = ler('index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(codigo.includes(`'${c.CHAVE}'`), 'a chave precisa ser a mesma do core.js');
  const abrir = (salvo, sistemaClaro) => {
    const html = { dataset: {} };
    const meta = {};
    vm.runInNewContext(codigo, { localStorage: { getItem: () => salvo }, matchMedia: () => ({ matches: sistemaClaro }), document: { documentElement: html, querySelector: () => meta } });
    return [html.dataset.tema, html.dataset.densidade, meta.content];
  };
  const com = (config) => { const e = c.estadoInicial(); Object.assign(e.config, config); return JSON.stringify(c.limparEstado(e)); };
  assert.deepEqual(abrir(com({ tema: 'pastel', densidade: 'grande' }), false), ['pastel', 'grande', '#ffffff']);
  assert.equal(abrir(com({ tema: 'auto' }), true)[0], 'pastel');
  assert.equal(abrir(com({ tema: 'auto' }), false)[0], 'neon');
  assert.equal(abrir(com({ tema: 'xyz' }), true)[0], 'neon');
  assert.deepEqual(abrir(null, true), ['neon', 'confortavel', '#070812']);
  assert.equal(abrir('{quebrado', true)[0], 'neon');
});

test('todo arquivo que a página usa está no cache offline', () => {
  const html = ler('index.html');
  const sw = ler('sw.js');
  for (const [, f] of html.matchAll(/(?:src|href)="((?:js|css|icones)\/[^"]+)"/g)) assert.ok(sw.includes(`'${f}'`), f);
});

test('dados da 1.0 abrem na 2.0 e duelo inválido é descartado', () => {
  const e = JSON.parse(JSON.stringify(c.estadoInicial()));
  delete e.roletas.juntos.duelo;
  const limpo = c.limparEstado(e);
  assert.equal(limpo.roletas.juntos.duelo, null);
  assert.equal(limpo.roletas.juntos.itens.length, 39);
  const id = e.roletas.juntos.itens[0].id;
  for (const d of [{ ids: [id, id], placar: [0, 0] }, { ids: [id, 'x'], placar: [0, 0] }, { ids: 3 }]) {
    e.roletas.juntos.duelo = d;
    assert.equal(c.limparEstado(e).roletas.juntos.duelo, null);
  }
});

test('mensagem do WhatsApp', () => {
  const m = (i) => decodeURIComponent(c.linkWhatsApp(c.criarItem(i), c.descrever({ id: 'juntos', ...GA.ROLETAS.juntos })).split('text=')[1]);
  assert.equal(m({ titulo: 'Você + Eu & *Nós*', plataforma: 'Netflix', duracao: 95 }), 'A roleta decidiu! Hoje vamos assistir:\n*Você + Eu & Nós* (Netflix, 1h35)');
  assert.equal(m({ titulo: 'Só' }), 'A roleta decidiu! Hoje vamos assistir:\n*Só*');
});

test('estatísticas', () => {
  const r = roleta(5, (i) => [
    { nota: 5, duracao: 100, tags: ['Drama'], feitoEm: '2026-12-10T12:00:00Z' },
    { nota: 2, duracao: 80, tags: ['drama', 'Ação'], feitoEm: '2026-11-10T12:00:00Z' },
    { tags: ['Ação'], feitoEm: '2025-12-10T12:00:00Z' }, {}, {}][i]);
  r.historico = [r.itens[3], r.itens[3], r.itens[0]].map(hist);
  const e = c.estatisticas(r, new Date(2026, 11, 26));
  assert.deepEqual([e.feitos, e.fila, e.media, e.tempo, e.semTempo, e.sorteios], [3, 2, 3.5, 180, 1, 3]);
  assert.deepEqual(e.meses.map((m) => m.n), [0, 0, 0, 0, 1, 1]);
  assert.deepEqual(e.generos.map((g) => [g.nome, g.n, g.media]), [['Drama', 2, 3.5], ['Ação', 2, 2]]);
  assert.deepEqual(e.favoritos.map((f) => f.titulo), ['Item 0']);
  assert.equal(e.insistente.titulo, 'Item 3');
  assert.equal(c.estatisticas(c.criarRoleta()).media, null);
});

test('versão igual em todo lugar e arquivos offline existem', () => {
  const fs = require('node:fs');
  const raiz = require('node:path').join(__dirname, '..') + '/';
  const sw = fs.readFileSync(raiz + 'sw.js', 'utf8');
  assert.equal(require('../package.json').version, GA.VERSAO_APP);
  assert.ok(sw.includes(`'${GA.VERSAO_APP}'`));
  assert.ok(fs.readFileSync(raiz + 'index.html', 'utf8').includes(`data-versao="${GA.VERSAO_APP}"`));
  const lista = [...sw.match(/ARQUIVOS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  lista.filter((f) => f !== './').forEach((f) => assert.ok(fs.existsSync(raiz + f), f));
  const html = fs.readFileSync(raiz + 'index.html', 'utf8');
  for (const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) assert.ok(lista.includes(m[1]), m[1]);
});

test('duração formatada', () => {
  assert.equal(c.formatarDuracao(135, 'filmes'), '2h15');
  assert.equal(c.formatarDuracao(125, 'filmes'), '2h05');
  assert.equal(c.formatarDuracao(45, 'filmes'), '45 min');
  assert.equal(c.formatarDuracao(8.5, 'jogos'), '8,5 h');
});
