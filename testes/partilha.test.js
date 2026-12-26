'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const m of ['data', 'cores', 'core', 'generos', 'catalogo', 'ideias', 'decisao', 'listas', 'qr', 'partilha']) require(`../js/${m}.js`);
const { core: c, partilha: p, qr } = globalThis.GA;

const cheia = () => {
  const e = c.estadoInicial();
  const def = c.adicionarRoleta(e, { nome: 'Só Terror', sub: 'segredo', tipo: 'filmes', cor: 'coral' });
  e.roletas[def.id].itens = [
    c.criarItem({ titulo: 'Alien', plataforma: 'Netflix', tags: ['Terror', 'Ficção científica'], duracao: 117, ano: 1979, obs: 'OBS-PRIVADA', comentario: 'COM-PRIVADO', nota: 5, quem: 'QUEM-PRIVADO', saga: 'Alien', ordem: 1 }),
    c.criarItem({ titulo: 'Já visto', feitoEm: new Date().toISOString() })
  ];
  return { e, def };
};

test('link de roleta: ida e volta, sem levar nada pessoal', async () => {
  const { e, def } = cheia();
  const dados = p.daRoleta(def, e.roletas[def.id]);
  assert.ok(!/PRIVAD|segredo|visto/.test(JSON.stringify(dados)));
  const t = await p.empacotar(dados);
  assert.match(t, /^[jz][\w-]+$/);
  const r = p.ler(await p.desempacotar(t));
  assert.equal(r.def.nome, 'Só Terror');
  assert.equal(r.def.cor, 'coral');
  assert.equal(r.itens.length, 1);
  const [i] = r.itens;
  assert.deepEqual([i.titulo, i.plataforma, i.tags, i.duracao, i.ano, i.saga, i.ordem, i.nota, i.obs], ['Alien', 'Netflix', ['Terror', 'Ficção científica'], 117, 1979, 'Alien', 1, 0, '']);
  assert.notEqual(i.id, e.roletas[def.id].itens[0].id);
});

test('link malicioso ou quebrado não entra', async () => {
  for (const x of ['', 'x', 'zAAAA', 'j', 'j!!', 'j' + 'A'.repeat(p.LIMITE_TEXTO), null, undefined]) assert.equal(await p.desempacotar(x), null);
  for (const x of [null, {}, { t: 'roleta' }, { t: 'roleta', l: [] }, { t: 'roleta', l: [null, 3, {}, [], ['']] }, { t: 'outro', l: [['a']] }]) assert.equal(p.ler(x), null);
  // Pacote pequeno que vira um arquivo enorme é interrompido no limite.
  const bomba = await p.empacotar({ t: 'roleta', l: [['a'.repeat(3 << 20)]] });
  assert.ok(bomba.length < p.LIMITE_TEXTO);
  assert.equal(await p.desempacotar(bomba), null);
  const r = p.ler({ t: 'roleta', n: { a: 1 }, k: '__proto__', c: 'url(x)', i: '<svg>', l: [['<img src=x onerror=alert(1)>', { x: 1 }, 'a|b', 'NaN', -5, 'xx', 0, 0, 'nao-existe'], ['repetido'], ['Repetido']] });
  assert.equal(r.itens.length, 2);
  assert.equal(r.def.tipo, 'livre');
  assert.equal(r.def.icone, '');
  assert.equal(r.itens[0].plataforma, '');
  assert.equal(r.itens[0].audio, undefined);
  assert.equal(r.itens[0].catalogo, undefined);
});

test('endereço: só os comandos conhecidos', () => {
  assert.deepEqual(p.lerHash('#girar=juntos'), { nome: 'girar', valor: 'juntos' });
  assert.deepEqual(p.lerHash('#ideia'), { nome: 'ideia', valor: '' });
  for (const h of ['', '#', '#outro', '#lista=<b>', '#constructor', '#girar=a b']) assert.equal(p.lerHash(h), null);
});

test('agenda: título do casal, horário e lembrete bem formados', () => {
  const def = c.estadoInicial().definicoes[0];
  const e = p.evento({ titulo: 'Amor, Sublime; Amor' }, { ...def, sub: 'Com a Lara' }, new Date(2026, 11, 26, 20, 0), 150);
  assert.equal(e.titulo, 'Filme com a Lara — Amor, Sublime; Amor');
  const u = new URL(p.linkAgenda(e, 'America/Sao_Paulo'));
  assert.equal(u.host, 'calendar.google.com');
  assert.equal(u.searchParams.get('dates'), '20261226T200000/20261226T223000');
  assert.equal(u.searchParams.get('ctz'), 'America/Sao_Paulo');
  const t = p.ics({ ...e, titulo: e.titulo + ' ' + 'ã'.repeat(80) }, 30);
  assert.ok(t.includes('Amor\\, Sublime\\; Amor'));
  assert.ok(t.includes('TRIGGER:-PT30M'));
  assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
});

test('QR Code: tamanho certo, limite respeitado e desenho estável', () => {
  assert.equal(qr.gerar('a').length, 21);
  assert.equal(qr.gerar('x'.repeat(2953)).length, 177);
  assert.equal(qr.gerar('x'.repeat(2954)), null);
  assert.equal(qr.gerar('x'.repeat(2000), 25), null);
  // Matriz conferida, módulo a módulo, com o codificador e o leitor do OpenCV.
  const hash = require('node:crypto').createHash('sha256').update(qr.gerar('https://patrickcaramico.github.io/Girando/').map((l) => l.map(Number).join('')).join('')).digest('hex').slice(0, 16);
  assert.equal(hash, '14ef8a3a8d8d0a34');
});
