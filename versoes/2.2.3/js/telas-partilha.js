/* Vem Girar! — agenda, links, QR, imagens, modo TV e retrospectiva. */
(function () {
  'use strict';
  const { app, core, partilha, qr, listas, generos, cores } = globalThis.GA;
  const { $, esc, icone, plural, toast, mudou, janela, abrir, ACOES, JANELAS, ganchos, info, definicao, rol } = app;
  const est = () => app.estado;
  const VERSAO_QR = 25; // acima disso a câmera do celular costuma sofrer

  /** Endereço do app. Aberto pelo arquivo, o link aponta para o site, que é o que outra pessoa consegue abrir. */
  const SITE = 'https://patrickcaramico.github.io/Girando/';
  const endereco = () => (location.protocol.startsWith('http') ? location.origin + location.pathname.replace(/versoes\/[^/]+\/.*$/, '').replace(/index\.html$/, '') : SITE);
  async function copiar(texto, msg) {
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; } catch (_) {
      const a = document.createElement('textarea');
      a.value = texto;
      ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(a);
      a.select();
      ok = document.execCommand('copy');
      a.remove();
    }
    toast(ok ? msg : 'Não deu para copiar. Segure o link para copiar à mão.');
  }
  async function compartilhar(dados) {
    try { await navigator.share(dados); return true; } catch (e) { return e && e.name === 'AbortError'; }
  }

  /* ================= Agenda ================= */
  janela('dlg-agendar', 'Marcar horário', `<p id="agendar-titulo"></p><div class="dupla"><label class="campo"><span>Dia</span><input type="date" name="dia" required></label><label class="campo"><span>Hora</span><input type="time" name="hora" required></label></div>
    <label class="campo"><span>Lembrar</span><select name="aviso"><option value="0">Na hora</option><option value="15">15 minutos antes</option><option value="30" selected>30 minutos antes</option><option value="60">1 hora antes</option></select></label>
    <p>O Google Agenda abre com tudo preenchido, e nada é salvo sem você confirmar lá. O lembrete é um arquivo que a agenda do aparelho abre, sem passar pela internet.</p>`,
  { pequena: true, form: 'form-agendar', rodape: '<button class="btn" type="button" data-acao="agendar-arquivo">Baixar lembrete</button><button class="btn cheio" type="submit">Abrir no Google Agenda</button>' });
  let agendado = null;
  const fAgenda = $('form-agendar');
  ACOES.agendar = (item) => {
    agendado = item;
    const d = new Date();
    d.setHours(d.getHours() < 20 ? 20 : d.getHours() + 1, 0, 0, 0);
    const n = (x) => String(x).padStart(2, '0');
    fAgenda.elements.dia.value = `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`;
    fAgenda.elements.hora.value = `${n(d.getHours())}:00`;
    $('agendar-titulo').textContent = partilha.evento(item, definicao(), d, 1).titulo;
    abrir('dlg-agendar');
  };
  function lerAgenda() {
    if (!fAgenda.reportValidity()) return null;
    const inicio = new Date(`${fAgenda.elements.dia.value}T${fAgenda.elements.hora.value}`);
    const t = info().tipo;
    const min = app.ehMesa() ? agendado.durMax || agendado.duracao || 120 : t === 'jogos' || !agendado.duracao ? 120 : agendado.duracao;
    return partilha.evento(agendado, definicao(), inicio, Math.min(min, 1440));
  }
  fAgenda.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const e = lerAgenda();
    if (!e) return;
    window.open(partilha.linkAgenda(e, Intl.DateTimeFormat().resolvedOptions().timeZone), '_blank', 'noopener');
    $('dlg-agendar').close();
  });
  ACOES['agendar-arquivo'] = () => {
    const e = lerAgenda();
    if (!e) return;
    app.baixar('vem-girar-lembrete.ics', partilha.ics(e, Number(fAgenda.elements.aviso.value)), 'text/calendar');
    $('dlg-agendar').close();
    toast('Lembrete baixado. Abra o arquivo para pôr na sua agenda.');
  };

  /* ================= Imagens ================= */
  const FONTE = 'Unbounded, "Segoe UI", system-ui, sans-serif';
  const CORPO = 'Figtree, "Segoe UI", system-ui, sans-serif';
  /** Quebra em linhas e encolhe a letra até caber. Devolve o y do fim. */
  function escrever(g, texto, { x, y, largura, maximo, minimo = 30, linhas = 4, peso = 700, fonte = FONTE, cor }) {
    let tam = maximo;
    let l;
    for (;;) {
      g.font = `${peso} ${tam}px ${fonte}`;
      l = [''];
      for (const p of texto.split(' ')) {
        const t = l[l.length - 1] ? l[l.length - 1] + ' ' + p : p;
        if (g.measureText(t).width > largura && l[l.length - 1]) l.push(p); else l[l.length - 1] = t;
      }
      if ((l.length <= linhas && l.every((t) => g.measureText(t).width <= largura)) || tam <= minimo) break;
      tam -= 4;
    }
    if (l.length > linhas) { l.length = linhas; l[linhas - 1] = l[linhas - 1].replace(/.{1,2}$/, '…'); }
    g.fillStyle = cor;
    l.forEach((t, n) => g.fillText(t, x, y + n * tam * 1.25, largura));
    return y + l.length * tam * 1.25;
  }
  function tela() {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    const g = c.getContext('2d');
    const claro = app.tema() === 'pastel';
    g.fillStyle = claro ? '#FFFFFF' : '#070812';
    g.fillRect(0, 0, 1080, 1350);
    g.textAlign = 'center';
    g.textBaseline = 'top';
    return { c, g, claro, texto: claro ? '#000000' : '#EEF0FF', suave: claro ? '#333333' : '#B9BEDC' };
  }
  /** Meia roda no topo, com as cores dos gêneros. */
  function meiaRoda(g, paleta) {
    g.save();
    g.translate(540, -40);
    const n = 14;
    for (let i = 0; i < n; i++) {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 420, (i / n) * Math.PI, ((i + 1) / n) * Math.PI); g.closePath();
      g.fillStyle = paleta[i % paleta.length]; g.fill();
    }
    g.restore();
  }
  const paleta = () => ['#C77DFF', '#3EE6F0', '#FF9BD2', '#4DF0A8', '#FFB45C', '#8AB6FF', '#FFD84D'];
  function imagemDoResultado(item, def, em) {
    const { c, g, texto, suave } = tela();
    const genero = item.tags[0] && generos.cor(item.tags[0], app.tema());
    meiaRoda(g, genero ? [genero, ...paleta()] : paleta());
    g.fillStyle = suave;
    let y = escrever(g, `${def.nome} ${def.tipo === 'livre' ? 'decidiu' : 'escolheu'}`, { x: 540, y: 480, largura: 900, maximo: 44, linhas: 1, peso: 600, fonte: CORPO, cor: suave });
    y = escrever(g, item.titulo, { x: 540, y: y + 30, largura: 920, maximo: 104, minimo: 48, cor: texto });
    const meta = [item.tags[0], item.plataforma, core.textoJogadores(item), core.textoDuracao(item, info().especie)].filter(Boolean).join('  ·  ');
    if (meta) escrever(g, meta, { x: 540, y: y + 30, largura: 920, maximo: 44, linhas: 2, peso: 600, fonte: CORPO, cor: suave });
    escrever(g, new Date(em || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), { x: 540, y: 1160, largura: 900, maximo: 38, peso: 500, fonte: CORPO, cor: suave });
    escrever(g, 'Vem Girar!', { x: 540, y: 1230, largura: 900, maximo: 42, cor: texto });
    return c;
  }

  janela('dlg-imagem', 'Imagem para mandar', '<img id="imagem-previa" alt=""><div class="linha-botoes"><button class="btn cheio" type="button" data-acao="imagem-enviar" id="imagem-enviar">Compartilhar</button><button class="btn" type="button" data-acao="imagem-baixar">Baixar</button><button class="btn" type="button" data-acao="imagem-link" id="imagem-link">Copiar link do resultado</button></div>', { pequena: true });
  let imagem = null; // { arquivo, url, link }
  async function mostrarImagem(canvas, nome, alt, link) {
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
    if (!blob) return toast('O navegador não conseguiu criar a imagem');
    if (imagem) URL.revokeObjectURL(imagem.url);
    imagem = { arquivo: new File([blob], nome, { type: 'image/png' }), url: URL.createObjectURL(blob), link };
    $('imagem-previa').src = imagem.url;
    $('imagem-previa').alt = alt;
    $('imagem-enviar').hidden = !(navigator.canShare && navigator.canShare({ files: [imagem.arquivo] }));
    $('imagem-link').hidden = !link;
    abrir('dlg-imagem');
  }
  ACOES.imagem = async (item) => {
    await document.fonts.ready;
    mostrarImagem(imagemDoResultado(item, definicao()), 'vem-girar-resultado.png', `${definicao().nome}: ${item.titulo}`, { nome: 'resultado', dados: partilha.doResultado(definicao(), item) });
  };
  ACOES['imagem-enviar'] = async () => { if (!await compartilhar({ files: [imagem.arquivo] })) toast('Não deu para compartilhar. Use Baixar.'); };
  ACOES['imagem-baixar'] = () => { const a = document.createElement('a'); a.href = imagem.url; a.download = imagem.arquivo.name; a.click(); };
  ACOES['imagem-link'] = async () => copiar(await montarLink(imagem.link.nome, imagem.link.dados), 'Link copiado');

  /* ================= Links e QR ================= */
  const montarLink = async (nome, dados) => `${endereco()}#${nome}=${await partilha.empacotar(dados)}`;
  janela('dlg-partilhar', 'Compartilhar', '<p id="partilhar-texto"></p><div id="partilhar-qr"></div><label class="campo"><span>Link</span><input type="text" id="partilhar-link" readonly></label><div class="linha-botoes"><button class="btn cheio" type="button" data-acao="partilhar-enviar" id="partilhar-enviar">Enviar link</button><button class="btn" type="button" data-acao="partilhar-copiar">Copiar link</button></div>', { pequena: true });
  /** Janela única para qualquer link: roleta, backup, pareamento e convite. */
  function mostrarLink({ titulo, texto, link, semLink, maximo = VERSAO_QR }) {
    $('dlg-partilhar-cabeca').textContent = titulo;
    $('partilhar-texto').textContent = texto;
    const s = qr.svg(link, maximo);
    $('partilhar-qr').innerHTML = s || '<p>Grande demais para um QR Code que a câmera leia bem. Use o link.</p>';
    $('partilhar-link').value = link;
    $('partilhar-link').closest('.campo').hidden = !!semLink;
    $('partilhar-enviar').hidden = !navigator.share;
    abrir('dlg-partilhar');
  }
  $('partilhar-link').addEventListener('focus', (ev) => ev.target.select());
  ACOES['partilhar-copiar'] = () => copiar($('partilhar-link').value, 'Link copiado');
  ACOES['partilhar-enviar'] = async () => { if (!await compartilhar({ title: 'Vem Girar!', url: $('partilhar-link').value })) toast('Não deu para compartilhar. Use Copiar link.'); };
  ACOES['compartilhar-roleta'] = async () => {
    const d = definicao();
    const dados = partilha.daRoleta(d, rol());
    if (!dados.l.length) return toast('Não há nada na fila para compartilhar');
    const link = await montarLink('lista', dados);
    if (link.length > partilha.LIMITE_TEXTO) return toast('Esta lista é grande demais para um link. Use Baixar texto, em Backup.');
    mostrarLink({ titulo: `Compartilhar ${d.nome}`, texto: `Uma cópia com ${plural(dados.l.length, 'título da fila', 'títulos da fila')}. Notas, comentários, observações e histórico não vão junto. Mudanças depois disso não chegam para quem recebeu.`, link });
  };
  // Backup pelo QR, para levar tudo de um aparelho a outro sem arquivo.
  const secao = document.createElement('section');
  secao.className = 'bloco';
  secao.innerHTML = '<h3>Levar para outro aparelho pela câmera</h3><p>Um QR Code com o backup inteiro, quando ele é pequeno o bastante. Só mostre a quem pode ver suas listas, notas e histórico.</p><div class="linha-botoes"><button class="btn" type="button" data-acao="backup-qr">' + icone('qr') + 'Mostrar QR Code</button></div>';
  $('dlg-backup').querySelector('.bloco').after(secao);
  ACOES['backup-qr'] = async () => {
    const link = await montarLink('backup', core.criarBackup(est()));
    if (link.length > qr.cabem(40, 'L')) return toast('Seu backup já é grande demais para um QR Code. Use Baixar backup e mande o arquivo.');
    mostrarLink({ titulo: 'Backup em QR Code', texto: 'Aponte a câmera do outro aparelho. Lá, tudo o que existir é trocado por este backup, depois de confirmar. Se a câmera não ler, chegue mais perto ou abra numa tela maior.', link, semLink: true, maximo: 40 });
  };

  /* ----- Receber ----- */
  janela('dlg-recebido', 'Você recebeu uma roleta', '<p id="recebido-texto"></p><ul class="previa" id="recebido-itens"></ul><label class="campo"><span>Onde pôr</span><select name="onde"></select></label>', { pequena: true, form: 'form-recebido', rodape: '<button class="btn" type="button" data-fechar>Agora não</button><button class="btn cheio" type="submit">Adicionar</button>' });
  let recebido = null;
  function mostrarRecebido(r) {
    recebido = r;
    const unico = r.tipo === 'resultado';
    $('dlg-recebido-cabeca').textContent = unico ? 'A roleta decidiu' : `Você recebeu ${r.def.nome}`;
    $('recebido-texto').textContent = unico ? `${r.def.nome} escolheu ${r.itens[0].titulo}${r.em ? `, em ${app.dataCurta(r.em)}` : ''}. Quer pôr na sua roleta?` : `${plural(r.itens.length, 'título', 'títulos')}. É uma cópia: nada do que é seu muda até você confirmar.`;
    $('recebido-itens').innerHTML = r.itens.slice(0, 200).map((i) => `<li><span>${esc(i.titulo)}</span><span>${[i.tags[0], i.plataforma].filter(Boolean).map(esc).join(' · ')}</span></li>`).join('');
    const servem = est().definicoes.filter((d) => d.tipo === r.def.tipo && (d.subtipo === 'tabuleiro') === (r.def.subtipo === 'tabuleiro'));
    const cabe = est().definicoes.length < core.LIMITE_ROLETAS;
    $('form-recebido').elements.onde.innerHTML = (unico || !cabe ? '' : `<option value="">Uma roleta nova: ${esc(r.def.nome)}</option>`) + (servem.length ? servem : est().definicoes).map((d) => `<option value="${d.id}">${esc(d.nome)}</option>`).join('');
    abrir('dlg-recebido');
  }
  $('form-recebido').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const { def, itens } = recebido;
    const onde = ev.target.elements.onde.value;
    $('dlg-recebido').close();
    const antes = est().aba;
    if (!onde) {
      const repetida = est().definicoes.some((d) => core.normalizar(d.nome) === core.normalizar(def.nome));
      const nova = core.adicionarRoleta(est(), { ...def, nome: repetida ? `${def.nome.slice(0, 29)} (recebida)` : def.nome, tipo: def.subtipo || def.tipo });
      if (!nova) return toast(`Já são ${core.LIMITE_ROLETAS} roletas, o máximo`);
      est().roletas[nova.id].itens = itens;
      app.irPara(nova.id);
      mudou();
      return toast(`Roleta ${nova.nome} criada com ${plural(itens.length, 'título', 'títulos')}`, () => { core.excluirRoleta(est(), nova.id); est().aba = est().roletas[antes] ? antes : 'juntos'; });
    }
    const r = est().roletas[onde];
    const para = est().definicoes.find((d) => d.id === onde);
    itens.forEach((i) => core.adaptarItem(i, def.subtipo || def.tipo, para.subtipo || para.tipo));
    const novos = itens.filter((i) => !core.acharDuplicado(r.itens, i.titulo));
    if (!novos.length) return toast('Tudo isso já estava na sua roleta');
    r.itens = [...novos, ...r.itens];
    app.irPara(onde);
    mudou();
    toast(`${plural(novos.length, 'título adicionado', 'títulos adicionados')}${novos.length < itens.length ? `, ${itens.length - novos.length} já estavam aqui` : ''}`, () => { r.itens = r.itens.filter((i) => !novos.includes(i)); });
  });

  const receptores = {
    lista: async (v) => { const r = partilha.ler(await partilha.desempacotar(v)); if (r) mostrarRecebido(r); else toast('Este link está incompleto ou não é do Vem Girar!'); },
    backup: async (v) => {
      const o = await partilha.desempacotar(v);
      const b = o ? core.lerBackup(JSON.stringify(o)) : { ok: false, erro: 'Este QR Code está incompleto.' };
      if (!b.ok) return toast(b.erro + ' Nada foi alterado.');
      if (await app.confirmar('Substituir todos os dados?', `O backup tem ${plural(b.total, 'item', 'itens')}. Ele troca todas as roletas, os históricos e as configurações deste aparelho.`, 'Substituir')) app.trocarEstado(b.estado, 'Backup restaurado');
    },
    girar: (v) => { if (!est().roletas[v]) return; app.trocarAba(v); setTimeout(() => (app.participantes().lista.length ? app.girar() : toast('Esta roleta ainda está vazia. Adicione algo e gire.')), 500); },
    ideia: () => { app.abrirItem(null); },
    entrada: () => { app.telas.receberCompartilhado().then(() => { if (!$('dlg-entrada').open) JANELAS.entrada(); }); }
  };
  receptores.resultado = receptores.lista;
  function lerEndereco() {
    const h = partilha.lerHash(location.hash);
    if (!h || !receptores[h.nome]) return;
    history.replaceState(null, '', location.pathname + location.search); // recarregar não repete a ação
    if (app.girando) return;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    receptores[h.nome](h.valor);
  }
  addEventListener('hashchange', lerEndereco);

  /* ================= Modo TV ================= */
  let trava = null; // mantém a tela acesa
  async function acordada() {
    if (!document.body.classList.contains('foco') || !navigator.wakeLock || document.hidden) return;
    try { trava = await navigator.wakeLock.request('screen'); if (!document.body.classList.contains('foco')) soltar(); } catch (_) { /* bateria fraca ou navegador sem suporte */ }
  }
  function soltar() { if (trava) trava.release().catch(() => {}); trava = null; }
  let forca = 0;
  let ultimoGiro = 0;
  function sacudida(ev) {
    const a = ev.accelerationIncludingGravity;
    if (!a || a.x === null) return;
    const g = Math.abs(Math.hypot(a.x, a.y, a.z) - 9.8);
    forca = forca * 0.8 + g * 0.2; // um tranco isolado não gira: precisa sacudir
    if (forca > 7 && Date.now() - ultimoGiro > 2500 && !app.girando && !document.querySelector('dialog[open]')) { ultimoGiro = Date.now(); forca = 0; app.girar(); }
  }
  ganchos.ampliou.push(async (sim) => {
    if (!sim) { soltar(); removeEventListener('devicemotion', sacudida); return; }
    acordada();
    if (typeof DeviceMotionEvent === 'undefined') return;
    try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') return; } catch (_) { return; }
    if (document.body.classList.contains('foco')) addEventListener('devicemotion', sacudida);
  });
  document.addEventListener('visibilitychange', acordada);
  ganchos.parou.push(() => { if (navigator.vibrate && !app.reduzido()) navigator.vibrate(document.body.classList.contains('foco') ? [120, 60, 220] : 60); });

  /* ================= Retrospectiva ================= */
  janela('dlg-retro', 'Retrospectiva', '<label class="campo em-linha"><span>Período</span><select id="retro-periodo"><option value="mes">Este mês</option><option value="mes-1">Mês passado</option><option value="ano">Este ano</option><option value="ano-1">Ano passado</option></select></label><div id="retro"></div>');
  const botao = document.createElement('div');
  botao.className = 'linha-botoes';
  botao.innerHTML = '<button class="btn" type="button" data-abre="retro">' + icone('estrela') + 'Retrospectiva de vocês</button>';
  $('estat').after(botao);
  function periodo() {
    const [p, atras] = $('retro-periodo').value.split('-');
    const h = new Date();
    const n = Number(atras) || 0;
    const [a, b] = p === 'mes' ? [new Date(h.getFullYear(), h.getMonth() - n, 1), new Date(h.getFullYear(), h.getMonth() - n + 1, 1)] : [new Date(h.getFullYear() - n, 0, 1), new Date(h.getFullYear() - n + 1, 0, 1)];
    return { inicio: a, fim: b, nome: p === 'mes' ? a.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : String(a.getFullYear()) };
  }
  const num = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  function numeros(r) {
    const mesa = r.minutosMesa ? core.formatarDuracao(r.minutosMesa, 'filmes') : '';
    return [
      [r.total, r.partidas === r.total && r.total ? (r.total === 1 ? 'partida' : 'partidas') : r.total === 1 ? 'título' : 'títulos', [r.filmes && plural(r.filmes, 'filme', 'filmes'), r.series && plural(r.series, 'série', 'séries'), r.jogos && plural(r.jogos, 'jogo', 'jogos'), r.partidas && plural(r.partidas, 'partida na mesa', 'partidas na mesa'), r.outros && plural(r.outros, 'outro', 'outros')].filter(Boolean).join(', ')],
      [r.media ? num(r.media) : '–', 'nota média', r.media ? 'de 5' : ''],
      mesa && !r.minutos && !r.horas ? [mesa, 'na mesa', ''] : r.minutos || !r.horas ? [r.minutos ? core.formatarDuracao(r.minutos, 'filmes') : '–', 'assistindo', [r.horas && `${num(r.horas)} h jogando`, mesa && `${mesa} na mesa`].filter(Boolean).map((x) => 'e ' + x).join(' ')] : [`${num(r.horas)} h`, 'jogando', mesa && `e ${mesa} na mesa`]
    ];
  }
  const noiteDe = (r) => (r.noite ? { dia: new Date(r.noite.dia + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }), quanto: core.formatarDuracao(r.noite.min, 'filmes') } : null);
  function desenharRetro() {
    const p = periodo();
    const r = listas.retrospectiva(est(), p.inicio, p.fim);
    const n = noiteDe(r);
    const c = listas.conquistas(est());
    $('retro').innerHTML = (r.total ? `<h3 class="retro-nome">${esc(p.nome[0].toUpperCase() + p.nome.slice(1))} em filmes e jogos</h3>
      <div class="quadros">${numeros(r).map(([v, nome, sub]) => `<div class="quadro"><b>${v}</b><span>${nome}</span>${sub ? `<small>${sub}</small>` : ''}</div>`).join('')}</div>
      <ul class="saude">${r.generos.length ? `<li><span><b>Gêneros preferidos:</b> ${r.generos.map((g) => esc(g.nome)).join(', ')}</span></li>` : ''}${r.melhor ? `<li><span><b>O favorito:</b> ${esc(r.melhor.titulo)}, nota ${r.melhor.nota}</span></li>` : ''}${n ? `<li><span><b>A noite mais longa:</b> ${n.dia}, ${n.quanto}</span></li>` : ''}</ul>
      <div class="linha-botoes"><button class="btn cheio" type="button" data-acao="retro-imagem">${icone('imagem')}Criar imagem</button></div>`
      : '<div class="lista-vazia"><strong>Nada marcado neste período</strong><p>O que vocês marcarem como assistido ou jogado entra aqui.</p></div>') +
      `<section class="bloco"><h3>Conquistas</h3><ul class="conquistas">${c.map((x) => `<li class="${x.ok ? 'ok' : ''}">${icone(x.ok ? 'eliminar' : 'estrela')}<span><b>${x.nome}</b><small>${x.sub}</small></span><span class="sr">${x.ok ? 'conquistada' : 'ainda não'}</span></li>`).join('')}</ul></section>`;
  }
  JANELAS.retro = () => { $('dlg-estat').close(); desenharRetro(); abrir('dlg-retro'); };
  $('retro-periodo').addEventListener('change', desenharRetro);
  ACOES['retro-imagem'] = async () => {
    await document.fonts.ready;
    const p = periodo();
    const r = listas.retrospectiva(est(), p.inicio, p.fim);
    const { c, g, texto, suave } = tela();
    meiaRoda(g, [...r.generos.map((x) => generos.cor(x.nome, app.tema())), ...paleta()]);
    let y = escrever(g, `${p.nome[0].toUpperCase() + p.nome.slice(1)} em filmes e jogos`, { x: 540, y: 430, largura: 940, maximo: 60, linhas: 2, cor: texto }) + 40;
    numeros(r).forEach(([v, nome, sub], i) => {
      const x = 200 + i * 340;
      escrever(g, String(v), { x, y, largura: 310, maximo: 72, linhas: 1, cor: texto });
      escrever(g, nome, { x, y: y + 95, largura: 310, maximo: 34, linhas: 1, peso: 600, fonte: CORPO, cor: suave });
      if (sub) escrever(g, sub, { x, y: y + 140, largura: 310, maximo: 28, minimo: 22, linhas: 2, peso: 500, fonte: CORPO, cor: suave });
    });
    y += 250;
    const n = noiteDe(r);
    for (const [rotulo, valor] of [['Gêneros preferidos', r.generos.map((x) => x.nome).join(', ')], ['O favorito', r.melhor && r.melhor.titulo], ['A noite mais longa', n && `${n.dia}, ${n.quanto}`]]) {
      if (!valor) continue;
      escrever(g, rotulo, { x: 540, y, largura: 900, maximo: 32, linhas: 1, peso: 600, fonte: CORPO, cor: suave });
      escrever(g, valor, { x: 540, y: y + 42, largura: 940, maximo: 46, linhas: 1, minimo: 26, cor: texto });
      y += 125;
    }
    escrever(g, 'Vem Girar!', { x: 540, y: 1260, largura: 900, maximo: 40, cor: texto });
    mostrarImagem(c, 'vem-girar-retrospectiva.png', `Retrospectiva de ${p.nome}: ${plural(r.total, 'título', 'títulos')}`);
  };

  app.links = { montarLink, mostrarLink, endereco, receptores, lerEndereco, copiar };
  lerEndereco();
})();
