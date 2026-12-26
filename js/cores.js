/* Vem Girar! — cores: destaque de cada roleta, paletas e contraste. Sem DOM, testado no Node. */
(function () {
  'use strict';
  const GA = globalThis.GA;

  const mod = (a, n) => ((a % n) + n) % n;

  function hsl(h, s, l) {
    const k = (n) => mod(n + h / 30, 12);
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (n) => Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const canais = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const rgb = (hex) => canais(hex).join(', ');
  function paraHsl(hex) {
    const [r, g, b] = canais(hex).map((v) => v / 255);
    const M = Math.max(r, g, b);
    const m = Math.min(r, g, b);
    const d = M - m;
    const l = (M + m) / 2;
    const h = !d ? 0 : M === r ? mod((g - b) / d, 6) : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0, l * 100];
  }

  /* ---------- Contraste ---------- */
  function luminancia(hex) {
    const c = canais(hex).map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contraste(a, b) {
    const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  }
  const TINTAS = { neon: ['#FFFFFF', '#0B0A1A'], pastel: ['#000000', '#FFFFFF'] };
  const corDoTexto = (fundo, tema) => {
    const [a, b] = TINTAS[tema || 'neon'];
    return contraste(fundo, a) >= contraste(fundo, b) ? a : b;
  };
  /** Cor da letra escolhida para o gênero ('preta', 'branca') ou, sem escolha, a mais legível. */
  const tinta = (letra, fundo, tema) => ({ preta: '#000000', branca: '#FFFFFF' }[letra] || corDoTexto(fundo, tema));
  /** Letra escolhida que some no fundo ganha um contorno na cor oposta. */
  const contorno = (texto, fundo) => (contraste(texto, fundo) >= 4.5 ? '' : luminancia(texto) > 0.5 ? '#000000' : '#FFFFFF');
  /** Tons médios não dão contraste com tinta nenhuma: empurra a luz até o texto ficar legível. */
  function legivel(hex, tema) {
    let [h, s, l] = paraHsl(hex);
    let cor = hex;
    const passo = tema === 'pastel' || l >= 50 ? 1 : -1;
    while (contraste(cor, corDoTexto(cor, tema)) < 4.6 && l > 4 && l < 96) cor = hsl(h, s, (l += passo));
    return cor;
  }

  /* ---------- Destaque das roletas ---------- */
  const NEON = {
    roxo: { destaque: '#DC93FF', destaque2: '#FF9BD2', brilho: '160, 80, 255', paleta: ['#4C1D95', '#FF9BD2', '#2B2F8F', '#C77DFF', '#7B2FD6', '#B9C4FF'] },
    ciano: { destaque: '#3EE6F0', destaque2: '#8AB6FF', brilho: '30, 190, 235', paleta: ['#0B4F6C', '#5CE1E6', '#1B2F7A', '#8AB6FF', '#5B2BB0', '#A5F3FC'] },
    verde: { destaque: '#4DF0A8', destaque2: '#4FD8E0', brilho: '30, 215, 150', paleta: ['#0B5D4B', '#5EF2B0', '#12456B', '#4FD8E0', '#1D6B45', '#B7F7C9'] }
  };
  const MATIZ = { roxo: 283, ciano: 190, verde: 153, rosa: 335, coral: 14, ambar: 42, azul: 220, lima: 82 };
  const CORES = {
    roxo: 'Roxo', ciano: 'Ciano', verde: 'Verde', rosa: 'Rosa', coral: 'Coral', ambar: 'Âmbar', azul: 'Azul', lima: 'Lima'
  };

  /** Cores de interface de uma roleta: preenchimento, texto, brilho e paleta neutra das fatias. */
  function destaque(cor, tema) {
    const chave = Object.hasOwn(CORES, cor) ? cor : 'roxo';
    const h = MATIZ[chave];
    if (tema === 'pastel') {
      // O texto colorido precisa ser legível sobre a superfície mais escura do tema (--superficie-2).
      let l = 31;
      while (contraste(hsl(h, 60, l), '#F7EBF6') < 4.8) l--;
      return {
        destaque: hsl(h, 78, 82), destaque2: hsl(h + 28, 80, 87), texto: hsl(h, 60, l), brilho: rgb(hsl(h, 85, 78)),
        paleta: [[0, 70, 81], [28, 82, 91], [52, 58, 81], [-22, 74, 88], [10, 50, 75], [72, 62, 90]]
          .map(([d, s, l]) => legivel(hsl(h + d, s, l), 'pastel'))
      };
    }
    const n = NEON[chave] || {
      destaque: hsl(h, 95, 74), destaque2: hsl(h + 32, 90, 78), brilho: rgb(hsl(h, 90, 58)),
      paleta: [[0, 65, 27], [0, 92, 77], [42, 55, 30], [20, 88, 71], [-16, 62, 35], [62, 78, 85]]
        .map(([d, s, l]) => legivel(hsl(h + d, s, l)))
    };
    return { ...n, texto: n.destaque };
  }

  GA.cores = { CORES, hsl, paraHsl, rgb, contraste, corDoTexto, tinta, contorno, legivel, destaque };
})();
