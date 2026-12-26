/* Vem Girar! — links que carregam uma roleta, um resultado ou um backup.
   Tudo vai depois do # do endereço, que o navegador não manda para nenhum servidor. */
(function () {
  'use strict';
  const GA = (globalThis.GA = globalThis.GA || {});
  const { core } = GA;
  const LIMITE_TEXTO = 100000; // caracteres no endereço
  const LIMITE_DADOS = 1 << 20; // bytes depois de descompactar

  const paraBase64 = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const deBase64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

  async function passar(bytes, fluxo, limite = Infinity) {
    const leitor = new Blob([bytes]).stream().pipeThrough(fluxo).getReader();
    const partes = [];
    let total = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.length;
      if (total > limite) { leitor.cancel().catch(() => {}); throw new Error('grande'); }
      partes.push(value);
    }
    const saida = new Uint8Array(total);
    let p = 0;
    for (const x of partes) { saida.set(x, p); p += x.length; }
    return saida;
  }

  async function empacotar(dados) {
    const bytes = new TextEncoder().encode(JSON.stringify(dados));
    if (typeof CompressionStream === 'undefined') return 'j' + paraBase64(bytes);
    try { return 'z' + paraBase64(await passar(bytes, new CompressionStream('deflate-raw'))); } catch (_) { return 'j' + paraBase64(bytes); }
  }
  /** Devolve o objeto, ou null para qualquer coisa que não seja um pacote inteiro e de tamanho aceitável. */
  async function desempacotar(texto) {
    if (typeof texto !== 'string' || texto.length > LIMITE_TEXTO || !/^[jz][\w-]+$/.test(texto)) return null;
    try {
      let bytes = deBase64(texto.slice(1));
      if (texto[0] === 'z') bytes = await passar(bytes, new DecompressionStream('deflate-raw'), LIMITE_DADOS);
      const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch (_) { return null; }
  }

  /* Só estes campos saem do aparelho num link. Notas, comentários, observações, datas, histórico,
     prioridades e quem adicionou ficam de fora, e o que já foi visto também. */
  const CAMPOS = ['titulo', 'plataforma', 'tags', 'duracao', 'ano', 'audio', 'saga', 'ordem', 'catalogo',
    'jogMin', 'jogMax', 'melhorCom', 'durMin', 'durMax', 'complexidade', 'idade', 'expansoes']; // a posição faz parte do formato: novos só no fim
  const enxuto = (i) => {
    const l = CAMPOS.map((k) => (k === 'tags' ? i.tags.join('|') : i[k]) || 0);
    while (l.length > 1 && !l[l.length - 1]) l.pop();
    return l;
  };
  function lerItem(l) {
    if (!Array.isArray(l)) return null;
    const o = {};
    CAMPOS.forEach((k, n) => { if (typeof l[n] === 'string' || typeof l[n] === 'number') o[k] = l[n] || undefined; });
    o.tags = typeof o.tags === 'string' ? o.tags.split('|') : [];
    if (o.titulo !== undefined) o.titulo = String(o.titulo);
    if (o.catalogo && !(GA.catalogo && GA.catalogo.porId.has(o.catalogo))) delete o.catalogo;
    return core.criarItem(o);
  }

  const daRoleta = (def, roleta) => ({
    t: 'roleta', v: 1, n: def.nome, k: def.subtipo || def.tipo, c: def.cor, i: def.icone,
    l: roleta.itens.filter((x) => !x.feitoEm).map(enxuto)
  });
  const doResultado = (def, item, em) => ({ t: 'resultado', v: 1, n: def.nome, k: def.subtipo || def.tipo, em: em || new Date().toISOString(), l: [enxuto(item)] });

  /** Transforma o que veio de fora em dados limpos do app. Null quando não serve. */
  function ler(o) {
    if (!o || (o.t !== 'roleta' && o.t !== 'resultado') || !Array.isArray(o.l)) return null;
    const itens = [];
    for (const l of o.l.slice(0, 2000)) { const i = lerItem(l); if (i && !core.acharDuplicado(itens, i.titulo)) { i.origem = 'link'; itens.push(i); } }
    if (!itens.length) return null;
    const def = core.criarDefinicao({ nome: core.texto(o.n, 40) || 'Roleta recebida', tipo: typeof o.k === 'string' ? o.k : 'filmes', cor: o.c, icone: o.i });
    const em = typeof o.em === 'string' && !Number.isNaN(Date.parse(o.em)) ? new Date(o.em).toISOString() : null;
    return { tipo: o.t, def, itens, em };
  }

  /** `#nome=valor` do endereço, só com os nomes que o app conhece. */
  const NOMES = ['lista', 'resultado', 'backup', 'girar', 'ideia', 'entrada', 'parear', 'convite'];
  function lerHash(hash) {
    const m = /^#([a-z]+)(?:=([\w-]+))?$/.exec(hash || '');
    return m && NOMES.includes(m[1]) ? { nome: m[1], valor: m[2] || '' } : null;
  }

  /* ----- Agenda ----- */
  const dois = (n) => String(n).padStart(2, '0');
  const semFuso = (d) => `${d.getFullYear()}${dois(d.getMonth() + 1)}${dois(d.getDate())}T${dois(d.getHours())}${dois(d.getMinutes())}00`;
  function evento(item, def, inicio, minutos) {
    const com = /^com /i.test(def.sub || '') ? ' ' + def.sub[0].toLowerCase() + def.sub.slice(1) : '';
    const nome = { filmes: 'Filme', series: 'Série', jogos: 'Jogo', tabuleiro: 'Tabuleiro', livre: def.nome }[def.subtipo || def.tipo];
    return { titulo: `${nome}${com} — ${item.titulo}`, inicio, fim: new Date(inicio.getTime() + minutos * 60000) };
  }
  function linkAgenda(e, fuso) {
    const p = new URLSearchParams({ action: 'TEMPLATE', text: e.titulo, dates: `${semFuso(e.inicio)}/${semFuso(e.fim)}` });
    if (fuso) p.set('ctz', fuso);
    return 'https://calendar.google.com/calendar/render?' + p;
  }
  /** Lembrete em arquivo .ics: funciona em qualquer agenda e avisa mesmo com o app fechado. */
  function ics(e, avisoMin) {
    const limpo = (t) => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
    const utc = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');
    const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vem Girar//PT', 'BEGIN:VEVENT', `UID:${core.novoId()}@vemgirar`, `DTSTAMP:${utc(new Date())}`,
      `DTSTART:${utc(e.inicio)}`, `DTEND:${utc(e.fim)}`, `SUMMARY:${limpo(e.titulo)}`,
      ...(avisoMin >= 0 ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpo(e.titulo)}`, `TRIGGER:-PT${avisoMin}M`, 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR'];
    // Linhas de no máximo 75 bytes, como o formato pede.
    return linhas.map((l) => {
      let saida = '';
      let n = 0;
      for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { saida += '\r\n '; n = 1; } saida += c; n += b; }
      return saida;
    }).join('\r\n') + '\r\n';
  }

  GA.partilha = { empacotar, desempacotar, daRoleta, doResultado, ler, lerHash, evento, linkAgenda, ics, LIMITE_TEXTO, CAMPOS };
})();
