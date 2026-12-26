/* Vem Girar! — telas da sincronização opcional, da roleta compartilhada e da sessão ao vivo.
   Sem js/config.js preenchido, nada aqui conversa com a internet. */
(function () {
  'use strict';
  const { app, core, sinc, decisao, SINC } = globalThis.GA;
  const { $, esc, icone, plural, toast, mudou, janela, abrir, trocarHtml, ACOES, JANELAS, ganchos, definicao, rol, armazem, links } = app;
  const est = () => app.estado;
  const problema = sinc.problemaDaConfig(SINC);
  const celular = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  const FRASES = {
    sem_rede: 'Sem internet agora. Nada se perde: sobe quando a conexão voltar.',
    codigo_invalido: 'Este código não existe, já foi usado ou venceu. Peça outro.',
    sem_acesso: 'Este aparelho não tem mais acesso.',
    sessao_perdida: 'A ligação deste aparelho com a nuvem se perdeu. As listas continuam aqui; conecte de novo com um código.',
    limite: 'O limite da nuvem foi atingido.',
    ocupado: 'Feche as janelas abertas e tente de novo.'
  };
  const frase = (e) => FRASES[e.message] || (/anonymous/i.test(e.message) ? 'Falta ligar "Allow anonymous sign-ins" no painel do Supabase.' : /schema cache|does not exist|404/i.test(e.message) ? 'Falta rodar o arquivo nuvem/supabase.sql no painel do Supabase.' : `A nuvem respondeu com um erro: ${e.message}`);

  /* ----- Bloco nos ajustes, sempre presente ----- */
  function desenharBloco() {
    const s = motor && motor.s;
    $('bloco-sinc').innerHTML = `<h3>Celular e PC</h3>` + (problema === 'vazia'
      ? '<p>A sincronização é opcional e ainda não foi configurada neste site. Suas listas ficam só neste aparelho. O passo a passo está no README do projeto. Para levar tudo agora, use Backup.</p>'
      : problema ? `<p class="erro">${esc(problema)}</p>`
        : `<p>${s && s.ligado ? 'As mesmas listas em todos os seus aparelhos.' : 'Desligada. Suas listas ficam só neste aparelho.'}</p><div class="linha-botoes"><button class="btn" type="button" data-abre="sinc">${icone('nuvem')}${s && s.ligado ? 'Ver sincronização' : 'Sincronizar aparelhos'}</button></div>`);
  }
  let motor = null;
  ganchos.desenhar.push(() => { if ($('dlg-ajustes').open) desenharBloco(); });
  const abrirAjustes = JANELAS.ajustes;
  JANELAS.ajustes = () => { desenharBloco(); abrirAjustes(); };
  if (problema) {
    for (const n of ['parear', 'convite']) links.receptores[n] = () => toast('Este site ainda não tem a sincronização configurada');
    links.lerEndereco();
    return;
  }

  /* ================= Motor ================= */
  let dados = {};
  function carregar() { try { dados = JSON.parse(armazem.getItem(sinc.CHAVE)) || {}; } catch (_) { dados = {}; } }
  function guardar() { app.gravar(); try { armazem.setItem(sinc.CHAVE, JSON.stringify(dados)); } catch (_) { toast('Sem espaço no navegador para guardar a sincronização. Baixe um backup.'); } }
  function montar() {
    carregar();
    if (dados.url !== SINC.url) dados = { url: SINC.url }; // outro projeto: as credenciais antigas não servem
    dados.sessao = dados.sessao || {};
    motor = sinc.criar({
      dados, lerEstado: est, guardar,
      podeAplicar: () => !app.girando && !document.querySelector('dialog[open]:not(#dlg-sinc):not(#dlg-junto)'),
      mudou: () => { mudou(); app.gravar(); }, // o que já conta como sincronizado não pode ficar esperando para ser gravado
      guardarCopia: (o) => { try { armazem.setItem(sinc.CHAVE_COPIA, JSON.stringify(o)); } catch (_) { throw new Error('sem_espaco'); } },
      pedir: sinc.transporte(SINC, dados.sessao, guardar)
    });
  }
  montar();
  const elo = (rid = est().aba) => motor.s.elos[rid] || null;
  app.meuNome = () => (elo() ? elo().nome : '');
  const ativo = () => !!(motor.s.ligado || Object.keys(motor.s.elos).length);

  /* Duas abas abertas: só uma conversa com a nuvem, para não disputarem a mesma lista. */
  let chefe = !navigator.locks;
  if (navigator.locks) navigator.locks.request('vemgirar-sinc', () => new Promise(() => {
    if (chefe === null) return;
    const depois = chefe === false && app.esperouAba;
    chefe = true;
    if (depois) { montar(); }
    agendar(200);
    desenharEstado();
    if ($('dlg-sinc').open) desenharSinc(); // abriu antes de saber que esta aba é a que cuida da nuvem
  })).catch(() => { chefe = true; });
  setTimeout(() => { if (!chefe) app.esperouAba = true; }, 500);

  let rodando = false;
  let denovo = false;
  let relogio = 0;
  let falha = '';
  let saida = 0; // espera crescente depois de um erro
  function agendar(ms = 1200) { if (!ativo()) return; clearTimeout(relogio); relogio = setTimeout(ciclo, ms); }
  const intervalo = () => (saida ? Math.min(300000, 5000 * 2 ** saida) : aoVivo() ? 1200 : elo() ? 8000 : 20000);
  async function ciclo() {
    clearTimeout(relogio);
    if (!ativo() || !chefe || (document.hidden && !motor.pendentes())) return;
    if (rodando) { denovo = true; return; }
    if (app.girando) return agendar(1000);
    rodando = true;
    denovo = false;
    try {
      const vivoAgora = aoVivo();
      const r = await motor.sincronizar(vivoAgora ? elo().espaco : undefined);
      falha = '';
      saida = 0;
      r.saiu.forEach(perdeuAcesso);
    } catch (e) {
      falha = e.message;
      if (e.message === 'ocupado') saida = 0; else saida = Math.min(saida + 1, 6);
      if (e.message === 'sem_acesso' || e.message === 'sessao_perdida') { esquecer(); toast(e.message === 'sem_acesso' ? 'Este aparelho foi desligado da sincronização. As listas continuam aqui.' : frase(e)); }
    }
    rodando = false;
    desenharEstado();
    olharSessao();
    agendar(denovo ? 300 : falha === 'ocupado' ? 3000 : intervalo());
  }
  function perdeuAcesso({ rid, papel }) {
    const d = est().definicoes.find((x) => x.id === rid);
    if (!d) return;
    if (papel === 'visita') { core.excluirRoleta(est(), rid); mudou(); toast(`A visita à roleta ${d.nome} terminou`); } else toast(`A roleta ${d.nome} deixou de ser compartilhada. A sua cópia continua aqui.`);
  }
  /** Esquece a nuvem neste aparelho. As listas não mudam, só as visitas de uma noite saem. */
  function esquecer() {
    for (const [rid, e] of Object.entries(motor.s.elos)) if (e.papel === 'visita') core.excluirRoleta(est(), rid);
    armazem.removeItem(sinc.CHAVE);
    sairDaSessao();
    montar();
    mudou();
  }
  ganchos.salvar.push(() => agendar());
  addEventListener('online', () => { saida = 0; agendar(300); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { saida = 0; agendar(300); } });
  // Restaurar um backup não pode virar exclusão nos outros aparelhos: a sincronização para e pergunta de novo.
  ganchos.trocouEstado.push((antes) => {
    for (const rid of Object.keys(motor.s.elos)) {
      const d = antes.definicoes.find((x) => x.id === rid);
      if (!d) continue;
      const e = est();
      const pos = e.definicoes.findIndex((x) => x.id === rid);
      if (pos >= 0) e.definicoes[pos] = d; else e.definicoes.push(d);
      e.roletas[rid] = antes.roletas[rid];
    }
    if (!motor.s.ligado) return;
    motor.s.ligado = false;
    motor.s.escolher = true;
    delete motor.s.espacos[motor.s.cofre];
    guardar();
    setTimeout(() => toast('Sincronização em pausa: diga o que fazer com a nuvem', null, { rotulo: 'Escolher', fazer: () => JANELAS.sinc() }), 300);
  });

  /* ----- Indicador ----- */
  function desenharEstado() {
    const b = $('estado-sinc');
    b.hidden = !ativo() && !motor.s.escolher;
    if (b.hidden) return;
    const n = motor.pendentes();
    const novos = motor.s.conflitos.length > (motor.s.vistos || 0);
    const texto = motor.s.escolher ? 'Em pausa' : novos ? 'Conflito resolvido' : falha === 'sem_rede' || !navigator.onLine ? (n ? `Sem internet, ${plural(n, 'pendente', 'pendentes')}` : 'Sem internet') : falha && falha !== 'ocupado' ? 'Erro ao sincronizar' : n ? plural(n, 'pendente', 'pendentes') : 'Sincronizado';
    b.className = 'estado-sinc' + (texto === 'Sincronizado' ? '' : ' pendente');
    const html = icone('nuvem') + `<span>${texto}</span>`;
    if (b.innerHTML !== html) b.innerHTML = html;
  }
  ganchos.desenhar.push(desenharEstado);

  /* ================= Janela de sincronização ================= */
  janela('dlg-sinc', 'Sincronizar aparelhos', '<div id="sinc"></div><p class="erro" id="sinc-erro" role="alert" hidden></p>', { leve: false });
  let olhar = null; // retrato da nuvem enquanto a pessoa escolhe
  let aparelhos = null;
  let codigoInicial = '';
  const erro = (m) => { $('sinc-erro').textContent = m || ''; $('sinc-erro').hidden = !m; };
  let ocupada = false;
  /** Roda uma ação de rede com os botões travados e o erro escrito na janela. */
  async function tentar(dlg, f) {
    if (ocupada) return;
    ocupada = true;
    const botoes = [...$(dlg).querySelectorAll('button:not([data-fechar])')].filter((b) => !b.disabled);
    botoes.forEach((b) => { b.disabled = true; });
    const mostrar = dlg === 'dlg-sinc' ? erro : (m) => { $('junto-erro').textContent = m || ''; $('junto-erro').hidden = !m; };
    mostrar('');
    try { await f(); } catch (e) { mostrar(frase(e)); } finally { ocupada = false; botoes.forEach((b) => { b.disabled = false; }); }
  }
  const bt = (acao, nome, extra = '') => `<button class="btn ${extra}" type="button" data-acao="${acao}">${nome}</button>`;
  const NOME_APARELHO = celular ? 'Celular' : 'Computador';

  function desenharSinc() {
    const s = motor.s;
    if (!chefe) { $('sinc').innerHTML = '<p>O Vem Girar! está aberto em outra aba, que está cuidando da sincronização. Use a outra aba, ou feche-a e volte aqui.</p>'; return; }
    if (olhar) {
      const c = (o) => `${plural(o.roletas, 'roleta', 'roletas')}, ${plural(o.itens, 'item', 'itens')}, ${plural(o.sorteios, 'sorteio', 'sorteios')}`;
      $('sinc').innerHTML = `<p>Os dois lados têm listas. O que você quer fazer? Antes, guardo aqui uma cópia de segurança dos dois.</p><ul class="saude"><li><span><b>Neste aparelho:</b> ${c(olhar.aqui)}</span></li><li><span><b>Na nuvem:</b> ${c(olhar.nuvem)}</span></li></ul>
        <div class="escolhas"><button class="btn cheio" type="button" data-escolha="unir"><span>Juntar os dois<small>Títulos iguais viram um só e nada some</small></span></button>
        <button class="btn" type="button" data-escolha="nuvem"><span>Usar o que está na nuvem<small>As listas deste aparelho são trocadas</small></span></button>
        <button class="btn" type="button" data-escolha="este"><span>Usar o que está neste aparelho<small>As listas da nuvem e dos outros aparelhos são trocadas</small></span></button></div>`;
      return;
    }
    if (!s.ligado) {
      $('sinc').innerHTML = `<p>É opcional, sem conta e sem senha. As suas roletas, históricos, notas e ajustes passam a ficar também na nuvem deste site, e só os aparelhos que você conectar conseguem ler.</p>
        <label class="campo"><span>Nome deste aparelho</span><input type="text" id="sinc-nome" maxlength="30" value="${esc(s.aparelho || NOME_APARELHO)}"></label>
        <section class="bloco"><h3>Já uso em outro aparelho</h3><p>Lá, abra Sincronizar aparelhos e toque em Conectar outro aparelho.</p><div class="rapido"><input type="text" id="sinc-codigo" maxlength="30" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Código" aria-label="Código" value="${esc(codigoInicial)}">${bt('sinc-usar', 'Conectar', codigoInicial ? 'cheio' : '')}</div></section>
        <section class="bloco"><h3>É o primeiro aparelho</h3><div class="linha-botoes">${bt('sinc-comecar', 'Começar por aqui', codigoInicial ? '' : 'cheio')}</div></section>${copiaHtml()}`;
      return;
    }
    const l = aparelhos ? aparelhos.map((a) => `<li><span><b>${esc(a.nome)}</b><small>${a.eu ? 'este aparelho' : `visto em ${app.dataHora(a.visto)}`}</small></span>${a.eu ? '' : `<button class="btn mini" type="button" data-desligar="${esc(a.id)}" data-nome="${esc(a.nome)}">Desconectar</button>`}</li>`).join('') : '<li>Carregando…</li>';
    const k = s.conflitos;
    $('sinc').innerHTML = `<p role="status">${falha && falha !== 'ocupado' ? esc(frase({ message: falha })) : motor.pendentes() ? `${plural(motor.pendentes(), 'mudança espera', 'mudanças esperam')} para subir.` : `Tudo sincronizado${s.ultima ? `, conferido em ${app.dataHora(s.ultima)}` : ''}.`}</p>
      <div class="linha-botoes">${bt('sinc-codigo-novo', 'Conectar outro aparelho', 'cheio')}${bt('sinc-agora', 'Sincronizar agora')}</div>
      <section class="bloco"><h3>Aparelhos</h3><ul class="previa">${l}</ul></section>
      ${k.length ? `<section class="bloco"><h3>Conflitos resolvidos</h3><p>Mudaram nos dois lados ao mesmo tempo. Ficou o mais recente, e a outra versão está aqui.</p><ul class="previa">${k.slice(0, 20).map((c) => `<li><span><b>${esc(c.nome || 'Ajustes')}</b><small>${app.dataHora(c.em)}</small></span><button class="btn mini" type="button" data-devolver="${c.id}">Usar a outra</button></li>`).join('')}</ul><div class="linha-botoes">${bt('sinc-limpar-conflitos', 'Está tudo certo, limpar', 'mini')}</div></section>` : ''}
      ${copiaHtml()}
      <section class="bloco"><h3>Seus dados na nuvem</h3><p>Só roletas, itens, históricos e ajustes. Nada de localização, contatos ou e-mail.</p><div class="linha-botoes">${bt('sinc-baixar', 'Baixar tudo')}${bt('sinc-sair', 'Desconectar este')}${bt('sinc-apagar', 'Apagar tudo da nuvem', 'perigo')}</div></section>`;
  }
  function copiaHtml() {
    let c = null;
    try { c = JSON.parse(armazem.getItem(sinc.CHAVE_COPIA)); } catch (_) { /* sem cópia */ }
    return c && c.em ? `<section class="bloco"><h3>Cópia de antes de sincronizar</h3><p>Guardada em ${app.dataHora(c.em)}, só neste aparelho.</p><div class="linha-botoes">${bt('sinc-copia', 'Voltar a ela')}</div></section>` : '';
  }
  async function lerAparelhos() { try { aparelhos = await motor.pedir('vg_aparelhos', {}); } catch (_) { aparelhos = aparelhos || []; } if ($('dlg-sinc').open) desenharSinc(); }
  async function perguntarOuComecar() {
    const o = await motor.olharNuvem();
    if (o.vazia) return ligarCom('este', o);
    olhar = o;
    desenharSinc();
  }
  async function ligarCom(modo, o) {
    motor.escolher(modo, o);
    delete motor.s.escolher;
    motor.s.vistos = 0;
    olhar = null;
    guardar();
    desenharSinc();
    await motor.sincronizar();
    lerAparelhos();
    agendar();
    toast(modo === 'unir' ? 'Tudo junto: nada se perdeu' : 'Sincronização ligada');
  }
  JANELAS.sinc = () => {
    ['dlg-ajustes', 'dlg-roleta'].forEach((d) => $(d).close());
    olhar = null;
    erro('');
    desenharSinc();
    abrir('dlg-sinc');
    motor.s.vistos = motor.s.conflitos.length;
    guardar();
    desenharEstado();
    if (motor.s.ligado) lerAparelhos();
    else if (motor.s.escolher && motor.s.cofre) tentar('dlg-sinc', perguntarOuComecar);
  };
  $('dlg-sinc').addEventListener('close', () => { codigoInicial = ''; olhar = null; });
  const nomeAparelho = () => { motor.s.aparelho = core.texto(($('sinc-nome') || {}).value, 30) || motor.s.aparelho || NOME_APARELHO; return motor.s.aparelho; };
  ACOES['sinc-comecar'] = () => { const n = nomeAparelho(); tentar('dlg-sinc', async () => { motor.s.cofre = (await motor.pedir('vg_iniciar', { p_nome: n })).cofre; guardar(); await perguntarOuComecar(); }); };
  ACOES['sinc-usar'] = () => {
    const codigo = $('sinc-codigo').value.trim();
    if (!codigo) return $('sinc-codigo').focus();
    const n = nomeAparelho();
    tentar('dlg-sinc', async () => {
      const r = await motor.pedir('vg_usar', { p_codigo: codigo, p_nome: n });
      if (r.tipo === 'roleta') { $('dlg-sinc').close(); return entrarNaRoleta(r); }
      motor.s.cofre = r.espaco;
      guardar();
      await perguntarOuComecar();
    });
  };
  $('sinc').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-escolha], [data-desligar], [data-devolver]');
    if (!b) return;
    if (b.dataset.escolha) {
      const o = olhar;
      if (b.dataset.escolha !== 'unir' && !await app.confirmar(b.dataset.escolha === 'nuvem' ? 'Trocar as listas deste aparelho?' : 'Trocar as listas da nuvem?', b.dataset.escolha === 'nuvem' ? 'Ficam as que estão na nuvem. As daqui vão para a cópia de segurança, neste aparelho.' : 'Os outros aparelhos conectados também passam a ter só o que está aqui. O que estava na nuvem vai para a cópia de segurança, neste aparelho.', 'Trocar')) return;
      return tentar('dlg-sinc', () => ligarCom(b.dataset.escolha, o));
    }
    if (b.dataset.devolver) { motor.devolver(b.dataset.devolver); motor.s.vistos = motor.s.conflitos.length; desenharSinc(); return toast('Trocado pela outra versão'); }
    if (await app.confirmar(`Desconectar ${b.dataset.nome}?`, 'Ele para de receber mudanças. As listas que já estão nele continuam lá.', 'Desconectar')) tentar('dlg-sinc', async () => { await motor.pedir('vg_desligar', { p_aparelho: b.dataset.desligar }); await lerAparelhos(); });
  });
  ACOES['sinc-agora'] = () => tentar('dlg-sinc', async () => { await motor.sincronizar(); falha = ''; saida = 0; desenharSinc(); desenharEstado(); });
  ACOES['sinc-codigo-novo'] = () => tentar('dlg-sinc', async () => {
    const { codigo } = await motor.pedir('vg_codigo', { p_papel: 'aparelho' });
    links.mostrarLink({ titulo: 'Conectar outro aparelho', texto: `Aponte a câmera do outro aparelho, ou abra lá Sincronizar aparelhos e digite ${codigo}. Vale por 10 minutos, uma vez só. Quem entrar vê todas as suas roletas.`, link: `${links.endereco()}#parear=${codigo}` });
  });
  ACOES['sinc-limpar-conflitos'] = () => { motor.s.conflitos = []; motor.s.vistos = 0; guardar(); desenharSinc(); desenharEstado(); };
  ACOES['sinc-copia'] = async () => {
    const c = JSON.parse(armazem.getItem(sinc.CHAVE_COPIA));
    if (!await app.confirmar('Voltar à cópia?', `As listas deste aparelho voltam a ser como em ${app.dataHora(c.em)}.`, 'Voltar')) return;
    $('dlg-sinc').close();
    app.trocarEstado(core.limparEstado(c.estado), 'Cópia restaurada');
  };
  async function baixarNuvem() {
    const tudo = { app: 'vem-girar-nuvem', em: new Date().toISOString(), cofre: Object.fromEntries([...(await motor.olharNuvem()).regs].filter(([, r]) => !r.apagado).map(([k, r]) => [k, r.dados])), roletas: {} };
    for (const e of Object.values(motor.s.elos)) {
      const m = {};
      for (let desde = 0; ;) { const r = await motor.pedir('vg_ler', { p_espaco: e.espaco, p_desde: desde }); for (const x of r.registros) { desde = x.versao; if (!x.apagado) m[x.chave] = x.dados; } if (r.registros.length < 500) break; }
      tudo.roletas[e.espaco] = m;
    }
    app.baixar('vem-girar-nuvem.json', JSON.stringify(tudo, null, 2), 'application/json');
  }
  ACOES['sinc-baixar'] = () => tentar('dlg-sinc', baixarNuvem);
  ACOES['sinc-sair'] = async () => {
    const so = aparelhos && aparelhos.length === 1;
    if (!await app.confirmar('Desconectar este aparelho?', so ? 'Ele é o único conectado, então os dados na nuvem são apagados. As listas continuam aqui.' : 'As listas continuam aqui e nos outros aparelhos, mas param de se atualizar entre si.', 'Desconectar')) return;
    tentar('dlg-sinc', async () => { await motor.pedir('vg_desligar', { p_aparelho: dados.sessao.usuario }); esquecer(); desenharSinc(); toast('Este aparelho foi desconectado'); });
  };
  ACOES['sinc-apagar'] = async () => {
    const donas = Object.values(motor.s.elos).filter((e) => e.papel === 'dono').length;
    if (!await app.confirmar('Apagar tudo da nuvem?', `Todos os aparelhos são desconectados${donas ? ` e ${plural(donas, 'roleta compartilhada sua é encerrada', 'roletas compartilhadas suas são encerradas')} para todos` : ''}. Não dá para desfazer. As listas em cada aparelho continuam como estão.`, 'Apagar da nuvem')) return;
    tentar('dlg-sinc', async () => { await motor.pedir('vg_apagar_tudo', {}); esquecer(); desenharSinc(); toast('Nada seu ficou na nuvem'); });
  };
  links.receptores.parear = (v) => { codigoInicial = v; if (motor.s.ligado) { codigoInicial = ''; toast('Este aparelho já está conectado. Desconecte antes para usar outro código.'); } JANELAS.sinc(); };

  /* ================= Roleta compartilhada ================= */
  janela('dlg-junto', 'Usar com outra pessoa', '<div id="junto"></div><p class="erro" id="junto-erro" role="alert" hidden></p>', { pequena: true, leve: false });
  let convite = '';
  const PAPEL = { dono: 'criou a roleta', membro: 'participa', visita: 'só por hoje' };
  const campoNome = () => `<label class="campo"><span>Seu nome para a outra pessoa</span><input type="text" id="junto-nome" maxlength="20" value="${esc(motor.s.nome || '')}"></label>`;
  async function desenharJunto() {
    if (convite) {
      $('dlg-junto-cabeca').textContent = 'Você foi convidado';
      $('junto').innerHTML = `<p>Uma roleta compartilhada: os dois veem a mesma lista, com quem adicionou cada título e a nota de cada um. As suas outras roletas não são mostradas a ninguém.</p>${campoNome()}<div class="linha-botoes">${bt('junto-entrar', 'Entrar', 'cheio')}</div>`;
      return;
    }
    const d = definicao();
    const e = elo();
    $('dlg-junto-cabeca').textContent = `${d.nome} com outra pessoa`;
    if (!e) {
      $('junto').innerHTML = `<p>A pessoa convidada passa a ver e mudar esta mesma lista, no aparelho dela. Títulos, observações, histórico, notas e comentários desta roleta ficam visíveis para os dois. As suas outras roletas, não.</p>${campoNome()}<div class="linha-botoes">${bt('junto-criar', 'Compartilhar esta roleta', 'cheio')}</div>`;
      return;
    }
    $('junto').innerHTML = `<ul class="previa" id="junto-pessoas"><li>Carregando…</li></ul>${e.papel === 'visita' ? '' : `<div class="linha-botoes">${bt('junto-convidar', 'Convidar', 'cheio')}${bt('junto-visita', 'Convidar só por hoje')}</div><p>Quem vem só por hoje não precisa de nada: abre o link, acompanha a sessão, veta e vota. O acesso acaba em 12 horas.</p>`}
      <div class="linha-botoes">${e.papel === 'dono' ? bt('junto-encerrar', 'Parar de compartilhar') : bt('junto-sair', 'Sair desta roleta')}</div>`;
    const ps = await motor.pedir('vg_pessoas', { p_roleta: e.espaco });
    $('junto-pessoas').innerHTML = ps.map((p) => `<li><span><b>${esc(p.nome)}</b><small>${p.eu ? 'você' : PAPEL[p.papel]}</small></span>${e.papel === 'dono' && !p.eu ? `<button class="btn mini" type="button" data-tirar-pessoa="${esc(p.id)}" data-nome="${esc(p.nome)}">Tirar</button>` : ''}</li>`).join('');
  }
  const abrirJunto = () => { $('dlg-roleta').close(); $('junto-erro').hidden = true; abrir('dlg-junto'); tentar('dlg-junto', desenharJunto); };
  $('btn-usar-juntos').hidden = false;
  ACOES['usar-juntos'] = () => { convite = ''; if (!chefe) return JANELAS.sinc(); abrirJunto(); };
  links.receptores.convite = (v) => { if (!chefe) return JANELAS.sinc(); convite = v; abrirJunto(); };
  $('dlg-junto').addEventListener('close', () => { convite = ''; });
  function lerNome() {
    const n = core.texto($('junto-nome').value, 20);
    if (!n) { $('junto-nome').focus(); return ''; }
    motor.s.nome = n;
    return n;
  }
  ACOES['junto-criar'] = () => {
    const nome = lerNome();
    if (!nome) return;
    const rid = est().aba;
    tentar('dlg-junto', async () => {
      if (!motor.s.cofre) motor.s.cofre = (await motor.pedir('vg_iniciar', { p_nome: motor.s.aparelho || NOME_APARELHO })).cofre;
      motor.ligar(rid, await motor.pedir('vg_roleta_criar', { p_nome: nome }));
      guardar();
      await motor.sincronizar();
      mudou();
      await desenharJunto();
    });
  };
  const convidar = (papel) => tentar('dlg-junto', async () => {
    const { codigo } = await motor.pedir('vg_codigo', { p_papel: papel, p_roleta: elo().espaco });
    links.mostrarLink({ titulo: papel === 'visita' ? 'Convite só por hoje' : 'Convite para a roleta', texto: `Mande só para quem você quer nesta roleta. ${papel === 'visita' ? 'Vale por 12 horas.' : 'Vale por 7 dias, para até 5 aparelhos.'}`, link: `${links.endereco()}#convite=${codigo}` });
  });
  ACOES['junto-convidar'] = () => convidar('membro');
  ACOES['junto-visita'] = () => convidar('visita');
  async function entrarNaRoleta(r) {
    const ja = Object.entries(motor.s.elos).find(([, e]) => e.espaco === r.espaco);
    if (ja) { Object.assign(ja[1], { papel: r.papel }); app.irPara(ja[0]); mudou(); return toast('Você já está nesta roleta'); }
    if (!motor.s.cofre) motor.s.cofre = (await motor.pedir('vg_iniciar', { p_nome: motor.s.aparelho || NOME_APARELHO })).cofre;
    const d = core.adicionarRoleta(est(), { nome: 'Roleta compartilhada', tipo: 'filmes' });
    motor.ligar(d.id, { espaco: r.espaco, pessoa: r.pessoa, nome: r.nome, papel: r.papel });
    guardar();
    app.irPara(d.id);
    await motor.sincronizar();
    mudou();
    toast(`Você entrou em ${est().definicoes.find((x) => x.id === d.id).nome}`);
  }
  ACOES['junto-entrar'] = () => {
    const nome = lerNome();
    if (!nome) return;
    if (est().definicoes.length >= core.LIMITE_ROLETAS) { $('junto-erro').textContent = `Já são ${core.LIMITE_ROLETAS} roletas, o máximo. Exclua uma antes de entrar.`; $('junto-erro').hidden = false; return; }
    const codigo = convite;
    tentar('dlg-junto', async () => {
      const r = await motor.pedir('vg_usar', { p_codigo: codigo, p_nome: nome });
      if (r.tipo !== 'roleta') throw new Error('codigo_invalido');
      await entrarNaRoleta(r);
      $('dlg-junto').close();
    });
  };
  $('junto').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-tirar-pessoa]');
    if (b && await app.confirmar(`Tirar ${b.dataset.nome}?`, 'A pessoa fica com uma cópia da lista como está agora, mas deixa de ver as mudanças.', 'Tirar')) tentar('dlg-junto', async () => { await motor.pedir('vg_sair', { p_roleta: elo().espaco, p_pessoa: b.dataset.tirarPessoa }); await desenharJunto(); });
  });
  ACOES['junto-encerrar'] = async () => {
    if (!await app.confirmar('Parar de compartilhar?', 'A roleta volta a ser só sua. Quem participava fica com uma cópia como está agora.', 'Parar')) return;
    tentar('dlg-junto', async () => { await motor.sincronizar(elo().espaco); await motor.pedir('vg_roleta_apagar', { p_roleta: elo().espaco }); largar(est().aba); });
  };
  ACOES['junto-sair'] = async () => {
    if (!await app.confirmar('Sair desta roleta?', elo().papel === 'visita' ? 'Ela some deste aparelho.' : 'Você fica com uma cópia da lista como está agora.', 'Sair')) return;
    tentar('dlg-junto', async () => { await motor.pedir('vg_sair', { p_roleta: elo().espaco, p_pessoa: null }); largar(est().aba); });
  };
  function largar(rid) {
    const { papel } = motor.s.elos[rid];
    sairDaSessao();
    motor.desligar(rid);
    guardar();
    if (papel === 'visita') { core.excluirRoleta(est(), rid); app.irPara('juntos'); }
    $('dlg-junto').close();
    mudou();
    toast('Pronto, esta roleta não é mais compartilhada com você');
  }

  /* ================= Sessão ao vivo =================
     O registro "aovivo" diz o que a roda deve fazer: { s, f, ids, alvo, ponto, voltas, ms, em, fin, item, por }.
     Cada pessoa tem o próprio "voto:<pessoa>": { s, nome, v: [vetados], r: rodada, e: escolhido }. */
  let sessao = null; // { rid, espaco, id, visto: último giro mostrado }
  const registro = (chave) => { const v = sessao && motor.vivo[sessao.espaco]; return (v && v[chave] && v[chave].dados) || null; };
  const aoVivo = () => !!sessao && sessao.rid === est().aba;
  const convidada = () => { // sessão aberta por outra pessoa nesta roleta
    const e = elo();
    const v = e && motor.vivo[e.espaco] && motor.vivo[e.espaco].aovivo;
    return v && v.dados && v.dados.f !== 'fim' && motor.agora() - v.mudou < 6 * 3600000 ? v.dados : null;
  };
  const votos = () => Object.entries((sessao && motor.vivo[sessao.espaco]) || {}).filter(([k, v]) => k.startsWith('voto:') && v.dados && v.dados.s === sessao.id && Array.isArray(v.dados.v)).map(([k, v]) => ({ pessoa: k.slice(5), ...v.dados }));
  const meuVoto = () => votos().find((v) => v.pessoa === elo(sessao.rid).pessoa) || { s: sessao.id, nome: elo(sessao.rid).nome, v: [] };
  const vetados = () => new Set(votos().flatMap((v) => v.v));
  const fichas = () => (est().config.dois ? est().config.dois.vetos : 1);
  const possoGirar = () => elo(sessao.rid).papel !== 'visita';

  async function votar(mudanca) {
    const { pessoa, ...v } = meuVoto();
    try { await motor.gravarVivo(sessao.espaco, 'voto:' + elo(sessao.rid).pessoa, { ...v, ...mudanca }); } catch (e) { toast(frase(e)); }
    desenharSessao();
  }
  async function mandar(o) {
    try {
      const foi = await motor.gravarVivo(sessao.espaco, 'aovivo', { s: sessao.id, por: elo(sessao.rid).nome, ...o });
      if (!foi) toast('A outra pessoa foi mais rápida');
    } catch (e) { toast(frase(e)); }
    olharSessao();
  }
  ACOES['vivo-entrar'] = async () => {
    const e = elo();
    if (!e || !chefe) return;
    if (app.disputa()) return toast('Encerre a disputa antes de começar a sessão');
    const outra = convidada();
    if (!outra && e.papel === 'visita') return toast('A sessão ainda não começou. Espere alguém da roleta abrir.');
    sessao = { rid: est().aba, espaco: e.espaco, id: outra ? outra.s : core.novoId(), visto: 0 };
    app.mesa = { rid: sessao.rid, ids: null, pesos: new Map(), girar: girarParaTodos };
    if (!outra) await mandar({ f: 'espera' });
    if (sessao) await votar({ v: [] });
    app.desenharTudo();
    agendar(100);
  };
  function sairDaSessao() {
    if (!sessao) return;
    sessao = null;
    app.mesa = null;
    $('aovivo').hidden = true;
  }
  ACOES['vivo-sair'] = async () => {
    const s = sessao;
    try { await motor.gravarVivo(s.espaco, 'voto:' + elo(s.rid).pessoa, null); } catch (_) { /* a saída vale aqui de qualquer jeito */ }
    sairDaSessao();
    app.desenharTudo();
  };
  /** Sorteia aqui e manda o giro pronto: quem recebe só repete a animação, então o resultado é o mesmo. */
  async function girarParaTodos(so) {
    if (!sessao || app.girando) return;
    if (!possoGirar()) return toast('Quem é visita acompanha, veta e vota');
    const fora = vetados();
    const p = core.participantes(rol(), app.ses().filtros, [...app.ses().vetos, ...fora]);
    const lista = Array.isArray(so) ? so.map(app.achar).filter(Boolean) : p.lista;
    if (!lista.length) return toast('Não sobrou nada para sortear');
    app.mesa.ids = null; // os pesos são os daqui, não os do giro anterior
    const f = app.pesos();
    const pesos = lista.map((i) => (typeof f === 'function' ? f(i) : f ? i.peso : 1));
    const mapa = new Map(lista.map((i, n) => [i.id, pesos[n]]));
    const { duracao } = rol().config;
    await motor.sincronizar(sessao.espaco).catch(() => {}); // o que acabou de entrar na lista precisa existir do outro lado
    if (!sessao) return;
    await mandar({ f: 'giro', ids: lista.map((i, n) => [i.id, pesos[n]]), alvo: core.sortear(lista, (i) => mapa.get(i.id)), ponto: core.aleatorio(), voltas: app.VOLTAS[duracao], ms: app.MS_GIRO[duracao], em: Math.round(motor.agora() + 3500) });
  }
  ACOES['vivo-girar'] = () => girarParaTodos();
  const valido = (o) => o && Array.isArray(o.ids) && o.ids.length && o.ids.length <= 5000 && o.ids.every((x) => Array.isArray(x) && x[1] > 0 && x[1] < 1000) && Number.isInteger(o.alvo) && o.alvo >= 0 && o.alvo < o.ids.length && o.ponto >= 0 && o.ponto < 1 && o.voltas > 0 && o.voltas < 40 && o.ms >= 0 && o.ms <= 20000 && Number.isFinite(o.em);

  function olharSessao() {
    if (!sessao) { if (elo()) desenharConvite(); return; }
    if (!motor.s.elos[sessao.rid]) { sairDaSessao(); return app.desenharTudo(); }
    const o = registro('aovivo');
    if (!o || o.s !== sessao.id) { toast('A sessão ao vivo terminou'); sairDaSessao(); return app.desenharTudo(); }
    if (o.f === 'giro' && o.em !== sessao.visto && valido(o)) repetir(o);
    desenharSessao();
  }
  function porNaMesa(o) {
    app.mesa.ids = o.ids.map((x) => x[0]);
    app.mesa.pesos = new Map(o.ids);
    app.desenharRoda();
  }
  async function repetir(o) {
    sessao.visto = o.em;
    if (est().aba !== sessao.rid || app.girando) return;
    if (o.ids.some(([id]) => !app.achar(id))) { sessao.visto = 0; return; } // falta um item: a próxima leitura traz
    // Sem janela aberta por cima: o giro é o assunto agora.
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    porNaMesa(o);
    const s = sessao;
    sessao.girando = true;
    desenharSessao();
    const falta = o.em - motor.agora();
    if (falta > 0) await new Promise((ok) => setTimeout(ok, Math.min(falta, 10000)));
    if (sessao !== s) return;
    app.travar(true);
    try {
      const i = await app.roleta.girar(o.alvo, { duracao: app.reduzido() ? 0 : o.ms, voltas: o.voltas, de: 0, ponto: o.ponto, passou: Math.max(0, motor.agora() - o.em) });
      $('visor').textContent = app.achar(o.ids[i][0]).titulo;
      $('anuncio').textContent = `Saiu ${$('visor').textContent}`;
      ganchos.parou.forEach((f) => f());
    } finally { app.travar(false); s.girando = false; }
    if (sessao === s) olharSessao();
  }
  function desenharConvite() {
    const c = $('aovivo');
    const o = convidada();
    c.hidden = !o || !!app.disputa();
    if (!c.hidden) trocarHtml(c, `<p><strong>${esc(core.texto(o.por, 30) || 'Alguém')} está girando agora</strong></p><div class="linha-botoes"><button class="btn cheio" type="button" data-acao="vivo-entrar" data-chave="v:entrar">Entrar na sessão</button></div>`);
  }
  function desenharSessao() {
    const c = $('aovivo');
    if (!aoVivo()) { c.hidden = true; if (!sessao && elo()) desenharConvite(); return; }
    c.hidden = false;
    const o = registro('aovivo') || { f: 'espera' };
    const vs = votos();
    const gira = possoGirar();
    const titulo = (id) => esc((app.achar(id) || { titulo: 'um título' }).titulo);
    const b = (acao, nome, cheio) => `<button class="btn mini${cheio ? ' cheio' : ''}" type="button" data-acao="${acao}" data-chave="v:${acao}">${nome}</button>`;
    let meio = '';
    if (sessao.girando) meio = `<p><strong>${esc(core.texto(o.por, 30))} girou para todos</strong></p>`;
    else if (o.f === 'giro' && valido(o)) {
      const id = o.ids[o.alvo][0];
      const quem = vs.filter((v) => v.v.includes(id)).map((v) => esc(core.texto(v.nome, 30)));
      const restam = fichas() - meuVoto().v.length;
      meio = quem.length ? `<p><strong>${titulo(id)}</strong> vetado por ${quem.join(' e ')}</p><div class="linha-botoes">${gira ? b('vivo-girar', 'Girar de novo', true) : ''}</div>`
        : `<p>Saiu <strong>${titulo(id)}</strong></p><div class="linha-botoes">${gira ? b('vivo-combinado', 'Combinado', true) : ''}${restam > 0 ? b('vivo-vetar', `Vetar (resta${restam > 1 ? 'm' : ''} ${restam})`) : '<span>Sem fichas de veto</span>'}${gira ? b('vivo-girar', 'Girar de novo') : ''}</div>`;
    } else if (o.f === 'voto' && Array.isArray(o.fin)) {
      const conta = o.fin.map((id) => vs.filter((v) => v.r === o.em && v.e === id).length);
      const total = conta.reduce((a, x) => a + x, 0);
      const maior = Math.max(...conta);
      const pronto = total >= vs.length && total > 0;
      const lideres = o.fin.filter((_, n) => conta[n] === maior);
      meio = `<p>${pronto ? (lideres.length === 1 ? `Venceu <strong>${titulo(lideres[0])}</strong>` : '<strong>Empate</strong>') : `Cada um vota em um: ${total} de ${vs.length}`}</p><div class="linha-botoes">${o.fin.map((id, n) => `<button class="btn mini" type="button" data-votar="${esc(id)}" data-chave="v:${esc(id)}" aria-pressed="${meuVoto().r === o.em && meuVoto().e === id}">${titulo(id)}${pronto ? ` (${conta[n]})` : ''}</button>`).join('')}</div>
        ${pronto && gira ? `<div class="linha-botoes">${lideres.length === 1 ? b('vivo-combinado', 'Combinado', true) : b('vivo-desempate', 'Desempatar na roleta', true)}</div>` : ''}`;
      sessao.lideres = lideres;
    } else if (o.f === 'fim') meio = `<p>Combinado: <strong>${titulo(o.item)}</strong></p>`;
    else meio = `<p>${gira ? 'Quando todos chegarem, gire: a roda anda igual nos aparelhos.' : 'Esperando alguém girar.'}</p>`;
    const comeco = !sessao.girando && gira && (o.f === 'espera' || o.f === 'giro');
    trocarHtml(c, `<p>Ao vivo: ${vs.map((v) => esc(core.texto(v.nome, 30))).join(', ') || 'entrando…'}</p>${meio}<div class="linha-botoes">${comeco ? (o.f === 'espera' ? b('vivo-girar', 'Girar para todos', true) : '') + b('vivo-votacao', 'Votar em 3 finalistas') : ''}${b('vivo-sair', 'Sair da sessão')}</div>`);
  }
  ACOES['vivo-vetar'] = () => { const o = registro('aovivo'); const m = meuVoto(); if (o && o.f === 'giro' && m.v.length < fichas()) votar({ v: [...m.v, o.ids[o.alvo][0]] }); };
  ACOES['vivo-votacao'] = () => {
    app.mesa.ids = null;
    const { lista } = core.participantes(rol(), app.ses().filtros, [...app.ses().vetos, ...vetados()]);
    if (lista.length < 2) return toast('São precisas ao menos duas opções');
    mandar({ f: 'voto', fin: core.embaralhar(lista).slice(0, 3).map((i) => i.id), em: Math.round(motor.agora()) });
  };
  ACOES['vivo-desempate'] = () => girarParaTodos(sessao.lideres);
  $('aovivo').addEventListener('click', (ev) => { const b = ev.target.closest('[data-votar]'); if (b) votar({ r: registro('aovivo').em, e: b.dataset.votar }); });
  ACOES['vivo-combinado'] = async () => {
    const o = registro('aovivo');
    const id = o.f === 'voto' ? sessao.lideres[0] : o.ids[o.alvo][0];
    const item = app.achar(id);
    if (!item) return;
    await mandar({ f: 'fim', item: id });
    const agora = registro('aovivo');
    if (!agora || agora.item !== id || agora.por !== elo(sessao.rid).nome) return; // quem confirmou primeiro anota no histórico
    app.anotar(app.registrar(item), 'aceito');
    sairDaSessao();
    mudou();
    toast(`Combinado: ${item.titulo}`);
  };
  ganchos.desenhar.push(() => {
    if (!elo()) { $('aovivo').hidden = true; return; }
    if (!sessao && !convidada() && !app.disputa() && elo().papel !== 'visita') $('climas').insertAdjacentHTML('afterbegin', `<button class="chip clima" type="button" data-acao="vivo-entrar" data-chave="v:abrir">${icone('viva')}Girar ao vivo</button>`);
    desenharSessao();
  });

  app.sinc = { get motor() { return motor; }, ciclo };
  links.lerEndereco();
  app.desenharTudo();
  agendar(300);
})();
