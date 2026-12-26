/* Vem Girar! — gera QR Code (ISO/IEC 18004) em modo byte, versões 1 a 40, correção L ou M.
   Feito aqui para o app continuar sem dependências e o conteúdo do código nunca passar por um serviço. */
(function () {
  'use strict';
  const GA = (globalThis.GA = globalThis.GA || {});
  const CORRECAO = {
    L: { bits: 1, ecc: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocos: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
    M: { bits: 0, ecc: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28], blocos: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] }
  };
  /** Módulos que sobram para dados e correção depois dos desenhos fixos. */
  function modulosLivres(v) {
    let n = (16 * v + 128) * v + 64;
    if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
    return n;
  }
  const capacidade = (v, nivel) => Math.floor(modulosLivres(v) / 8) - CORRECAO[nivel].ecc[v - 1] * CORRECAO[nivel].blocos[v - 1];
  /** Bytes de conteúdo que cabem. */
  const cabem = (v, nivel) => capacidade(v, nivel) - (v < 10 ? 2 : 3);

  /* Reed-Solomon em GF(256), polinômio 0x11D. */
  function vezes(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
    return z;
  }
  function divisor(grau) {
    const r = new Uint8Array(grau);
    r[grau - 1] = 1;
    let raiz = 1;
    for (let i = 0; i < grau; i++) {
      for (let j = 0; j < grau; j++) { r[j] = vezes(r[j], raiz); if (j + 1 < grau) r[j] ^= r[j + 1]; }
      raiz = vezes(raiz, 2);
    }
    return r;
  }
  function resto(dados, div) {
    const r = Array.from(div, () => 0);
    for (const b of dados) {
      const f = b ^ r.shift();
      r.push(0);
      div.forEach((c, i) => { r[i] ^= vezes(c, f); });
    }
    return r;
  }

  function codificar(bytes, v, nivel) {
    const total = capacidade(v, nivel);
    const bits = [];
    const por = (valor, n) => { for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1); };
    por(4, 4);
    por(bytes.length, v < 10 ? 8 : 16);
    for (const b of bytes) por(b, 8);
    por(0, Math.min(4, total * 8 - bits.length));
    por(0, (8 - (bits.length % 8)) % 8);
    const dados = [];
    for (let i = 0; i < bits.length; i += 8) dados.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    for (let p = 0xec; dados.length < total; p ^= 0xec ^ 0x11) dados.push(p);

    // Divide em blocos, calcula a correção de cada um e intercala.
    const nb = CORRECAO[nivel].blocos[v - 1];
    const ne = CORRECAO[nivel].ecc[v - 1];
    const bruto = Math.floor(modulosLivres(v) / 8);
    const curtos = nb - (bruto % nb);
    const tam = Math.floor(bruto / nb);
    const div = divisor(ne);
    const blocos = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = dados.slice(k, k + tam - ne + (i < curtos ? 0 : 1));
      k += d.length;
      const e = resto(d, div);
      if (i < curtos) d.push(null);
      blocos.push(d.concat(e));
    }
    const saida = [];
    for (let i = 0; i < blocos[0].length; i++) for (const b of blocos) if (b[i] !== null) saida.push(b[i]);
    return saida;
  }

  const MASCARAS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  ];

  function montar(codigo, v, nivel) {
    const n = v * 4 + 17;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fixo = Array.from({ length: n }, () => new Array(n).fill(false));
    const por = (x, y, preto) => { m[y][x] = !!preto; fixo[y][x] = true; };
    for (let i = 0; i < n; i++) { por(6, i, i % 2 === 0); por(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const [x, y] = [cx + dx, cy + dy];
        if (x >= 0 && x < n && y >= 0 && y < n) por(x, y, d !== 2 && d !== 4);
      }
    }
    if (v > 1) {
      const a = Math.floor(v / 7) + 2;
      const passo = v === 32 ? 26 : Math.ceil((n - 13) / (a * 2 - 2)) * 2;
      const pos = [6];
      for (let p = n - 7; pos.length < a; p -= passo) pos.splice(1, 0, p);
      pos.forEach((x, i) => pos.forEach((y, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === a - 1) || (i === a - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) por(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }));
    }
    const formato = (mascara) => {
      const d = (CORRECAO[nivel].bits << 3) | mascara;
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      const bit = (i) => (b >>> i) & 1;
      for (let i = 0; i <= 5; i++) por(8, i, bit(i));
      por(8, 7, bit(6)); por(8, 8, bit(7)); por(7, 8, bit(8));
      for (let i = 9; i < 15; i++) por(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) por(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) por(8, n - 15 + i, bit(i));
      por(8, n - 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const [a, c] = [n - 11 + (i % 3), Math.floor(i / 3)]; por(a, c, (b >>> i) & 1); por(c, a, (b >>> i) & 1); }
    }
    let k = 0;
    for (let dir = n - 1; dir >= 1; dir -= 2) {
      if (dir === 6) dir = 5;
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
        const x = dir - j;
        const y = ((dir + 1) & 2) === 0 ? n - 1 - i : i;
        if (!fixo[y][x] && k < codigo.length * 8) { m[y][x] = ((codigo[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
      }
    }
    const mascarar = (f) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixo[y][x] && f(x, y)) m[y][x] = !m[y][x]; };
    let melhor = 0;
    let menor = Infinity;
    MASCARAS.forEach((f, i) => {
      formato(i); mascarar(f);
      const p = pena(m, n);
      if (p < menor) { menor = p; melhor = i; }
      mascarar(f);
    });
    formato(melhor); mascarar(MASCARAS[melhor]);
    return m;
  }

  /** Quanto o desenho atrapalha a leitura: sequências, quadrados cheios, falsos cantos e desequilíbrio. */
  function pena(m, n) {
    let p = 0;
    let pretos = 0;
    for (const pega of [(a, b) => m[a][b], (a, b) => m[b][a]]) {
      for (let a = 0; a < n; a++) {
        let seq = 0;
        let linha = '';
        for (let b = 0; b < n; b++) {
          const c = pega(a, b);
          linha += c ? '1' : '0';
          seq = b && c === pega(a, b - 1) ? seq + 1 : 1;
          if (seq === 5) p += 3; else if (seq > 5) p++;
        }
        linha = `0000${linha}0000`;
        for (const s of ['10111010000', '00001011101']) for (let i = linha.indexOf(s); i >= 0; i = linha.indexOf(s, i + 1)) p += 40;
      }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (m[y][x]) pretos++;
      if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) p += 3;
    }
    return p + Math.max(0, Math.ceil(Math.abs(pretos * 20 - n * n * 10) / (n * n)) - 1) * 10;
  }

  /** Matriz de módulos (true = preto), ou null quando não cabe até `versaoMaxima`. */
  function gerar(texto, versaoMaxima = 40) {
    const bytes = new TextEncoder().encode(texto);
    let v = 1;
    while (v <= versaoMaxima && cabem(v, 'L') < bytes.length) v++;
    if (v > versaoMaxima) return null;
    const nivel = cabem(v, 'M') >= bytes.length ? 'M' : 'L';
    return montar(codificar(bytes, v, nivel), v, nivel);
  }
  /** SVG preto no branco em qualquer tema, com a margem que os leitores exigem. */
  function svg(texto, versaoMaxima) {
    const m = gerar(texto, versaoMaxima);
    if (!m) return '';
    const n = m.length + 8;
    let d = '';
    m.forEach((l, y) => { for (let x = 0; x < l.length; x++) if (l[x]) { let w = 1; while (l[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
    return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR Code" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
  }
  GA.qr = { gerar, svg, cabem };
})();
