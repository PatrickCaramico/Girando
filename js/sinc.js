/* Vem Girar! — sincronização opcional. Aqui fica só a regra, sem tela: quebrar os dados em registros,
   perceber o que mudou, juntar com o que veio da nuvem sem perder nada e conversar com o servidor.

   Cada item, sorteio, roleta e grupo de ajustes é um registro com data de mudança e marca de exclusão.
   `base` guarda a versão e a impressão digital do que este aparelho e a nuvem tinham em comum; o que difere dela é mudança
   daqui (`pend`). Se os dois lados mudaram o mesmo registro, vale o mais recente e o outro vai para `conflitos`.
   Edição sempre vence exclusão. */
(function () {
  'use strict';
  const GA = (globalThis.GA = globalThis.GA || {});
  const { core } = GA;
  const CHAVE = 'giraai:sinc'; // fora do estado e do backup: aqui ficam as credenciais deste aparelho
  const CHAVE_COPIA = 'giraai:sinc:copia';
  const SO_DAQUI = ['tema', 'densidade', 'som', 'volume']; // cada aparelho tem os seus
  const NAO_VAI = '!'; // registro da nuvem que este aparelho não soube usar: não mexe nele
  const APAGADO = 'x';

  /* ----- Impressão digital, igual para o mesmo conteúdo em qualquer ordem de campos ----- */
  const canonico = (v) => {
    if (Array.isArray(v)) return '[' + v.map(canonico).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonico(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  };
  function digital(v) {
    const s = canonico(v);
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  /* ----- Estado em registros ----- */
  const sem = (o, ...ks) => { const n = { ...o }; ks.forEach((k) => delete n[k]); return n; };
  function achatarRoleta(m, r, p) {
    m.set(p.rol, { config: r.config });
    m.set(p.fila, r.itens.map((i) => i.id));
    for (const h of r.historico) m.set(p.hist + h.id, h);
  }
  function achatarCofre(estado, elos) {
    const m = new Map();
    m.set('config', sem(estado.config, ...SO_DAQUI));
    m.set('plataformas', estado.plataformas);
    for (const k of ['ideias', 'presets', 'presetsMesa', 'noite']) if (estado[k]) m.set(k, k.startsWith('presets') ? { l: estado[k] } : estado[k]);
    for (const x of estado.entrada || []) m.set('entrada:' + x.id, x);
    m.set('ordem', estado.definicoes.map((d) => d.id));
    for (const d of estado.definicoes) {
      const elo = elos[d.id];
      if (elo && elo.papel === 'visita') continue; // passagem de uma noite: não vai para os outros aparelhos
      m.set('def:' + d.id, d);
      if (elo) { m.set('elo:' + d.id, { espaco: elo.espaco }); continue; }
      const r = estado.roletas[d.id];
      achatarRoleta(m, r, { rol: 'rol:' + d.id, fila: 'fila:' + d.id, hist: `hist:${d.id}:` });
      for (const i of r.itens) m.set(`item:${d.id}:${i.id}`, i);
    }
    return m;
  }
  /** Na roleta compartilhada a nota e o comentário são registros de cada pessoa. */
  function achatarCompartilhada(estado, rid, elo) {
    const m = new Map();
    const r = estado.roletas[rid];
    if (!r) return m;
    m.set('def', sem(estado.definicoes.find((d) => d.id === rid), 'id'));
    achatarRoleta(m, r, { rol: 'rol', fila: 'fila', hist: 'hist:' });
    for (const i of r.itens) {
      m.set('item:' + i.id, sem(i, 'nota', 'notas', 'comentario'));
      const n = i.notas && Object.keys(i.notas).length ? i.notas[elo.nome] || 0 : i.nota;
      if (n || i.comentario) m.set(`nota:${i.id}:${elo.pessoa}`, { n, c: i.comentario || '', nome: elo.nome });
    }
    return m;
  }

  /* ----- Registro de volta para o estado, sempre passando pela mesma limpeza de um backup ----- */
  const limparRol = (o) => core.limparEstado({ roletas: { juntos: o } }).roletas.juntos;
  const trocar = (alvo, novo) => { for (const k of Object.keys(alvo)) if (!(k in novo)) delete alvo[k]; Object.assign(alvo, novo); }; // mantém o objeto que a tela e o "Desfazer" conhecem
  function aplicarItem(r, id, dados, compartilhada) {
    const pos = r.itens.findIndex((i) => i.id === id);
    if (!dados) { if (pos >= 0) r.itens.splice(pos, 1); return; }
    const novo = core.criarItem({ ...dados, id });
    if (!novo || novo.id !== id) return;
    const velho = r.itens[pos];
    if (!velho) return void r.itens.unshift(novo);
    if (compartilhada) { novo.nota = velho.nota; novo.comentario = velho.comentario; if (velho.notas) novo.notas = velho.notas; }
    trocar(velho, novo);
  }
  /** Um aparelho com versão antiga marca "jogado" do jeito antigo; aqui isso vira partida. */
  function acertarTabuleiro(estado, rid) {
    const def = estado.definicoes.find((d) => d.id === rid);
    if (def && def.subtipo === 'tabuleiro' && estado.roletas[rid]) estado.roletas[rid].itens.forEach(core.acertarMesa);
  }
  function aplicarHist(r, id, dados) {
    const pos = r.historico.findIndex((h) => h.id === id);
    if (!dados) { if (pos >= 0) r.historico.splice(pos, 1); return; }
    const [novo] = limparRol({ historico: [{ ...dados, id }] }).historico;
    if (!novo || novo.id !== id) return;
    if (pos >= 0) trocar(r.historico[pos], novo);
    else { r.historico.push(novo); r.historico.sort((a, b) => b.em.localeCompare(a.em)); }
  }
  function ordenar(lista, ordem) {
    if (!Array.isArray(ordem)) return;
    const pos = new Map(ordem.map((id, n) => [id, n]));
    const antes = new Map(lista.map((x, n) => [x.id, n]));
    lista.sort((a, b) => (pos.get(a.id) ?? -1) - (pos.get(b.id) ?? -1) || antes.get(a.id) - antes.get(b.id));
  }
  function aplicarDef(estado, rid, dados) {
    const atual = estado.definicoes.find((d) => d.id === rid);
    if (!dados) {
      if (!atual || core.ehOriginal(rid)) return;
      estado.definicoes.splice(estado.definicoes.indexOf(atual), 1);
      delete estado.roletas[rid];
      if (estado.aba === rid) estado.aba = 'juntos';
      return;
    }
    const nova = core.criarDefinicao({ ...dados, id: rid });
    if (nova.id !== rid) return;
    if (atual) return trocar(atual, nova);
    estado.definicoes.push(nova);
    estado.roletas[rid] = estado.roletas[rid] || limparRol({});
  }
  const VAZIO = { config: {}, itens: [], historico: [] };
  /** Ordem em que os registros entram: primeiro as roletas, depois o que mora nelas, por último as filas. */
  const FASE = { elo: 0, def: 1, rol: 2, item: 3, nota: 4, fila: 6, ordem: 6 };
  const fase = (chave) => FASE[chave.split(':')[0]] ?? 5;

  function aplicarNoCofre(estado, chave, dados) {
    const [tipo, rid, id] = chave.split(':');
    const r = estado.roletas[rid];
    switch (tipo) {
      case 'config': case 'plataformas': case 'ideias': case 'presets': case 'presetsMesa': case 'noite': {
        if (!dados && (tipo === 'config' || tipo === 'plataformas')) return;
        if (!dados) { delete estado[tipo]; return; }
        const daqui = Object.fromEntries(SO_DAQUI.map((k) => [k, estado.config[k]]));
        const limpo = core.limparEstado({ [tipo]: tipo.startsWith('presets') ? dados.l : tipo === 'config' ? { ...dados, ...daqui } : dados });
        if (tipo.startsWith('presets') || tipo === 'noite') { if (limpo[tipo]) estado[tipo] = limpo[tipo]; } else if (estado[tipo]) trocar(estado[tipo], limpo[tipo]); else estado[tipo] = limpo[tipo];
        return;
      }
      case 'entrada': {
        const resto = (estado.entrada || []).filter((x) => x.id !== rid);
        const [novo] = dados ? core.limparEstado({ entrada: [{ ...dados, id: rid }] }).entrada : [];
        estado.entrada = novo && novo.id === rid ? [...resto, novo].sort((a, b) => b.em.localeCompare(a.em)) : resto;
        return;
      }
      case 'ordem': return ordenar(estado.definicoes, dados);
      case 'def': return aplicarDef(estado, rid, dados);
      case 'rol': if (r && dados) trocar(r.config, limparRol({ ...VAZIO, config: dados.config }).config); return;
      case 'fila': if (r && dados) ordenar(r.itens, dados); return;
      case 'item': if (r) { aplicarItem(r, id, dados); acertarTabuleiro(estado, rid); } return;
      case 'hist': if (r) aplicarHist(r, id, dados); return;
      default:
    }
  }
  function aplicarNaCompartilhada(estado, rid, elo, chave, dados) {
    const [tipo, id, pessoa] = chave.split(':');
    const r = estado.roletas[rid];
    if (!r) return;
    switch (tipo) {
      case 'def': if (dados) aplicarDef(estado, rid, dados); return;
      case 'rol': if (dados) trocar(r.config, limparRol({ ...VAZIO, config: dados.config }).config); return;
      case 'fila': if (dados) ordenar(r.itens, dados); return;
      case 'item': aplicarItem(r, id, dados, true); return acertarTabuleiro(estado, rid);
      case 'hist': return aplicarHist(r, id, dados);
      case 'nota': {
        const i = r.itens.find((x) => x.id === id);
        elo.nomes = elo.nomes || {};
        const eu = pessoa === elo.pessoa;
        let nome = eu ? elo.nome : core.texto(dados && dados.nome, 30) || elo.nomes[pessoa] || 'Alguém';
        if (!eu && nome === elo.nome) nome = `${nome} 2`; // duas pessoas com o mesmo nome
        if (!eu) elo.nomes[pessoa] = nome;
        if (!i) return;
        const notas = { ...(i.notas || (i.nota ? { [elo.nome]: i.nota } : {})) };
        const n = dados && Number.isInteger(dados.n) && dados.n >= 1 && dados.n <= 5 ? dados.n : 0;
        if (n) notas[nome] = n; else delete notas[nome];
        if (eu) i.comentario = core.texto(dados && dados.c, 300);
        const l = Object.values(notas);
        i.nota = l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0;
        if (l.length) i.notas = notas; else delete i.notas;
        return;
      }
      default:
    }
  }

  /** Listas e conjuntos se juntam em vez de um lado apagar o outro. */
  function fundir(chave, daqui, deLa, venceDaqui) {
    const tipo = chave.split(':')[0];
    if (tipo === 'fila' || tipo === 'ordem') {
      const [a, b] = venceDaqui ? [daqui, deLa] : [deLa, daqui];
      return Array.isArray(a) && Array.isArray(b) ? [...b.filter((x) => !a.includes(x)), ...a] : null;
    }
    if (tipo === 'item' && (daqui.partidas || deLa.partidas)) { // partidas registradas em dois aparelhos: valem as duas
      return { ...(venceDaqui ? daqui : deLa), partidas: core.limparPartidas([...(daqui.partidas || []), ...(deLa.partidas || [])]) };
    }
    if (tipo === 'ideias') return { recusados: { ...deLa.recusados, ...daqui.recusados }, depois: { ...deLa.depois, ...daqui.depois } };
    if (tipo === 'noite' && daqui.dia === deLa.dia) {
      const usadas = { ...deLa.usadas };
      for (const [k, n] of Object.entries(daqui.usadas || {})) usadas[k] = Math.max(n, usadas[k] || 0);
      return { dia: daqui.dia, usadas };
    }
    return null;
  }

  const novoEspaco = (tipo, rid) => ({ tipo, ...(rid ? { rid } : {}), desde: 0, base: {}, pend: {} });

  /**
   * `lerEstado()` devolve o estado vivo do app; `podeAplicar()` diz se dá para mexer nele agora; `mudou()` avisa que mudou por causa da nuvem.
   * `pedir(funcao, argumentos)` fala com o servidor. `dados` é o conteúdo salvo de giraai:sinc.
   */
  function criar({ lerEstado, podeAplicar = () => true, mudou = () => {}, pedir, dados, guardar = () => {}, guardarCopia = () => {}, relogio = () => Date.now() }) {
    const s = dados || {};
    s.v = 1;
    s.espacos = s.espacos || {};
    s.elos = s.elos || {};
    s.conflitos = s.conflitos || [];
    const vivo = {}; // sessão ao vivo e votos, só na memória: { espaco: { chave: { dados, versao } } }
    const agora = () => relogio() + (s.desvio || 0);
    const acertar = (iso) => { if (iso) s.desvio = Date.parse(iso) - relogio(); }; // relógio errado do aparelho não decide conflito

    const achatar = (e) => (e.tipo === 'cofre' ? achatarCofre(lerEstado(), s.elos) : achatarCompartilhada(lerEstado(), e.rid, s.elos[e.rid]));
    const minha = (e, chave) => !(/^(nota|voto|aovivo)/.test(chave) && e.tipo === 'roleta') || (chave.startsWith('nota:') && chave.endsWith(':' + s.elos[e.rid].pessoa));

    /** Compara o estado com a base e anota o que mudou aqui, com a hora em que isso foi notado. */
    function notar(e) {
      if (e.tipo === 'roleta') {
        const elo = s.elos[e.rid];
        if (!elo || elo.papel === 'visita') { e.pend = {}; return new Map(); }
        const r = lerEstado().roletas[e.rid];
        if (r) for (const i of r.itens) if (!i.quem && !e.base['item:' + i.id]) i.quem = elo.nome;
      }
      const m = achatar(e);
      const t = agora();
      for (const [k, d] of m) {
        const h = digital(d);
        if (e.base[k] && e.base[k][1] === h) delete e.pend[k];
        else if (!e.pend[k] || e.pend[k][1] !== h) e.pend[k] = [t, h];
      }
      for (const k of Object.keys(e.base)) {
        if (m.has(k) || !minha(e, k)) continue;
        if (e.base[k][1] === APAGADO || e.base[k][1] === NAO_VAI) delete e.pend[k];
        else if (!e.pend[k] || e.pend[k][1] !== APAGADO) e.pend[k] = [t, APAGADO];
      }
      for (const k of Object.keys(e.pend)) if (!m.has(k) && !e.base[k]) delete e.pend[k]; // criado e apagado antes de subir
      return m;
    }

    function anotarConflito(e, chave, perdeu, venceu) {
      const i = (venceu && venceu.titulo) || (perdeu && perdeu.titulo);
      s.conflitos.unshift({ id: core.novoId(), espaco: e.tipo === 'cofre' ? 'cofre' : e.rid, chave, nome: i || (perdeu && perdeu.nome) || '', em: new Date(agora()).toISOString(), perdeu: JSON.parse(JSON.stringify(perdeu)) }); // cópia: o objeto vivo segue mudando
      s.conflitos.length = Math.min(s.conflitos.length, 60);
    }

    /** Traz registros da nuvem para o estado. Devolve true se algo mudou aqui. */
    function receber(id, registros) {
      const e = s.espacos[id];
      if (!e || !registros.length) return false;
      if (e.tipo === 'roleta') { // sessão ao vivo e votos não mexem nas listas: entram mesmo com o app ocupado
        for (const r of registros) if (/^(aovivo|voto)/.test(r.chave)) (vivo[id] = vivo[id] || {})[r.chave] = { dados: r.apagado ? null : r.dados, versao: r.versao, mudou: Date.parse(r.mudou) };
        const resto = registros.filter((r) => !/^(aovivo|voto)/.test(r.chave));
        if (!resto.length) { e.desde = registros.reduce((m, r) => Math.max(m, r.versao), e.desde); return false; }
      }
      if (!podeAplicar()) throw new Error('ocupado');
      const estado = lerEstado();
      const local = notar(e);
      const aplicar = [];
      const fundidos = new Set(); // juntados aqui: diferem da nuvem de propósito e ainda precisam subir
      const primeira = !e.desde && !e.pronto;
      const { MARCA_JUNTOS } = core;
      const daJuntos = e.tipo === 'cofre' ? 'rol:juntos' : e.rid === 'juntos' ? 'rol' : '';
      const semMarca = (d) => sem((d && d.config) || {}, MARCA_JUNTOS);
      for (const r of registros.slice().sort((a, b) => a.versao - b.versao)) {
        const k = r.chave;
        if (e.tipo === 'roleta' && /^(aovivo|voto)/.test(k)) continue;
        if (e.base[k] && e.base[k][0] >= r.versao) continue;
        const h = r.apagado ? APAGADO : digital(r.dados);
        const p = minha(e, k) ? e.pend[k] : null;
        const tenho = local.has(k);
        // Só a marca da correção difere: não é conflito. Com a marca aqui, ela sobe; com a marca lá, ela entra.
        if (k === daJuntos && p && tenho && !r.apagado && p[1] !== h && digital(semMarca(local.get(k))) === digital(semMarca(r.dados))) {
          e.base[k] = [r.versao, h];
          if (!local.get(k).config[MARCA_JUNTOS]) { delete e.pend[k]; aplicar.push([k, r.dados]); }
          continue;
        }
        // O Destruição Final 2 que este aparelho criou sozinho e ninguém tocou: vale o que já está na nuvem, inclusive se o apagaram lá.
        if (tenho && !e.base[k] && GA.ideias && k.startsWith('item:') && k.endsWith(':' + GA.ideias.ID_DOIS) && GA.ideias.doisIntocado(local.get(k))) {
          e.base[k] = [r.versao, h];
          delete e.pend[k];
          aplicar.push([k, r.apagado ? null : r.dados]);
          continue;
        }
        if (!p || p[1] === h) { // só a nuvem mudou, ou os dois mudaram igual
          e.base[k] = [r.versao, h];
          delete e.pend[k];
          if (!p) aplicar.push([k, r.apagado ? null : r.dados]);
          continue;
        }
        if (r.apagado || !tenho) {
          if (!r.apagado) { e.base[k] = [r.versao, h]; delete e.pend[k]; aplicar.push([k, r.dados]); } // apagado aqui, editado lá: volta
          else {
            e.base[k] = [r.versao, h]; // apagado lá, editado aqui: sobe de novo
            // A roleta onde este registro mora também precisa voltar.
          }
          continue;
        }
        // Na primeira vez num espaço, sem saber quando este aparelho mudou, a nuvem vale mais do que uma hora inventada.
        const quando = primeira && !e.base[k] ? (e.marcas && e.marcas[k]) || 0 : p[0];
        const venceDaqui = quando > Date.parse(r.mudou);
        const junto = fundir(k, local.get(k), r.dados, venceDaqui);
        e.base[k] = [r.versao, h];
        if (junto) {
          if (k.startsWith('item:') && digital(sem(local.get(k), 'partidas')) !== digital(sem(r.dados, 'partidas'))) anotarConflito(e, k, venceDaqui ? r.dados : local.get(k), junto);
          aplicar.push([k, junto]);
          fundidos.add(k);
          continue;
        }
        if (venceDaqui) anotarConflito(e, k, r.dados, local.get(k));
        else { anotarConflito(e, k, local.get(k), r.dados); delete e.pend[k]; aplicar.push([k, r.dados]); }
      }
      e.desde = registros.reduce((m, r) => Math.max(m, r.versao), e.desde);

      if (e.tipo === 'cofre') {
        for (const [k, d] of aplicar) {
          if (!k.startsWith('elo:')) continue;
          const rid = k.slice(4);
          if (d && typeof d.espaco === 'string') { if (!s.elos[rid]) ligar(rid, { espaco: d.espaco, pessoa: '', nome: s.nome || 'Eu', papel: 'membro' }, e.pend); } else if (!d) desligar(rid);
        }
        // Excluíram uma roleta em que este aparelho mexeu sem internet: ela volta inteira.
        for (const [k, d] of aplicar.slice()) {
          if (!k.startsWith('def:') || d) continue;
          const rid = k.slice(4);
          const doRid = (x) => { const [t, a] = x.split(':'); return a === rid && ['def', 'rol', 'fila', 'item', 'hist'].includes(t); };
          if (!Object.keys(e.pend).some((x) => /^(item|rol|hist):/.test(x) && doRid(x) && e.pend[x][1] !== APAGADO)) continue;
          for (let n = aplicar.length - 1; n >= 0; n--) if (doRid(aplicar[n][0]) && !aplicar[n][1]) aplicar.splice(n, 1);
        }
        for (let n = aplicar.length - 1; n >= 0; n--) { // conteúdo de roleta compartilhada mora no espaço dela
          const [t, rid] = aplicar[n][0].split(':');
          if (t === 'elo' || (s.elos[rid] && ['rol', 'fila', 'item', 'hist'].includes(t))) aplicar.splice(n, 1);
        }
      }
      // A marca da correção da Juntos nunca se perde para uma configuração que veio de um aparelho sem ela.
      for (const a of aplicar) {
        if (a[0] !== daJuntos || !a[1] || !estado.roletas.juntos.config[MARCA_JUNTOS] || (a[1].config || {})[MARCA_JUNTOS]) continue;
        a[1] = { ...a[1], config: { ...a[1].config, [MARCA_JUNTOS]: true } };
        fundidos.add(a[0]);
      }
      aplicar.sort((a, b) => fase(a[0]) - fase(b[0]));
      for (const [k, d] of aplicar) {
        if (e.tipo === 'cofre') aplicarNoCofre(estado, k, d);
        else aplicarNaCompartilhada(estado, e.rid, s.elos[e.rid], k, d);
      }
      // O que entrou pode ter sido ajustado pela limpeza: a base passa a ser o que ficou de fato aqui, senão o app "corrigiria" a nuvem sem fim.
      const depois = achatar(e);
      for (const [k, d] of aplicar) {
        if (!e.base[k] || !d || fundidos.has(k)) continue;
        e.base[k][1] = depois.has(k) ? digital(depois.get(k)) : minha(e, k) ? NAO_VAI : e.base[k][1];
      }
      notar(e);
      return aplicar.length > 0;
    }

    async function puxar(id) {
      let algo = false;
      const todos = [];
      const e = s.espacos[id];
      let desde = e.desde;
      for (;;) {
        const r = await pedir('vg_ler', { p_espaco: id, p_desde: desde });
        acertar(r.agora);
        todos.push(...r.registros);
        if (r.registros.length) desde = r.registros[r.registros.length - 1].versao;
        if (r.registros.length < 500) break;
      }
      if (s.espacos[id] !== e) return false;
      algo = receber(id, todos) || algo;
      e.pronto = true;
      delete e.marcas;
      return algo;
    }

    async function empurrar(id) {
      const e = s.espacos[id];
      let algo = false;
      for (let volta = 0; volta < 6; volta++) {
        const m = notar(e);
        const chaves = Object.keys(e.pend);
        if (!chaves.length) return algo;
        let recusou = false;
        for (let n = 0; n < chaves.length; n += 100) {
          const lote = chaves.slice(n, n + 100).filter((k) => e.pend[k]).map((k) => ({ chave: k, dados: m.has(k) ? m.get(k) : null, mudou: new Date(e.pend[k][0]).toISOString(), apagado: !m.has(k), base: e.base[k] ? e.base[k][0] : 0, h: m.has(k) ? digital(m.get(k)) : APAGADO }));
          if (!lote.length) continue;
          const r = await pedir('vg_gravar', { p_espaco: id, p_registros: lote.map(({ h, ...x }) => x) });
          if (s.espacos[id] !== e) return algo;
          acertar(r.agora);
          const voltaram = [];
          r.resultado.forEach((x, i) => {
            if (x.ok) { e.base[x.chave] = [x.versao, lote[i].h]; if (e.pend[x.chave] && e.pend[x.chave][1] === lote[i].h) delete e.pend[x.chave]; } else { recusou = true; if (x.atual) voltaram.push(x.atual); else delete e.base[x.chave]; }
          });
          if (voltaram.length) { const d = e.desde; algo = receber(id, voltaram) || algo; e.desde = d; } // o próximo puxar ainda lê os que ficaram no meio
          guardar(s);
        }
        if (!recusou && !Object.keys(e.pend).length) return algo;
      }
      return algo;
    }

    function ligar(rid, elo, marcas) {
      s.elos[rid] = elo;
      const e = novoEspaco('roleta', rid);
      if (marcas) e.marcas = Object.fromEntries(Object.entries(marcas).filter(([k, p]) => k.split(':')[1] === rid && p[1] !== APAGADO).map(([k, p]) => [k.replace(`:${rid}`, ''), p[0]]));
      s.espacos[elo.espaco] = e;
    }
    function desligar(rid) {
      const elo = s.elos[rid];
      if (!elo) return;
      delete s.espacos[elo.espaco];
      delete s.elos[rid];
      delete vivo[elo.espaco];
    }

    /** Um ciclo completo. Devolve { mudou, saiu: [roletas que perderam o acesso] }. */
    async function sincronizar(so) {
      let algo = false;
      const saiu = [];
      const cofre = s.cofre && s.ligado ? [s.cofre] : [];
      if (cofre.length && !s.espacos[s.cofre]) s.espacos[s.cofre] = novoEspaco('cofre');
      const fazer = async (id) => {
        const e = s.espacos[id];
        if (e.tipo === 'roleta') {
          if (!lerEstado().roletas[e.rid]) { // excluída aqui: sai da roleta compartilhada
            const { espaco } = s.elos[e.rid];
            await pedir('vg_sair', { p_roleta: espaco, p_pessoa: null });
            desligar(e.rid);
            return;
          }
          const elo = s.elos[e.rid];
          if (!elo.pessoa) {
            const eu = (await pedir('vg_pessoas', { p_roleta: id })).find((p) => p.eu);
            if (!eu) throw new Error('sem_acesso');
            Object.assign(elo, { pessoa: eu.id, nome: eu.nome, papel: eu.papel });
          }
        }
        algo = await puxar(id) || algo;
        algo = await empurrar(id) || algo;
      };
      const feitos = new Set();
      for (;;) { // o cofre pode trazer uma roleta compartilhada nova no meio do caminho
        const id = [...cofre, ...Object.keys(s.espacos).filter((x) => s.espacos[x].tipo === 'roleta')].find((x) => !feitos.has(x) && (!so || x === so));
        if (!id) break;
        feitos.add(id);
        try { await fazer(id); } catch (erro) {
          const e = s.espacos[id];
          if (erro.message !== 'sem_acesso' || !e || e.tipo !== 'roleta') { guardar(s); if (algo) mudou(); throw erro; }
          saiu.push({ rid: e.rid, papel: s.elos[e.rid].papel });
          desligar(e.rid);
        }
      }
      // O elo de uma roleta desligada some do cofre na próxima volta.
      s.ultima = new Date(relogio()).toISOString();
      guardar(s);
      if (algo) mudou();
      return { mudou: algo, saiu };
    }

    /* ----- Primeira sincronização: mostrar os dois lados e deixar a pessoa escolher ----- */
    async function olharNuvem() {
      const regs = new Map();
      let desde = 0;
      for (;;) {
        const r = await pedir('vg_ler', { p_espaco: s.cofre, p_desde: desde });
        acertar(r.agora);
        for (const x of r.registros) { regs.set(x.chave, x); desde = x.versao; }
        if (r.registros.length < 500) break;
      }
      const vivos = [...regs.values()].filter((r) => !r.apagado);
      const conta = (t) => vivos.filter((r) => r.chave.startsWith(t)).length;
      const e = lerEstado();
      return {
        regs, vazia: !vivos.length,
        nuvem: { roletas: conta('def:'), itens: conta('item:'), sorteios: conta('hist:') },
        aqui: { roletas: e.definicoes.length, itens: Object.values(e.roletas).reduce((t, r) => t + r.itens.length, 0), sorteios: Object.values(e.roletas).reduce((t, r) => t + r.historico.length, 0) }
      };
    }

    /** `modo`: 'unir', 'este' ou 'nuvem'. A cópia de segurança dos dois lados é guardada antes de qualquer mudança. */
    function escolher(modo, { regs }) {
      if (!podeAplicar()) throw new Error('ocupado');
      const estado = lerEstado();
      guardarCopia({ em: new Date(relogio()).toISOString(), estado: JSON.parse(JSON.stringify(estado)), nuvem: [...regs.values()].filter((r) => !r.apagado).map((r) => [r.chave, r.dados]) });
      const e = s.espacos[s.cofre] = novoEspaco('cofre');
      const registros = [...regs.values()];
      if (modo === 'este') {
        // Parte da versão da nuvem, então tudo daqui sobe por cima e o que só existe lá vira exclusão.
        for (const r of registros) { e.base[r.chave] = [r.versao, r.apagado ? APAGADO : 'troca']; e.desde = Math.max(e.desde, r.versao); }
        // As roletas compartilhadas não são deste aparelho para excluir: continuam ligadas.
        for (const r of registros) if (!r.apagado && r.chave.startsWith('elo:')) {
          const rid = r.chave.slice(4);
          if (s.elos[rid]) continue;
          const d = regs.get('def:' + rid);
          if (!d || d.apagado) continue;
          aplicarDef(estado, rid, d.dados);
          ligar(rid, { espaco: r.dados.espaco, pessoa: '', nome: s.nome || 'Eu', papel: 'membro' });
        }
      } else if (modo === 'nuvem') {
        for (const d of estado.definicoes.slice()) if (!s.elos[d.id]) { aplicarDef(estado, d.id, null); const r = estado.roletas[d.id]; if (r) { r.itens.length = 0; r.historico.length = 0; r.eliminacao = r.duelo = null; delete r.config[core.MARCA_JUNTOS]; } }
        for (const k of ['ideias', 'presets', 'noite', 'entrada']) delete estado[k];
        // Sem pendências: o que sobrou aqui (as três originais vazias) não disputa com a nuvem.
        const m = achatar(e);
        for (const r of registros) if (!r.apagado && m.has(r.chave)) e.base[r.chave] = [0, digital(m.get(r.chave))];
        receber(s.cofre, registros);
        if (GA.ideias && !s.elos.juntos) GA.ideias.acertarJuntos(estado); // a nuvem pode ser de antes da correção
      } else {
        const antiga = GA.ideias && !s.elos.juntos && nomeDaNuvem(estado, regs);
        unirIds(estado, regs);
        preencherComOsDois(estado, regs);
        receber(s.cofre, registros);
        if (antiga) GA.ideias.renomearUm(estado.roletas.juntos.itens);
      }
      e.pronto = true;
      notar(e);
      s.ligado = true;
      guardar(s);
      mudou();
    }

    /** Nuvem de antes do Destruição Final 1 e 2: usa o nome de lá durante a união, para os dois serem reconhecidos como o mesmo filme. */
    function nomeDaNuvem(estado, regs) {
      const rol = regs.get('rol:juntos');
      if (rol && !rol.apagado && (rol.dados.config || {})[core.MARCA_JUNTOS]) return false;
      const la = [...regs.values()].find((r) => !r.apagado && r.chave.startsWith('item:juntos:') && core.normalizar(String(r.dados.titulo)) === 'destruicao final');
      if (!la) return false;
      const daqui = core.acharDuplicado(estado.roletas.juntos.itens, 'Destruição Final 1');
      if (daqui) daqui.titulo = la.dados.titulo;
      return true;
    }

    /** O mesmo título digitado nos dois aparelhos é um item só: este aparelho adota a identidade da nuvem. */
    function unirIds(estado, regs) {
      const daNuvem = (prefixo) => [...regs.values()].filter((r) => !r.apagado && r.chave.startsWith(prefixo));
      const usados = new Set(estado.definicoes.map((d) => d.id));
      for (const r of daNuvem('def:')) {
        const rid = r.chave.slice(4);
        if (usados.has(rid)) continue;
        const igual = estado.definicoes.find((d) => !core.ehOriginal(d.id) && !s.elos[d.id] && !regs.has('def:' + d.id) && core.normalizar(d.nome) === core.normalizar(String(r.dados.nome)) && d.tipo === r.dados.tipo);
        if (!igual || !/^r-[a-z0-9]{6,40}$/.test(rid)) continue;
        estado.roletas[rid] = estado.roletas[igual.id];
        delete estado.roletas[igual.id];
        if (estado.aba === igual.id) estado.aba = rid;
        igual.id = rid;
        usados.add(rid);
      }
      for (const d of estado.definicoes) {
        const r = estado.roletas[d.id];
        const lista = daNuvem(`item:${d.id}:`).map((x) => ({ id: x.chave.split(':')[2], titulo: String(x.dados.titulo) }));
        const ids = new Set(r.itens.map((i) => i.id));
        const troca = new Map();
        for (const i of r.itens) {
          if (lista.some((x) => x.id === i.id)) continue;
          const par = core.acharDuplicado(lista, i.titulo);
          if (!par || ids.has(par.id)) continue;
          troca.set(i.id, par.id);
          ids.add(par.id);
          i.id = par.id;
        }
        const nova = (id) => troca.get(id) || id;
        for (const h of r.historico) h.itemId = nova(h.itemId);
        if (r.eliminacao) { r.eliminacao.ids = r.eliminacao.ids.map(nova); r.eliminacao.fora = r.eliminacao.fora.map(nova); }
        if (r.duelo) r.duelo.ids = r.duelo.ids.map(nova);
      }
    }
    /** Itens que existem nos dois lados: vale o da nuvem, completado com o que só este aparelho sabia. O que divergir vai para os conflitos. */
    function preencherComOsDois(estado, regs) {
      const vazio = (v) => v == null || v === '' || v === 0 || (Array.isArray(v) && !v.length);
      const e = s.espacos[s.cofre];
      for (const d of estado.definicoes) for (const i of estado.roletas[d.id].itens) {
        const r = regs.get(`item:${d.id}:${i.id}`);
        if (!r || r.apagado) continue;
        const junto = { ...i, ...Object.fromEntries(Object.entries(r.dados).filter(([, v]) => !vazio(v))) };
        junto.ativo = i.ativo && r.dados.ativo !== false;
        junto.peso = Math.max(i.peso, Number(r.dados.peso) || 1);
        const criados = [i.criadoEm, r.dados.criadoEm].filter(Boolean).sort();
        if (criados.length) junto.criadoEm = criados[0];
        const limpo = core.criarItem(junto);
        if (['titulo', 'plataforma', 'tags', 'duracao', 'obs', 'comentario', 'nota', 'feitoEm'].some((k) => !vazio(i[k]) && canonico(i[k]) !== canonico(limpo[k]))) anotarConflito(e, `item:${d.id}:${i.id}`, JSON.parse(JSON.stringify(i)), limpo);
        trocar(i, limpo);
        e.base[`item:${d.id}:${i.id}`] = [r.versao, digital(r.dados)]; // se ficou diferente da nuvem, a fusão sobe
      }
    }

    /** Põe de volta a versão que perdeu um conflito. A outra fica guardada no lugar dela. */
    function devolver(idConflito) {
      const c = s.conflitos.find((x) => x.id === idConflito);
      if (!c) return false;
      const e = c.espaco === 'cofre' ? { tipo: 'cofre' } : { tipo: 'roleta', rid: c.espaco };
      if (e.tipo === 'roleta' && !s.elos[e.rid]) return false;
      const atual = achatar(e).get(c.chave) || null;
      if (e.tipo === 'cofre') aplicarNoCofre(lerEstado(), c.chave, c.perdeu);
      else aplicarNaCompartilhada(lerEstado(), e.rid, s.elos[e.rid], c.chave, c.perdeu);
      s.conflitos = s.conflitos.filter((x) => x !== c);
      if (atual) c.perdeu = JSON.parse(JSON.stringify(atual)), s.conflitos.unshift(c);
      guardar(s);
      mudou();
      return true;
    }

    /** Sessão ao vivo e votos vão direto, sem passar pelo estado. Quem perde a corrida recebe o que valeu. */
    async function gravarVivo(espaco, chave, valor) {
      const v = (vivo[espaco] = vivo[espaco] || {});
      for (let n = 0; n < 4; n++) {
        const r = await pedir('vg_gravar', { p_espaco: espaco, p_registros: [{ chave, dados: valor, mudou: new Date(agora()).toISOString(), apagado: !valor, base: v[chave] ? v[chave].versao : 0 }] });
        acertar(r.agora);
        const [x] = r.resultado;
        if (x.ok) { v[chave] = { dados: valor, versao: x.versao, mudou: agora() }; return true; }
        if (x.atual) v[chave] = { dados: x.atual.apagado ? null : x.atual.dados, versao: x.atual.versao, mudou: Date.parse(x.atual.mudou) }; else delete v[chave];
        if (chave === 'aovivo') return false; // outra pessoa agiu primeiro: vale o que ela fez
      }
      return false;
    }

    const pendentes = () => {
      for (const e of Object.values(s.espacos)) if (e.tipo === 'roleta' ? s.elos[e.rid] : s.ligado) notar(e);
      return Object.values(s.espacos).reduce((t, e) => t + Object.keys(e.pend).filter((k) => !/^(fila|ordem)/.test(k)).length, 0);
    };
    return { s, vivo, agora, pedir, sincronizar, olharNuvem, escolher, ligar, desligar, devolver, gravarVivo, pendentes, notar, receber };
  }

  /* ----- Conversa com o Supabase ----- */
  /** Null quando está tudo certo; senão, o motivo. */
  function problemaDaConfig({ url, chave } = {}) {
    if (!url && !chave) return 'vazia';
    let u;
    try { u = new URL(url); } catch (_) { return 'O endereço do projeto em js/config.js não é válido.'; }
    if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return 'O endereço do projeto precisa começar com https://.';
    if (!chave) return 'Falta a chave pública em js/config.js.';
    let papel = '';
    try { papel = JSON.parse(atob(chave.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (_) { /* chave no formato novo */ }
    if (/^sb_secret_/.test(chave) || papel === 'service_role') return 'A chave em js/config.js é a SECRETA. Tire-a já de lá, troque-a no painel do Supabase e use a pública.';
    return null;
  }
  function transporte(cfg, sessao, aoMudar, buscar = (...a) => fetch(...a)) {
    const raiz = cfg.url.replace(/\/+$/, '');
    async function http(caminho, corpo, token) {
      let r;
      const corte = new AbortController();
      const relogio = setTimeout(() => corte.abort(), 15000);
      try {
        r = await buscar(raiz + caminho, { method: 'POST', signal: corte.signal, headers: { apikey: cfg.chave, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(corpo) });
      } catch (_) { throw new Error('sem_rede'); } finally { clearTimeout(relogio); }
      const t = await r.text();
      let o = null;
      try { o = t ? JSON.parse(t) : null; } catch (_) { /* resposta que não é JSON */ }
      if (r.ok) return o;
      const e = new Error((o && (o.message || o.msg || o.error_description)) || 'erro_' + r.status);
      e.status = r.status;
      throw e;
    }
    const guardar = (o) => { Object.assign(sessao, { acesso: o.access_token, renovar: o.refresh_token, expira: Date.now() + (o.expires_in - 60) * 1000, usuario: o.user.id }); aoMudar(); };
    let entrando = null; // dois pedidos ao mesmo tempo renovam uma vez só
    async function entrar() {
      if (sessao.renovar) {
        try { return guardar(await http('/auth/v1/token?grant_type=refresh_token', { refresh_token: sessao.renovar })); } catch (e) {
          if (e.status >= 400 && e.status < 500 && e.status !== 429) e.message = 'sessao_perdida';
          throw e;
        }
      }
      guardar(await http('/auth/v1/signup', {}));
    }
    const garantir = async () => { if (!sessao.acesso || sessao.expira < Date.now()) await (entrando = entrando || entrar().finally(() => { entrando = null; })); };
    return async function pedir(nome, args) {
      await garantir();
      try { return await http('/rest/v1/rpc/' + nome, args, sessao.acesso); } catch (e) {
        if (e.status !== 401) throw e;
        sessao.expira = 0;
        await garantir();
        return http('/rest/v1/rpc/' + nome, args, sessao.acesso);
      }
    };
  }

  GA.sinc = { CHAVE, CHAVE_COPIA, criar, digital, transporte, problemaDaConfig };
})();
