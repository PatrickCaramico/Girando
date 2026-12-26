// Cópias automáticas, lembrete de backup e espaço usado. Rode tudo com: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['data', 'cores', 'core', 'copias']) require(`../js/${f}.js`);
const { core: c, copias } = globalThis.GA;
const DIA = 86400000;

test('ficam as últimas 7 cópias, fora a de antes da restauração', () => {
  const ids = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(copias.sobrando(['antes', ...ids]), ['2026-12-03', '2026-12-02', '2026-12-01']);
  assert.deepEqual(copias.sobrando(ids.slice(0, 7)), []);
  assert.equal(copias.dia(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('uma cópia por dia, e só quando algo mudou', () => {
  const l = [{ id: 'antes', marca: 'z' }, { id: '2026-12-20', marca: 'a' }, { id: '2026-12-22', marca: 'b' }];
  assert.equal(copias.precisa([], '2026-12-26', 'a'), true);
  assert.equal(copias.precisa(l, '2026-12-22', 'c'), false);
  assert.equal(copias.precisa(l, '2026-12-23', 'b'), false);
  assert.equal(copias.precisa(l, '2026-12-23', 'a'), true);
});

test('impressão muda com as listas, não com as preferências', () => {
  const e = c.estadoInicial();
  const antes = copias.impressao(e);
  e.config.tema = 'pastel';
  assert.equal(copias.impressao(e), antes);
  e.roletas.juntos.itens[0].ativo = !e.roletas.juntos.itens[0].ativo;
  assert.notEqual(copias.impressao(e), antes);
});

test('lembrete: só depois de um mês, com mudanças, e sem repetir por duas semanas', () => {
  const agora = Date.parse('2026-12-26T12:00:00Z');
  const ha = (d) => new Date(agora - d * DIA).toISOString();
  assert.equal(copias.lembrar({ desde: ha(29), marca: 'a' }, 'b', agora), false);
  assert.equal(copias.lembrar({ desde: ha(31), marca: 'a' }, 'b', agora), true);
  assert.equal(copias.lembrar({ desde: ha(31), marca: 'a' }, 'a', agora), false);
  assert.equal(copias.lembrar({ desde: ha(60), marca: 'a', lembrado: ha(13) }, 'b', agora), false);
  assert.equal(copias.lembrar({ desde: ha(60), marca: 'a', lembrado: ha(15) }, 'b', agora), true);
});

test('espaço usado soma todas as chaves e avisa antes de encher', () => {
  const armazem = (o) => ({ length: Object.keys(o).length, key: (i) => Object.keys(o)[i], getItem: (k) => o[k] });
  assert.deepEqual(copias.espaco(armazem({ ab: 'xyz', c: '' })), { usado: 6, parte: 6 / copias.COTA, cheio: false });
  assert.equal(copias.espaco(armazem({ a: 'x'.repeat(copias.COTA * 0.8) })).cheio, true);
});
