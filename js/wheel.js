/* Vem Girar! — desenho e giro da roleta.
   O disco é desenhado uma vez no Canvas e girado por CSS transform (barato até com 300 itens). */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const core = GA.core;
  const TAU = core.TAU;
  const FONTE = 'Figtree, "Segoe UI", system-ui, sans-serif';

  class Roleta {
    constructor({ canvas, ponteiro, luzes, aoPassar }) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ponteiro = ponteiro;
      this.aoPassar = aoPassar || (() => {});
      this.fatias = [];
      this.rot = 0;
      this.destaque = -1;
      this.girando = false;
      this.angPonteiro = 0;
      this.velPonteiro = 0;
      this.criarLuzes(luzes);
      new ResizeObserver(() => this.desenhar()).observe(canvas);
    }

    /** Lâmpadas de letreiro de cinema em volta do disco. */
    criarLuzes(svg) {
      const n = 40;
      let s = '<circle cx="50" cy="50" r="47.2" class="aro"/>';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + TAU / n / 2;
        s += `<circle class="luz l${i % 4}" r=".85" cx="${(50 + 47.2 * Math.cos(a)).toFixed(3)}" cy="${(50 + 47.2 * Math.sin(a)).toFixed(3)}"/>`;
      }
      svg.innerHTML = s;
    }

    /** `cores` e `letras` trazem um valor por fatia. */
    definir(lista, usarPesos, cores, letras = []) {
      this.fatias = core.fatias(lista, usarPesos);
      this.cores = cores;
      this.letras = letras;
      const desenho = JSON.stringify([this.claro, cores, letras, this.fatias.map((f) => [f.item.titulo, f.fim])]);
      const igual = desenho === this.desenho && this.destaque < 0;
      this.desenho = desenho;
      this.destaque = -1;
      if (this.rot === 0 && this.fatias.length) this.rot = -this.fatias[0].fim / 2;
      this.aplicarRotacao();
      if (!igual) this.desenhar();
    }

    destacar(i) { this.destaque = i; this.desenhar(); }
    noPonteiro() { return this.fatias.length ? core.sobPonteiro(this.fatias, this.rot) : -1; }
    aplicarRotacao() { this.canvas.style.transform = `rotate(${this.rot}rad)`; }

    desenhar() {
      const lado = this.canvas.clientWidth;
      if (!lado) return;
      // Nítido em telas densas; o teto evita um canvas gigante em TV 4K ampliada.
      const dpr = Math.min(window.devicePixelRatio || 1, 3, Math.max(1, 2600 / lado));
      const px = Math.round(lado * dpr);
      if (this.canvas.width !== px) this.canvas.width = this.canvas.height = px;
      const g = this.ctx;
      const R = lado / 2;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, lado, lado);
      g.translate(R, R);

      const n = this.fatias.length;
      this.legivel = true;
      if (!n) {
        g.beginPath(); g.arc(0, 0, R - 1, 0, TAU);
        g.fillStyle = this.claro ? '#F7EBF6' : '#12162B'; g.fill();
        return;
      }
      const divide = n > 1 && n <= 120;
      const traco = (n > 60 ? 0.6 : this.claro ? 2 : 1.5) * Math.max(1, lado / 700);
      const apagar = (i) => { g.globalAlpha = this.destaque >= 0 && this.destaque !== i ? 0.28 : 1; };
      this.fatias.forEach((f, i) => {
        const cor = this.cores[i];
        apagar(i);
        g.beginPath();
        if (n > 1) g.moveTo(0, 0);
        g.arc(0, 0, R, f.ini, f.fim);
        g.closePath();
        g.fillStyle = cor;
        g.fill();
        if (divide) {
          // Entre fatias pretas, no neon, só uma linha clara aparece.
          g.strokeStyle = this.claro ? 'rgba(255,255,255,.95)' : cor === '#000000' ? 'rgba(238,240,255,.4)' : 'rgba(7,8,18,.6)';
          g.lineWidth = traco;
          g.stroke();
        }
      });
      // Vizinhas da mesma cor (Romance, ou um gênero filtrado) não podem virar uma fatia só: a linha entre elas é mais forte.
      if (divide) {
        this.fatias.forEach((f, i) => {
          const cor = this.cores[i];
          if (cor !== this.cores[(i + 1) % n]) return;
          g.globalAlpha = this.destaque >= 0 ? 0.28 : 1;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(R * Math.cos(f.fim), R * Math.sin(f.fim));
          g.strokeStyle = this.claro ? '#FFFFFF' : cor === '#000000' ? 'rgba(238,240,255,.6)' : 'rgba(7,8,18,.9)';
          g.lineWidth = traco * 1.8;
          g.stroke();
        });
      }
      this.fatias.forEach((f, i) => { apagar(i); this.escrever(f, this.cores[i], R, lado, this.letras[i]); });
      g.globalAlpha = 1;

      // Sombra só junto ao cubo e à borda: dá volume sem tirar contraste do texto.
      const s = g.createRadialGradient(0, 0, 0, 0, 0, R);
      const [sombra, forca] = this.claro ? ['110,70,125', 0.5] : ['7,8,18', 1];
      s.addColorStop(0, `rgba(${sombra},${0.6 * forca})`);
      s.addColorStop(0.3, `rgba(${sombra},0)`);
      s.addColorStop(0.955, `rgba(${sombra},0)`);
      s.addColorStop(1, `rgba(${sombra},${0.5 * forca})`);
      g.fillStyle = s;
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    }

    /** Texto do centro para a borda; reduz a letra e corta com reticências quando não cabe. */
    escrever(f, cor, R, lado, letra) {
      const g = this.ctx;
      const ang = Math.min(f.fim - f.ini, 1.2);
      const borda = R * 0.905;
      const cubo = R * 0.285;
      const n = this.fatias.length;
      const maximo = Math.min(lado * (n <= 12 ? 0.042 : n <= 24 ? 0.036 : 0.031), 40, ang * borda * 0.56);
      if (maximo < 5) { this.legivel = false; return; } // fatia fina demais: quem mostra o nome é o visor
      const fonte = (t) => { g.font = `600 ${t}px ${FONTE}`; };
      // A letra precisa caber na altura da fatia no ponto mais interno do texto.
      const largura = (t) => borda - Math.max(cubo, (t * 1.02) / ang);
      let tam = maximo;
      fonte(tam);
      // Título longo: primeiro encolhe até 78%, só depois corta.
      while (tam > maximo * 0.78 && tam > 9 && g.measureText(f.item.titulo).width > largura(tam)) fonte(tam -= 0.5);
      g.save();
      g.rotate((f.ini + f.fim) / 2);
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      const tinta = GA.cores.tinta(letra, cor, this.claro ? 'pastel' : 'neon');
      const contorno = GA.cores.contorno(tinta, cor);
      const titulo = this.cortar(f.item.titulo, largura(tam));
      if (contorno) {
        g.strokeStyle = contorno;
        g.lineWidth = Math.max(1.5, tam * 0.16);
        g.lineJoin = 'round';
        g.strokeText(titulo, borda, tam * 0.05);
      }
      g.fillStyle = tinta;
      g.fillText(titulo, borda, tam * 0.05);
      g.restore();
    }

    cortar(titulo, largura) {
      const g = this.ctx;
      if (g.measureText(titulo).width <= largura) return titulo;
      const letras = Array.from(titulo); // não parte emojis ao meio
      let a = 0;
      let b = letras.length;
      while (a < b) {
        const m = (a + b + 1) >> 1;
        if (g.measureText(letras.slice(0, m).join('').trimEnd() + '…').width <= largura) a = m; else b = m - 1;
      }
      return a ? letras.slice(0, a).join('').trimEnd().replace(/[:,;–-]$/, '') + '…' : '';
    }

    /**
     * Gira até a fatia `alvo`. O índice devolvido NÃO é o alvo repassado: é lido da
     * posição final do disco, então a tela e o resultado não têm como divergir.
     * `partida`, `ponto` (0 a 1 dentro da fatia) e `passou` (ms já corridos) repetem o mesmo giro em outro aparelho.
     */
    girar(alvo, { duracao, voltas, de: partida, ponto, passou = 0 }) {
      this.girando = true;
      this.destaque = -1;
      this.rot = (partida ?? this.rot) % TAU;
      this.desenhar();
      const de = this.rot;
      const ate = core.rotacaoAlvo(this.fatias[alvo], de, voltas, ponto === undefined ? undefined : () => ponto);
      const terminar = () => {
        this.rot = ate;
        this.aplicarRotacao();
        this.girando = false;
        const i = this.noPonteiro();
        this.destacar(i);
        return i;
      };
      if (!duracao || passou >= duracao) return Promise.resolve(terminar()); // movimento reduzido

      return new Promise((resolver) => {
        const inicio = performance.now() - passou;
        let anterior = performance.now();
        let ultimo = this.noPonteiro();
        let fim = false;
        const concluir = () => {
          if (fim) return;
          fim = true;
          clearTimeout(reserva);
          resolver(terminar());
          this.acalmarPonteiro();
        };
        // Com a aba em segundo plano o requestAnimationFrame para; o giro termina mesmo assim.
        const reserva = setTimeout(concluir, duracao - passou + 400);
        const quadro = (agora) => {
          if (fim) return;
          const t = (agora - inicio) / duracao;
          if (t >= 1) return concluir();
          this.rot = de + (ate - de) * core.curva(t);
          this.aplicarRotacao();
          const i = this.noPonteiro();
          if (i !== ultimo) {
            ultimo = i;
            this.velPonteiro = -950; // a divisória empurra a ponta para baixo
            this.aoPassar(this.fatias[i].item, t);
          }
          this.moverPonteiro((agora - anterior) / 1000);
          anterior = agora;
          requestAnimationFrame(quadro);
        };
        requestAnimationFrame(quadro);
      });
    }

    /** Mola amortecida: o ponteiro volta ao lugar depois de cada batida. */
    moverPonteiro(dt) {
      const passo = Math.min(dt, 0.034) / 4;
      for (let i = 0; i < 4; i++) {
        this.velPonteiro += (-1500 * this.angPonteiro - 34 * this.velPonteiro) * passo;
        this.angPonteiro = Math.max(-24, Math.min(8, this.angPonteiro + this.velPonteiro * passo));
      }
      this.ponteiro.style.transform = `rotate(${this.angPonteiro.toFixed(2)}deg)`;
    }

    acalmarPonteiro() {
      let anterior = performance.now();
      const quadro = (agora) => {
        if (this.girando) return;
        this.moverPonteiro((agora - anterior) / 1000);
        anterior = agora;
        if (Math.abs(this.angPonteiro) > 0.05 || Math.abs(this.velPonteiro) > 1) return requestAnimationFrame(quadro);
        this.angPonteiro = this.velPonteiro = 0;
        this.ponteiro.style.transform = '';
      };
      requestAnimationFrame(quadro);
    }
  }

  GA.Roleta = Roleta;
})();
