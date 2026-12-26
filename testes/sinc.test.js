'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const m of ['data', 'cores', 'core', 'generos', 'catalogo', 'ideias', 'sinc']) require(`../js/${m}.js`);
const { criarNuvem } = require('./nuvem-falsa.js');
const { core: c, sinc } = globalThis.GA;
const copia = (o) => JSON.parse(JSON.stringify(o));

/** Um mundo com relógio próprio, uma nuvem e quantos aparelhos quiser. */
function mundo() {
  let t = Date.parse('2026-12-26T20:00:00Z');
  const nuvem = criarNuvem({ agora: () => t });
  let n = 0;
  const aparelho = (nome, { atraso = 0, estado } = {}) => {
    const a = { nome, id: 'u' + ++n, rede: true, estado: estado || vazio(), copias: [], pedidos: 0 };
    a.salvo = null;
    a.ligarApp = (dados) => {
      a.x = sinc.criar({
        lerEstado: () => a.estado, dados, relogio: () => t + atraso, guardarCopia: (o) => a.copias.push(o), guardar: (s) => { a.salvo = copia(s); },
        pedir: async (f, args) => { a.pedidos++; if (!a.rede) throw new Error('sem_rede'); return nuvem.chamar(a.id, f, copia(args)); }
      });
      a.x.s.nome = nome;
      return a;
    };
    a.r = (id = 'juntos') => a.estado.roletas[id];
    a.por = (titulo, extra, id) => { const i = c.criarItem({ titulo, ...extra }); a.r(id).itens.unshift(i); return i; };
    a.achar = (titulo, id) => a.r(id).itens.find((i) => i.titulo === titulo);
    a.titulos = (id) => a.r(id).itens.map((i) => i.titulo).sort();
    a.sinc = () => a.x.sincronizar();
    return a.ligarApp();
  };
  return { nuvem, aparelho, passar: (min = 1) => { t += min * 60000; } };
}
function vazio() { const e = c.estadoInicial(); for (const r of Object.values(e.roletas)) r.itens = []; return e; }
async function comecar(a) {
  const r = await a.x.pedir('vg_iniciar', { p_nome: a.nome });
  a.x.s.cofre = r.cofre;
  a.x.escolher('este', await a.x.olharNuvem());
  await a.sinc();
}
async function parear(a, b, modo) {
  const { codigo } = await a.x.pedir('vg_codigo', { p_papel: 'aparelho' });
  const r = await b.x.pedir('vg_usar', { p_codigo: codigo, p_nome: b.nome });
  b.x.s.cofre = r.espaco;
  const o = await b.x.olharNuvem();
  b.x.escolher(modo, o);
  await b.sinc();
  await a.sinc();
  return o;
}
/** Compara o que deve ser igual nos dois aparelhos. */
const essencia = (e) => copia({ defs: e.definicoes, itens: Object.fromEntries(Object.entries(e.roletas).map(([k, r]) => [k, r.itens])), hist: Object.fromEntries(Object.entries(e.roletas).map(([k, r]) => [k, r.historico.map((h) => h.id).sort()])), plataformas: e.plataformas, ideias: e.ideias });
async function assentar(...as) { for (let i = 0; i < 3; i++) for (const a of as) await a.sinc(); }
async function dupla() {
  const m = mundo();
  const pc = m.aparelho('PC');
  const cel = m.aparelho('Celular');
  pc.por('Alien'); pc.por('Shrek'); pc.por('Duna: Parte 1');
  await comecar(pc);
  await parear(pc, cel, 'unir');
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
  return { ...m, pc, cel };
}

test('PC e celular editam a mesma lista sem internet e nada some', async () => {
  const { pc, cel, passar } = await dupla();
  pc.rede = cel.rede = false;
  passar();
  pc.por('Só no PC'); pc.achar('Alien').plataforma = 'Netflix';
  pc.r().historico.unshift({ id: 'h-pc', itemId: '', titulo: 'Alien', plataforma: '', em: '2026-12-26T20:01:00.000Z', acao: 'aceito' });
  passar();
  cel.por('Só no celular'); cel.achar('Shrek').nota = 5;
  cel.r().historico.unshift({ id: 'h-cel', itemId: '', titulo: 'Shrek', plataforma: '', em: '2026-12-26T20:02:00.000Z', acao: 'vetado' });
  await assert.rejects(pc.sinc(), /sem_rede/);
  await assert.rejects(cel.sinc(), /sem_rede/);
  assert.equal(pc.x.pendentes() > 0, true);
  pc.rede = cel.rede = true;
  await assentar(cel, pc);
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
  assert.deepEqual(pc.titulos(), ['Alien', 'Duna: Parte 1', 'Shrek', 'Só no PC', 'Só no celular']);
  assert.equal(cel.achar('Alien').plataforma, 'Netflix');
  assert.equal(pc.achar('Shrek').nota, 5);
  assert.equal(pc.r().historico.length, 2);
  assert.equal(pc.x.pendentes() + cel.x.pendentes(), 0);
  assert.equal(pc.x.s.conflitos.length + cel.x.s.conflitos.length, 0);
});

test('mesmo item mudado nos dois: vale o mais recente e o outro fica guardado', async () => {
  const { pc, cel, passar } = await dupla();
  passar(); pc.achar('Alien').obs = 'do PC'; pc.x.pendentes();
  passar(); cel.achar('Alien').obs = 'do celular'; cel.x.pendentes();
  passar(); await assentar(cel, pc); // o celular sobe primeiro, mas a ordem não importa
  assert.equal(pc.achar('Alien').obs, 'do celular');
  assert.equal(cel.achar('Alien').obs, 'do celular');
  const [k] = [...pc.x.s.conflitos, ...cel.x.s.conflitos];
  assert.equal(k.perdeu.obs, 'do PC');
  passar(); assert.equal(pc.x.devolver(k.id), true);
  await assentar(pc, cel);
  assert.equal(cel.achar('Alien').obs, 'do PC');
});

test('tabuleiro: partidas registradas sem internet nos dois aparelhos se juntam', async () => {
  const { pc, cel, passar } = await dupla();
  const { id } = c.adicionarRoleta(pc.estado, { nome: 'Prateleira', tipo: 'tabuleiro' });
  pc.por('Azul', { jogMin: 2, jogMax: 4 }, id);
  await assentar(pc, cel);
  const partida = (em, quem) => ({ id: 'p-' + quem, em, quem: [quem], venceu: [quem], fim: '', nota: 0 });
  assert.equal(cel.estado.definicoes.find((d) => d.id === id).subtipo, 'tabuleiro');
  passar(); pc.achar('Azul', id).partidas = [partida('2026-12-26T18:00:00.000Z', 'Ana')];
  passar(); cel.achar('Azul', id).partidas = [partida('2026-12-26T19:00:00.000Z', 'Beto')];
  await assentar(pc, cel);
  assert.deepEqual(pc.achar('Azul', id).partidas.map((p) => p.quem[0]), ['Beto', 'Ana']);
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
  assert.equal(pc.x.pendentes() + cel.x.pendentes(), 0);
});

test('relógio errado de um aparelho não decide o conflito', async () => {
  const m = mundo();
  const pc = m.aparelho('PC', { atraso: 5 * 3600000 }); // cinco horas adiantado
  const cel = m.aparelho('Celular');
  pc.por('Alien');
  await comecar(pc);
  await parear(pc, cel, 'unir');
  m.passar(); pc.achar('Alien').obs = 'antes'; pc.x.pendentes();
  m.passar(); cel.achar('Alien').obs = 'depois'; cel.x.pendentes();
  m.passar(); await assentar(pc, cel);
  assert.equal(pc.achar('Alien').obs, 'depois');
});

test('exclusão chega ao outro aparelho, mas nunca apaga o que foi editado', async () => {
  const { pc, cel, passar } = await dupla();
  passar();
  pc.r().itens = pc.r().itens.filter((i) => i.titulo === 'Duna: Parte 1');
  cel.achar('Alien').obs = 'quero ver';
  await assentar(pc, cel);
  assert.deepEqual(pc.titulos(), ['Alien', 'Duna: Parte 1']);
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
});

test('roleta excluída num aparelho e usada no outro volta inteira', async () => {
  const { pc, cel, passar } = await dupla();
  const d = c.adicionarRoleta(pc.estado, { nome: 'Terror', tipo: 'filmes' });
  pc.por('Hereditário', {}, d.id); pc.por('Corra!', {}, d.id);
  await assentar(pc, cel);
  assert.deepEqual(cel.titulos(d.id), ['Corra!', 'Hereditário']);
  passar();
  c.excluirRoleta(pc.estado, d.id);
  cel.por('It', {}, d.id);
  await assentar(pc, cel);
  assert.deepEqual(pc.titulos(d.id), ['Corra!', 'Hereditário', 'It']);
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
  passar(); c.excluirRoleta(pc.estado, d.id);
  await assentar(pc, cel);
  assert.equal(cel.estado.roletas[d.id], undefined);
});

test('primeira vez: unir junta títulos iguais, completa os vazios e não perde nada', async () => {
  const m = mundo();
  const pc = m.aparelho('PC');
  const cel = m.aparelho('Celular');
  pc.por('Alien', { plataforma: 'Netflix' }); pc.por('Shrek', { obs: 'PC' });
  const a = cel.por('ALIEN', { nota: 4, feitoEm: '2026-12-01T00:00:00.000Z' }); cel.por('Só celular'); cel.por('shrek', { obs: 'celular' });
  cel.r().historico.push({ id: 'h1', itemId: a.id, titulo: 'ALIEN', plataforma: '', em: '2026-12-01T00:00:00.000Z', acao: 'feito' });
  const t1 = c.adicionarRoleta(pc.estado, { nome: 'Terror', tipo: 'filmes' }); pc.por('Corra!', {}, t1.id);
  const t2 = c.adicionarRoleta(cel.estado, { nome: 'terror', tipo: 'filmes' }); cel.por('It', {}, t2.id);
  await comecar(pc);
  const o = await parear(pc, cel, 'unir');
  assert.deepEqual([o.nuvem.itens, o.aqui.itens], [3, 4]);
  assert.equal(cel.copias.length, 1);
  assert.equal(cel.copias[0].estado.roletas.juntos.itens.length, 3);
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
  assert.deepEqual(pc.titulos(), ['Alien', 'Shrek', 'Só celular']);
  const alien = pc.achar('Alien');
  assert.deepEqual([alien.plataforma, alien.nota, alien.feitoEm], ['Netflix', 4, '2026-12-01T00:00:00.000Z']);
  assert.equal(pc.r().historico[0].itemId, alien.id);
  assert.deepEqual(pc.titulos(t1.id), ['Corra!', 'It']);
  assert.equal(pc.estado.definicoes.length, 4);
  assert.ok(cel.x.s.conflitos.some((k) => k.perdeu.obs === 'celular'));
});

/* Destruição Final 1 e 2: aparelhos que se corrigem sozinhos, cada um na sua hora. */
const { ideias } = globalThis.GA;
const antigo = (a) => { delete a.r().config[c.MARCA_JUNTOS]; return a; };
const DOIS = ['Destruição Final 1', 'Destruição Final 2'];

test('Destruição Final: dois aparelhos se corrigem sozinhos e continuam com um de cada', async () => {
  const m = mundo();
  const pc = antigo(m.aparelho('PC')); const cel = antigo(m.aparelho('Celular'));
  pc.por('Destruição Final'); pc.por('Oppenheimer');
  await comecar(pc);
  await parear(pc, cel, 'nuvem'); // já corrige: a nuvem ainda era de antes
  assert.deepEqual(cel.titulos(), [...DOIS, 'Oppenheimer']);
  ideias.acertarJuntos(pc.estado); // sem internet, antes de saber do outro
  await assentar(pc, cel);
  for (const a of [pc, cel]) { assert.deepEqual(a.titulos(), [...DOIS, 'Oppenheimer']); assert.equal(a.x.s.conflitos.length, 0); }
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
});

test('Destruição Final 2 apagado num aparelho não volta quando o outro se corrige depois', async () => {
  const m = mundo();
  const pc = antigo(m.aparelho('PC')); const cel = antigo(m.aparelho('Celular'));
  pc.por('Destruição Final');
  await comecar(pc);
  await parear(pc, cel, 'nuvem');
  await assentar(pc, cel);
  // O celular volta ao que era antes de atualizar: sem a marca e sem conhecer o 2.
  const guardado = copia(cel.salvo); const e = Object.values(guardado.espacos)[0];
  m.passar();
  pc.r().itens = pc.r().itens.filter((i) => i.titulo !== DOIS[1]);
  await pc.sinc();
  delete e.base['item:juntos:' + ideias.ID_DOIS]; delete e.pend['item:juntos:' + ideias.ID_DOIS];
  cel.ligarApp(guardado);
  cel.r().itens = cel.r().itens.filter((i) => i.titulo !== DOIS[1]);
  delete cel.r().config[c.MARCA_JUNTOS];
  m.passar();
  assert.equal(ideias.acertarJuntos(cel.estado), true);
  await assentar(pc, cel);
  for (const a of [pc, cel]) { assert.deepEqual(a.titulos(), [DOIS[0]]); assert.equal(ideias.acertarJuntos(a.estado), false); }
});

test('Destruição Final: unir com uma nuvem de antes não duplica, e a marca sobrevive a um aparelho sem ela', async () => {
  const m = mundo();
  const pc = antigo(m.aparelho('PC')); const cel = m.aparelho('Celular');
  const x = pc.por('Destruição Final', { nota: 5 });
  await comecar(pc);
  cel.por('Destruição Final 1', { plataforma: 'Prime Video' }); cel.por('Destruição Final 2', { plataforma: 'Prime Video' });
  await parear(pc, cel, 'unir');
  await assentar(pc, cel);
  for (const a of [pc, cel]) { assert.deepEqual(a.titulos(), DOIS); assert.equal(a.x.s.conflitos.length, 0); }
  assert.deepEqual([pc.achar(DOIS[0]).id, pc.achar(DOIS[0]).nota, pc.achar(DOIS[0]).plataforma], [x.id, 5, 'Prime Video']);
  m.passar();
  delete pc.r().config[c.MARCA_JUNTOS]; pc.r().config.naoRepetir = 3;
  await assentar(pc, cel);
  for (const a of [pc, cel]) assert.deepEqual([a.r().config[c.MARCA_JUNTOS], a.r().config.naoRepetir], [true, 3]);
});

test('Destruição Final 2 criado pela correção é reconhecido também na roleta compartilhada', () => {
  const e = c.estadoInicial(); delete e.roletas.juntos.config[c.MARCA_JUNTOS];
  e.roletas.juntos.itens = [c.criarItem({ titulo: 'Destruição Final' })];
  ideias.acertarJuntos(e);
  const { nota, comentario, ...semNota } = e.roletas.juntos.itens.find((i) => i.id === ideias.ID_DOIS);
  assert.ok(ideias.doisIntocado({ ...semNota, quem: 'Lara' }));
  assert.ok(!ideias.doisIntocado({ ...semNota, feitoEm: '2026-12-26T00:00:00.000Z' }));
});

test('primeira vez: usar a nuvem ou usar este aparelho', async () => {
  for (const [modo, fica] of [['nuvem', ['No PC']], ['este', ['No celular']]]) {
    const m = mundo();
    const pc = m.aparelho('PC'); const cel = m.aparelho('Celular');
    pc.por('No PC'); cel.por('No celular'); cel.estado.config.tema = 'pastel';
    await comecar(pc);
    m.passar();
    await parear(pc, cel, modo);
    await assentar(pc, cel);
    assert.deepEqual(pc.titulos(), fica, modo);
    assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
    assert.equal(cel.estado.config.tema, 'pastel'); // o tema é de cada aparelho
    assert.equal(cel.copias[0].nuvem.some(([k]) => k.startsWith('item:')), true);
  }
});

test('fechar e abrir o app continua de onde parou, sem subir nada de novo', async () => {
  const { pc, cel, passar } = await dupla();
  pc.estado = c.limparEstado(copia(pc.estado));
  pc.ligarApp(copia(pc.salvo));
  assert.equal(pc.x.pendentes(), 0);
  passar(); pc.achar('Shrek').obs = 'editado com o app fechado para a nuvem';
  assert.equal(pc.x.pendentes(), 1);
  await assentar(pc, cel);
  assert.match(cel.achar('Shrek').obs, /editado/);
  const antes = pc.pedidos;
  await pc.sinc();
  assert.equal(pc.pedidos - antes, 1); // parado, é uma leitura só
});

test('registro estranho na nuvem é ignorado e não é apagado de lá', async () => {
  const { pc, cel, nuvem } = await dupla();
  const { cofre } = pc.x.s;
  nuvem.chamar(pc.id, 'vg_gravar', { p_espaco: cofre, p_registros: [
    { chave: 'item:juntos:ruim', dados: { titulo: '' }, mudou: new Date(0).toISOString(), base: 0 },
    { chave: 'def:__proto__', dados: { nome: 'x' }, mudou: new Date(0).toISOString(), base: 0 },
    { chave: 'novidade:1', dados: { a: 1 }, mudou: new Date(0).toISOString(), base: 0 },
    { chave: 'item:juntos:mal', dados: { titulo: '<img src=x onerror=1>', nota: 'x', duracao: -1, saga: { a: 1 } }, mudou: new Date(0).toISOString(), base: 0 }] });
  await assentar(cel, pc);
  assert.equal(cel.r().itens.find((i) => i.id === 'mal').nota, 0);
  assert.equal(cel.r().itens.some((i) => i.id === 'ruim'), false);
  const regs = nuvem.espacos.get(cofre).regs;
  for (const k of ['item:juntos:ruim', 'novidade:1', 'def:__proto__']) assert.equal(regs.get(k).apagado, false, k);
  assert.equal(cel.x.pendentes(), 0);
});

test('app ocupado: a mudança espera, sem perder a vez', async () => {
  const { pc, cel, passar } = await dupla();
  let livre = false;
  cel.x = sinc.criar({ lerEstado: () => cel.estado, dados: cel.x.s, podeAplicar: () => livre, pedir: cel.x.pedir });
  passar(); pc.por('Novo'); await pc.sinc();
  await assert.rejects(cel.sinc(), /ocupado/);
  livre = true; await cel.sinc();
  assert.ok(cel.achar('Novo'));
});

async function comLara() {
  const m = await dupla();
  const lara = m.aparelho('Lara');
  lara.por('Coisa da Lara');
  await lara.x.pedir('vg_iniciar', { p_nome: 'Lara' }).then((r) => { lara.x.s.cofre = r.cofre; });
  const { pc, cel } = m;
  const d = c.adicionarRoleta(pc.estado, { nome: 'Nós dois', tipo: 'filmes' });
  pc.por('Amélie', { nota: 4, comentario: 'lindo' }, d.id); pc.por('Up', {}, d.id);
  await assentar(pc, cel);
  const elo = await pc.x.pedir('vg_roleta_criar', { p_nome: 'Patrick' });
  pc.x.ligar(d.id, elo);
  await assentar(pc, cel);
  const { codigo } = await pc.x.pedir('vg_codigo', { p_papel: 'membro', p_roleta: elo.espaco });
  const r = await lara.x.pedir('vg_usar', { p_codigo: codigo, p_nome: 'Lara' });
  const dl = c.adicionarRoleta(lara.estado, { nome: 'Carregando', tipo: 'filmes' });
  lara.x.ligar(dl.id, r);
  await assentar(lara, pc, cel);
  return { ...m, lara, d, dl, elo };
}

test('roleta compartilhada: mesma lista, quem adicionou, notas separadas e média', async () => {
  const { pc, cel, lara, d, dl, elo, passar, nuvem } = await comLara();
  assert.equal(lara.estado.definicoes.find((x) => x.id === dl.id).nome, 'Nós dois');
  assert.deepEqual(lara.titulos(dl.id), ['Amélie', 'Up']);
  assert.deepEqual(cel.titulos(d.id), ['Amélie', 'Up'], 'o outro aparelho do dono continua com a roleta');
  assert.equal(lara.achar('Amélie', dl.id).quem, 'Patrick');
  passar();
  lara.por('Ghost', {}, dl.id);
  Object.assign(lara.achar('Amélie', dl.id), { notas: { ...lara.achar('Amélie', dl.id).notas, Lara: 5 }, nota: 5, comentario: 'da Lara' });
  await assentar(lara, pc, cel);
  assert.equal(pc.achar('Ghost', d.id).quem, 'Lara');
  for (const [a, id] of [[pc, d.id], [cel, d.id], [lara, dl.id]]) {
    const i = a.achar('Amélie', id);
    assert.deepEqual([i.notas, i.nota], [{ Patrick: 4, Lara: 5 }, 5], a.nome);
  }
  assert.equal(pc.achar('Amélie', d.id).comentario, 'lindo');
  assert.equal(lara.achar('Amélie', dl.id).comentario, 'da Lara');
  // Cada um só alcança o que é seu.
  assert.throws(() => nuvem.chamar(lara.id, 'vg_ler', { p_espaco: pc.x.s.cofre }), /sem_acesso/);
  assert.ok(![...nuvem.espacos.get(elo.espaco).regs.values()].some((r) => JSON.stringify(r).includes('Coisa da Lara')));
  assert.equal(pc.x.pendentes() + cel.x.pendentes() + lara.x.pendentes(), 0);
});

test('sair, ser retirado e a visita de uma noite', async () => {
  const { pc, lara, d, dl, elo, passar, nuvem, aparelho } = await comLara();
  const v = aparelho('Visita');
  const { codigo } = await pc.x.pedir('vg_codigo', { p_papel: 'visita', p_roleta: elo.espaco });
  const r = await v.x.pedir('vg_usar', { p_codigo: codigo, p_nome: 'Visita' });
  v.x.s.cofre = 'não usado';
  const dv = c.adicionarRoleta(v.estado, { nome: 'Carregando', tipo: 'filmes' });
  v.x.ligar(dv.id, r);
  await v.sinc();
  assert.deepEqual(v.titulos(dv.id), ['Amélie', 'Up']);
  v.por('Não pode', {}, dv.id);
  await v.sinc(); await pc.sinc();
  assert.equal(pc.achar('Não pode', d.id), undefined);
  assert.equal(await v.x.gravarVivo(elo.espaco, 'voto:' + r.pessoa, { s: 1 }), true);
  await assert.rejects(v.x.gravarVivo(elo.espaco, 'aovivo', { s: 1 }), /sem_acesso/);
  passar(13 * 60);
  assert.deepEqual((await v.sinc()).saiu, [{ rid: dv.id, papel: 'visita' }]);
  const pessoa = lara.x.s.elos[dl.id].pessoa;
  await assert.rejects(lara.x.pedir('vg_sair', { p_roleta: elo.espaco, p_pessoa: pc.x.s.elos[d.id].pessoa }), /sem_acesso/);
  await pc.x.pedir('vg_sair', { p_roleta: elo.espaco, p_pessoa: pessoa });
  assert.equal((await lara.sinc()).saiu.length, 1);
  assert.deepEqual(lara.titulos(dl.id), ['Amélie', 'Up'], 'a cópia de quem saiu continua com ela');
  assert.ok(nuvem.espacos.has(elo.espaco));
});

test('parar de compartilhar devolve a roleta aos aparelhos do dono', async () => {
  const { pc, cel, d, elo, nuvem } = await comLara();
  await pc.x.pedir('vg_roleta_apagar', { p_roleta: elo.espaco });
  pc.x.desligar(d.id);
  await assentar(pc, cel);
  assert.equal(nuvem.espacos.has(elo.espaco), false);
  assert.deepEqual(cel.titulos(d.id), ['Amélie', 'Up']);
  assert.deepEqual(cel.x.s.elos, {});
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
});

test('apagar tudo da nuvem não toca no aparelho', async () => {
  const { pc, nuvem } = await dupla();
  await pc.x.pedir('vg_apagar_tudo', {});
  assert.equal(nuvem.espacos.size, 0);
  assert.deepEqual(pc.titulos(), ['Alien', 'Duna: Parte 1', 'Shrek']);
});

test('muitas edições ao acaso em três aparelhos sempre terminam iguais', async () => {
  let semente = 7;
  const rnd = (n) => { semente = (semente * 48271) % 2147483647; return semente % n; };
  const { pc, cel, passar, aparelho } = await dupla();
  const tab = aparelho('Tablet');
  await parear(pc, tab, 'unir');
  const as = [pc, cel, tab];
  const criados = new Set(pc.titulos());
  const apagados = new Set();
  for (let n = 0; n < 250; n++) {
    passar();
    const a = as[rnd(3)];
    const l = a.r().itens;
    const op = rnd(10);
    if (op < 4) { a.por('T' + n); criados.add('T' + n); } else if (op < 7 && l.length) l[rnd(l.length)].obs = 'o' + n; else if (op === 7 && l.length) apagados.add(l.splice(rnd(l.length), 1)[0].titulo); else if (op === 8) l.reverse(); else await a.sinc();
    a.x.pendentes();
  }
  await assentar(...as);
  assert.deepEqual(essencia(cel.estado), essencia(pc.estado));
  assert.deepEqual(essencia(tab.estado), essencia(pc.estado));
  const ficou = new Set(pc.titulos());
  for (const t of criados) assert.ok(ficou.has(t) || apagados.has(t), t + ' sumiu sem ninguém apagar');
  assert.equal(as.reduce((s, a) => s + a.x.pendentes(), 0), 0);
});

test('chave secreta é recusada e a configuração vazia desliga tudo', () => {
  const p = sinc.problemaDaConfig;
  assert.equal(p({ url: '', chave: '' }), 'vazia');
  assert.equal(p({ url: 'https://x.supabase.co', chave: 'sb_publishable_abc' }), null);
  const jwt = (role) => 'a.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.c';
  assert.equal(p({ url: 'https://x.supabase.co', chave: jwt('anon') }), null);
  assert.match(p({ url: 'https://x.supabase.co', chave: 'sb_secret_abc' }), /SECRETA/);
  assert.match(p({ url: 'https://x.supabase.co', chave: jwt('service_role') }), /SECRETA/);
  assert.match(p({ url: 'http://x.com', chave: 'a' }), /https/);
});

test('sessão: entra anônimo, renova uma vez só e avisa quando a sessão se perde', async () => {
  const chamadas = [];
  let nega = false;
  const resp = (s, o) => ({ ok: s < 400, status: s, text: async () => JSON.stringify(o) });
  const s = {};
  const pedir = sinc.transporte({ url: 'https://x.supabase.co/', chave: 'pub' }, s, () => {}, async (u, o) => {
    chamadas.push(u);
    if (nega) return resp(400, { message: 'Invalid Refresh Token' });
    if (u.includes('/auth/')) return resp(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'eu' } });
    assert.equal(o.headers.Authorization, 'Bearer a');
    return resp(200, { ok: 1 });
  });
  await Promise.all([pedir('vg_x', {}), pedir('vg_y', {})]);
  assert.equal(chamadas.filter((u) => u.includes('signup')).length, 1);
  s.expira = 0;
  await Promise.all([pedir('vg_x', {}), pedir('vg_y', {})]);
  assert.equal(chamadas.filter((u) => u.includes('refresh_token')).length, 1);
  s.expira = 0; nega = true;
  await assert.rejects(pedir('vg_x', {}), /sessao_perdida/);
  assert.equal(s.renovar, 'r');
});
