/* Imitação em memória de nuvem/supabase.sql, para testar a sincronização sem conta e sem internet.
   Também atende por HTTP: node testes/nuvem-falsa.js 8795 */
'use strict';
const { randomUUID } = require('node:crypto');

function criarNuvem({ agora = () => Date.now() } = {}) {
  const espacos = new Map(); // id -> { tipo, contador, regs: Map }
  const aparelhos = new Map(); // usuario -> { cofre, nome, visto }
  let acessos = [];
  const codigos = new Map();
  const erro = (m) => { throw new Error(m); };
  const limpo = (n) => String(n || '').trim().slice(0, 30) || 'Alguém';
  const iso = (t = agora()) => new Date(t).toISOString();
  const novo = (tipo) => { const id = randomUUID(); espacos.set(id, { tipo, contador: 0, regs: new Map() }); return id; };
  const cofreDe = (u) => (aparelhos.get(u) || {}).cofre || null;
  const vale = (a) => !a.expira || a.expira > agora();
  const acesso = (u, r) => acessos.find((a) => a.roleta === r && a.cofre === cofreDe(u) && vale(a));
  const papel = (u, e) => (cofreDe(u) === e ? 'dono' : (acesso(u, e) || {}).papel || null);
  const apagarEspaco = (id) => {
    espacos.delete(id);
    acessos = acessos.filter((a) => a.roleta !== id && a.cofre !== id);
    for (const [u, a] of aparelhos) if (a.cofre === id) aparelhos.delete(u);
  };
  const herdar = (r) => {
    const l = acessos.filter((a) => a.roleta === r);
    if (l.some((a) => a.papel === 'dono')) return;
    const m = l.find((a) => a.papel === 'membro');
    if (m) m.papel = 'dono'; else apagarEspaco(r);
  };
  const varrer = (c) => {
    if ([...aparelhos.values()].some((a) => a.cofre === c)) return;
    const rs = acessos.filter((a) => a.cofre === c).map((a) => a.roleta);
    apagarEspaco(c);
    rs.forEach(herdar);
  };
  const f = {
    vg_iniciar(u, { p_nome }) {
      if (!aparelhos.has(u)) aparelhos.set(u, { cofre: novo('cofre') });
      Object.assign(aparelhos.get(u), { nome: limpo(p_nome), visto: agora() });
      return { cofre: cofreDe(u), agora: iso() };
    },
    vg_codigo(u, { p_papel, p_roleta }) {
      let espaco = null;
      if (p_papel === 'aparelho') espaco = cofreDe(u);
      else if (['dono', 'membro'].includes(papel(u, p_roleta))) espaco = p_roleta;
      if (!espaco) erro('sem_acesso');
      const t = () => randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
      const codigo = p_papel === 'aparelho' ? t().slice(0, 10) : t() + t();
      const [min, usos] = { aparelho: [10, 1], membro: [10080, 5], visita: [720, 10] }[p_papel];
      codigos.set(codigo, { espaco, papel: p_papel, usos, expira: agora() + min * 60000 });
      return { codigo, expira: iso(agora() + min * 60000) };
    },
    vg_usar(u, { p_codigo, p_nome }) {
      const c = codigos.get(String(p_codigo || '').trim().toUpperCase());
      if (!c || c.usos < 1 || c.expira <= agora()) erro('codigo_invalido');
      f.vg_iniciar(u, { p_nome });
      c.usos--;
      const meu = cofreDe(u);
      if (c.papel === 'aparelho') {
        if (c.espaco !== meu) {
          aparelhos.get(u).cofre = c.espaco;
          if (![...aparelhos.values()].some((a) => a.cofre === meu)) for (const a of acessos) if (a.cofre === meu && !acessos.some((b) => b.roleta === a.roleta && b.cofre === c.espaco)) a.cofre = c.espaco;
          varrer(meu);
        }
        return { tipo: 'cofre', espaco: c.espaco, agora: iso() };
      }
      let a = acessos.find((x) => x.roleta === c.espaco && x.cofre === meu);
      if (!a) acessos.push(a = { roleta: c.espaco, cofre: meu, pessoa: randomUUID(), nome: limpo(p_nome), papel: 'visita' });
      if (a.papel === 'visita') { a.papel = c.papel; a.expira = c.papel === 'visita' ? agora() + 43200000 : null; }
      return { tipo: 'roleta', espaco: c.espaco, pessoa: a.pessoa, nome: a.nome, papel: a.papel, expira: a.expira ? iso(a.expira) : null, agora: iso() };
    },
    vg_aparelhos: (u) => [...aparelhos].filter(([, a]) => a.cofre === cofreDe(u)).map(([id, a]) => ({ id, nome: a.nome, visto: iso(a.visto), eu: id === u })),
    vg_desligar(u, { p_aparelho }) {
      const c = cofreDe(u);
      if (!c || cofreDe(p_aparelho) !== c) erro('sem_acesso');
      aparelhos.delete(p_aparelho);
      varrer(c);
      return null;
    },
    vg_roleta_criar(u, { p_nome }) {
      if (!cofreDe(u)) erro('sem_acesso');
      const a = { roleta: novo('roleta'), cofre: cofreDe(u), pessoa: randomUUID(), nome: limpo(p_nome), papel: 'dono' };
      acessos.push(a);
      return { espaco: a.roleta, pessoa: a.pessoa, nome: a.nome, papel: 'dono' };
    },
    vg_pessoas(u, { p_roleta }) {
      if (!papel(u, p_roleta)) erro('sem_acesso');
      return acessos.filter((a) => a.roleta === p_roleta && vale(a)).map((a) => ({ id: a.pessoa, nome: a.nome, papel: a.papel, eu: a.cofre === cofreDe(u) }));
    },
    vg_sair(u, { p_roleta, p_pessoa }) {
      if (p_pessoa && papel(u, p_roleta) !== 'dono') erro('sem_acesso');
      acessos = acessos.filter((a) => !(a.roleta === p_roleta && (p_pessoa ? a.pessoa === p_pessoa : a.cofre === cofreDe(u))));
      herdar(p_roleta);
      return null;
    },
    vg_roleta_apagar(u, { p_roleta }) {
      if ((espacos.get(p_roleta) || {}).tipo !== 'roleta' || papel(u, p_roleta) !== 'dono') erro('sem_acesso');
      apagarEspaco(p_roleta);
      return null;
    },
    vg_ler(u, { p_espaco, p_desde = 0 }) {
      if (!papel(u, p_espaco)) erro('sem_acesso');
      return { agora: iso(), registros: [...espacos.get(p_espaco).regs.values()].filter((r) => r.versao > p_desde).sort((a, b) => a.versao - b.versao).slice(0, 500) };
    },
    vg_gravar(u, { p_espaco, p_registros }) {
      const p = papel(u, p_espaco);
      if (!p) erro('sem_acesso');
      if (!Array.isArray(p_registros) || p_registros.length > 200) erro('pedido_invalido');
      const e = espacos.get(p_espaco);
      const eu = (acesso(u, p_espaco) || {}).pessoa;
      for (const r of p_registros) {
        if (!r.chave || r.chave.length > 160 || Buffer.byteLength(JSON.stringify(r.dados) || '') > 100000) erro('pedido_invalido');
        if (eu && /^(nota|voto):/.test(r.chave) && r.chave.split(':').pop() !== eu) erro('sem_acesso');
        if (p === 'visita' && !r.chave.startsWith('voto:')) erro('sem_acesso');
      }
      return { agora: iso(), resultado: p_registros.map((r) => {
        const a = e.regs.get(r.chave);
        if ((a ? a.versao : 0) !== (r.base || 0)) return { chave: r.chave, ok: false, atual: a || null };
        const n = { chave: r.chave, dados: r.apagado ? null : JSON.parse(JSON.stringify(r.dados)), mudou: iso(Math.min(Date.parse(r.mudou), agora())), apagado: !!r.apagado, versao: ++e.contador };
        e.regs.set(r.chave, n);
        return { chave: r.chave, ok: true, versao: n.versao };
      }) };
    },
    vg_apagar_tudo(u) {
      const c = cofreDe(u);
      if (!c) erro('sem_acesso');
      acessos.filter((a) => a.cofre === c && a.papel === 'dono').forEach((a) => apagarEspaco(a.roleta));
      apagarEspaco(c);
      return null;
    }
  };
  return { chamar: (usuario, nome, args = {}) => { if (!Object.hasOwn(f, nome)) erro('nao_existe'); return JSON.parse(JSON.stringify(f[nome](usuario, args))); }, espacos, aparelhos };
}
module.exports = { criarNuvem };

if (require.main === module) {
  const n = criarNuvem();
  const cab = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' };
  require('node:http').createServer((q, r) => {
    let corpo = '';
    q.on('data', (d) => { corpo += d; }).on('end', () => {
      const fim = (s, o) => { r.writeHead(s, cab); r.end(o === undefined ? '' : JSON.stringify(o)); };
      if (q.method === 'OPTIONS') return fim(204);
      const sessao = (id) => ({ access_token: 'a.' + id, refresh_token: 'r.' + id, expires_in: 3600, user: { id } });
      if (q.url.startsWith('/auth/v1/signup')) return fim(200, sessao(randomUUID()));
      if (q.url.startsWith('/auth/v1/token')) return fim(200, sessao(JSON.parse(corpo).refresh_token.slice(2)));
      const m = /^\/rest\/v1\/rpc\/(\w+)$/.exec(q.url);
      const u = (q.headers.authorization || '').replace('Bearer a.', '');
      if (!m || !u) return fim(401, { message: 'sem_acesso' });
      try { fim(200, n.chamar(u, m[1], corpo ? JSON.parse(corpo) : {})); } catch (e) { fim(400, { message: e.message }); }
    });
  }).listen(Number(process.argv[2]) || 8795, '127.0.0.1', () => console.log('nuvem falsa no ar'));
}
