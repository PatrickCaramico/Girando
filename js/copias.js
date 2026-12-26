/* Vem Girar! — regras das cópias automáticas, do lembrete de backup e do espaço usado. Sem tela.
   As cópias ficam no IndexedDB, longe do localStorage: não gastam o espaço das listas nem somem com elas. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const DIA = 86400000;
  const GUARDAR = 7;
  const ANTES = 'antes'; // o estado de antes da última restauração, para dar para voltar atrás
  const COTA = 5 * 1024 * 1024; // caracteres: o limite do localStorage nos navegadores de hoje
  const AVISO = 0.8;

  const dois = (n) => String(n).padStart(2, '0');
  const dia = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

  /** Impressão das listas e do histórico; mudar tema ou volume não conta como mudança. */
  function impressao(estado) {
    const t = JSON.stringify([estado.definicoes, estado.roletas]);
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36) + '.' + t.length.toString(36);
  }
  /** Quais cópias saem para ficarem só os últimos dias. */
  const sobrando = (ids) => ids.filter((id) => id !== ANTES).sort().reverse().slice(GUARDAR);
  /** Uma por dia, e só se algo mudou desde a mais recente: uma semana sem mexer não empurra as cópias úteis para fora. */
  const precisa = (copias, hoje, marca) => {
    const ultima = copias.filter((c) => c.id !== ANTES).sort((a, b) => (a.id < b.id ? 1 : -1))[0];
    return !ultima || (ultima.id < hoje && ultima.marca !== marca);
  };

  /** `meta`: { desde, marca, lembrado }: quando foi o último backup baixado, como estavam as listas e quando se lembrou disso. */
  const lembrar = (meta, marca, agora = Date.now()) =>
    meta.marca !== marca && agora - Date.parse(meta.desde) >= 30 * DIA && !(agora - Date.parse(meta.lembrado) < 14 * DIA);

  function espaco(armazem) {
    let usado = 0;
    for (let i = 0; i < armazem.length; i++) { const k = armazem.key(i); usado += k.length + armazem.getItem(k).length; }
    return { usado, parte: usado / COTA, cheio: usado / COTA >= AVISO };
  }

  /* ---------- Onde ficam ---------- */
  const abrir = () => new Promise((ok, falha) => {
    const p = indexedDB.open('vemgirar-copias', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('copias', { keyPath: 'id' });
    p.onsuccess = () => ok(p.result);
    p.onerror = p.onblocked = () => falha(p.error);
  });
  async function usar(modo, fazer) {
    const banco = await abrir();
    try {
      return await new Promise((ok, falha) => {
        const t = banco.transaction('copias', modo);
        const p = fazer(t.objectStore('copias'));
        t.oncomplete = () => ok(p && p.result);
        t.onerror = t.onabort = () => falha(t.error);
      });
    } finally { banco.close(); }
  }
  /** Da mais nova para a mais antiga; a de antes da restauração vem primeiro. */
  const listar = async () => (await usar('readonly', (c) => c.getAll())).sort((a, b) => (a.id < b.id ? 1 : -1));
  async function guardar(id, estado) {
    const itens = Object.values(estado.roletas).reduce((n, r) => n + r.itens.length, 0);
    await usar('readwrite', (c) => c.put({ id, em: new Date().toISOString(), itens, roletas: estado.definicoes.length, marca: impressao(estado), backup: JSON.stringify(GA.core.criarBackup(estado)) }));
    const fora = sobrando((await listar()).map((c) => c.id));
    if (fora.length) await usar('readwrite', (c) => { fora.forEach((x) => c.delete(x)); });
  }

  GA.copias = { ANTES, GUARDAR, COTA, dia, impressao, sobrando, precisa, lembrar, espaco, listar, guardar };
})();
