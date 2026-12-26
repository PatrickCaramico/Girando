/* Vem Girar! — interface: liga os dados (core.js), a roleta (wheel.js) e os efeitos (fx.js). */
(function () {
  'use strict';
  const GA = globalThis.GA;
  // Rede instável no meio de uma atualização pode juntar a página de uma versão com o código de outra: carrega de novo, uma vez.
  try {
    const M = 'giraai:mistura';
    if (document.documentElement.dataset.versao === GA.VERSAO_APP) sessionStorage.removeItem(M);
    else if (!sessionStorage.getItem(M)) { sessionStorage.setItem(M, '1'); location.reload(); return; }
  } catch (_) { /* sem sessão guardada: segue como está */ }
  const { core, fx, cores, generos, viva, ideias, decisao, listas, tabuleiro } = GA;
  const $ = (id) => document.getElementById(id);
  const MS_GIRO = { rapido: 2600, normal: 5200, lento: 8500 };
  const VOLTAS = { rapido: 4, normal: 7, lento: 10 };
  const ROTULO_ACAO = {
    pendente: () => 'Sem decisão', aceito: () => 'Aceito', vetado: () => 'Vetado', regirado: () => 'Girado de novo',
    feito: (r) => (r.subtipo === 'tabuleiro' ? 'Partida registrada' : 'Marcado como ' + r.feito), removido: () => 'Removido'
  };

  /* ================= Estado ================= */
  // localStorage pode estar bloqueado (modo privado restrito): o app segue em memória e avisa.
  const armazem = (() => {
    try { localStorage.getItem('x'); return localStorage; } catch (_) {
      const m = new Map();
      return { falso: true, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
    }
  })();

  const carga = core.carregar(armazem);
  let estado = carga.estado;
  let avisouFalha = false;

  // Filtros e vetos valem "só para hoje": ficam na sessão da aba e não entram no backup.
  const CHAVE_SESSAO = 'giraai:sessao:2'; // a 1.0 e a 2.0 usam 'giraai:sessao' e apagariam o que não conhecem
  const sessao = lerSessao();
  // Preferências de visualização da lista, por roleta, só em memória.
  const visoes = {};
  const vis = () => visoes[estado.aba] || (visoes[estado.aba] = { busca: '', plataforma: '*', status: 'todos' });

  let girando = false;
  let resultado = null; // { item, historicoId, modo: 'normal' | 'saiu' | 'final' }
  let porTeclado = false;
  let versaoNova = ''; // publicada depois que esta página abriu

  const definicao = () => estado.definicoes.find((d) => d.id === estado.aba);
  const info = () => core.descrever(definicao());
  const tema = () => document.documentElement.dataset.tema || 'neon';
  const tinta = (cor) => cores.destaque(cor, tema());
  /** Etiqueta na cor do gênero, com a letra escolhida para ele. */
  const etiqueta = (tag, letra = estado.config.letras[generos.chave(tag)]) => {
    const fundo = generos.cor(tag, tema());
    const tx = cores.tinta(letra, fundo, tema());
    return `<span class="etiqueta" style="--g:${fundo};--gt:${tx};--gc:${cores.contorno(tx, fundo) || 'transparent'}">${esc(tag)}</span>`;
  };
  const ponto = (tag) => `<i class="ponto" style="--g:${generos.cor(tag, tema())}"></i>`;
  const rol = () => estado.roletas[estado.aba];
  const ses = () => sessao[estado.aba] || (sessao[estado.aba] = { vetos: [], filtros: core.filtrosVazios() });
  /** Jogos de tabuleiro: jogar não tira da roleta, e não há plataforma. */
  const ehMesa = () => decisao.ehMesa(definicao());
  const plataformas = () => (ehMesa() ? core.SEM_ONDE : estado.plataformas[info().tipo]);
  const efeitoDe = (item) => (ehMesa() ? 'mesa' : generos.efeito(item));
  const achar = (id) => rol().itens.find((i) => i.id === id);
  /** Eliminação e melhor de 3 nunca acontecem juntas. */
  const disputa = () => rol().eliminacao || rol().duelo;
  const encerrarDisputa = () => { rol().eliminacao = null; rol().duelo = null; };
  /** Na sessão ao vivo todos veem a mesma roda: { rid, ids, pesos }, enviada por quem girou. */
  let mesa = null;
  const naMesa = () => mesa && mesa.rid === estado.aba && !disputa();
  function participantes() {
    const p = core.participantes(rol(), ses().filtros, ses().vetos);
    if (naMesa() && mesa.ids) p.lista = mesa.ids.map((id) => achar(id)).filter(Boolean);
    return p;
  }
  /** Pesos da roda e do sorteio: chances puras, prioridades, ou a chance inteligente quando ligada. */
  function chances() {
    const r = rol();
    const { esquecidos, surpresa } = ses().filtros;
    const inteligente = r.config.pesoInteligente === true;
    const estreia = ehMesa() && r.config.pesoEstreia === true;
    return r.duelo || (!esquecidos && !inteligente && !surpresa && !estreia) ? null : decisao.chances(estado, r, { esquecidos, inteligente, surpresa, estreia });
  }
  function pesos() {
    if (naMesa() && mesa.ids) return (i) => mesa.pesos.get(i.id) || 1;
    const c = chances();
    return c ? (i) => c(i).peso : core.usaPesos(rol());
  }
  /** Pontos em que as outras telas (telas-*.js) acrescentam a parte delas. */
  const ganchos = { desenhar: [], resultado: [], fechouResultado: [], feito: [], partida: [], comeca: [], salvar: [], abriuItem: [], decidiu: [], ampliou: [], parou: [], trocouEstado: [] };
  const avisar = (nome, ...a) => ganchos[nome].forEach((f) => f(...a));

  function lerSessao() {
    let b = {};
    try { b = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO)) || {}; } catch (_) { /* sessão nova */ }
    const s = {};
    for (const { id } of estado.definicoes) {
      const o = b[id] || {};
      const textos = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []);
      s[id] = {
        vetos: textos(o.vetos),
        filtros: core.limparFiltros(o.filtros)
      };
    }
    return s;
  }

  function salvar() {
    avisar('salvar');
    try {
      armazem.setItem(core.CHAVE, JSON.stringify(estado));
      avisouFalha = false;
    } catch (_) {
      if (!avisouFalha) toast('Não consegui salvar neste navegador. Baixe um backup para não perder as mudanças.');
      avisouFalha = true;
    }
  }
  function salvarSessao() {
    try { sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao)); } catch (_) { /* opcional */ }
  }
  /** Toda mudança passa por aqui: grava e redesenha. */
  function mudou() { salvar(); salvarSessao(); desenharTudo(); }

  /* ================= Utilidades de tela ================= */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icone = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const dataCurta = (iso) => new Date(iso).toLocaleDateString('pt-BR');
  const estrelas = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const alfabetica = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base', numeric: true });

  /** `outra`: { rotulo, fazer }, um segundo botão que não desfaz nada. */
  function toast(msg, desfazer, outra) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>`;
    if (desfazer) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Desfazer';
      b.onclick = () => { el.remove(); if (!girando) { desfazer(); mudou(); } };
      el.append(b);
    }
    if (outra) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = outra.rotulo;
      b.onclick = () => { el.remove(); if (!girando) outra.fazer(); };
      el.append(b);
    }
    const caixa = $('toasts');
    // Com uma janela aberta, só o que está dentro dela aparece e responde.
    const topo = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
    if (caixa.parentNode !== topo) topo.append(caixa);
    caixa.append(el);
    while (caixa.children.length > 3) caixa.firstChild.remove();
    // Some sozinho, mas espera enquanto o mouse ou o foco estiverem nele.
    const sair = () => (el.matches(':hover, :focus-within') ? setTimeout(sair, 1500) : el.remove());
    setTimeout(sair, desfazer || outra ? 8000 : 4000);
  }

  /** Um "Desfazer" antigo não pode agir sobre dados que já foram trocados por inteiro. */
  function limparAvisos() { $('toasts').innerHTML = ''; }

  document.addEventListener('close', (ev) => { if (ev.target.contains($('toasts'))) document.body.append($('toasts')); }, true);

  function abrir(id) { const d = $(id); if (!d.open) d.showModal(); return d; }

  function confirmar(titulo, texto, ok) {
    const d = $('dlg-confirmar');
    $('conf-titulo').textContent = titulo;
    $('conf-texto').textContent = texto;
    $('conf-ok').textContent = ok;
    d.showModal();
    // Responde no próprio botão ou no Esc; o evento "close" pode atrasar com a aba em segundo plano.
    return new Promise((resolver) => {
      d.querySelector('form').onsubmit = (ev) => resolver(!!ev.submitter && ev.submitter.value === 'sim');
      d.oncancel = () => resolver(false);
    });
  }

  /** Cria uma janela no mesmo molde das que estão no index.html. */
  function janela(id, titulo, corpo, { pequena, rodape, form, leve = !form } = {}) {
    const d = document.createElement('dialog');
    d.className = 'janela' + (pequena ? ' pequena' : '');
    d.id = id;
    d.setAttribute('aria-labelledby', id + '-cabeca');
    if (leve) d.dataset.leve = '';
    const miolo = `<header><h2 id="${id}-cabeca">${titulo}</h2><button class="icone" type="button" data-fechar aria-label="Fechar">${icone('fechar')}</button></header><div class="janela-corpo">${corpo}</div>${rodape ? `<footer>${rodape}</footer>` : ''}`;
    d.innerHTML = form ? `<form id="${form}" autocomplete="off" novalidate>${miolo}</form>` : miolo;
    document.body.insertBefore(d, $('dlg-confirmar'));
    return d;
  }

  function baixar(nome, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  /* ================= Desenho ================= */
  const roleta = new GA.Roleta({
    canvas: $('disco'), ponteiro: $('ponteiro'), luzes: $('luzes'),
    aoPassar: (item, t) => {
      if (estado.config.viva && t > 0.3) acenderGenero(item);
      $('visor').textContent = item.titulo;
      if (estado.config.som) fx.clique(estado.config.volume);
    }
  });

  /** Brilho e lâmpadas na cor da fatia que passa pelo ponteiro: só repete o que já se vê ali. */
  let ultimaLuz = 0;
  function acenderGenero(item, ja) {
    const agora = performance.now();
    if (!ja && agora - ultimaLuz < 90) return; // no pico da velocidade viraria estroboscópio
    ultimaLuz = agora;
    const g = item && generos.principal(item);
    const s = $('roda').style;
    if (!g) { s.removeProperty('--brilho-giro'); s.removeProperty('--luz-giro'); return; }
    const [h, sat, l] = cores.paraHsl(generos.cor(g, tema())); // preto não tem matiz: o brilho do Terror sai vermelho
    s.setProperty('--brilho-giro', cores.rgb(cores.hsl(h, Math.max(sat, 60), Math.max(l, 52))));
    s.setProperty('--luz-giro', cores.hsl(h, 90, tema() === 'pastel' ? 62 : 76));
  }

  function desenharTudo() {
    $('aviso-versao').hidden = !versaoNova || girando;
    $('btn-viva').setAttribute('aria-pressed', String(estado.config.viva));
    pintar();
    desenharAbas();
    desenharSom();
    desenharFiltros();
    if (!girando) desenharRoda();
    desenharLista();
    if ($('dlg-historico').open) desenharHistorico();
    avisar('desenhar');
  }

  /** Aplica tema, tamanho da lista e a cor de destaque da roleta aberta. */
  const sistemaClaro = matchMedia('(prefers-color-scheme: light)');
  function pintar() {
    const t = estado.config.tema;
    const claro = t === 'pastel' || (t === 'auto' && sistemaClaro.matches);
    document.documentElement.dataset.tema = claro ? 'pastel' : 'neon';
    document.documentElement.dataset.densidade = estado.config.densidade;
    document.querySelector('meta[name="theme-color"]').content = claro ? '#ffffff' : '#070812';
    roleta.claro = claro;
    const c = tinta(info().cor);
    const raiz = document.documentElement.style;
    raiz.setProperty('--destaque', c.destaque);
    raiz.setProperty('--destaque-2', c.destaque2);
    raiz.setProperty('--destaque-texto', c.texto);
    raiz.setProperty('--brilho', c.brilho);
  }

  function desenharAbas() {
    const nav = $('abas');
    const antes = nav.dataset.atual;
    trocarHtml(nav, estado.definicoes.map((d) => {
      const c = tinta(d.cor);
      return `<button class="aba" type="button" data-id="${d.id}" data-chave="${d.id}" aria-current="${d.id === estado.aba}" style="--cor:${c.destaque};--cor-texto:${c.texto}"><b>${d.icone ? icone(d.icone) : ''}${esc(d.nome)}</b><span>${esc(d.sub)}</span></button>`;
    }).join(''));
    if (antes !== estado.aba) {
      nav.dataset.atual = estado.aba;
      const b = nav.querySelector('[aria-current="true"]');
      nav.scrollLeft = b.offsetLeft - nav.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2;
    }
    $('pergunta').textContent = info().pergunta;
  }

  function desenharSom() {
    const b = $('btn-som');
    const s = estado.config.som;
    b.innerHTML = icone(s ? 'som' : 'mudo');
    b.setAttribute('aria-label', s ? 'Desligar som' : 'Ligar som');
    b.title = s ? 'Som ligado' : 'Som desligado';
    const claro = tema() === 'pastel';
    const rotulo = claro ? 'Mudar para o tema neon' : 'Mudar para o tema pastel';
    $('btn-tema').innerHTML = icone(claro ? 'lua' : 'sol');
    $('btn-tema').setAttribute('aria-label', rotulo);
    $('btn-tema').title = rotulo;
  }

  /** Redesenhar troca os botões; devolve o foco ao botão equivalente. */
  function trocarHtml(el, html) {
    const f = document.activeElement;
    const chave = el.contains(f) && f.dataset.chave;
    el.innerHTML = html;
    if (chave) {
      const novo = [...el.querySelectorAll('[data-chave]')].find((x) => x.dataset.chave === chave);
      if (novo) novo.focus({ preventScroll: true });
    }
  }

  function desenharFiltros() {
    const f = ses().filtros;
    const jogos = info().tipo === 'jogos';
    const series = info().subtipo === 'series';
    const mesaPosta = ehMesa();
    const base = rol().itens.filter((i) => i.ativo && (f.incluirFeitos || !i.feitoEm) && (f.incluirFora || !i.situacao));
    const contar = new Map();
    const tags = new Map();
    for (const i of base) {
      contar.set(i.plataforma, (contar.get(i.plataforma) || 0) + 1);
      for (const t of i.tags) {
        const n = core.normalizar(t);
        const v = tags.get(n) || { nome: t, n: 0 };
        v.n++;
        tags.set(n, v);
      }
    }
    // Um filtro escolhido continua visível mesmo que o último item dele tenha saído.
    f.plataformas.forEach((p) => contar.has(p) || contar.set(p, 0));
    f.tags.forEach((t) => tags.has(t) || tags.set(t, { nome: t, n: 0 }));

    const chip = (tipo, valor, nome, n, on) =>
      `<button class="chip" type="button" data-${tipo}="${esc(valor)}" data-chave="${tipo}:${esc(valor)}" aria-pressed="${on}">${esc(nome)} <small>${n}</small></button>`;
    $('bloco-plataformas').hidden = mesaPosta || contar.size < 2 && !f.plataformas.length;
    trocarHtml($('chips-plataforma'), [...contar]
      .sort((a, b) => (a[0] === '') - (b[0] === '') || b[1] - a[1] || alfabetica(a[0], b[0]))
      .map(([p, n]) => chip('plataforma', p, p || info().semOnde, n, f.plataformas.includes(p))).join(''));
    trocarHtml($('chips-tag'), tags.size ? [...tags]
      .sort((a, b) => alfabetica(a[1].nome, b[1].nome))
      .map(([k, v]) => chip('tag', k, v.nome, v.n, f.tags.includes(k))).join('')
      : `<p>Edite os itens e informe ${mesaPosta ? 'as categorias' : 'os gêneros'} para filtrar por aqui.</p>`);
    $('rotulo-generos').textContent = mesaPosta ? 'Categorias' : 'Gêneros';
    $('rotulo-genero-filtro').textContent = mesaPosta ? 'Categoria' : 'Gênero';
    for (const id of ['bloco-complexidade', 'linha-fora']) $(id).hidden = !mesaPosta;
    $('linha-feitos').hidden = mesaPosta;
    trocarHtml($('chips-complexidade'), Object.entries(core.COMPLEXIDADES).map(([k, n]) => chip('complexidade', k, n, base.filter((i) => i.complexidade === k).length, f.complexidade.includes(k))).join(''));
    $('filtro-fora').checked = f.incluirFora;

    const opcoes = mesaPosta ? [[15, 'Até 15 min'], [30, 'Até 30 min'], [45, 'Até 45 min'], [60, 'Até 1h'], [90, 'Até 1h30'], [120, 'Até 2h'], [180, 'Até 3h']]
      : jogos ? [[5, 'Até 5 h'], [10, 'Até 10 h'], [20, 'Até 20 h'], [40, 'Até 40 h']]
      : series ? [[25, 'Até 25 min'], [45, 'Até 45 min'], [60, 'Até 1h'], [90, 'Até 1h30']]
      : [[90, 'Até 1h30'], [120, 'Até 2h'], [150, 'Até 2h30'], [180, 'Até 3h']];
    $('filtro-duracao').innerHTML = '<option value="">Qualquer duração</option>' +
      opcoes.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
    $('filtro-duracao').value = f.duracaoMax || '';
    $('filtro-sem-duracao').checked = f.semDuracao;
    $('filtro-sem-duracao').disabled = !f.duracaoMax;
    $('filtro-feitos').checked = f.incluirFeitos;
    $('filtro-dublado').checked = f.dublado;
    $('linha-dublado').hidden = jogos || info().tipo === 'livre';
    $('rotulo-feitos').textContent = `Incluir já ${info().feitos.toLowerCase()}`;
    // Na eliminação o grupo está congelado: filtrar no meio mudaria a disputa.
    const travado = !!disputa();
    const ligados = travado ? [] : [
      ...f.plataformas.map((p) => ['plataforma:' + p, p || info().semOnde]),
      ...f.tags.map((t) => ['tag:' + t, (tags.get(t) || {}).nome || nomeTag(t) || t]),
      f.duracaoMax && ['duracaoMax', `Até ${core.formatarDuracao(f.duracaoMax, info().especie)}`],
      ...f.complexidade.map((c) => ['complexidade:' + c, core.COMPLEXIDADES[c]]),
      f.incluirFora && ['incluirFora', 'Com emprestados e por comprar'],
      f.dublado && ['dublado', 'Só dublado'],
      f.andamento && ['andamento', f.andamento === 'sim' ? 'Em andamento' : 'Só novidades'],
      f.esquecidos && ['esquecidos', 'Esquecidos com mais chance'],
      f.surpresa && ['surpresa', 'Quem nunca saiu com mais chance'],
      f.incluirFeitos && ['incluirFeitos', `Com os já ${info().feitos.toLowerCase()}`]
    ].filter(Boolean);
    trocarHtml($('chips-ativos'), ligados.map(([k, nome]) =>
      `<button class="chip ligado" type="button" data-tirar="${esc(k)}" data-chave="f:${esc(k)}" aria-label="Tirar o filtro ${esc(nome)}">${esc(nome)}${icone('fechar')}</button>`).join('') +
      (ligados.length > 1 ? '<button class="chip" type="button" data-acao="limpar-filtros" data-chave="f:limpar">Limpar</button>' : ''));
    $('btn-filtros').hidden = travado;
    if (travado) fecharSuspensos();
    $('quantos').hidden = !mesaPosta || travado;
    $('quantos-valor').textContent = !f.jogadores ? 'Tanto faz' : f.jogadores >= 10 ? '10+' : f.jogadores;
    $('quantos').querySelector('[data-quantos="-1"]').disabled = !f.jogadores;
    $('quantos').querySelector('[data-quantos="1"]').disabled = f.jogadores >= 10;
    $('filtros').hidden = !rol().itens.length;
  }
  const nomeTag = (t) => Object.keys(generos.GENEROS).find((g) => core.normalizar(g) === t);
  const SUSPENSOS = { 'btn-filtros': 'filtros-extra', 'btn-generos': 'generos-extra' };
  /** Fecha os quadros que abrem por cima da roleta. Devolve o botão do que estava aberto. */
  function fecharSuspensos(menos) {
    let fechou = null;
    for (const [b, alvo] of Object.entries(SUSPENSOS)) {
      if (b === menos || $(alvo).hidden) continue;
      $(alvo).hidden = true;
      $(b).setAttribute('aria-expanded', 'false');
      fechou = $(b);
    }
    return fechou;
  }

  function desenharRoda() {
    const r = rol();
    const p = participantes();
    const e = disputa();
    const d = r.duelo;
    const { paleta } = tinta(info().cor);
    const op = { tema: tema(), porGenero: estado.config.coresGenero, letras: estado.config.letras, filtro: e ? [] : ses().filtros.tags, paleta: d ? paleta.slice(0, 2) : paleta };
    roleta.definir(p.lista, pesos(), generos.coresDasFatias(p.lista, op), generos.letrasDasFatias(p.lista, op));
    desenharLegenda(p.lista, !!e);
    const vazia = !p.lista.length;
    $('btn-girar').hidden = vazia;
    $('ponteiro').style.visibility = vazia ? 'hidden' : '';
    // Com fatias finas demais para texto, o visor diz quem está sob o ponteiro.
    $('visor').textContent = vazia || roleta.legivel ? '' : p.lista[roleta.noPonteiro()].titulo;
    $('disco').setAttribute('aria-label', `Roleta ${info().nome} com ${plural(d ? p.base.length : p.lista.length, 'opção', 'opções')}`);

    const v = $('roda-vazia');
    v.hidden = !vazia;
    if (vazia) {
      const semItens = !r.itens.length;
      const pendentes = r.itens.some((i) => !i.feitoEm && i.ativo && !i.situacao);
      const { jogadores } = ses().filtros;
      if (e) v.innerHTML = '<strong>A disputa ficou sem opções</strong><button class="btn cheio" type="button" data-acao="disputa-encerrar">Encerrar disputa</button>';
      else if (semItens) v.innerHTML = `<strong>Esta roleta está esperando a estreia</strong><p>${esc(info().vazio)}</p><button class="btn cheio" type="button" data-acao="novo">Adicionar o primeiro</button>`;
      else if (ehMesa() && jogadores && p.foraDaMesa + p.semJogadores === p.base.length && p.base.length) v.innerHTML = `<strong>Nenhum jogo daqui serve para ${tabuleiro.gente(jogadores)}</strong><p>Mude o número ali em cima ou procure um nas ideias.</p><button class="btn cheio" type="button" data-acao="limpar-tudo">Mostrar todos</button>`;
      else if (pendentes || core.temFiltro(ses().filtros)) v.innerHTML = '<strong>Nada passa nesses filtros</strong><p>Afrouxe a escolha e a roleta volta na hora.</p><button class="btn cheio" type="button" data-acao="limpar-tudo">Limpar filtros</button>';
      else if (ehMesa()) v.innerHTML = '<strong>Prateleira vazia por hoje</strong><p>Tudo está desativado, emprestado ou por comprar.</p>';
      else v.innerHTML = `<strong>Ninguém na fila</strong><p>Tudo está desativado ou já foi ${info().feito}. Reative algo na lista ou adicione novidades.</p>`;
    }

    // Quem participa e por que alguém ficou de fora
    const partes = [];
    if (!e && r.itens.length) {
      if (p.semDuracao) partes.push(`<span>${plural(p.semDuracao, 'sem duração informada', 'sem duração informada')} de fora</span>`);
      if (p.esperando) partes.push(`<span>${plural(p.esperando, 'continuação esperando', 'continuações esperando')} a parte anterior</span><button type="button" data-acao="ignorar-ordem">Sortear mesmo assim</button>`);
      else if (r.config.sagas === false && core.esperandoSaga(r.itens).size) partes.push('<button type="button" data-acao="respeitar-ordem">Respeitar a ordem das sagas</button>');
      if (p.foraDeCasa && ehMesa()) partes.push(`<span>${plural(p.foraDeCasa, 'emprestado ou por comprar', 'emprestados ou por comprar')} de fora</span><button type="button" data-acao="incluir-fora">Incluir</button>`);
      if (chances()) partes.push(`<span>${icone('viva')} chances ajustadas</span><button type="button" data-abre="chances">Ver por quê</button>`);
      if (p.vetados) partes.push(`<button type="button" data-acao="limpar-vetos">Devolver ${plural(p.vetados, 'vetado', 'vetados')}</button>`);
      if (p.recentes) partes.push(`<span>${plural(p.recentes, 'sorteado há pouco descansando', 'sorteados há pouco descansando')}</span>`);
    }
    $('participando').innerHTML = partes.join('');
    $('participando').hidden = !partes.length;
    $('contador').innerHTML = e || !r.itens.length ? '' : `<strong>${p.lista.length}</strong> de ${p.base.length} na roleta${tabuleiro.porque(p, ses().filtros.jogadores)}`;
    $('contador').hidden = !$('contador').innerHTML;
    $('btn-sairam').querySelector('span').textContent = `Já saíram${r.historico.length ? ` · ${r.historico.length}` : ''}`;

    $('faixa-eliminacao').hidden = !e;
    $('roda').classList.toggle('com-faixa', !!e);
    if (e) {
      $('nome-disputa').textContent = d ? 'Melhor de 3' : 'Modo eliminação';
      $('btn-restaurar').textContent = d ? 'Zerar placar' : 'Restaurar todos';
      $('texto-eliminacao').textContent = d
        ? (p.base.length === 2 ? `${p.base[0].titulo} ${d.placar[0]} × ${d.placar[1]} ${p.base[1].titulo}` : '')
        : (p.lista.length === 1 ? 'temos um vencedor' : `restam ${p.lista.length} de ${p.base.length}`);
    }
    for (const b of [$('btn-eliminacao'), $('btn-duelo')]) {
      b.hidden = !!e;
      b.disabled = p.lista.length < 2;
    }
  }

  /** Gêneros na roleta. Conta sem o filtro de gênero, para dar para trocar de um para outro. */
  function desenharLegenda(lista, travada) {
    const f = ses().filtros;
    const todos = travada || !f.tags.length ? lista : core.participantes(rol(), { ...f, tags: [] }, ses().vetos).lista;
    const g = generos.resumo(todos);
    const mostra = estado.config.coresGenero && g.some((x) => x.nome);
    $('btn-generos').hidden = !mostra;
    if (!mostra && !$('generos-extra').hidden) fecharSuspensos();
    trocarHtml($('legenda'), !mostra ? '' : g.map((x) => {
      const miolo = `${x.nome ? ponto(x.nome) : ''}${esc(x.nome || 'Sem gênero')} <small>${x.n}</small>`;
      return travada || !x.nome ? `<span>${miolo}</span>`
        : `<button type="button" data-tags="${esc(x.tags.join('|'))}" data-chave="leg:${esc(x.nome)}" aria-pressed="${x.tags.every((t) => f.tags.includes(t))}" title="Filtrar por ${esc(x.nome)}">${miolo}</button>`;
    }).join(''));
  }

  /** `semGenero`: o gênero principal já aparece em outro lugar. */
  function metaDoItem(i, semGenero) {
    const partes = [];
    const mesaPosta = ehMesa();
    const [genero, ...outros] = i.tags;
    if (genero && !semGenero) partes.push(`<span class="genero">${ponto(genero)}${esc(genero)}</span>`);
    if (i.plataforma) partes.push(esc(i.plataforma));
    if (mesaPosta) partes.push(...tabuleiro.ficha(i, !semGenero).map((x) => `<span class="inteiro">${esc(x)}</span>`));
    else if (i.duracao) partes.push(core.formatarDuracao(i.duracao, info().especie));
    if (i.andamento) partes.push(`<span class="andamento">${esc(textoAndamento(i))}</span>`);
    if (i.notas && Object.keys(i.notas).length > 1) partes.push(Object.entries(i.notas).map(([n, v]) => `${esc(n)} ${v}`).join(', '));
    if (i.saga) partes.push(`${esc(i.saga)}${i.ordem ? `, parte ${String(i.ordem).replace('.', ',')}` : ''}`);
    if (i.quem && i.quem !== eu()) partes.push(`de ${esc(i.quem)}`);
    if (i.audio) partes.push(i.audio === 'dub' ? 'Dublado' : 'Legendado');
    if (outros.length && !(mesaPosta && !semGenero)) partes.push(outros.map(esc).join(', '));
    if (mesaPosta) partes.push(...tabuleiro.vivencia(i).map(esc));
    return partes;
  }

  function textoAndamento({ andamento: a }) {
    const p = [];
    if (a.temporada || a.episodio) p.push([a.temporada && `T${a.temporada}`, a.episodio && `E${a.episodio}`].filter(Boolean).join(' '));
    if (a.horas) p.push(`${String(a.horas).replace('.', ',')} h jogadas`);
    if (a.progresso) p.push(`${a.progresso}%`);
    return p.length ? `Em andamento: ${p.join(', ')}` : 'Em andamento';
  }
  /** Partes da mesma saga ficam juntas e em ordem, no lugar da primeira que aparecer. */
  function juntarSagas(itens) {
    const grupos = new Map();
    for (const i of itens) if (i.saga && i.ordem) { const k = core.normalizar(i.saga); grupos.set(k, [...(grupos.get(k) || []), i]); }
    const saida = [];
    const postas = new Set();
    for (const i of itens) {
      const g = i.saga && i.ordem ? grupos.get(core.normalizar(i.saga)) : null;
      if (!g || g.length < 2) saida.push(i);
      else if (!postas.has(g)) { postas.add(g); saida.push(...g.sort((a, b) => a.ordem - b.ordem)); }
    }
    return { itens: saida, emSaga: (i) => i.saga && i.ordem && (grupos.get(core.normalizar(i.saga)) || []).length > 1 };
  }

  let organizando = null; // Set com os marcados, enquanto a pessoa organiza a lista
  function desenharLista() {
    const r = rol();
    const v = vis();
    const grupos = {
      todos: r.itens,
      ativos: r.itens.filter((i) => i.ativo && !i.feitoEm),
      pausados: r.itens.filter((i) => !i.ativo && !i.feitoEm),
      feitos: r.itens.filter((i) => i.feitoEm).sort((a, b) => b.feitoEm.localeCompare(a.feitoEm))
    };
    const fila = juntarSagas(r.itens.filter((i) => !i.feitoEm));
    grupos.todos = [...fila.itens, ...grupos.feitos];
    grupos.ativos = fila.itens.filter((i) => i.ativo && !i.situacao);
    const mesaPosta = ehMesa();
    if (mesaPosta) {
      grupos.pausados = fila.itens.filter((i) => !i.ativo || i.situacao);
      grupos.feitos = r.itens.filter((i) => i.partidas).sort((a, b) => b.partidas[0].em.localeCompare(a.partidas[0].em));
    }
    $('painel-titulo').textContent = `Lista: ${info().nome}`;
    $('campo-rapido').placeholder = mesaPosta ? 'Nome do jogo' : `Título (${info().onde})`;
    const nomes = { todos: 'Total', ativos: 'Na roleta', pausados: mesaPosta ? 'Fora' : 'Desativados', feitos: info().feitos };
    trocarHtml($('segmentos'), Object.keys(grupos).map((k) =>
      `<button type="button" data-status="${k}" data-chave="${k}" aria-pressed="${v.status === k}"><b>${grupos[k].length}</b>${nomes[k]}</button>`).join(''));

    const usadas = [...new Set(r.itens.map((i) => i.plataforma))].sort((a, b) => (a === '') - (b === '') || alfabetica(a, b));
    if (v.plataforma !== '*' && !usadas.includes(v.plataforma)) v.plataforma = '*';
    $('lista-plataforma').innerHTML = `<option value="*">${info().tipo === 'livre' ? 'Locais' : 'Plataformas'}</option>` +
      usadas.map((p) => `<option value="${esc(p)}">${esc(p || info().semOnde)}</option>`).join('');
    $('lista-plataforma').value = v.plataforma;
    $('lista-plataforma').hidden = mesaPosta;
    if ($('busca').value !== v.busca) $('busca').value = v.busca;

    const alvo = core.normalizar(v.busca);
    const itens = grupos[v.status].filter((i) =>
      (v.plataforma === '*' || i.plataforma === v.plataforma) &&
      (!alvo || core.normalizar([i.titulo, ...i.tags, i.obs, i.saga || '', i.expansoes || ''].join(' ')).includes(alvo)));

    $('aviso-exemplos').hidden = !r.itens.some((i) => i.exemplo);
    $('lista').hidden = !itens.length;
    trocarHtml($('lista'), itens.map((i) => htmlItem(i, !i.feitoEm && fila.emSaga(i))).join(''));

    const vazio = $('lista-vazia');
    vazio.hidden = !!itens.length;
    if (!itens.length) {
      if (!r.itens.length) {
        const desenho = info().figura;
        vazio.innerHTML = `<svg aria-hidden="true"><use href="#i-${desenho}"/></svg><strong>Lista vazia, por enquanto</strong><p>Escreva um título ali em cima, cole vários de uma vez ou veja como fica com alguns exemplos.</p><button class="btn" type="button" data-acao="exemplos">${estado.aba === 'juntos' ? 'Carregar lista inicial' : 'Carregar exemplos'}</button>`;
      } else if (v.busca || v.plataforma !== '*') {
        vazio.innerHTML = '<strong>Nada encontrado</strong><p>Tente outro nome ou plataforma.</p><button class="btn mini" type="button" data-acao="limpar-busca">Limpar busca</button>';
      } else {
        vazio.innerHTML = mesaPosta && v.status === 'pausados' ? '<strong>Nenhum fora da prateleira</strong><p>Emprestados, por comprar e desativados aparecem aqui.</p>'
          : mesaPosta && v.status === 'feitos' ? '<strong>Nenhuma partida ainda</strong><p>Registre a primeira: o jogo continua na roleta.</p>'
          : { ativos: '<strong>Nada na roleta</strong><p>Reative ou adicione itens.</p>', pausados: '<strong>Nada desativado</strong><p>Desligue a chave de um item para deixá-lo fora do sorteio sem apagar.</p>', feitos: `<strong>Nada ${info().feito} ainda</strong><p>Marque um item e dê sua nota.</p>` }[v.status];
      }
    }
  }

  function htmlItem(i, naSaga) {
    const t = esc(i.titulo);
    const bt = (acao, ic, rotulo) =>
      `<button class="icone" type="button" data-item="${acao}" data-chave="${acao}:${i.id}" aria-label="${rotulo}: ${t}" title="${rotulo}">${icone(ic)}</button>`;
    const meta = metaDoItem(i);
    if (i.peso > 1) meta.push(`<span class="peso">fatia ${i.peso}×</span>`);
    let inicio;
    let acoes;
    if (i.feitoEm) {
      meta.unshift(dataCurta(i.feitoEm));
      if (i.nota) meta.unshift(`<span class="nota" role="img" aria-label="Nota ${i.nota} de 5">${estrelas(i.nota)}</span>`);
      if (i.comentario) meta.push(`“${esc(i.comentario)}”`);
      inicio = `<span class="item-feito">${icone('ok')}</span>`;
      acoes = bt('avaliar', 'estrela', 'Avaliar') + bt('devolver', 'voltar', 'Devolver para a fila') + bt('excluir', 'lixo', 'Excluir');
    } else {
      if (i.obs) meta.push(esc(i.obs));
      if (ehMesa() && !i.partidas && i.situacao !== 'comprar') meta.unshift('<span class="estreia">estreia</span>');
      const dentro = i.ativo && !i.situacao;
      inicio = `<label class="chave" title="${dentro ? 'Na roleta' : i.situacao ? core.SITUACOES[i.situacao] : 'Desativado'}"><input type="checkbox" role="switch" data-item="ativo" data-chave="ativo:${i.id}" aria-label="Na roleta: ${t}"${dentro ? ' checked' : ''}></label>`;
      acoes = bt('editar', 'editar', 'Editar') + bt('feito', ehMesa() ? 'dado' : 'ok', info().marcar) + bt('excluir', 'lixo', 'Excluir');
    }
    if (organizando) {
      inicio = `<input type="checkbox" class="marca" data-marcar data-chave="marcar:${i.id}" aria-label="Selecionar ${t}"${organizando.has(i.id) ? ' checked' : ''}>`;
      acoes = i.feitoEm ? '' : `<button class="icone alca" type="button" data-alca data-chave="alca:${i.id}" aria-label="Mover ${t}. Use as setas para cima e para baixo" title="Arraste para mudar a ordem">${icone('alca')}</button>`;
    }
    return `<li class="item${(i.ativo && !i.situacao) || i.feitoEm ? '' : ' pausado'}${naSaga ? ' na-saga' : ''}" data-id="${i.id}">${inicio}<div class="item-corpo"><button class="item-titulo" type="button" data-item="editar" data-chave="titulo:${i.id}" title="Editar">${t}</button><p class="item-meta">${meta.join(' · ')}</p></div><div class="item-acoes">${acoes}</div></li>`;
  }

  /* ================= Giro ================= */
  function travar(sim) {
    girando = sim;
    if (sim) fecharSuspensos();
    document.body.classList.toggle('girando', sim);
    // Durante o giro nada mais responde: a lista não pode mudar embaixo da roleta.
    for (const el of [document.querySelector('.topo'), $('filtros'), $('faixa-eliminacao'), $('painel'), $('status'), $('participando'), $('climas'), $('palco-acoes')]) el.inert = sim;
    $('btn-girar').disabled = sim;
  }

  async function girar() {
    if (girando || document.querySelector('dialog[open]')) return;
    fx.acordar();
    if (naMesa()) return mesa.girar();
    viva.parar();
    const r = rol();
    const { lista } = participantes();
    if (!lista.length) return;
    if (r.eliminacao && lista.length === 1) return mostrarFinal(lista[0]);
    const campeao = r.duelo && core.vencedorDuelo(r.duelo);
    if (campeao) return mostrarFinal(achar(campeao));

    desenharRoda();
    travar(true);
    $('anuncio').textContent = 'Girando a roleta';
    const d = r.config.duracao;
    const alvo = core.sortear(lista, pesos());
    const i = await roleta.girar(alvo, { duracao: reduzido() ? 0 : MS_GIRO[d], voltas: VOLTAS[d] });
    // O resultado é o que está sob o ponteiro, lido da posição final do disco.
    const item = lista[i];
    $('visor').textContent = item.titulo;
    avisar('parou', item);
    if (estado.config.viva) acenderGenero(item, true);
    // Com efeito próprio, quem comemora é ele, junto do cartão. Nas disputas ele fica para o vencedor final.
    const tematico = !disputa() && estado.config.viva && efeitoDe(item);
    if (estado.config.som && !tematico) fx.vitoria(estado.config.volume);
    document.body.classList.add('festa');
    await new Promise((ok) => setTimeout(ok, 650)); // um respiro para ver a fatia vencedora
    travar(false);
    if (r.eliminacao) eliminar(item);
    else if (r.duelo) rodada(item);
    else mostrarResultado(item, registrar(item), 'normal');
  }

  function registrar(item) {
    const h = { id: core.novoId(), itemId: item.id, titulo: item.titulo, plataforma: item.plataforma, em: new Date().toISOString(), acao: 'pendente' };
    rol().historico.unshift(h);
    rol().historico.length = Math.min(rol().historico.length, core.LIMITE_HISTORICO);
    salvar();
    return h.id;
  }
  function anotar(historicoId, acao, quem) {
    const h = rol().historico.find((x) => x.id === historicoId);
    if (!h) return;
    h.acao = acao;
    if (quem) h.quem = quem; else delete h.quem;
  }

  function mostrarResultado(item, historicoId, modo, olho) {
    resultado = { item, historicoId, modo };
    const saiu = modo === 'saiu';
    const parcial = saiu || modo === 'rodada'; // a disputa continua
    const final = modo === 'final';
    $('res-olho').textContent = olho || (ehMesa() ? info().convite.replace(/:$/, '') : info().tipo === 'jogos' ? 'Hoje a gente joga' : info().subtipo === 'series' ? 'Hoje tem episódio de' : 'Hoje tem sessão de');
    $('res-titulo').textContent = item.titulo;
    $('res-titulo').classList.toggle('longo', item.titulo.length > 60);
    const genero = generos.principal(item);
    $('res-genero').innerHTML = genero ? etiqueta(genero) : '';
    $('res-meta').innerHTML = metaDoItem(item, true).join(' · ');
    $('res-obs').textContent = parcial ? '' : item.obs;
    const ch = !parcial && modo !== 'final' && chances();
    $('res-chance').textContent = ch ? ch(item).motivos.join(' · ') : '';
    const fichas = decisao.fichas(estado);
    const restam = fichas && fichas.filter((f) => f.restam);
    const bt = (acao, rotulo, ic, classe) => `<button class="btn ${classe || ''}" type="button" data-res="${acao}">${ic ? icone(ic) : ''}${rotulo}</button>`;
    $('res-acoes').innerHTML = parcial
      ? bt('proximo', saiu ? 'Girar o próximo' : 'Próxima rodada', 'girar', 'cheio') +
        (saiu ? bt('salvar-da-saida', 'Devolver à disputa', 'voltar') + bt('fechar', 'Ver a roleta') : bt('fechar', 'Ver a roleta', '', 'larga'))
      : bt('aceitar', info().vamos, 'ok', 'cheio') +
        (final ? bt('recomecar', 'Recomeçar a disputa', 'girar') : !fichas ? bt('denovo', 'Girar de novo', 'girar') + bt('vetar', 'Vetar desta vez', 'vetar')
          : restam.length ? restam.map((f) => bt('vetar', `Veto de ${esc(f.nome)} <small>(resta${f.restam > 1 ? 'm' : ''} ${f.restam})</small>`, 'vetar', restam.length === 1 ? 'larga' : '').replace('data-res', `data-quem="${esc(f.nome)}" data-res`)).join('')
            : '<p class="sem-fichas">Sem fichas de veto: hoje a roleta manda.</p>') +
        (ehMesa() ? bt('comeca', 'Quem começa?', 'dado') : '') + bt('feito', info().ja, 'estrela') + bt('remover', 'Remover da lista', 'lixo', 'perigo') +
        (final ? '' : bt('agendar', 'Marcar horário', 'tempo')) + bt('whatsapp', 'WhatsApp', 'enviar') + bt('imagem', 'Imagem', 'imagem', final ? '' : 'larga');
    $('anuncio').textContent = `${saiu ? 'Saiu da disputa' : parcial ? 'Ponto para' : 'Sorteado'}: ${item.titulo}${item.plataforma ? ', ' + item.plataforma : ''}`;
    const efeito = !parcial && estado.config.viva ? efeitoDe(item) : '';
    $('res-selo').textContent = efeito ? viva.EFEITOS[efeito].selo : '';
    $('dlg-resultado').dataset.efeito = efeito;
    abrir('dlg-resultado');
    avisar('resultado', resultado);
    if (parcial) return;
    const canvas = estado.config.confete && !reduzido() ? $('confete') : null;
    const papel = tinta(info().cor).paleta.concat('#FFE9B8', '#FFFFFF');
    if (efeito) viva.tocar(efeito, { ctx: fx.contexto(), volume: estado.config.som ? estado.config.volume : 0, canvas, cores: papel });
    else if (canvas) fx.confete(canvas, papel);
  }

  function fecharResultado() { $('dlg-resultado').close(); }

  $('dlg-resultado').addEventListener('close', () => {
    fx.pararConfete($('confete'));
    viva.parar();
    acenderGenero(null, true);
    document.body.classList.remove('festa');
    resultado = null;
    avisar('fechouResultado');
    desenharTudo();
    $('btn-girar').focus({ preventScroll: true });
  });

  $('res-acoes').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-res]');
    if (!b || !resultado) return;
    const { item, historicoId, modo } = resultado;
    const s = ses();
    const encerrar = () => { s.vetos = []; if (modo === 'final') encerrarDisputa(); };
    switch (b.dataset.res) {
      case 'aceitar':
        anotar(historicoId, 'aceito');
        encerrar();
        avisar('decidiu', item, 'aceito');
        fecharResultado();
        toast(`Combinado: ${item.titulo}`, null, ehMesa() ? { rotulo: 'Quem começa?', fazer: () => avisar('comeca') } : null);
        break;
      case 'denovo':
        anotar(historicoId, 'regirado');
        fecharResultado();
        mudou();
        return girar();
      case 'agendar':
      case 'imagem':
        return ACOES[b.dataset.res](item);
      case 'comeca': // sorteia só a pessoa: o resultado fica como está
        return avisar('comeca');
      case 'vetar': {
        const quem = b.dataset.quem || '';
        if (quem) decisao.usarFicha(estado, quem);
        anotar(historicoId, 'vetado', quem);
        s.vetos.push(item.id);
        fecharResultado();
        toast(`${item.titulo} fica fora desta vez`, () => {
          s.vetos = s.vetos.filter((id) => id !== item.id);
          anotar(historicoId, 'pendente');
          if (quem) decisao.usarFicha(estado, quem, new Date(), -1);
        });
        break;
      }
      case 'feito':
        if (ehMesa()) { // só vira "partida registrada" quando ela é salva
          const giro = rol().historico.find((x) => x.id === historicoId);
          anotar(historicoId, 'aceito');
          encerrar();
          avisar('decidiu', item, 'aceito');
          fecharResultado();
          mudou();
          return marcarFeito(item.id, giro);
        }
        anotar(historicoId, 'feito');
        encerrar();
        fecharResultado();
        marcarFeito(item.id);
        return;
      case 'remover':
        if (!await confirmar('Remover da lista?', `${item.titulo} sai da roleta ${info().nome}.`, 'Remover')) return;
        anotar(historicoId, 'removido');
        if (modo === 'final') encerrarDisputa();
        fecharResultado();
        excluir([item.id], `${item.titulo} removido`);
        return;
      case 'recomecar':
        anotar(historicoId, 'regirado');
        recomecarDisputa();
        fecharResultado();
        break;
      case 'whatsapp': // só abre a conversa; quem escolhe o contato e envia é a pessoa
        window.open(core.linkWhatsApp(item, info()), '_blank', 'noopener');
        return;
      case 'proximo':
        fecharResultado();
        return girar();
      case 'salvar-da-saida':
        rol().eliminacao.fora = rol().eliminacao.fora.filter((id) => id !== item.id);
        fecharResultado();
        break;
      default:
        fecharResultado();
    }
    mudou();
  });

  /* ================= Modo eliminação ================= */
  function abrirEliminacao() {
    const n = participantes().lista.length;
    $('elim-opcoes').innerHTML = `<button class="btn cheio" type="button" data-grupo="${n}">Todos os ${n}</button>` +
      [8, 5, 3].filter((x) => x < n).map((x) => `<button class="btn" type="button" data-grupo="${x}">${x} finalistas ao acaso</button>`).join('');
    abrir('dlg-eliminacao');
  }
  $('elim-opcoes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-grupo]');
    if (!b) return;
    const { lista } = participantes();
    const n = Number(b.dataset.grupo);
    const grupo = n >= lista.length ? lista : core.embaralhar(lista).slice(0, n);
    encerrarDisputa();
    rol().eliminacao = { ids: grupo.map((i) => i.id), fora: [], historicoId: null };
    $('dlg-eliminacao').close();
    mudou();
  });

  function eliminar(item) {
    const e = rol().eliminacao;
    e.fora.push(item.id);
    salvar();
    const { lista } = participantes();
    if (lista.length > 1) return mostrarResultado(item, null, 'saiu', `Saiu da disputa. Restam ${lista.length}`);
    desenharRoda(); // a roda passa a mostrar só o vencedor, igual ao cartão
    mostrarFinal(lista[0], item);
  }

  function recomecarDisputa() {
    const e = disputa();
    if (rol().duelo) e.placar = [0, 0]; else e.fora = [];
    e.historicoId = null;
  }

  /* ================= Melhor de 3 ================= */
  function abrirDuelo() {
    const { lista } = participantes();
    const ops = lista.slice().sort((a, b) => alfabetica(a.titulo, b.titulo))
      .map((i) => `<option value="${i.id}">${esc(i.titulo)}</option>`).join('');
    $('duelo-a').innerHTML = $('duelo-b').innerHTML = ops;
    sortearDupla();
    abrir('dlg-duelo');
  }
  function sortearDupla() {
    const [a, b] = core.embaralhar([...$('duelo-a').options].map((o) => o.value));
    $('duelo-a').value = a;
    $('duelo-b').value = b;
    $('duelo-erro').hidden = true;
  }
  $('form-duelo').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const ids = [$('duelo-a').value, $('duelo-b').value];
    $('duelo-erro').hidden = ids[0] !== ids[1];
    if (ids[0] === ids[1]) return $('duelo-b').focus();
    encerrarDisputa();
    rol().duelo = { ids, placar: [0, 0], historicoId: null };
    $('dlg-duelo').close();
    mudou();
  });

  function rodada(item) {
    const d = rol().duelo;
    const venceu = core.pontuar(d, item.id);
    salvar();
    if (venceu) return mostrarFinal(item);
    const i = d.ids.indexOf(item.id);
    mostrarResultado(item, null, 'rodada', `Ponto! ${d.placar[i]} × ${d.placar[1 - i]} contra ${achar(d.ids[1 - i]).titulo}`);
  }

  function mostrarFinal(item, ultimoFora) {
    const e = disputa();
    const d = rol().duelo;
    if (!e.historicoId) { e.historicoId = registrar(item); salvar(); }
    mostrarResultado(item, e.historicoId, 'final', d ? `Venceu por 2 a ${Math.min(...d.placar)}`
      : ultimoFora ? `${ultimoFora.titulo} saiu por último. O vencedor é` : 'O vencedor da disputa é');
  }

  /* ================= Itens ================= */
  function adicionar(novos) {
    const agora = new Date().toISOString();
    novos.forEach((i) => { if (!i.criadoEm) i.criadoEm = agora; if (ehMesa()) core.acertarMesa(i); });
    rol().itens.unshift(...novos);
    const v = vis();
    // Garante que o que acabou de entrar apareça na lista.
    v.busca = '';
    v.plataforma = '*';
    if (v.status !== 'ativos') v.status = 'todos';
    $('lista').scrollTop = 0;
    mudou();
  }

  function excluir(ids, msg) {
    const id = estado.aba;
    const r = rol();
    const alvo = new Set(ids);
    const tirados = r.itens.map((item, pos) => ({ item, pos })).filter((x) => alvo.has(x.item.id));
    r.itens = r.itens.filter((i) => !alvo.has(i.id));
    mudou();
    toast(msg, () => {
      for (const { item, pos } of tirados) estado.roletas[id].itens.splice(pos, 0, item);
    });
  }

  /** `giro`: o sorteio do histórico de onde veio a marcação. */
  function marcarFeito(id, giro) {
    const aba = estado.aba;
    const item = achar(id);
    if (!item) return;
    if (ehMesa()) return avisar('partida', item, giro);
    const antes = { feitoEm: item.feitoEm, andamento: item.andamento || null };
    const acaoAntes = giro && giro.acao;
    if (giro) giro.acao = 'feito';
    item.feitoEm = new Date().toISOString();
    delete item.andamento;
    ses().vetos = ses().vetos.filter((x) => x !== id);
    const e = rol().eliminacao;
    if (e) e.ids = e.ids.filter((x) => x !== id);
    if (rol().duelo && rol().duelo.ids.includes(id)) rol().duelo = null;
    mudou();
    abrirNota(item, () => toast(`${item.titulo} marcado como ${info().feito}`, () => {
      const atual = estado.roletas[aba].itens.find((x) => x.id === id);
      if (!atual) return;
      atual.feitoEm = antes.feitoEm;
      const g = giro && estado.roletas[aba].historico.find((x) => x.id === giro.id);
      if (g) g.acao = acaoAntes;
      if (antes.andamento) atual.andamento = antes.andamento;
    }));
    avisar('feito', item);
  }

  $('lista').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-item]');
    if (!b) return;
    const item = achar(b.closest('.item').dataset.id);
    if (!item) return;
    const acoes = {
      editar: () => abrirItem(item),
      feito: () => marcarFeito(item.id),
      excluir: () => excluir([item.id], `${item.titulo} excluído`),
      avaliar: () => abrirNota(item),
      devolver: () => {
        const antes = item.feitoEm;
        item.feitoEm = null;
        item.ativo = true;
        mudou();
        toast(`${item.titulo} voltou para a fila`, () => { item.feitoEm = antes; });
      }
    };
    acoes[b.dataset.item]();
  });
  $('lista').addEventListener('change', (ev) => {
    if ('marcar' in ev.target.dataset) {
      const { id } = ev.target.closest('.item').dataset;
      if (ev.target.checked) organizando.add(id); else organizando.delete(id);
      return avisar('desenhar');
    }
    if (ev.target.dataset.item !== 'ativo') return;
    const item = achar(ev.target.closest('.item').dataset.id);
    const antes = { ativo: item.ativo, situacao: item.situacao };
    item.ativo = ev.target.checked;
    if (item.ativo && item.situacao) { // ligar um emprestado ou por comprar diz que ele está em casa
      delete item.situacao;
      toast(`${item.titulo} está em casa e voltou para a roleta`, () => Object.assign(item, antes));
    }
    mudou();
  });

  /** Pergunta antes de repetir um título. */
  async function podeAdicionar(titulo, ignorarId) {
    const igual = core.acharDuplicado(rol().itens, titulo, ignorarId);
    if (!igual) return true;
    return confirmar('Este título já está na lista', `“${igual.titulo}” já existe em ${info().nome}${igual.feitoEm ? ` e foi ${info().feito}` : ''}. Quer salvar repetido mesmo assim?`, 'Salvar repetido');
  }

  $('form-rapido').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const campo = $('campo-rapido');
    const lido = core.lerLinha(campo.value, plataformas());
    if (!lido) return campo.focus();
    if (!await podeAdicionar(lido.titulo)) return campo.focus();
    campo.value = '';
    const { certo, preenchido } = preencher(lido);
    const novo = core.criarItem(preenchido);
    adicionar([novo]);
    campo.focus();
    avisar('desenhar');
    toast(certo ? `${novo.titulo} entrou com ${resumoDo(novo)}` : `${novo.titulo} entrou na roleta`, null, certo ? { rotulo: 'Corrigir', fazer: () => abrirItem(novo) } : null);
  });

  /** Preenche o que falta só quando o título é, sem dúvida, um do catálogo. O que não achou fica anotado para a curadoria. */
  function preencher(dados) {
    const tipos = ideias.tiposDe(definicao());
    if (!tipos.length) return { certo: null, preenchido: dados };
    const { certo, opcoes } = ideias.reconhecer(dados.titulo, tipos);
    if (certo && !certo.nomes.some((n) => core.normalizar(n) === core.normalizar(dados.titulo.replace(/\s*\(\d{4}\)$/, '')))) return { certo: null, preenchido: dados };
    if (certo) return { certo, preenchido: { ...dados, ...ideias.completar(dados, certo, plataformas(), estado.config.tenho) } };
    if (!opcoes.length) naoReconhecido(dados.titulo);
    return { certo: null, preenchido: dados };
  }
  function naoReconhecido(titulo) {
    const l = estado.naoReconhecidos || (estado.naoReconhecidos = []);
    if (!l.some((x) => core.normalizar(x) === core.normalizar(titulo))) l.unshift(titulo);
    l.length = Math.min(l.length, 200);
  }
  const resumoDo = (i) => [i.tags[0], ...(ehMesa() ? [core.textoJogadores(i), core.textoDuracao(i, 'tabuleiro')] : [i.duracao && core.formatarDuracao(i.duracao, info().especie)]), i.plataforma].filter(Boolean).join(', ');

  /* ----- Formulário completo ----- */
  let editando = null;
  const fItem = $('form-item');

  function abrirItem(item) {
    editando = item || null;
    const jogos = info().tipo === 'jogos';
    $('item-cabeca').textContent = item ? 'Editar item' : `Adicionar em ${info().nome}`;
    $('item-salvar').textContent = item ? 'Salvar' : 'Adicionar';
    $('item-rotulo-duracao').textContent = jogos ? 'Horas estimadas' : info().subtipo === 'series' ? 'Minutos por episódio' : 'Duração em minutos';
    const c = fItem.elements;
    const atual = item ? item.plataforma : '';
    const ops = plataformas().slice();
    if (atual && !ops.includes(atual)) ops.push(atual);
    $('item-rotulo-onde').textContent = info().onde;
    c.plataforma.innerHTML = `<option value="">${info().semOnde}</option>` +
      ops.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('') + `<option value="+nova">${info().tipo === 'livre' ? 'Novo local…' : 'Nova plataforma…'}</option>`;
    c.plataforma.value = atual;
    c.novaPlataforma.value = '';
    $('campo-nova-plataforma').hidden = true;
    c.titulo.value = item ? item.titulo : '';
    c.duracao.value = item && item.duracao ? item.duracao : '';
    const livre = info().tipo === 'livre';
    $('item-rotulo-genero').textContent = livre || ehMesa() ? 'Categoria principal' : 'Gênero principal';
    $('item-rotulo-outros').textContent = livre || ehMesa() ? 'Outras categorias' : 'Outros gêneros';
    c.genero.value = item ? generos.principal(item) : '';
    c.outros.value = item ? item.tags.slice(1).join(', ') : '';
    // Sugestões: as conhecidas do tipo e as que a pessoa já usou em roletas parecidas.
    const usados = estado.definicoes.filter((d) => d.tipo === info().tipo && decisao.ehMesa(d) === ehMesa()).flatMap((d) => estado.roletas[d.id].itens.flatMap((x) => x.tags));
    const vistos = new Map([...(generos.POR_TIPO[info().especie] || generos.POR_TIPO[info().tipo]), ...usados].map((g) => [core.normalizar(g), g]).reverse());
    $('lista-generos').innerHTML = [...vistos.values()].sort(alfabetica).map((g) => `<option value="${esc(g)}"></option>`).join('');
    generoVisto = null;
    mostrarCorDoItem();
    c.peso.value = String(item ? item.peso : 1);
    c.obs.value = item ? item.obs : '';
    const a = (item && item.andamento) || {};
    const jogo = info().tipo === 'jogos';
    c.ano.value = (item && item.ano) || '';
    c.saga.value = (item && item.saga) || '';
    c.ordem.value = (item && item.ordem) || '';
    c.audio.value = (item && item.audio) || '';
    c.comecou.checked = !!(item && item.andamento);
    for (const k of ['temporada', 'episodio', 'horas', 'progresso']) c[k].value = a[k] || '';
    $('campo-audio').hidden = jogo || livre;
    $('andamento-serie').hidden = jogo || livre;
    $('andamento-horas').hidden = !jogo;
    $('linha-comecou').hidden = livre || !!(item && item.feitoEm);
    $('campos-andamento').hidden = $('linha-comecou').hidden || !c.comecou.checked;
    $('item-mais').open = !!(item && (item.andamento || item.saga || item.audio));
    $('item-mais').hidden = livre || ehMesa();
    $('linha-comecou').hidden = $('linha-comecou').hidden || ehMesa();
    $('campos-mesa').hidden = !ehMesa();
    $('linha-onde').hidden = ehMesa();
    if (ehMesa()) tabuleiro.preencherForm(c, item || {});
    $('lista-sagas').innerHTML = [...new Set(rol().itens.map((x) => x.saga).filter(Boolean))].sort(alfabetica).map((s) => `<option value="${esc(s)}"></option>`).join('');
    erroItem('');
    abrir('dlg-item');
    avisar('abriuItem', item || null);
    c.titulo.focus();
  }
  fItem.elements.comecou.addEventListener('change', (ev) => { $('campos-andamento').hidden = !ev.target.checked; });
  let generoVisto = null;
  const generoDoForm = () => fItem.elements.genero.value.split(',')[0].trim();
  function mostrarCorDoItem() {
    const c = fItem.elements;
    const g = generoDoForm();
    const k = g && generos.chave(g);
    // Ao trocar de gênero, mostra a letra que já vale para ele.
    if (k !== generoVisto) {
      generoVisto = k;
      const salva = (k && estado.config.letras[k]) || '';
      for (const r of c.letra) r.checked = r.value === salva; // c.letra.value = '' não marca nada no Chromium
    }
    $('item-letra').hidden = !g;
    $('item-amostra').innerHTML = g ? etiqueta(g, c.letra.value) : '';
    $('item-cor').style.setProperty('--g', g ? generos.cor(g, tema()) : 'transparent');
  }
  fItem.elements.genero.addEventListener('input', mostrarCorDoItem);
  $('item-letra').addEventListener('change', mostrarCorDoItem);
  function erroItem(msg) {
    $('item-erro').textContent = msg;
    $('item-erro').hidden = !msg;
    fItem.elements.titulo.setAttribute('aria-invalid', String(!!msg));
  }
  fItem.elements.plataforma.addEventListener('change', (ev) => {
    const nova = ev.target.value === '+nova';
    $('campo-nova-plataforma').hidden = !nova;
    if (nova) fItem.elements.novaPlataforma.focus();
  });
  fItem.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const c = fItem.elements;
    const titulo = c.titulo.value.trim();
    if (!titulo) { erroItem('Escreva o título para continuar.'); return c.titulo.focus(); }
    erroItem('');
    // Só pergunta sobre repetido quando o título é novo ou mudou.
    const mudouTitulo = !editando || core.normalizar(editando.titulo) !== core.normalizar(titulo);
    if (mudouTitulo && !await podeAdicionar(titulo, editando && editando.id)) return;
    let plataforma = c.plataforma.value;
    if (plataforma === '+nova') plataforma = incluirPlataforma(c.novaPlataforma.value);
    const dados = {
      titulo, plataforma, tags: `${c.genero.value},${c.outros.value}`, duracao: String(c.duracao.value).replace(',', '.'),
      peso: Number(c.peso.value), obs: c.obs.value,
      ano: c.ano.value || null, audio: c.audio.value || null, saga: c.saga.value || null, ordem: String(c.ordem.value).replace(',', '.') || null,
      andamento: !$('linha-comecou').hidden && c.comecou.checked ? { temporada: c.temporada.value, episodio: c.episodio.value, horas: String(c.horas.value).replace(',', '.'), progresso: c.progresso.value, desde: editando && editando.andamento && editando.andamento.desde } : null
    };
    if (ehMesa()) Object.assign(dados, tabuleiro.lerForm(c), { tags: [generos.nomeOficial(generoDoForm()), c.outros.value].join(',') });
    const generoDaLetra = generoDoForm();
    if (generoDaLetra) {
      const k = generos.chave(generoDaLetra);
      if (c.letra.value) estado.config.letras[k] = c.letra.value; else delete estado.config.letras[k];
    }
    const alvo = editando;
    $('dlg-item').close();
    if (alvo) {
      // Trocar o título desfaz o vínculo com o catálogo: agora é outra obra.
      const limpo = core.criarItem({ ...alvo, ...dados, ...(mudouTitulo ? { catalogo: null } : {}), exemplo: false });
      for (const k of Object.keys(alvo)) if (!(k in limpo)) delete alvo[k];
      Object.assign(alvo, limpo);
      mudou();
      toast('Alterações salvas');
    } else {
      // O que a pessoa mexeu no formulário vence, inclusive o que ela deixou vazio de propósito.
      const { certo, preenchido } = preencher(dados);
      if (certo) for (const k of tocados) if (k in preenchido) preenchido[k] = dados[k];
      const novo = core.criarItem(preenchido);
      adicionar([novo]);
      toast(certo && resumoDo(novo) ? `${novo.titulo} entrou com ${resumoDo(novo)}` : `${novo.titulo} entrou na roleta`, null, certo ? { rotulo: 'Corrigir', fazer: () => abrirItem(novo) } : null);
    }
  });

  const tocados = new Set();
  const CAMPO = { genero: 'tags', outros: 'tags', plataforma: 'plataforma', novaPlataforma: 'plataforma', duracao: 'duracao', ano: 'ano', audio: 'audio', saga: 'saga', ordem: 'ordem',
    jogMin: 'jogMin jogMax', jogMax: 'jogMin jogMax', solo: 'jogMin jogMax', melhorCom: 'melhorCom', faixa: 'duracao durMin durMax', idade: 'idade', complexidade: 'complexidade' };
  for (const tipo of ['input', 'change']) fItem.addEventListener(tipo, (ev) => { if (ev.isTrusted && CAMPO[ev.target.name]) CAMPO[ev.target.name].split(' ').forEach((k) => tocados.add(k)); });
  ganchos.abriuItem.push(() => tocados.clear());

  function incluirPlataforma(nome) {
    const limpo = nome.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!limpo) return '';
    const existe = plataformas().find((p) => core.normalizar(p) === core.normalizar(limpo));
    if (!existe) plataformas().push(limpo);
    return existe || limpo;
  }

  /* ----- Nota ----- */
  let avaliando = null;
  let notas = [0]; // uma, ou duas no modo de duas pessoas
  /** Numa roleta compartilhada cada um dá a sua nota no próprio aparelho; no modo de duas pessoas, as duas ficam aqui. */
  const eu = () => (GA.app.meuNome ? GA.app.meuNome() : '');
  const avaliadores = () => (eu() ? [eu()] : estado.config.dois && estado.config.dois.ligado ? estado.config.dois.nomes : null);
  let aoFecharNota = null;
  const diaLocal = (iso) => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

  function abrirNota(item, depois) {
    avaliando = item;
    const dois = avaliadores();
    notas = dois ? dois.map((n) => (item.notas ? item.notas[n] || 0 : item.nota)) : [item.nota];
    aoFecharNota = depois || null;
    $('nota-cabeca').textContent = item.titulo;
    $('nota-rotulo-data').textContent = `Dia em que foi ${info().feito}`;
    const c = $('form-nota').elements;
    c.comentario.value = item.comentario;
    c.data.value = diaLocal(item.feitoEm);
    c.data.max = diaLocal(new Date().toISOString());
    desenharEstrelas();
    abrir('dlg-nota');
  }
  function desenharEstrelas() {
    const dois = avaliadores();
    $('nota-legenda').textContent = dois && dois.length > 1 ? 'Nota de cada um' : 'Sua nota';
    const media = notas.filter(Boolean);
    trocarHtml($('estrelas'), notas.map((nota, p) => `<div class="estrelas-linha">${dois && dois.length > 1 ? `<span>${esc(dois[p])}</span>` : ''}<div class="estrelas" role="group"${dois ? ` aria-label="Nota de ${esc(dois[p])}"` : ''}>${[1, 2, 3, 4, 5].map((n) =>
      `<button type="button" data-pessoa="${p}" data-nota="${n}" data-chave="n${p}-${n}" class="${n <= nota ? 'cheia' : ''}" aria-pressed="${n === nota}" aria-label="${plural(n, 'estrela', 'estrelas')}">${icone('estrela')}</button>`).join('')}</div></div>`).join('') +
      (dois && media.length === 2 ? `<p>Média de vocês: ${((media[0] + media[1]) / 2).toLocaleString('pt-BR')}</p>` : ''));
  }
  $('estrelas').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-nota]');
    if (!b) return;
    const [p, n] = [Number(b.dataset.pessoa), Number(b.dataset.nota)];
    notas[p] = n === notas[p] ? 0 : n; // tocar de novo tira a nota
    desenharEstrelas();
  });
  $('form-nota').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = ev.target.elements;
    const dois = avaliadores();
    const dadas = notas.filter(Boolean);
    const media = (l) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0);
    avaliando.nota = media(dadas);
    if (dois) {
      const todas = Object.fromEntries(Object.entries({ ...avaliando.notas, ...Object.fromEntries(dois.map((n, i) => [n, notas[i]])) }).filter((x) => x[1]));
      if (Object.keys(todas).length) avaliando.notas = todas; else delete avaliando.notas;
      if (eu()) avaliando.nota = media(Object.values(todas));
    } else if (avaliando.notas && avaliando.nota) delete avaliando.notas; // nota única dada depois substitui as separadas
    avaliando.comentario = c.comentario.value.trim();
    // Só troca a data se ela foi alterada, para não perder a hora original.
    if (c.data.value && c.data.value !== diaLocal(avaliando.feitoEm)) avaliando.feitoEm = new Date(c.data.value + 'T12:00:00').toISOString();
    $('dlg-nota').close();
    mudou();
  });
  $('dlg-nota').addEventListener('close', () => { const f = aoFecharNota; aoFecharNota = null; if (f) f(); });

  /* ================= Criar e editar roletas ================= */
  const fRoleta = $('form-roleta');
  let roletaEditada = null;
  const marcar = (nome, valor) => { const r = [...fRoleta.querySelectorAll(`[name="${nome}"]`)].find((x) => x.value === valor); if (r) r.checked = true; };

  function abrirRoleta(def) {
    if (!def && estado.definicoes.length >= core.LIMITE_ROLETAS) {
      return toast(`Já são ${core.LIMITE_ROLETAS} roletas, o máximo. Exclua uma que não usa mais para criar outra.`);
    }
    roletaEditada = def;
    $('roleta-cabeca').textContent = def ? `Editar ${def.nome}` : 'Nova roleta';
    $('roleta-salvar').textContent = def ? 'Salvar' : 'Criar roleta';
    const opcao = (nome, valor, miolo, rotulo, estilo) => `<label title="${rotulo}"><input type="radio" name="${nome}" value="${valor}" aria-label="${rotulo}"><span${estilo ? ` style="${estilo}"` : ''}>${miolo}</span></label>`;
    $('roleta-tipo').innerHTML = Object.entries(GA.TIPOS).map(([k, t]) => opcao('tipo', k, `${icone(t.figura)}${t.nomeTipo}`, t.nomeTipo)).join('');
    $('roleta-cor').innerHTML = Object.entries(cores.CORES).map(([k, n]) => opcao('cor', k, '', n, `--amostra:${tinta(k).destaque}`)).join('');
    $('roleta-icone').innerHTML = opcao('icone', '', '–', 'Sem ícone') + Object.entries(GA.ICONES).map(([k, n]) => opcao('icone', k, icone(k), n)).join('');
    fRoleta.elements.nome.value = def ? def.nome : '';
    fRoleta.elements.sub.value = def ? def.sub : '';
    marcar('tipo', def ? def.tipo : 'filmes');
    // Sugere uma cor que ainda não está em uso.
    marcar('cor', def ? def.cor : Object.keys(cores.CORES).find((k) => !estado.definicoes.some((d) => d.cor === k)) || 'roxo');
    marcar('icone', def ? def.icone : '');
    $('roleta-tipos').hidden = !!def; // trocar o tipo mudaria o sentido das durações já salvas
    $('roleta-mais').hidden = !def;
    $('btn-excluir-roleta').hidden = !def || core.ehOriginal(def.id);
    $('roleta-erro').hidden = true;
    abrir('dlg-roleta');
    if (!def) fRoleta.elements.nome.focus();
  }

  function irPara(id) {
    estado.aba = id;
    roleta.rot = 0;
    $('lista').scrollTop = 0;
  }

  fRoleta.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = fRoleta.elements;
    const nome = c.nome.value.trim();
    $('roleta-erro').hidden = !!nome;
    if (!nome) return c.nome.focus();
    const dados = { nome, sub: c.sub.value.trim(), cor: c.cor.value, icone: c.icone.value, desenho: '' };
    if (roletaEditada) Object.assign(roletaEditada, core.criarDefinicao({ ...roletaEditada, ...dados }));
    else irPara(core.adicionarRoleta(estado, { ...dados, tipo: c.tipo.value }).id);
    $('dlg-roleta').close();
    mudou();
    toast(roletaEditada ? 'Roleta atualizada' : `Roleta ${nome} criada`);
  });

  function duplicarRoleta() {
    const { nome, id } = roletaEditada;
    const def = core.duplicarRoleta(estado, id, `${nome.slice(0, 32)} (cópia)`);
    $('dlg-roleta').close();
    if (!def) return toast(`Já são ${core.LIMITE_ROLETAS} roletas, o máximo. Exclua uma para poder duplicar.`);
    irPara(def.id);
    mudou();
    toast(`${def.nome} criada, com todos os itens na fila`);
  }

  async function excluirRoleta() {
    const def = roletaEditada;
    const r = estado.roletas[def.id];
    const feitos = r.itens.filter((i) => i.feitoEm).length;
    const partidas = r.itens.reduce((n, i) => n + (i.partidas || []).length, 0);
    const perde = [plural(r.itens.length, 'item', 'itens'), partidas ? plural(partidas, 'partida registrada', 'partidas registradas') : '', feitos ? `${plural(feitos, 'avaliação ou registro', 'avaliações e registros')} de ${core.descrever(def).feitos.toLowerCase()}` : '', r.historico.length ? plural(r.historico.length, 'sorteio do histórico', 'sorteios do histórico') : ''].filter(Boolean).join(', ');
    if (!await confirmar(`Excluir a roleta ${def.nome}?`, `Serão apagados: ${perde}. As outras roletas não mudam.`, 'Excluir roleta')) return;
    $('dlg-roleta').close();
    limparAvisos();
    const desfazer = core.excluirRoleta(estado, def.id);
    irPara('juntos');
    mudou();
    toast(`Roleta ${def.nome} excluída`, desfazer);
  }

  /* ================= Janelas do cabeçalho ================= */
  function desenharHistorico() {
    const h = rol().historico;
    const { feito, feitos, ja } = info();
    $('historico-cabeca').textContent = `Já saíram: ${info().nome}`;
    $('btn-limpar-historico').hidden = !h.length;
    $('historico-texto').hidden = !h.length;
    $('historico-texto').textContent = ehMesa() ? 'São os giros desta roleta. Registrar uma partida não tira o jogo da roda.' : `São os giros desta roleta. Quem saiu continua na roda até você marcar como ${feito}. Os já marcados ficam na lista, em ${feitos}.`;
    trocarHtml($('historico'), h.length ? h.map((x) => {
      const i = achar(x.itemId);
      const meta = [i && i.tags[0] && `<span class="genero">${ponto(i.tags[0])}${esc(i.tags[0])}</span>`, esc((i && i.plataforma) || x.plataforma), dataHora(x.em)].filter(Boolean).join(' · ');
      const lado = !i ? '<small>Não está mais na lista</small>' : ehMesa() && x.acao === 'feito' ? `<span class="ja-feito">${icone('ok')}Jogado</span>` : i.feitoEm ? `<span class="ja-feito">${icone('ok')}${feito[0].toUpperCase() + feito.slice(1)}</span>`
        : `<button class="btn mini" type="button" data-giro="${esc(x.id)}" data-chave="g:${esc(x.id)}" aria-label="${ja}: ${esc(x.titulo)}">${ja}</button>`;
      return `<li><div><b>${esc(x.titulo)}</b><small>${meta}</small><small class="acao ${x.acao}">${ROTULO_ACAO[x.acao](info())}${x.quem ? ` por ${esc(core.texto(x.quem, 30))}` : ''}</small></div>${lado}</li>`;
    }).join('') : `<li class="historico-vazio">${icone('girar')}<b>Nenhum nome saiu ainda. Gira aí!</b></li>`);
  }
  function abrirHistorico() { desenharHistorico(); abrir('dlg-historico'); }
  $('historico').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-giro]');
    const giro = b && rol().historico.find((x) => x.id === b.dataset.giro);
    if (giro) marcarFeito(giro.itemId, giro);
  });

  /* ----- Estatísticas ----- */
  function abrirEstatisticas() {
    const i = info();
    const e = core.estatisticas(rol());
    const num = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    $('estat-cabeca').textContent = `Números: ${i.nome}`;
    if (!e.feitos) {
      $('estat').innerHTML = `<div class="lista-vazia"><strong>Ainda sem números</strong><p>Marque algo como ${i.feito} e dê uma nota. As médias, os favoritos e o ritmo de cada mês aparecem aqui.</p></div>`;
      return abrir('dlg-estat');
    }
    const quadro = (valor, nome, nota) => `<div class="quadro"><b>${valor}</b><span>${nome}</span>${nota ? `<small>${nota}</small>` : ''}</div>`;
    const tempo = i.tipo === 'jogos' ? num(e.tempo) + ' h' : core.formatarDuracao(e.tempo, i.tipo);
    const maior = Math.max(...e.meses.map((m) => m.n), 1);
    const mes = (d, m) => d.toLocaleDateString('pt-BR', { month: m }).replace('.', '');
    const maisTag = Math.max(...e.generos.map((g) => g.n), 1);
    $('estat').innerHTML = `
      <div class="quadros">
        ${quadro(e.feitos, i.feitos.toLowerCase(), `${e.fila} na fila`)}
        ${quadro(e.media ? num(e.media) : '–', 'nota média', e.media ? 'de 5' : 'dê notas para ver')}
        ${quadro(e.tempo ? tempo : '–', i.tempo, e.semTempo ? `${e.semTempo} sem duração` : '')}
      </div>
      <section class="bloco"><h3>${i.feitos} por mês</h3>
        <ul class="colunas">${e.meses.map((m) => `<li title="${mes(m.inicio, 'long')} de ${m.inicio.getFullYear()}: ${m.n}"><span class="valor">${m.n}</span><i style="height:${(m.n / maior) * 100}px"></i><span class="mes">${mes(m.inicio, 'short')}</span></li>`).join('')}</ul>
      </section>
      <section class="bloco"><h3>${i.generos}</h3>${e.generos.length
    ? `<ul class="barras">${e.generos.map((g) => `<li><span>${ponto(g.nome)} ${esc(g.nome)}</span><span class="dado">${g.n}${g.media ? ` · nota ${num(g.media)}` : ''}</span><i style="width:${(g.n / maisTag) * 100}%"></i></li>`).join('')}</ul>`
    : '<p>Informe os gêneros ao editar os itens para ver quais aparecem mais.</p>'}</section>
      ${e.favoritos.length ? `<section class="bloco"><h3>Favoritos</h3><ul class="favoritos">${e.favoritos.map((f) => `<li><span>${esc(f.titulo)}</span><span class="nota" role="img" aria-label="Nota ${f.nota} de 5">${estrelas(f.nota)}</span></li>`).join('')}</ul></section>` : ''}
      ${e.insistente ? `<p>A roleta insiste em <strong>${esc(e.insistente.titulo)}</strong>: saiu ${e.insistente.n} vezes em ${e.sorteios} sorteios.</p>` : ''}`;
    abrir('dlg-estat');
  }

  /* ----- Instalar como aplicativo ----- */
  let convite = null; // evento do navegador que permite abrir o pedido de instalação
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); convite = ev; desenharInstalar(); });
  window.addEventListener('appinstalled', () => { convite = null; desenharInstalar(); });
  function desenharInstalar() {
    const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('btn-instalar').hidden = !convite;
    $('texto-instalar').textContent = instalado ? 'Já está instalado e funciona sem internet.'
      : !location.protocol.startsWith('http') ? 'Disponível quando o app é aberto por um endereço na internet, não pelo arquivo.'
        : convite ? 'Fica com ícone próprio e funciona sem internet.'
          : apple ? 'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.'
            : 'Procure Instalar ou Adicionar à tela inicial no menu do navegador.';
  }
  async function instalar() {
    if (!convite) return;
    const c = convite;
    convite = null; // cada convite só pode ser usado uma vez
    c.prompt();
    await c.userChoice;
    desenharInstalar();
  }

  /* ----- Máquina do tempo ----- */
  const viagem = globalThis.GAViagem;
  const raizDoSite = viagem.arquivada ? '../../' : '';
  const peloArquivo = location.protocol === 'file:';
  let versoes = globalThis.GA_VERSOES;
  let destino = null;

  function abrirVersoes() {
    $('versoes').innerHTML = versoes.map((v) => {
      const atual = v.versao === GA.VERSAO_APP;
      const [a, m, d] = v.data.split('-');
      return `<li class="${atual ? 'atual' : ''}"><div class="tempo-topo"><h3>${esc(viagem.curta(v.versao))}</h3><time datetime="${esc(v.data)}">${d}/${m}/${a}</time>${atual ? '<span class="aqui">Você está aqui</span>' : ''}</div><ul>${v.mudancas.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${atual ? '' : `<button class="btn mini" type="button" data-versao="${esc(v.versao)}" aria-label="Usar a versão ${esc(viagem.curta(v.versao))}">Usar esta versão</button>`}</li>`;
    }).join('');
    const c = core.lerCopia(armazem);
    $('bloco-copia').hidden = !c;
    if (c) $('texto-copia').textContent = `Guardada em ${dataHora(c.exportadoEm)}, antes da última troca de versão, com ${plural(c.total, 'item', 'itens')}.`;
    abrir('dlg-versoes');
  }
  $('versoes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-versao]');
    if (!b) return;
    $('dlg-versoes').close();
    prepararViagem(versoes.find((v) => v.versao === b.dataset.versao));
  });

  function prepararViagem(v) {
    destino = v;
    const nome = viagem.curta(v.versao);
    const antiga = v.formato < core.VERSAO;
    const minhas = estado.definicoes.filter((d) => !core.ehOriginal(d.id)).length;
    $('viagem-cabeca').textContent = `Ir para a versão ${nome}?`;
    $('viagem-texto').textContent = antiga
      ? `A ${nome} abre com uma cópia separada das roletas Juntos, Só Eu e Jogos${minhas ? ', sem as que você criou, porque ela não as conhece' : ''}. O que você mudar lá fica só lá. Aqui nada muda: ao voltar, está tudo como você deixou.`
      : 'Ela usa as mesmas listas que você tem aqui.';
    const mudou = antiga && core.visitaMudou(armazem);
    $('viagem-escolha').hidden = !mudou;
    if (mudou) $('form-viagem').elements.copia.value = 'manter';
    $('viagem-erro').hidden = true;
    $('viagem-ir').textContent = `Ir para a ${nome}`;
    abrir('dlg-viagem');
  }
  $('form-viagem').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = destino;
    const maisNova = v.versao === versoes[0].versao;
    const url = raizDoSite + (maisNova ? '' : `versoes/${v.versao}/`) + (peloArquivo ? 'index.html' : '') || './';
    const erro = (msg) => { $('viagem-erro').textContent = msg; $('viagem-erro').hidden = false; };
    $('viagem-ir').disabled = true;
    try {
      if (!peloArquivo && !(await fetch(url)).ok) throw new Error('fora');
    } catch (_) {
      return erro(navigator.onLine ? 'Esta versão não está disponível neste endereço.' : 'Sem internet: esta versão ainda não foi aberta neste aparelho. Tente de novo com conexão.');
    } finally { $('viagem-ir').disabled = false; }
    try {
      salvar();
      core.guardarCopia(armazem, estado);
      if (v.formato < core.VERSAO) core.prepararVisita(armazem, estado, !$('viagem-escolha').hidden && ev.target.elements.copia.value === 'manter');
    } catch (_) {
      return erro('O navegador está sem espaço para guardar a cópia de segurança, então não fiz a troca. Baixe um backup e apague o que não usa mais.');
    }
    $('dlg-viagem').close();
    const voltando = core.compararVersoes(v.versao, GA.VERSAO_APP) < 0;
    viagem.ir({ url, voltando, texto: `${voltando ? 'Voltando' : 'Atualizando'} para a versão ${viagem.curta(v.versao)}…` });
  });

  async function restaurarCopia() {
    const c = core.lerCopia(armazem);
    $('dlg-versoes').close();
    if (!c || !await confirmar('Restaurar a cópia de segurança?', `Todas as roletas, históricos e configurações voltam a ser como em ${dataHora(c.exportadoEm)}.`, 'Restaurar')) return;
    trocarEstado(c.estado, 'Cópia restaurada');
  }

  /** Vê se publicaram uma versão nova enquanto esta página está aberta. Nunca recarrega sozinho. */
  async function procurarVersaoNova() {
    if (peloArquivo || document.hidden) return;
    try {
      const t = await (await fetch(raizDoSite + 'js/versoes.js', { cache: 'no-store' })).text();
      const lista = JSON.parse(t.slice(t.indexOf('[', t.indexOf('||')), t.lastIndexOf(']') + 1));
      if (core.compararVersoes(lista[0].versao, versoes[0].versao) <= 0) return;
      versoes = lista;
      if (viagem.arquivada) return; // a faixa do topo já oferece voltar
      versaoNova = lista[0].versao;
      $('texto-versao').textContent = `Nova versão ${viagem.curta(versaoNova)} disponível`;
      $('aviso-versao').hidden = girando;
    } catch (_) { /* sem internet: tenta depois */ }
  }
  setTimeout(procurarVersaoNova, 4000);
  setInterval(procurarVersaoNova, 3600000);
  document.addEventListener('visibilitychange', procurarVersaoNova);

  function abrirAjustes() {
    desenharInstalar();
    $('versao-app').textContent = `Vem Girar! ${GA.VERSAO_APP}`;
    const r = rol();
    $('ajustes-roleta').textContent = `Roleta ${info().nome}`;
    document.querySelector(`[name="duracaoGiro"][value="${r.config.duracao}"]`).checked = true;
    $('cfg-repetir').value = r.config.naoRepetir;
    $('cfg-pesos').checked = r.config.usarPesos;
    $('cfg-inteligente').checked = r.config.pesoInteligente === true;
    $('linha-estreia').hidden = !ehMesa();
    $('cfg-estreia').checked = r.config.pesoEstreia === true;
    $('bloco-cfg-plataformas').hidden = ehMesa();
    const dois = estado.config.dois || { ligado: false, nomes: ['Eu', 'Lara'], vetos: 1 };
    $('cfg-dois').checked = dois.ligado;
    $('cfg-dois-campos').hidden = !dois.ligado;
    dois.nomes.forEach((n, i) => { $('cfg-nome-' + i).value = n; });
    $('cfg-vetos').value = dois.vetos;
    $('ajuda-tenho').hidden = info().tipo === 'livre';
    $('cfg-som').checked = estado.config.som;
    $('cfg-volume').value = Math.round(estado.config.volume * 100);
    $('cfg-confete').checked = estado.config.confete;
    $('cfg-cores').checked = estado.config.coresGenero;
    $('cfg-viva').checked = estado.config.viva;
    for (const n of ['tema', 'densidade']) document.querySelector(`[name="${n}"][value="${estado.config[n]}"]`).checked = true;
    desenharPlataformas();
    abrir('dlg-ajustes');
  }
  function desenharPlataformas() {
    $('plataformas-cabeca').textContent = { filmes: 'Plataformas de filmes e séries', jogos: 'Plataformas de jogos', livre: 'Locais das roletas livres' }[info().tipo];
    $('cfg-plataformas').innerHTML = plataformas().map((p, i) =>
      `<span class="chip">${info().tipo === 'livre' ? '' : `<button class="icone tenho" type="button" data-tenho="${esc(p)}" data-chave="tenho:${esc(p)}" aria-pressed="${(estado.config.tenho || []).includes(p)}" aria-label="Temos ${esc(p)}" title="Temos esta">${icone('estrela')}</button>`}${esc(p)}<button class="icone" type="button" data-tirar="${i}" aria-label="Tirar ${esc(p)} das sugestões">${icone('fechar')}</button></span>`).join('');
  }
  $('dlg-ajustes').addEventListener('change', (ev) => {
    const a = ev.target;
    const c = rol().config;
    if (a.name === 'duracaoGiro') c.duracao = a.value;
    else if (a.name === 'tema' || a.name === 'densidade') estado.config[a.name] = a.value;
    else if (a.id === 'cfg-repetir') { c.naoRepetir = Math.min(50, Math.max(0, Math.round(Number(a.value)) || 0)); a.value = c.naoRepetir; }
    else if (a.id === 'cfg-pesos') c.usarPesos = a.checked;
    else if (a.id === 'cfg-inteligente') c.pesoInteligente = a.checked;
    else if (a.id === 'cfg-estreia') c.pesoEstreia = a.checked;
    else if (/^cfg-(dois|nome-\d|vetos)$/.test(a.id)) {
      estado.config.dois = { ligado: $('cfg-dois').checked, nomes: [$('cfg-nome-0').value, $('cfg-nome-1').value], vetos: Number($('cfg-vetos').value) };
      estado.config.dois = core.limparEstado({ config: { dois: estado.config.dois } }).config.dois;
      mudou();
      return abrirAjustes();
    }
    else if (a.id === 'cfg-som') estado.config.som = a.checked;
    else if (a.id === 'cfg-volume') { estado.config.volume = Number(a.value) / 100; fx.acordar(); fx.clique(estado.config.volume); }
    else if (a.id === 'cfg-confete') estado.config.confete = a.checked;
    else if (a.id === 'cfg-viva') estado.config.viva = a.checked;
    else if (a.id === 'cfg-cores') estado.config.coresGenero = a.checked;
    else return;
    mudou();
  });
  $('form-plataforma').addEventListener('submit', (ev) => {
    ev.preventDefault();
    incluirPlataforma($('cfg-nova-plataforma').value);
    $('cfg-nova-plataforma').value = '';
    mudou();
    desenharPlataformas();
  });
  $('cfg-plataformas').addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-tenho]');
    if (t) {
      estado.config.tenho = alternar(estado.config.tenho || [], t.dataset.tenho);
      mudou();
      desenharPlataformas();
      return [...$('cfg-plataformas').querySelectorAll('[data-tenho]')].find((x) => x.dataset.tenho === t.dataset.tenho).focus();
    }
    const b = ev.target.closest('[data-tirar]');
    if (!b) return;
    plataformas().splice(Number(b.dataset.tirar), 1); // itens que já usam o nome não mudam
    mudou();
    desenharPlataformas();
    $('cfg-nova-plataforma').focus();
  });

  /* ----- Backup ----- */
  function abrirBackup() {
    $('texto-cabeca').textContent = `Lista ${info().nome} em texto`;
    $('btn-copiar').textContent = 'Copiar';
    $('linha-texto-plataforma').hidden = ehMesa();
    abrir('dlg-backup');
  }
  function listaEmTexto() {
    const comPlataforma = $('texto-plataforma').checked;
    return rol().itens.filter((i) => !i.feitoEm)
      .map((i) => i.titulo + (comPlataforma && i.plataforma ? ` (${i.plataforma})` : '')).join('\r\n');
  }
  async function copiarTexto() {
    const t = listaEmTexto();
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (_) {
      // Fora de https (arquivo local em alguns navegadores): cópia pelo método antigo.
      const a = document.createElement('textarea');
      a.value = t;
      $('dlg-backup').append(a);
      a.select();
      ok = document.execCommand('copy');
      a.remove();
    }
    $('btn-copiar').textContent = ok ? 'Copiado' : 'Não deu para copiar';
  }
  $('arquivo').addEventListener('change', async (ev) => {
    const arq = ev.target.files[0];
    ev.target.value = '';
    if (!arq) return;
    let b;
    try { b = core.lerBackup(await arq.text()); } catch (_) { b = { ok: false, erro: 'Não consegui ler este arquivo.' }; }
    $('dlg-backup').close();
    if (!b.ok) return toast(b.erro + ' Nada foi alterado.');
    const quando = b.exportadoEm ? ` de ${dataHora(b.exportadoEm)}` : '';
    const ruins = b.ignorados > 0 ? ` ${plural(b.ignorados, 'item inválido será ignorado', 'itens inválidos serão ignorados')}.` : '';
    const perdidas = estado.definicoes.filter((d) => !core.ehOriginal(d.id) && !b.estado.definicoes.some((x) => x.id === d.id)).map((d) => d.nome);
    const sumiriam = perdidas.length ? ` Atenção: ${perdidas.length === 1 ? 'esta roleta sua não está no backup e vai sumir' : 'estas roletas suas não estão no backup e vão sumir'}: ${perdidas.join(', ')}.` : '';
    if (!await confirmar('Substituir todos os dados?', `O backup${quando} tem ${plural(b.total, 'item', 'itens')}. Ele troca todas as roletas, os históricos e as configurações deste aparelho.${sumiriam}${ruins}`, 'Substituir')) return;
    trocarEstado(b.estado, 'Backup restaurado');
  });
  function listaInicial() {
    const e = core.estadoInicial();
    ideias.classificarInicial(e);
    return e.roletas.juntos.itens;
  }
  function trocarEstado(novo, msg) {
    const antes = estado;
    estado = novo;
    ideias.classificarInicial(estado); // backups anteriores à 2.2.1
    avisar('trocouEstado', antes);
    limparAvisos();
    for (const s of Object.values(sessao)) { s.vetos = []; s.filtros = core.filtrosVazios(); }
    mudou();
    toast(msg, () => { estado = antes; avisar('trocouEstado', novo); });
  }

  /* ================= Ações gerais ================= */
  function reordenar(nova, msg) {
    const id = estado.aba;
    const ordem = new Map(rol().itens.map((i, n) => [i.id, n]));
    rol().itens = nova;
    mudou();
    toast(msg, () => {
      estado.roletas[id].itens.sort((a, b) => (ordem.get(a.id) ?? -1) - (ordem.get(b.id) ?? -1));
    });
  }

  /* ----- Ampliar: a roleta ocupa a tela ----- */
  function ampliar(sim) {
    if (document.body.classList.contains('foco') === sim) return;
    document.body.classList.toggle('foco', sim);
    $('btn-sair-foco').hidden = !sim;
    avisar('ampliou', sim);
    if (sim) {
      scrollTo(0, 0);
      // Tela cheia de verdade onde existe; no iPhone a roleta só ocupa a página inteira.
      const raiz = document.documentElement;
      if (raiz.requestFullscreen && !document.fullscreenElement) raiz.requestFullscreen().catch(() => {});
      $('btn-girar').focus({ preventScroll: true });
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      document.querySelector('[data-acao="ampliar"]').focus({ preventScroll: true });
    }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) ampliar(false); });

  const ACOES = {
    atualizar: () => { salvar(); viagem.ir({ url: raizDoSite || './', texto: `Atualizando para a versão ${viagem.curta(versaoNova)}…` }); },
    adiar: () => { versaoNova = ''; $('aviso-versao').hidden = true; },
    'restaurar-copia': restaurarCopia,
    // Troca o que se vê agora; quem estava no Automático passa a ter um tema fixo.
    tema: () => { estado.config.tema = tema() === 'pastel' ? 'neon' : 'pastel'; mudou(); },
    viva: () => { estado.config.viva = !estado.config.viva; mudou(); toast(estado.config.viva ? 'Roleta Viva ligada: cada gênero comemora do seu jeito' : 'Roleta Viva desligada'); },
    ampliar: () => ampliar(true),
    reduzir: () => ampliar(false),
    novo: () => abrirItem(null),
    embaralhar: () => reordenar(core.embaralhar(rol().itens), 'Lista embaralhada'),
    ordenar: () => reordenar(rol().itens.slice().sort((a, b) => alfabetica(a.titulo, b.titulo)), 'Lista em ordem alfabética'),
    eliminacao: abrirEliminacao,
    'nova-roleta': () => abrirRoleta(null),
    'editar-roleta': () => abrirRoleta(definicao()),
    'duplicar-roleta': duplicarRoleta,
    'excluir-roleta': excluirRoleta,
    duelo: abrirDuelo,
    'sortear-dupla': sortearDupla,
    'disputa-restaurar': () => { recomecarDisputa(); mudou(); },
    'disputa-encerrar': () => {
      const r = rol();
      const antes = { eliminacao: r.eliminacao, duelo: r.duelo };
      encerrarDisputa();
      mudou();
      toast('Disputa encerrada, todos voltaram', () => Object.assign(r, antes));
    },
    instalar,
    'ignorar-ordem': () => { rol().config.sagas = false; mudou(); toast('Continuações liberadas nesta roleta'); },
    'respeitar-ordem': () => { delete rol().config.sagas; mudou(); },
    'limpar-filtros': () => { ses().filtros = core.filtrosVazios(); mudou(); },
    'limpar-vetos': () => { ses().vetos = []; mudou(); },
    'limpar-tudo': () => { ses().filtros = core.filtrosVazios(); ses().vetos = []; mudou(); },
    'limpar-busca': () => { Object.assign(vis(), { busca: '', plataforma: '*' }); desenharLista(); },
    exemplos: () => adicionar(estado.aba === 'juntos'
      ? listaInicial()
      : GA.EXEMPLOS[info().especie].map((x) => core.criarItem({ ...(ehMesa() ? preencher(x).preenchido : x), exemplo: true }))),
    'incluir-fora': () => { ses().filtros.incluirFora = true; mudou(); },
    'apagar-exemplos': () => excluir(rol().itens.filter((i) => i.exemplo).map((i) => i.id), 'Exemplos apagados'),
    'limpar-historico': async () => {
      const r = rol();
      if (!await confirmar('Limpar os giros?', `Some a lista de quem já saiu em ${info().nome}. Itens, notas e ${info().feitos.toLowerCase()} continuam como estão.`, 'Limpar')) return;
      const antes = r.historico;
      r.historico = [];
      $('dlg-historico').close();
      mudou();
      toast('Giros apagados', () => { r.historico = r.historico.concat(antes); });
    },
    'exportar-json': () => baixar(`vem-girar-backup-${diaLocal(new Date().toISOString())}.json`, JSON.stringify(core.criarBackup(estado), null, 2), 'application/json'),
    'exportar-texto': () => baixar(`vem-girar-${core.normalizar(info().nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lista'}.txt`, '\uFEFF' + listaEmTexto(), 'text/plain;charset=utf-8'),
    'copiar-texto': copiarTexto,
    importar: () => $('arquivo').click()
  };
  const JANELAS = { versoes: abrirVersoes, historico: abrirHistorico, estatisticas: abrirEstatisticas, backup: abrirBackup, ajustes: abrirAjustes };

  document.addEventListener('click', (ev) => {
    const alvo = ev.target;
    if (alvo.matches('dialog[data-leve]')) return alvo.close(); // clique no fundo
    const b = alvo.closest('button');
    if (!b) return;
    if ('fechar' in b.dataset) return b.closest('dialog').close();
    if (b.dataset.acao) return ACOES[b.dataset.acao]();
    if (b.dataset.abre) return JANELAS[b.dataset.abre]();
  });

  function trocarAba(id) {
    if (girando || !estado.roletas[id] || id === estado.aba) return;
    if (organizando) organizando.clear();
    estado.aba = id;
    roleta.rot = 0;
    $('lista').scrollTop = 0;
    mudou();
    $('anuncio').textContent = `Roleta ${info().nome}`;
  }
  $('abas').addEventListener('click', (ev) => { const b = ev.target.closest('.aba'); if (b) trocarAba(b.dataset.id); });
  // Com muitas roletas, a rodinha do mouse sobre as abas (e as fileiras) rola para os lados.
  for (const id of ['abas', 'climas', 'chips-ativos']) $(id).addEventListener('wheel', (ev) => {
    const n = ev.currentTarget;
    if (ev.deltaX || n.scrollWidth <= n.clientWidth) return;
    ev.preventDefault();
    n.scrollLeft += ev.deltaY;
  }, { passive: false });
  $('btn-girar').addEventListener('click', girar);
  $('btn-som').addEventListener('click', () => { estado.config.som = !estado.config.som; fx.acordar(); mudou(); });

  /* ----- Filtros da roleta ----- */
  const alternar = (lista, v) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
  $('chips-plataforma').addEventListener('click', (ev) => {
    const b = ev.target.closest('.chip');
    if (b) { const f = ses().filtros; f.plataformas = alternar(f.plataformas, b.dataset.plataforma); mudou(); }
  });
  $('chips-tag').addEventListener('click', (ev) => {
    const b = ev.target.closest('.chip');
    if (b) { const f = ses().filtros; f.tags = alternar(f.tags, b.dataset.tag); mudou(); }
  });
  $('chips-complexidade').addEventListener('click', (ev) => {
    const b = ev.target.closest('.chip');
    if (b) { const f = ses().filtros; f.complexidade = alternar(f.complexidade, b.dataset.complexidade); mudou(); }
  });
  $('quantos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-quantos]');
    if (!b) return;
    const f = ses().filtros;
    f.jogadores = Math.min(10, Math.max(0, (f.jogadores || 0) + Number(b.dataset.quantos))) || null;
    mudou();
  });
  $('filtro-fora').addEventListener('change', (ev) => { ses().filtros.incluirFora = ev.target.checked; mudou(); });
  $('legenda').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tags]');
    if (!b) return;
    const f = ses().filtros;
    const tags = b.dataset.tags.split('|');
    f.tags = b.getAttribute('aria-pressed') === 'true' ? f.tags.filter((t) => !tags.includes(t)) : [...new Set([...f.tags, ...tags])];
    mudou();
  });
  $('filtro-duracao').addEventListener('change', (ev) => { ses().filtros.duracaoMax = Number(ev.target.value) || null; mudou(); });
  $('filtro-sem-duracao').addEventListener('change', (ev) => { ses().filtros.semDuracao = ev.target.checked; mudou(); });
  $('filtro-dublado').addEventListener('change', (ev) => { ses().filtros.dublado = ev.target.checked; mudou(); });
  $('filtro-feitos').addEventListener('change', (ev) => { ses().filtros.incluirFeitos = ev.target.checked; mudou(); });
  for (const [botao, alvo] of Object.entries(SUSPENSOS)) $(botao).addEventListener('click', () => {
    fecharSuspensos(botao);
    $(alvo).hidden = !$(alvo).hidden;
    $(botao).setAttribute('aria-expanded', String(!$(alvo).hidden));
  });
  document.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('.suspenso, #btn-filtros, #btn-generos')) fecharSuspensos(); });
  $('chips-ativos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tirar]');
    if (!b) return;
    const f = ses().filtros;
    const [tipo, ...resto] = b.dataset.tirar.split(':');
    const valor = resto.join(':');
    if (tipo === 'plataforma') f.plataformas = f.plataformas.filter((x) => x !== valor);
    else if (tipo === 'tag') f.tags = f.tags.filter((x) => x !== valor);
    else if (tipo === 'complexidade') f.complexidade = f.complexidade.filter((x) => x !== valor);
    else f[tipo] = core.filtrosVazios()[tipo];
    mudou();
    ($('chips-ativos').querySelector('button') || $('btn-filtros')).focus({ preventScroll: true });
  });

  /* ----- Lista aberta ou fechada: preferência deste aparelho, fora do backup ----- */
  const CHAVE_LISTA = 'giraai:lista';
  const empilhada = matchMedia('(max-width: 960px)'); // no celular a lista fica embaixo da roleta
  function mostrarLista(sim, guardar = true) {
    $('painel').hidden = !sim;
    document.body.classList.toggle('sem-lista', !sim);
    $('btn-lista').setAttribute('aria-expanded', String(sim));
    if (guardar) try { armazem.setItem(CHAVE_LISTA, sim ? 'aberta' : 'fechada'); } catch (_) { /* vale só agora */ }
  }
  mostrarLista(armazem.getItem(CHAVE_LISTA) !== 'fechada', false);
  $('btn-lista').addEventListener('click', () => {
    if (!empilhada.matches) return mostrarLista($('painel').hidden);
    mostrarLista(true);
    $('painel').scrollIntoView({ behavior: reduzido() ? 'auto' : 'smooth', block: 'start' });
  });
  $('btn-fechar-lista').addEventListener('click', () => { mostrarLista(false); $('btn-lista').focus({ preventScroll: !empilhada.matches }); });

  /* ----- Busca e status da lista ----- */
  $('busca').addEventListener('input', (ev) => { vis().busca = ev.target.value; desenharLista(); });
  $('lista-plataforma').addEventListener('change', (ev) => { vis().plataforma = ev.target.value; desenharLista(); });
  $('segmentos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-status]');
    if (b) { vis().status = b.dataset.status; $('lista').scrollTop = 0; desenharLista(); }
  });

  /* ----- Teclado ----- */
  const digitando = (el) => el.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]');
  document.addEventListener('pointerdown', () => { porTeclado = false; }, true);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Tab') porTeclado = true;
    if (ev.ctrlKey || ev.altKey || ev.metaKey || digitando(ev.target) || document.querySelector('dialog[open]')) return;
    if (ev.code === 'Space') {
      // Quem navega com Tab usa o espaço para acionar o botão focado; fora isso, espaço gira.
      if (porTeclado && ev.target !== $('btn-girar') && ev.target.closest('button, input, a')) return;
      ev.preventDefault();
      if (!ev.repeat) girar();
    } else if (ev.key === 'Escape') { const b = fecharSuspensos(); if (b) b.focus(); else ampliar(false); }
    else if (document.body.classList.contains('foco') && ev.key.toLowerCase() !== 'f' && (ev.key.length === 1 || /^(Enter|Arrow)/.test(ev.key)) && !(ev.key === 'Enter' && ev.target.closest('button'))) {
      // Modo TV: qualquer tecla do controle gira.
      ev.preventDefault();
      if (!ev.repeat) girar();
    } else if (ev.key.toLowerCase() === 'f') ampliar(!document.body.classList.contains('foco'));
    else if (['1', '2', '3'].includes(ev.key)) trocarAba(estado.definicoes[ev.key - 1].id);
  });
  document.addEventListener('keyup', (ev) => {
    // No Firefox o clique do botão focado sai no keyup.
    if (ev.code === 'Space' && !porTeclado && ev.target.closest && ev.target.closest('button') && !ev.target.closest('dialog')) ev.preventDefault();
  });

  /* ----- Outra aba do navegador salvou: acompanha em vez de sobrescrever ----- */
  window.addEventListener('storage', (ev) => {
    if (ev.key !== core.CHAVE || !ev.newValue || girando || document.querySelector('dialog[open]')) return;
    const aba = estado.aba;
    estado = core.carregar(armazem).estado;
    if (estado.roletas[aba]) estado.aba = aba;
    desenharTudo();
  });

  sistemaClaro.addEventListener('change', () => { if (!girando) desenharTudo(); });

  /* ================= Início ================= */
  // Pelo endereço (http/https): permite instalar e guarda o app para abrir sem internet.
  // Pelo arquivo isso não existe, e o manifesto só geraria erro no console.
  if (location.protocol.startsWith('http') && 'serviceWorker' in navigator && !viagem.arquivada) {
    const m = document.createElement('link');
    m.rel = 'manifest';
    m.href = 'manifest.json';
    document.head.append(m);
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem ele o app só não abre offline */ });
  }

  // Fontes do Google com internet ou já guardadas pelo sw.js; sem elas, usa as do sistema.
  if (navigator.onLine || (navigator.serviceWorker && navigator.serviceWorker.controller)) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Unbounded:wght@600;700;800&display=swap';
    l.onload = () => document.fonts.load('600 16px Figtree').then(() => roleta.desenhar(), () => {});
    document.head.append(l);
  }
  /* O que as outras telas usam. `estado` é lido a cada acesso porque restaurar um backup troca o objeto. */
  GA.app = {
    $, esc, icone, etiqueta, ponto, plural, estrelas, alfabetica, dataHora, dataCurta, diaLocal, reduzido, tema, tinta, toast, abrir, confirmar, janela, baixar, trocarHtml,
    mudou, salvar, salvarSessao, trocarEstado, rol, ses, info, definicao, achar, ehMesa, plataformas, participantes, chances, pesos, encerrarDisputa, disputa, adicionar, excluir, marcarFeito, abrirNota, abrirItem, abrirRoleta,
    irPara, mostrarLista, trocarAba, girar, travar, registrar, anotar, mostrarResultado, fecharResultado, desenharTudo, desenharRoda, desenharLista, desenharEstrelas, preencher, naoReconhecido, resumoDo, textoAndamento, incluirPlataforma, limparAvisos, ampliar,
    ACOES, JANELAS, ganchos, roleta, armazem, fItem, fRoleta, marcar, MS_GIRO, VOLTAS,
    get estado() { return estado; }, get girando() { return girando; }, get resultado() { return resultado; },
    get mesa() { return mesa; }, set mesa(v) { mesa = v; },
    get organizando() { return organizando; }, set organizando(v) { organizando = v; }
  };

  $('selo-versao').textContent = viagem.curta(GA.VERSAO_APP);
  // Conta o tempo de fila a partir de agora para o que entrou antes de o app guardar a data.
  let semData = false;
  for (const r of Object.values(estado.roletas)) for (const i of r.itens) if (!i.criadoEm) { i.criadoEm = new Date().toISOString(); semData = true; }
  const original = carga.novo || estado.config.listaClassificada ? null : JSON.stringify(estado.roletas.juntos.itens);
  const primeiraVez = !estado.config.listaClassificada;
  const classificados = ideias.classificarInicial(estado);
  desenharTudo();
  if (primeiraVez || semData || carga.novo || carga.migrado || carga.recuperado) salvar();
  if (original && classificados.length) {
    toast(`${plural(classificados.length, 'filme da Juntos ganhou', 'filmes da Juntos ganharam')} gênero e duração. O que você preencheu ficou igual.`, () => {
      const antes = new Map(JSON.parse(original).map((i) => [i.id, i]));
      for (const i of estado.roletas.juntos.itens) { const a = antes.get(i.id); if (a && classificados.some((x) => x.id === i.id)) Object.assign(i, { tags: a.tags, plataforma: a.plataforma, duracao: a.duracao }); }
    });
  }
  if (carga.recuperado) toast('Os dados salvos estavam ilegíveis. Guardei uma cópia e abri a última versão legível.');
  if (armazem.falso) toast('Este navegador não permite salvar. As mudanças somem ao fechar a página.');
})();
