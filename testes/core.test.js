// Testes das regras do app. Rode com: node --test testes/core.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/data.js');
require('../js/core.js');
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

test('não repetir os últimos N, sem nunca travar a roleta', () => {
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
  for (const r of Object.values(GA.ROLETAS)) {
    r.paleta.forEach((cor) => assert.ok(c.contraste(cor, c.corDoTexto(cor)) >= 4.5, cor));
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
  const m = (i) => decodeURIComponent(c.linkWhatsApp(c.criarItem(i), GA.ROLETAS.juntos).split('text=')[1]);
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
