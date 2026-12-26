/* Vem Girar! — som (Web Audio) e confete (Canvas), sem bibliotecas. */
(function () {
  'use strict';
  const GA = globalThis.GA;

  /* ---------- Som ---------- */
  let audio = null;
  let ultimoClique = 0;

  /** Chamado dentro de um clique/tecla: navegadores só liberam áudio após interação. */
  function acordar() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audio && Ctx) audio = new Ctx();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    } catch (_) {
      audio = null; // sem suporte a áudio: o app segue mudo
    }
  }

  function nota(freq, inicio, dur, volume, tipo) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, inicio);
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), inicio + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
    o.connect(g).connect(audio.destination);
    o.start(inicio);
    o.stop(inicio + dur + 0.02);
    return o;
  }

  function clique(volume) {
    if (!audio || audio.state !== 'running' || !volume) return;
    const t = audio.currentTime;
    if (t - ultimoClique < 0.032) return; // no pico da velocidade viraria um zumbido
    ultimoClique = t;
    nota(1500, t, 0.035, volume * 0.22, 'triangle').frequency.exponentialRampToValueAtTime(520, t + 0.03);
  }

  function vitoria(volume) {
    if (!audio || audio.state !== 'running' || !volume) return;
    const t = audio.currentTime + 0.02;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      nota(f, t + i * 0.09, 0.5, volume * 0.2, 'triangle');
      nota(f * 2, t + i * 0.09, 0.3, volume * 0.05, 'sine');
    });
  }

  /* ---------- Confete ---------- */
  let animacao = 0;

  /** Animação curta: `cena(largura, altura)` devolve quem desenha cada instante, de 0 a 1. */
  function animar(canvas, duracao, cena) {
    pararConfete(canvas);
    const escala = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * escala;
    canvas.height = h * escala;
    const g = canvas.getContext('2d');
    const desenhar = cena(w, h);
    const inicio = performance.now();
    const quadro = (agora) => {
      const t = Math.max(0, agora - inicio) / duracao;
      g.setTransform(escala, 0, 0, escala, 0, 0);
      g.clearRect(0, 0, w, h);
      if (t >= 1) return;
      g.globalAlpha = 1;
      desenhar(g, t);
      animacao = requestAnimationFrame(quadro);
    };
    animacao = requestAnimationFrame(quadro);
  }

  function confete(canvas, cores, reforco) {
    pararConfete(canvas);
    const w = (canvas.width = canvas.clientWidth);
    const h = (canvas.height = canvas.clientHeight);
    if (!w || !h) return;
    const g = canvas.getContext('2d');
    const acaso = (a, b) => a + Math.random() * (b - a);
    const pecas = Array.from({ length: (w < 600 ? 70 : 120) * (reforco || 1) }, (_, i) => {
      const esquerda = i % 2 === 0; // dois canhões, um em cada canto de baixo
      return {
        x: esquerda ? -10 : w + 10, y: h * 0.85,
        vx: (esquerda ? 1 : -1) * acaso(0.15, 0.85) * Math.min(w, 1100), vy: -acaso(0.75, 1.45) * h,
        a: acaso(0, 6.3), va: acaso(-9, 9), t: acaso(5, 10), cor: cores[i % cores.length]
      };
    });
    const inicio = performance.now();
    let antes = inicio;
    const quadro = (agora) => {
      const dt = Math.min((agora - antes) / 1000, 0.04);
      const idade = (agora - inicio) / 1000;
      antes = agora;
      g.clearRect(0, 0, w, h);
      if (idade > 3.4) return;
      g.globalAlpha = Math.min(1, (3.4 - idade) / 0.8);
      for (const p of pecas) {
        p.vy += h * 1.15 * dt;
        p.vx *= 1 - 0.9 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        g.scale(1, Math.cos(p.a * 1.7)); // papel virando no ar
        g.fillStyle = p.cor;
        g.fillRect(-p.t / 2, -p.t / 3, p.t, p.t * 0.66);
        g.restore();
      }
      animacao = requestAnimationFrame(quadro);
    };
    animacao = requestAnimationFrame(quadro);
  }

  function pararConfete(canvas) {
    cancelAnimationFrame(animacao);
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  }

  GA.fx = { acordar, clique, vitoria, confete, animar, pararConfete, contexto: () => audio };
})();
