// Catálogo, busca, preenchimento e sugestões. Rode tudo com: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['data', 'cores', 'core', 'generos', 'catalogo', 'ideias']) require(`../js/${f}.js`);
const { GA } = globalThis;
const { core: c, ideias: d, catalogo, generos } = GA;
const FILMES = ['filmes', 'series'];
const agora = new Date(2026, 11, 20, 12);
const vazio = () => c.limparEstado({});
const pega = (titulo) => catalogo.lista.find((x) => x.titulo === titulo);
const por = (e, id, titulo, extra) => { const i = c.criarItem({ titulo, tags: (pega(titulo) || { tags: [] }).tags, ...extra }); e.roletas[id].itens.push(i); return i; };

test('catálogo: tudo bem formado, sem repetidos e só com gêneros e plataformas do app', () => {
  assert.match(catalogo.CURADORIA, /^\d{4}-\d\d-\d\d$/);
  assert.equal(catalogo.porId.size, catalogo.lista.length);
  const onde = [...GA.PLATAFORMAS.filmes, ...GA.PLATAFORMAS.jogos];
  for (const x of catalogo.lista) {
    assert.ok(x.titulo && x.porque && ['filmes', 'series', 'jogos', 'tabuleiro'].includes(x.tipo), x.id);
    assert.ok((x.ano === null || (x.ano > 1900 && x.ano <= 2026)) && (x.duracao === null || x.duracao > 0), x.id);
    assert.ok(x.tags.length && Object.hasOwn(generos.GENEROS, x.tags[0]), `${x.titulo}: ${x.tags[0]} sem cor própria`);
    assert.ok(x.plataformas.every((p) => p && onde.includes(p)), x.titulo);
    assert.ok(x.colecoes.every((k) => d.COLECOES.some((y) => y.id === k)), x.titulo);
    if (x.saga) assert.ok(x.ordem > 0, x.titulo);
    assert.equal(c.criarItem({ titulo: x.titulo, catalogo: x.id }).catalogo, x.id);
  }
  for (const k of d.COLECOES) assert.ok(d.daColecao(k.id).length >= 8, k.id);
  for (const m of d.MODELOS) if (m.tipo !== 'livre') for (const t of m.itens) assert.ok(pega(t), t);
});

test('busca aceita acento, caixa, ordem das palavras e erro pequeno', () => {
  const primeiro = (t, tipos = FILMES) => (d.buscar(t, tipos)[0] || { x: {} }).x.titulo;
  assert.equal(primeiro('RELAMPAGO inexistente xyz'), undefined);
  for (const t of ['iluminado', 'O ILUMINADO', 'iluminad', 'ilumindao', 'the shining']) assert.equal(primeiro(t), 'O Iluminado', t);
  assert.equal(primeiro('mente brilho eterno'), 'Brilho Eterno de uma Mente sem Lembranças');
  assert.equal(primeiro('hollow knigth', ['jogos']), 'Hollow Knight');
  assert.equal(primeiro('duna 2'), 'Duna: Parte 2');
  assert.equal(primeiro('hades', FILMES), undefined);
  const antes = performance.now();
  for (let i = 0; i < 50; i++) d.buscar('o senhor dos aneis a sociedade', FILMES);
  assert.ok((performance.now() - antes) / 50 < 40, 'precisa ser instantânea');
});

test('reconhecer nunca adivinha: havendo dúvida, devolve opções', () => {
  assert.equal(d.reconhecer('Saltburn', FILMES).certo.titulo, 'Saltburn');
  assert.equal(d.reconhecer('casablanca', FILMES).certo.ano, 1942);
  const duna = d.reconhecer('Duna', FILMES);
  assert.equal(duna.certo && duna.certo.titulo, null);
  assert.ok(duna.opcoes.length >= 2);
  assert.equal(d.reconhecer('Duna (2024)', FILMES).certo.titulo, 'Duna: Parte 2');
  assert.deepEqual(d.reconhecer('Título que não existe em lugar algum', FILMES), { certo: null, opcoes: [] });
  // Os 40 filmes da lista inicial, com os dados que o Patrick conferiu.
  const curados = require('./curadoria-juntos.json');
  assert.deepEqual(curados.map((x) => x.titulo), c.lerLista(GA.LISTA_INICIAL, GA.PLATAFORMAS.filmes).map((x) => x.titulo));
  for (const x of curados) {
    for (const t of [x.titulo, x.titulo.toUpperCase(), c.normalizar(x.titulo), `  ${x.titulo.replace(/ /g, '   ')} `]) {
      const { certo } = d.reconhecer(t, FILMES);
      assert.ok(certo, t);
      assert.deepEqual([certo.ano, certo.tags[0], certo.duracao, certo.plataformas], [x.ano, x.generoPrincipal, x.duracaoMin, [x.plataforma]], t);
      assert.deepEqual(new Set(certo.tags), new Set(x.tags));
    }
  }
});

test('lista inicial: classifica uma vez, só o que está vazio, sem tocar no que a pessoa editou', () => {
  const curados = require('./curadoria-juntos.json');
  const e = c.estadoInicial();
  const { itens } = e.roletas.juntos;
  const id = (t) => itens.find((i) => i.titulo === t);
  Object.assign(id('Saltburn'), { tags: ['Terror'], duracao: 99, plataforma: 'Netflix' });
  id('Anora').duracao = 10;
  id('Babygirl').titulo = 'Outro filme que ninguém conhece';
  itens.push(c.criarItem({ titulo: 'Interestelar' })); // conhecido, mas não é da lista inicial
  e.roletas.solo.itens.push(c.criarItem({ titulo: 'Cinzas' }));
  const antes = JSON.parse(JSON.stringify(itens));
  assert.equal(d.classificarInicial(e).length, 38);
  assert.deepEqual(id('Saltburn'), antes.find((i) => i.titulo === 'Saltburn'));
  assert.equal(id('Anora').duracao, 10);
  assert.ok(id('Anora').tags.length);
  assert.deepEqual([id('Interestelar').tags, id('Outro filme que ninguém conhece').tags, e.roletas.solo.itens[0].tags], [[], [], []]);
  for (const x of curados) {
    const i = id(x.titulo);
    if (!i || ['Saltburn', 'Anora'].includes(x.titulo)) continue;
    const era = antes.find((a) => a.id === i.id);
    assert.deepEqual([i.tags[0], i.duracao, i.plataforma], [x.generoPrincipal, x.duracaoMin, era.plataforma], x.titulo);
    assert.deepEqual({ ...i, tags: 0, duracao: 0, plataforma: 0 }, { ...era, tags: 0, duracao: 0, plataforma: 0 }, 'nada mais muda');
  }
  // Depois de salvar e abrir de novo, um campo apagado de propósito continua apagado.
  id('Cinzas').tags = [];
  const volta = c.limparEstado(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(d.classificarInicial(volta), []);
  assert.deepEqual(volta.roletas.juntos.itens.find((i) => i.titulo === 'Cinzas').tags, []);
});

/** A Juntos como era até 26/12/2026: um "Destruição Final" só, sem plataforma. */
function juntosAntiga(extra = {}) {
  const e = c.estadoInicial();
  const { itens, config } = e.roletas.juntos;
  delete config[c.MARCA_JUNTOS];
  itens.splice(itens.findIndex((i) => i.titulo === 'Destruição Final 2'), 1);
  Object.assign(itens.find((i) => i.titulo === 'Destruição Final 1'), { titulo: 'Destruição Final', plataforma: '', ...extra });
  return e;
}
const df = (e) => e.roletas.juntos.itens.filter((i) => /destrui/i.test(i.titulo));

test('Destruição Final vira 1 e 2: mesmo item, nada perdido, nada removido', () => {
  const e = juntosAntiga({ nota: 4, feitoEm: '2026-12-01T00:00:00.000Z', comentario: 'bom', tags: ['Meu gênero'], peso: 3 });
  const r = e.roletas.juntos;
  const [antes] = JSON.parse(JSON.stringify(df(e)));
  r.historico.push({ id: 'h1', itemId: antes.id, titulo: antes.titulo, plataforma: '', em: '2026-12-01T00:00:00.000Z', acao: 'feito' });
  for (const t of ['Oppenheimer', 'Entre Facas e Segredos', 'Corra!']) r.itens.push(c.criarItem({ titulo: t }));
  const ordem = r.itens.map((i) => i.id);
  const historico = JSON.stringify(r.historico);
  assert.equal(d.acertarJuntos(e), true);
  const [um, dois] = df(e);
  assert.deepEqual(um, { ...antes, titulo: 'Destruição Final 1', plataforma: 'Prime Video', duracao: 119, ano: 2020, saga: 'Destruição Final', ordem: 1, catalogo: um.catalogo });
  assert.deepEqual([dois.titulo, dois.plataforma, dois.tags[0], dois.duracao, dois.ano, dois.saga, dois.ordem], ['Destruição Final 2', 'Prime Video', 'Ação', 98, 2026, 'Destruição Final', 2]);
  assert.equal(r.itens.indexOf(dois), r.itens.indexOf(um) + 1);
  assert.deepEqual(r.itens.filter((i) => i !== dois).map((i) => i.id), ordem, 'posições iguais e ninguém saiu');
  assert.equal(JSON.stringify(r.historico), historico);

  // Apagou o 2: nem abrir de novo, nem um backup de agora o trazem de volta.
  r.itens.splice(r.itens.indexOf(dois), 1);
  const volta = c.lerBackup(JSON.stringify(c.criarBackup(e))).estado;
  for (const x of [e, volta]) { assert.equal(d.acertarJuntos(x), false); assert.deepEqual(df(x).map((i) => i.titulo), ['Destruição Final 1']); }
});

test('Destruição Final: o que a pessoa já arrumou fica como está, e backup antigo recebe a correção uma vez', () => {
  const titulos = (e) => df(e).map((i) => i.titulo);
  const cinema = juntosAntiga({ plataforma: 'Cinema' });
  d.acertarJuntos(cinema);
  assert.equal(df(cinema)[0].plataforma, 'Cinema');
  const jaTinha = juntosAntiga({ titulo: 'Destruição Final: O Último Refúgio' });
  jaTinha.roletas.juntos.itens.push(c.criarItem({ titulo: 'destruicao final 2', plataforma: 'Netflix' }));
  assert.equal(d.acertarJuntos(jaTinha), false);
  assert.deepEqual(titulos(jaTinha), ['Destruição Final: O Último Refúgio', 'destruicao final 2']);
  assert.equal(df(jaTinha)[1].plataforma, 'Netflix');
  const vazia = juntosAntiga();
  vazia.roletas.juntos.itens = [];
  assert.equal(d.acertarJuntos(vazia), false);
  assert.equal(vazia.roletas.juntos.itens.length, 0);
  const lido = c.lerBackup(JSON.stringify(c.criarBackup(juntosAntiga()))).estado;
  assert.equal(d.acertarJuntos(lido), true);
  assert.equal(d.acertarJuntos(lido), false);
  assert.deepEqual([titulos(lido), lido.roletas.juntos.itens.length], [['Destruição Final 1', 'Destruição Final 2'], 40]);
  assert.equal(d.acertarJuntos(c.estadoInicial()), false);
});

test('Destruição Final 2 e Duna 2 esperam a primeira parte, na lista nova e na corrigida', () => {
  const nova = c.estadoInicial();
  d.classificarInicial(nova, true);
  const velha = juntosAntiga();
  d.acertarJuntos(velha);
  const naRoda = (e, t) => c.participantes(e.roletas.juntos, c.filtrosVazios(), []).lista.some((i) => i.titulo === t);
  assert.equal(naRoda(nova, 'Duna: Parte 2'), false);
  for (const e of [nova, velha]) {
    assert.deepEqual([naRoda(e, 'Destruição Final 1'), naRoda(e, 'Destruição Final 2')], [true, false]);
    df(e)[0].feitoEm = '2026-12-26T00:00:00.000Z';
    assert.equal(naRoda(e, 'Destruição Final 2'), true);
  }
  // Os quatro sem plataforma continuam sem.
  assert.deepEqual(nova.roletas.juntos.itens.filter((i) => !i.plataforma).map((i) => i.titulo), ['Paixão Sufocante', 'Karatê Kid: Lendas', 'O Bad Boy e Eu', 'Um Verdadeiro Cavalheiro']);
});

test('busca separa Destruição Final 1 de 2 e, na dúvida, pergunta', () => {
  const certo = (t) => { const { certo: x } = d.reconhecer(t, FILMES); return x && x.titulo; };
  for (const t of ['destruição final 1', 'Destruição Final: O Último Refúgio', 'Destruição Final (2020)']) assert.equal(certo(t), 'Destruição Final 1', t);
  for (const t of ['destruicao final 2', 'Greenland 2: Migration', 'Greenland 2', 'Destruição Final (2026)']) assert.equal(certo(t), 'Destruição Final 2', t);
  const r = d.reconhecer('Destruição Final', FILMES);
  assert.equal(r.certo, null);
  assert.deepEqual(r.opcoes.slice(0, 2).map((x) => x.titulo), ['Destruição Final 1', 'Destruição Final 2']);
  assert.ok(GA.catalogo.porId.has('f-destruicao-final-o-ultimo-refugio-2020'), 'quem já o tinha ligado ao catálogo continua ligado');
});

test('título digitado de jeitos diferentes é o mesmo filme, e o desconhecido fica sem gênero', () => {
  for (const t of ['duna parte 1', 'DUNA: PARTE 1', 'Duna: Parte 1', '  duna   parte  1 ']) assert.equal(d.reconhecer(t, FILMES).certo.titulo, 'Duna: Parte 1', t);
  const lidos = c.lerLista('duna parte 1\nCINZAS (HBO Max)\nFilme inventado agora', GA.PLATAFORMAS.filmes).map((l) => {
    const { certo } = d.reconhecer(l.titulo, FILMES);
    return c.criarItem({ ...l, ...(certo ? d.completar(l, certo, GA.PLATAFORMAS.filmes) : {}) });
  });
  assert.deepEqual(lidos.map((i) => [i.tags[0], i.plataforma, i.duracao]), [[pega('Duna: Parte 1').tags[0], 'Prime Video', pega('Duna: Parte 1').duracao], ['Romance', 'HBO Max', 100], [undefined, '', null]]);
});

test('completar só preenche o que está vazio', () => {
  const x = pega('Duna: Parte 2');
  const minhas = GA.PLATAFORMAS.filmes;
  const n = d.completar({ titulo: 'Duna 2', tags: ['Meu gênero'], plataforma: 'Cinema', duracao: null }, x, minhas);
  assert.deepEqual(n, { duracao: 166, ano: 2024, saga: 'Duna', ordem: 2, catalogo: x.id });
  assert.equal(d.completar({}, x, minhas).plataforma, 'Prime Video');
  assert.equal(d.completar({}, x, ['Netflix']).plataforma, undefined);
  const hades = pega('Hades'); // três plataformas possíveis: só escolhe quando a pessoa marcou qual tem
  assert.equal(d.completar({}, hades, GA.PLATAFORMAS.jogos).plataforma, undefined);
  assert.equal(d.completar({}, hades, GA.PLATAFORMAS.jogos, ['PlayStation']).plataforma, 'PlayStation');
});

test('sugestões: mesmas entradas, mesma resposta; nunca o que já existe ou foi recusado', () => {
  const e = vazio();
  const op = { tipos: ['filmes'], agora, max: 500 };
  const um = d.sugerir(e, op);
  assert.deepEqual(um, d.sugerir(e, op));
  assert.notDeepEqual(um.ideias.map((k) => k.x.id), d.sugerir(e, { ...op, agora: new Date(2026, 11, 21, 12) }).ideias.map((k) => k.x.id));
  por(e, 'solo', 'saltburn', { feitoEm: agora.toISOString() });
  por(e, 'juntos', 'The Shining'); // conhecido pelo nome original
  const psicose = pega('Psicose').id;
  const corra = pega('Corra!').id;
  e.ideias = { recusados: { [psicose]: agora.toISOString() }, depois: { [corra]: new Date(+agora + 86400000).toISOString() } };
  const t = d.sugerir(e, op).ideias.map((k) => k.x.titulo);
  for (const n of ['Saltburn', 'O Iluminado', 'Psicose', 'Corra!']) assert.ok(!t.includes(n), n);
  assert.ok(d.sugerir(e, { ...op, agora: new Date(+agora + 2 * 86400000) }).ideias.some((k) => k.x.id === corra), '"Depois" volta outro dia');
  assert.ok(!t.includes('Duna: Parte 2'), 'continuação espera a primeira parte');
  por(e, 'juntos', 'Duna: Parte 1');
  assert.ok(d.sugerir(e, op).ideias.some((k) => k.x.titulo === 'Duna: Parte 2'));
  e.ideias.recusados = Object.fromEntries(catalogo.lista.map((x) => [x.id, agora.toISOString()]));
  assert.deepEqual(d.sugerir(e, op), { ideias: [], total: 0 });
  assert.equal(d.surpresa(e, op), null);
});

test('sugestões aprendem: nota alta sobe o gênero, veto e recusa descem, plataforma marcada tem prioridade', () => {
  const media = (e, genero) => { const l = d.sugerir(e, { tipos: ['filmes'], agora, max: 500 }); const p = l.ideias.filter((k) => k.x.tags[0] === genero).map((k) => k.pontos); return p.reduce((a, b) => a + b, 0) / p.length; };
  const e = vazio();
  const base = [media(e, 'Romance'), media(e, 'Terror')];
  por(e, 'juntos', 'Orgulho e Preconceito', { feitoEm: agora.toISOString(), nota: 5 });
  assert.ok(media(e, 'Romance') > base[0] + 1);
  assert.match(d.sugerir(e, { tipos: ['filmes'], agora }).ideias.find((k) => k.x.tags[0] === 'Romance').motivos.join(), /5 estrelas para romances/);
  const i = por(e, 'juntos', 'Pânico');
  e.roletas.juntos.historico.push({ id: 'h', itemId: i.id, titulo: i.titulo, em: agora.toISOString(), acao: 'vetado' });
  const comVeto = media(e, 'Terror');
  assert.ok(comVeto < base[1]);
  e.ideias = { recusados: { [pega('Hereditário').id]: agora.toISOString() }, depois: {} };
  assert.ok(media(e, 'Terror') < comVeto);
  const f = vazio();
  const netflix = (x) => d.sugerir(x, { tipos: ['filmes'], agora, max: 10 }).ideias.filter((k) => k.x.plataformas.includes('Netflix')).length;
  const antes = netflix(f);
  f.config.tenho = ['Netflix'];
  assert.ok(netflix(f) > antes);
});

test('modelos e nomes: dentro dos limites do app e sem repetir nome já visto', () => {
  const e = vazio();
  for (const m of d.MODELOS) {
    const def = c.criarDefinicao(m);
    assert.deepEqual([def.nome, def.sub, def.cor, def.icone, def.subtipo || def.tipo], [m.nome, m.sub, m.cor, m.icone, m.tipo]);
    assert.ok(m.itens.length >= 4);
    c.adicionarRoleta(e, m);
  }
  assert.equal(e.definicoes.length, 3 + d.MODELOS.length);
  while (e.definicoes.length < 12) assert.ok(c.adicionarRoleta(e, d.MODELOS[0]));
  assert.equal(c.adicionarRoleta(e, d.MODELOS[0]), null, 'continua valendo o limite de 12');
  const vistos = [];
  for (let i = 0; i < 12; i++) { const n = d.sugerirNome('filmes', 'terror', vistos); assert.ok(n.length <= 40 && !vistos.includes(n)); vistos.push(n); }
  assert.ok(d.sugerirNome('jogos', 'qualquer'));
});

test('campos novos: validados, opcionais e preservados pela 2.1', () => {
  const i = c.criarItem({ titulo: 'x', ano: '2020', audio: 'xx', saga: ' Duna ', ordem: 2, andamento: { temporada: 2, episodio: '3', progresso: 500, x: '<b>' }, notas: { Eu: 5, Lara: 9, __proto__: 3 }, catalogo: '"><img>' });
  assert.deepEqual([i.ano, 'audio' in i, i.saga, i.ordem, i.andamento.temporada, i.andamento.episodio, i.andamento.progresso, 'x' in i.andamento, i.notas, 'catalogo' in i], [2020, false, 'Duna', 2, 2, 3, 100, false, { Eu: 5, Lara: 5 }, false]);
  assert.ok(!('ano' in c.criarItem({ titulo: 'x' })), 'campo vazio não ocupa espaço');
  const e = vazio();
  e.roletas.juntos.itens.push(i);
  Object.assign(e, { ideias: { recusados: { a: agora.toISOString(), b: 'ontem' }, depois: 3 }, entrada: [{ texto: 'Oi' }, null, {}], presets: [{ nome: 'P', filtros: { tags: ['terror', 3] }, cor: 'inexistente' }, {}], noite: { dia: 'hoje' } });
  Object.assign(e.config, { tenho: ['Netflix', 'netflix', 1], dois: { ligado: true, nomes: ['Ana'], vetos: 99 } });
  const l = c.limparEstado(JSON.parse(JSON.stringify(e)));
  assert.deepEqual([Object.keys(l.ideias.recusados), l.ideias.depois, l.entrada.length, l.presets.length, l.presets[0].cor, l.presets[0].filtros.tags, 'noite' in l], [['a'], {}, 1, 1, 'roxo', ['terror'], false]);
  assert.deepEqual([l.config.tenho, l.config.dois], [['Netflix', '1'], { ligado: true, nomes: ['Ana', 'Lara'], vetos: 5 }]);
  assert.deepEqual(c.limparEstado(JSON.parse(JSON.stringify(l))), l);
  assert.deepEqual(c.lerBackup(JSON.stringify(c.criarBackup(l))).estado, l);

  // A 2.1.1 abre os mesmos dados, salva, e nada some na volta.
  const vm = require('node:vm');
  const { execFileSync } = require('node:child_process');
  const velha = vm.createContext({ crypto });
  for (const f of ['data', 'cores', 'core']) {
    let codigo;
    try { codigo = execFileSync('git', ['show', `v2.1.1:js/${f}.js`], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (_) { return; } // cópia sem as tags
    vm.runInContext(codigo, velha);
  }
  velha.cru = JSON.stringify(l);
  assert.deepEqual(c.limparEstado(JSON.parse(vm.runInContext('JSON.stringify(GA.core.limparEstado(JSON.parse(cru)))', velha))), l);
});

test('atalho do título exato acha o mesmo que a busca completa', () => {
  const { ideias, catalogo } = GA;
  for (const x of catalogo.lista.filter((_, i) => i % 7 === 0)) {
    const e = ideias.exato(x.titulo, [x.tipo]);
    if (e) assert.equal(ideias.reconhecer(x.titulo, [x.tipo]).certo, e, x.titulo);
  }
});
