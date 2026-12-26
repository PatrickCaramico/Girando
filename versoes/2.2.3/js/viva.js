/* Vem Girar! — Roleta Viva: som sintetizado e animação curta conforme o gênero sorteado.
   Tudo é criado na hora (Web Audio e Canvas); não há arquivo de áudio nem imagem. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const acaso = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  /* ================= Som ================= */
  let saida = null; // tudo de um efeito passa por aqui, para poder parar de uma vez

  function abrirSaida(ctx, volume) {
    pararSom();
    const ganho = ctx.createGain();
    const limite = ctx.createDynamicsCompressor(); // segura picos: nada de susto
    limite.threshold.value = -20;
    limite.ratio.value = 12;
    limite.attack.value = 0.002;
    ganho.gain.value = volume * 0.55;
    ganho.connect(limite).connect(ctx.destination);
    saida = { ctx, ganho, limite };
    return ganho;
  }
  function pararSom() {
    if (!saida) return;
    const { ctx, ganho, limite } = saida;
    saida = null;
    ganho.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    setTimeout(() => { ganho.disconnect(); limite.disconnect(); }, 300);
  }

  /** Ferramentas de síntese usadas pelos efeitos; `t` é em segundos a partir de agora. */
  function mesa(ctx, volume) {
    const destino = abrirSaida(ctx, volume);
    const zero = ctx.currentTime + 0.03;
    const envelope = (t, dur, vol, ataque) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, zero + t);
      g.gain.exponentialRampToValueAtTime(vol, zero + t + (ataque || 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, zero + t + dur);
      return g;
    };
    return {
      nota(t, freq, dur, vol, tipo, ate, ataque) {
        const o = ctx.createOscillator();
        o.type = tipo || 'sine';
        o.frequency.setValueAtTime(freq, zero + t);
        if (ate) o.frequency.exponentialRampToValueAtTime(ate, zero + t + dur * 0.9);
        o.connect(envelope(t, dur, vol, ataque)).connect(destino);
        o.start(zero + t);
        o.stop(zero + t + dur + 0.05);
        return o;
      },
      ruido(t, dur, vol, filtro, de, ate, ataque) {
        const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const s = ctx.createBufferSource();
        s.buffer = b;
        const f = ctx.createBiquadFilter();
        f.type = filtro;
        f.frequency.setValueAtTime(de, zero + t);
        if (ate) f.frequency.exponentialRampToValueAtTime(ate, zero + t + dur);
        s.connect(f).connect(envelope(t, dur, vol, ataque)).connect(destino);
        s.start(zero + t);
      },
      /** Voz estilizada: serra passando por dois filtros de vogal. */
      voz(t, freq, ate, dur, vol) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, zero + t);
        o.frequency.exponentialRampToValueAtTime(ate, zero + t + dur);
        const g = envelope(t, dur, vol, 0.025);
        for (const [f, q] of [[720, 7], [1180, 9]]) {
          const v = ctx.createBiquadFilter();
          v.type = 'bandpass';
          v.frequency.value = f;
          v.Q.value = q;
          o.connect(v).connect(g);
        }
        g.connect(destino);
        o.start(zero + t);
        o.stop(zero + t + dur + 0.05);
      }
    };
  }

  /* ================= Desenho ================= */
  const peca = (n, criar) => Array.from({ length: n }, (_, i) => criar(i));
  const brilho = (g, x, y, r, cor, alfa) => {
    const b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, cor);
    b.addColorStop(1, 'transparent');
    g.globalAlpha = alfa;
    g.fillStyle = b;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const disco = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  function estrela(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const k = i % 2 ? r * 0.32 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.fill();
  }
  function coracao(g, x, y, r) {
    g.beginPath();
    g.moveTo(x, y + r);
    g.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.35, x, y - r * 0.4);
    g.bezierCurveTo(x + r * 0.8, y - r * 1.35, x + r * 1.7, y - r * 0.2, x, y + r);
    g.fill();
  }
  function morcego(g, x, y, r, asa) {
    g.beginPath();
    g.moveTo(x, y - r * 0.25);
    for (const s of [1, -1]) {
      g.quadraticCurveTo(x + s * r * 0.7, y - r * (0.5 + asa), x + s * r * 1.6, y - r * asa);
      g.quadraticCurveTo(x + s * r * 1.05, y + r * 0.05, x + s * r * 0.8, y + r * (0.35 - asa * 0.3));
      g.quadraticCurveTo(x + s * r * 0.45, y + r * 0.1, x, y + r * 0.45);
      g.moveTo(x, y - r * 0.25);
    }
    g.fill();
  }

  /** Dado visto de frente, girado; `n` é a face. */
  function dado(g, x, y, l, giro, n, cor) {
    g.save();
    g.translate(x, y);
    g.rotate(giro);
    g.fillStyle = cor;
    g.beginPath(); g.roundRect(-l / 2, -l / 2, l, l, l * 0.2); g.fill();
    g.strokeStyle = 'rgba(0, 0, 0, .28)'; g.lineWidth = l * 0.05; g.stroke();
    g.fillStyle = '#1b1530';
    const k = l * 0.26;
    const p = [[0, 0], [-k, -k], [k, k], [k, -k], [-k, k], [-k, 0], [k, 0]];
    for (const i of [[], [0], [1, 2], [0, 1, 2], [1, 2, 3, 4], [0, 1, 2, 3, 4], [1, 2, 3, 4, 5, 6]][n]) disco(g, p[i][0], p[i][1], l * 0.085);
    g.restore();
  }
  function peao(g, x, y, r, cor) { // y é o chão
    g.fillStyle = cor;
    g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x - r * 0.25, y - r * 0.9, x - r * 0.3, y - r * 1.7);
    g.lineTo(x + r * 0.3, y - r * 1.7); g.quadraticCurveTo(x + r * 0.25, y - r * 0.9, x + r, y); g.fill();
    disco(g, x, y - r * 2, r * 0.62);
  }
  /** Batidas secas na mesa, cada vez mais fracas: dado de plástico em madeira. */
  function somDeDados(m, batidas) {
    batidas.forEach((t, i) => {
      const v = 0.5 * 0.86 ** i;
      m.ruido(t, 0.05, v, 'bandpass', acaso(2200, 3400), 900, 0.002);
      m.nota(t, acaso(300, 420), 0.07, v * 0.6, 'triangle', 170, 0.002);
    });
  }

  /* ================= Efeitos =================
     som(mesa) toca; cena(l, a) devolve a função que desenha o instante t (0 a 1). */
  const EFEITOS = {
    // Do tipo Tabuleiro, qualquer que seja a categoria: dados rolando e peões que pulam.
    mesa: {
      nome: 'Tabuleiro', selo: '🎲', dur: 2100,
      som: (m) => { somDeDados(m, [0, 0.11, 0.2, 0.31, 0.44, 0.53, 0.68]); [523.25, 659.25, 783.99].forEach((f, i) => m.nota(0.95 + i * 0.1, f, 0.28, 0.2, 'triangle')); },
      cena(l, a) {
        const L = Math.max(34, Math.min(l, a) * 0.1);
        const d = peca(3, (i) => ({ de: i % 2 ? l + L : -L, para: l * (0.24 + i * 0.26), chao: a * (0.8 + i * 0.045), alto: a * acaso(0.24, 0.36), voltas: (i % 2 ? -1 : 1) * TAU * 1.75, face: 1 + Math.floor(acaso(0, 6)), cor: ['#ffffff', '#ffe27a', '#ffd0e6'][i] }));
        const R = L * 0.36;
        const CORES_PEAO = ['#e5484d', '#2f9e6e', '#3b82f6', '#f5b301'];
        return (g, t) => {
          g.globalAlpha = Math.min(1, (1 - t) * 4);
          CORES_PEAO.forEach((c, i) => {
            const e = Math.max(0, (t - 0.42 - i * 0.05) * 2.2);
            const pulo = e > 0 && e < 1 ? Math.abs(Math.sin(e * Math.PI * 2)) * (1 - e * 0.5) * a * 0.09 : 0;
            peao(g, l * (0.14 + i * 0.24), a * 0.985 - pulo, R, c);
          });
          for (const q of d) {
            const e = Math.min(1, t / 0.5);
            const s = 1 - (1 - e) ** 2;
            const y = q.chao - Math.abs(Math.cos(s * Math.PI * 2.5)) * q.alto * (1 - s);
            dado(g, q.de + (q.para - q.de) * s, y, L, q.voltas * (1 - s) + 0.12, e < 1 ? 1 + (Math.floor(t * 34) + q.face) % 6 : q.face, q.cor);
          }
        };
      }
    },
    terror: {
      nome: 'Terror', selo: '🦇', dur: 2400,
      som(m) {
        m.nota(0, 55, 2.3, 0.5, 'sawtooth', 49, 0.5);
        m.nota(0, 58.3, 2.3, 0.35, 'triangle', 51, 0.5);
        for (const [t, f] of [[0.05, 622], [0.45, 659], [0.95, 440], [1.45, 466]]) m.nota(t, f, 1.1, 0.13, 'sine');
        [230, 215, 205, 190, 172, 150].forEach((f, i) => m.voz(0.35 + i * 0.2 + i * i * 0.012, f, f * 0.72, 0.19, 0.95 - i * 0.08));
      },
      cena(l, a) {
        const nevoa = peca(9, (i) => ({ x: acaso(0, l), y: a * acaso(0.7, 1.02), r: acaso(0.22, 0.4) * Math.max(l, a) * 0.8, v: (i % 2 ? 1 : -1) * acaso(30, 80) }));
        const bando = peca(9, () => ({ x: acaso(-0.5, -0.05) * l, y: acaso(0.08, 0.6) * a, r: acaso(11, 24), v: acaso(1.1, 1.8) * l, f: acaso(18, 28), o: acaso(0, 6) }));
        const R = Math.min(l, a) * 0.11;
        return (g, t) => {
          const alfa = Math.sin(Math.PI * Math.min(1, t));
          const x = l * 0.85;
          const y = a * (0.32 - 0.16 * Math.min(1, t * 2));
          brilho(g, x, y, R * 3, '#d9c7ff', 0.5 * alfa);
          g.globalAlpha = alfa;
          g.fillStyle = '#efe6ff';
          disco(g, x, y, R);
          for (const n of nevoa) brilho(g, n.x + n.v * t, n.y, n.r, '#8f7bb8', 0.34 * alfa);
          g.globalAlpha = Math.min(1, alfa * 1.6);
          g.fillStyle = '#1b0f2b';
          g.strokeStyle = 'rgba(214,190,255,.75)';
          g.lineWidth = 1.2;
          for (const b of bando) {
            morcego(g, b.x + b.v * t * 1.1, b.y + Math.sin(t * 9 + b.o) * 22, b.r, 0.35 + 0.35 * Math.sin(t * b.f * 2 + b.o));
            g.stroke();
          }
        };
      }
    },
    acao: {
      nome: 'Ação', selo: '💥', dur: 1500,
      som(m) {
        m.ruido(0, 1.3, 0.9, 'lowpass', 1600, 60, 0.02);
        m.nota(0, 120, 0.9, 0.9, 'sine', 34, 0.015);
        m.ruido(0.05, 0.5, 0.18, 'highpass', 3000);
      },
      cena(l, a) {
        const cx = l / 2;
        const cy = a * 0.42;
        const f = peca(70, () => { const g = acaso(0, TAU); const v = acaso(0.3, 1.1) * Math.max(l, a) * 0.8; return { x: Math.cos(g) * v, y: Math.sin(g) * v, c: ['#fff3c4', '#ffb545', '#ff7a2f', '#ff4d3d'][Math.floor(acaso(0, 4))], r: acaso(1.5, 3.5) }; });
        return (g, t) => {
          const e = 1 - Math.pow(1 - t, 3);
          brilho(g, cx, cy, Math.max(l, a) * 0.55 * (0.3 + e), '#ffb545', 0.55 * Math.pow(1 - t, 2));
          g.globalAlpha = Math.pow(1 - t, 1.5);
          g.strokeStyle = '#ffd08a';
          g.lineWidth = 14 * (1 - t) + 1;
          g.beginPath(); g.arc(cx, cy, Math.max(l, a) * 0.6 * e, 0, TAU); g.stroke();
          for (const p of f) {
            g.strokeStyle = p.c;
            g.lineWidth = p.r;
            const q = Math.max(0, e - 0.07);
            const queda = a * 0.35 * t * t;
            g.beginPath();
            g.moveTo(cx + p.x * q, cy + p.y * q + queda);
            g.lineTo(cx + p.x * e, cy + p.y * e + queda);
            g.stroke();
          }
        };
      }
    },
    romance: {
      nome: 'Romance', selo: '💕', dur: 2400,
      som(m) {
        [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51].forEach((f, i) => { m.nota(i * 0.17, f, 1.2, 0.26, 'triangle', 0, 0.03); m.nota(i * 0.17, f / 2, 1.1, 0.12, 'sine', 0, 0.05); });
      },
      cena(l, a) {
        const c = peca(l < 600 ? 26 : 44, () => ({ x: acaso(0, l), y: acaso(1.02, 1.5) * a, r: acaso(7, 20), v: acaso(0.9, 1.5) * a, o: acaso(0, 6), c: ['#ff6fa8', '#ff9bd2', '#ffc2dd', '#f0508c'][Math.floor(acaso(0, 4))] }));
        return (g, t) => {
          g.globalAlpha = Math.min(1, (1 - t) * 3) * 0.9;
          for (const p of c) { g.fillStyle = p.c; coracao(g, p.x + Math.sin(t * 5 + p.o) * 24, p.y - p.v * t, p.r); }
        };
      }
    },
    comedia: {
      nome: 'Comédia', selo: '😂', dur: 3200, confete: 2,
      som(m) {
        m.nota(0, 480, 0.55, 0.34, 'sine', 1900, 0.04);
        m.nota(0.62, 1500, 0.16, 0.26, 'sine', 700);
        m.nota(0.82, 220, 0.14, 0.4, 'square', 150);
        m.nota(1.0, 175, 0.24, 0.4, 'square', 110);
      }
    },
    ficcao: {
      nome: 'Ficção científica', selo: '🚀', dur: 1900,
      som(m) {
        for (const t of [0, 0.17, 0.34]) m.nota(t, 1900, 0.17, 0.22, 'sawtooth', 180);
        [220, 277.18, 329.63, 440].forEach((f, i) => m.nota(0.5 + i * 0.03, f, 1.2, 0.17, 'sawtooth', f * 1.005, 0.15));
        m.nota(0.5, 880, 1.2, 0.1, 'sine', 1760, 0.3);
      },
      cena(l, a) {
        const e = peca(110, () => ({ g: acaso(0, TAU), d: acaso(0.03, 0.5), v: acaso(0.6, 1.6), c: Math.random() < 0.3 ? '#8ab6ff' : '#d8fbff' }));
        const M = Math.hypot(l, a) / 2;
        return (g, t) => {
          const x = l * (-0.25 + 1.5 * t);
          const faixa = g.createLinearGradient(x - l * 0.16, 0, x + l * 0.16, 0);
          faixa.addColorStop(0, 'transparent');
          faixa.addColorStop(0.5, 'rgba(62,230,240,.42)');
          faixa.addColorStop(1, 'transparent');
          g.globalAlpha = 1 - t;
          g.fillStyle = faixa;
          g.fillRect(0, 0, l, a);
          g.globalAlpha = Math.min(1, (1 - t) * 2.5);
          for (const p of e) {
            const d = M * (p.d + p.v * t * t * 1.4);
            const rabo = M * 0.09 * t * p.v;
            g.strokeStyle = p.c;
            g.lineWidth = 1 + 1.6 * t;
            g.beginPath();
            g.moveTo(l / 2 + Math.cos(p.g) * d, a / 2 + Math.sin(p.g) * d);
            g.lineTo(l / 2 + Math.cos(p.g) * (d + rabo + 2), a / 2 + Math.sin(p.g) * (d + rabo + 2));
            g.stroke();
          }
        };
      }
    },
    suspense: {
      nome: 'Suspense', selo: '🔎', dur: 2300,
      som(m) {
        for (const t of [0, 0.75, 1.5]) { m.nota(t, 78, 0.2, 0.95, 'sine', 42); m.nota(t + 0.2, 66, 0.26, 0.7, 'sine', 38); }
        m.nota(0, 311.13, 2.2, 0.06, 'triangle', 329.63, 0.9);
      },
      cena(l, a) {
        const M = Math.hypot(l, a) / 2;
        return (g, t) => {
          const fase = (t * 2.3 / 0.75) % 1; // no compasso do som
          const bate = Math.exp(-fase * 7) + 0.7 * Math.exp(-Math.abs(fase - 0.3) * 14);
          const v = g.createRadialGradient(l / 2, a / 2, M * (0.5 - 0.1 * bate), l / 2, a / 2, M);
          v.addColorStop(0, 'transparent');
          v.addColorStop(1, `rgba(${Math.round(20 + 90 * bate)},0,${Math.round(24 + 16 * bate)},.92)`);
          g.globalAlpha = Math.min(1, t * 6, (1 - t) * 3);
          g.fillStyle = v;
          g.fillRect(0, 0, l, a);
        };
      }
    },
    drama: {
      nome: 'Drama', selo: '🌧️', dur: 2500,
      som(m) {
        for (const [t, f] of [[0, 440], [0.4, 523.25], [0.8, 493.88], [1.2, 329.63]]) { m.nota(t, f, 1.2, 0.34, 'triangle', 0, 0.008); m.nota(t, f * 2, 0.6, 0.06, 'sine'); }
        m.nota(0, 110, 2.3, 0.28, 'triangle');
        m.ruido(0, 2.4, 0.06, 'highpass', 4200, 0, 0.5);
      },
      cena(l, a) {
        const c = peca(l < 600 ? 80 : 150, () => ({ x: acaso(-0.1, 1.1) * l, y: acaso(0, 1), v: acaso(1.6, 2.6), t: acaso(12, 26) }));
        return (g, t) => {
          g.globalAlpha = Math.min(1, t * 5, (1 - t) * 3) * 0.6;
          g.strokeStyle = '#9cc4ff';
          g.lineWidth = 1.4;
          g.beginPath();
          for (const p of c) { const y = ((p.y + p.v * t) % 1.1) * a; g.moveTo(p.x, y); g.lineTo(p.x - p.t * 0.18, y + p.t); }
          g.stroke();
        };
      }
    },
    magia: {
      nome: 'Magia', selo: '✨', dur: 2300,
      som(m) {
        [1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02, 3135.96].forEach((f, i) => m.nota(i * 0.11, f, 0.9, 0.15, 'sine', 0, 0.004));
        [1046.5, 1318.51, 1567.98].forEach((f) => m.nota(0.9, f, 1.2, 0.12, 'sine'));
      },
      cena(l, a) {
        const p = peca(l < 600 ? 40 : 70, (i) => ({ x: acaso(0, l), y: acaso(0.3, 1.2) * a, r: acaso(4, i % 3 ? 11 : 24), bolha: i % 3 === 0, v: acaso(0.2, 0.6) * a, o: acaso(0, 6), c: ['#c9a6ff', '#8ff0dc', '#ffe9a8', '#ffb3e0'][i % 4] }));
        return (g, t) => {
          const some = Math.min(1, t * 6, (1 - t) * 3);
          for (const q of p) {
            const x = q.x + Math.sin(t * 4 + q.o) * 16;
            const y = q.y - q.v * t;
            if (q.bolha) {
              g.globalAlpha = 0.8 * some;
              g.strokeStyle = q.c;
              g.lineWidth = 1.6;
              g.beginPath(); g.arc(x, y, q.r, 0, TAU); g.stroke();
              g.fillStyle = '#fff';
              disco(g, x - q.r * 0.35, y - q.r * 0.35, q.r * 0.16);
            } else {
              g.globalAlpha = some * (0.55 + 0.45 * Math.sin(t * 16 + q.o));
              g.fillStyle = q.c;
              estrela(g, x, y, q.r);
            }
          }
        };
      }
    },
    corrida: {
      nome: 'Corrida', selo: '🏁', dur: 1700,
      som(m) {
        for (const [t, a, b, d] of [[0, 70, 165, 0.42], [0.4, 95, 220, 0.42], [0.8, 120, 300, 0.8]]) { m.nota(t, a, d, 0.36, 'sawtooth', b, 0.04); m.nota(t, a * 1.5, d, 0.14, 'square', b * 1.5, 0.04); }
        m.ruido(0.8, 0.8, 0.14, 'bandpass', 900, 2600, 0.2);
      },
      cena(l, a) {
        const c = peca(60, () => ({ x: acaso(0, 2.4) * l, y: acaso(0, a), t: acaso(0.12, 0.4) * l, v: acaso(1.6, 3.2) * l, e: acaso(1, 4), c: ['#ffffff', '#ff6b5e', '#ffd24a'][Math.floor(acaso(0, 3))] }));
        return (g, t) => {
          g.globalAlpha = Math.min(1, t * 8, (1 - t) * 3) * 0.75;
          for (const p of c) { const x = p.x + l * 0.4 - p.v * t; g.fillStyle = p.c; g.fillRect(x, p.y, p.t, p.e); }
        };
      }
    },
    tiro: {
      nome: 'Tiro', selo: '🎯', dur: 1500,
      som(m) {
        m.nota(0, 1200, 0.06, 0.2, 'square');
        m.nota(0.22, 1200, 0.06, 0.2, 'square');
        m.ruido(0.5, 0.3, 0.5, 'bandpass', 1500, 300, 0.012);
        m.nota(0.5, 200, 0.25, 0.5, 'triangle', 60, 0.012);
        m.nota(0.72, 1568, 0.6, 0.16, 'sine');
      },
      cena(l, a) {
        const x = l / 2;
        const y = a * 0.42;
        const M = Math.min(l, a);
        return (g, t) => {
          const fecha = Math.min(1, t / 0.34);
          const r = M * (0.62 - 0.4 * (1 - Math.pow(1 - fecha, 3)));
          g.globalAlpha = Math.min(1, (1 - t) * 3);
          g.strokeStyle = '#ff5b4a';
          g.lineWidth = 3;
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.moveTo(x + r * 0.6, y); g.arc(x, y, r * 0.6, 0, TAU);
          for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + i * r * 1.2, y + j * r * 1.2); g.lineTo(x + i * r * 0.75, y + j * r * 0.75); }
          g.stroke();
          if (t > 0.34) {
            const e = (t - 0.34) / 0.66;
            g.globalAlpha = 1 - e;
            g.strokeStyle = '#ffd24a';
            g.lineWidth = 6 * (1 - e) + 1;
            for (const k of [0.5, 0.9]) { g.beginPath(); g.arc(x, y, M * k * e, 0, TAU); g.stroke(); }
          }
        };
      }
    },
    puzzle: {
      nome: 'Puzzle', selo: '🧩', dur: 2000,
      som(m) {
        [392, 440, 523.25, 587.33, 659.25, 783.99].forEach((f, i) => { m.nota(i * 0.17, f, 0.12, 0.3, 'square', 0, 0.003); m.ruido(i * 0.17, 0.03, 0.2, 'highpass', 2500, 0, 0.002); });
        for (const f of [523.25, 659.25, 783.99]) m.nota(1.1, f, 0.7, 0.18, 'triangle');
      },
      cena(l, a) {
        const n = 6;
        const lado = Math.min(l / 9, 58);
        const cores = ['#5ce1e6', '#ff9bd2', '#ffd24a', '#7ee08a', '#b79bff', '#ff9a5a'];
        const p = peca(n * 2, (i) => ({ x: l / 2 + (i % n - n / 2 + 0.5) * lado, y: i < n ? a * 0.05 + lado / 2 : a * 0.95 - lado / 2, dx: acaso(-0.6, 0.6) * l, dy: (i < n ? -1 : 1) * a * 0.3, g: acaso(-4, 4), t0: (i % n) * 0.085, c: cores[i % 6] }));
        return (g, t) => {
          g.globalAlpha = Math.min(1, (1 - t) * 4);
          for (const q of p) {
            const e = Math.pow(1 - Math.min(1, Math.max(0, (t - q.t0) / 0.2)), 3);
            g.save();
            g.translate(q.x + q.dx * e, q.y + q.dy * e);
            g.rotate(q.g * e);
            g.fillStyle = q.c;
            g.fillRect(-lado / 2 + 1, -lado / 2 + 1, lado - 2, lado - 2);
            disco(g, lado / 2 - 1, 0, lado * 0.17);
            g.restore();
          }
        };
      }
    },
    plataforma: {
      nome: 'Plataforma', selo: '🪙', dur: 1700,
      som(m) {
        m.nota(0, 260, 0.24, 0.24, 'square', 620, 0.01);
        m.nota(0.32, 1108.73, 0.09, 0.22, 'square');
        m.nota(0.41, 1661.22, 0.6, 0.22, 'square');
      },
      cena(l, a) {
        const R = Math.min(l, a) * 0.05;
        const m = peca(5, (i) => ({ x: l * (0.14 + i * 0.18), t0: i * 0.09 }));
        return (g, t) => {
          g.globalAlpha = Math.min(1, (1 - t) * 4);
          for (const q of m) {
            const e = Math.min(1, Math.max(0, (t - q.t0) / 0.5));
            const y = a * 0.93 - Math.sin(Math.PI * e) * a * 0.26;
            g.save();
            g.translate(q.x, y);
            g.scale(Math.max(0.12, Math.abs(Math.cos(t * 13 + q.x))), 1);
            g.fillStyle = '#e59a12'; disco(g, 0, 0, R);
            g.fillStyle = '#ffd24a'; disco(g, 0, 0, R * 0.8);
            g.fillStyle = '#fff3bf'; g.fillRect(-R * 0.12, -R * 0.45, R * 0.24, R * 0.9);
            g.restore();
            g.fillStyle = '#7c4a2a';
            g.fillRect(q.x - R * 1.2, a * 0.96, R * 2.4, a * 0.04);
          }
        };
      }
    },
    aventura: {
      nome: 'Aventura', selo: '⚔️', dur: 2100,
      som(m) {
        for (const [t, f, d] of [[0, 392, 0.16], [0.16, 392, 0.16], [0.32, 392, 0.16], [0.48, 523.25, 0.42], [0.9, 466.16, 0.22], [1.12, 523.25, 0.9]]) for (const k of [1, 1.25, 1.5]) m.nota(t, f * k, d + 0.08, 0.13, 'sawtooth', 0, 0.02);
        m.nota(1.12, 130.81, 0.9, 0.36, 'triangle');
      },
      cena(l, a) {
        const p = peca(50, () => ({ g: acaso(0, TAU), d: acaso(0.2, 1), r: acaso(4, 11), o: acaso(0, 6) }));
        const M = Math.hypot(l, a) / 2;
        return (g, t) => {
          const y = a * 0.42;
          g.globalAlpha = Math.min(1, t * 5, (1 - t) * 2.5) * 0.26;
          g.fillStyle = '#ffd98a';
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * TAU + t * 0.7;
            g.beginPath(); g.moveTo(l / 2, y); g.arc(l / 2, y, M * 1.2, ang, ang + 0.2); g.fill();
          }
          for (const q of p) {
            g.globalAlpha = Math.min(1, (1 - t) * 2.5) * (0.5 + 0.5 * Math.sin(t * 14 + q.o));
            g.fillStyle = '#ffe9a8';
            const d = M * q.d * (0.4 + 0.6 * Math.sqrt(t));
            estrela(g, l / 2 + Math.cos(q.g) * d, y + Math.sin(q.g) * d, q.r);
          }
        };
      }
    }
  };

  /** Toca o efeito: som se `volume`, partículas se `canvas`. */
  function tocar(id, { ctx, volume, canvas, cores }) {
    const e = EFEITOS[id];
    if (!e) return false;
    if (ctx && ctx.state === 'running' && volume) e.som(mesa(ctx, volume));
    if (canvas) {
      if (e.confete) GA.fx.confete(canvas, cores, e.confete);
      else GA.fx.animar(canvas, e.dur, e.cena);
    }
    return true;
  }

  /** Só o barulhinho de rolar um dado, para o "Quem começa?". */
  function rolar({ ctx, volume }) {
    if (ctx && ctx.state === 'running' && volume) somDeDados(mesa(ctx, volume), [0, 0.12, 0.23, 0.36, 0.5, 0.66]);
  }

  GA.viva = { EFEITOS, tocar, rolar, dado, parar: pararSom };
})();
