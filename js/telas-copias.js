/* Vem Girar! — cópias automáticas, lembrete de backup e espaço usado, em Configurações. */
(function () {
  'use strict';
  const { app, core, copias } = globalThis.GA;
  const { $, esc, plural, dataHora, toast, confirmar, trocarHtml, trocarEstado, armazem, ganchos, ACOES, JANELAS } = app;
  const est = () => app.estado;

  /* ----- Seções em Configurações ----- */
  const secao = document.createElement('section');
  secao.className = 'bloco';
  secao.innerHTML = `<h3>Cópias automáticas</h3><p>Uma por dia em que algo mudou, as últimas ${copias.GUARDAR}, só neste aparelho. Se ele se perder, quem salva é o backup baixado.</p><ul class="previa" id="copias"></ul>
    <div class="linha-botoes"><button class="btn mini" type="button" data-acao="exportar-json">Baixar backup</button></div>
    <div id="espaco"></div>`;
  $('bloco-sinc').after(secao);

  const nomeDe = (c) => {
    if (c.id === copias.ANTES) return 'Antes da última restauração';
    const [a, m, d] = c.id.split('-').map(Number);
    const t = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return t[0].toUpperCase() + t.slice(1);
  };
  async function desenharCopias() {
    let l = null;
    try { l = await copias.listar(); } catch (_) { /* navegador sem IndexedDB */ }
    trocarHtml($('copias'), !l ? '<li><span>Este navegador não deixa guardar cópias. Baixe um backup de vez em quando.</span></li>'
      : l.map((c) => `<li><span><b>${esc(nomeDe(c))}</b><small>${plural(c.itens, 'item', 'itens')} em ${plural(c.roletas, 'roleta', 'roletas')}</small></span><button class="btn mini" type="button" data-copia="${esc(c.id)}" data-chave="copia:${esc(c.id)}" aria-label="Restaurar ${esc(nomeDe(c))}">Restaurar</button></li>`).join('')
        || '<li><span>A primeira entra depois que você mexer nas listas.</span></li>');
  }
  function desenharEspaco() {
    if (armazem.falso) return;
    const { usado, parte, cheio } = copias.espaco(armazem);
    const p = Math.min(100, Math.max(1, Math.round(parte * 100)));
    trocarHtml($('espaco'), `<p id="espaco-texto">Espaço usado neste navegador: ${p}% (${Math.max(1, Math.round(usado / 1024)).toLocaleString('pt-BR')} de ${(copias.COTA / 1024).toLocaleString('pt-BR')} mil letras).</p><div class="progresso" role="meter" aria-labelledby="espaco-texto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div>${cheio ? '<p class="erro">Está quase cheio. Baixe um backup e apague itens ou roletas que não usa mais.</p>' : ''}`);
  }
  const abrirAjustes = JANELAS.ajustes;
  JANELAS.ajustes = () => { desenharEspaco(); desenharCopias(); abrirAjustes(); };

  $('copias').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-copia]');
    if (!b) return;
    const c = (await copias.listar()).find((x) => x.id === b.dataset.copia);
    const lida = c && core.lerBackup(c.backup);
    if (!lida || !lida.ok) return toast('Esta cópia não abre mais. Tente outra.');
    $('dlg-ajustes').close();
    if (!await confirmar('Restaurar esta cópia?', `Tudo volta a ser como em ${dataHora(c.em)}: ${plural(c.itens, 'item', 'itens')} em ${plural(c.roletas, 'roleta', 'roletas')}. O que você tem agora fica guardado como "Antes da última restauração".`, 'Restaurar')) return;
    try { await copias.guardar(copias.ANTES, est()); } catch (_) { return toast('Não consegui guardar o que você tem agora, então não troquei nada.'); }
    trocarEstado(lida.estado, 'Cópia restaurada');
  });

  /* ----- Uma cópia por dia ----- */
  /** Guarda como as listas estavam ao abrir o app, antes de a pessoa mexer nelas hoje. */
  let aoAbrir = armazem.getItem(core.CHAVE);
  async function copiaDoDia() {
    if (document.hidden) return;
    const cru = aoAbrir || armazem.getItem(core.CHAVE);
    aoAbrir = null;
    if (!cru) return;
    try {
      const estado = core.limparEstado(JSON.parse(cru));
      const hoje = copias.dia();
      if (copias.precisa(await copias.listar(), hoje, copias.impressao(estado))) await copias.guardar(hoje, estado);
    } catch (_) { /* sem IndexedDB: resta o backup baixado, e Configurações avisa */ }
  }

  /* ----- Lembrete de backup ----- */
  const CHAVE = 'giraai:backup';
  const guardarMeta = (m) => { try { armazem.setItem(CHAVE, JSON.stringify(m)); } catch (_) { /* lembra de novo na próxima */ } };
  const lerMeta = () => { try { return JSON.parse(armazem.getItem(CHAVE)); } catch (_) { return null; } };
  const agora = () => new Date().toISOString();
  function verLembrete() {
    const marca = copias.impressao(est());
    const meta = lerMeta();
    if (!meta || !meta.desde) return guardarMeta({ desde: agora(), marca }); // primeira vez: começa a contar de hoje
    if (!copias.lembrar(meta, marca) || !$('aviso-versao').hidden || app.girando) return;
    $('texto-backup').textContent = meta.baixou ? `Seu último backup é de ${new Date(meta.desde).toLocaleDateString('pt-BR')} e as listas mudaram.` : 'Suas listas mudaram bastante e ainda não há backup fora deste aparelho.';
    $('aviso-backup').hidden = false;
    guardarMeta({ ...meta, lembrado: agora() }); // mostrado uma vez, só volta daqui a duas semanas
  }
  const baixar = ACOES['exportar-json'];
  ACOES['exportar-json'] = () => {
    baixar();
    guardarMeta({ desde: agora(), marca: copias.impressao(est()), baixou: true });
    $('aviso-backup').hidden = true;
  };
  ACOES['backup-depois'] = () => { $('aviso-backup').hidden = true; };

  function verEspaco() {
    if (armazem.falso) return;
    const { parte, cheio } = copias.espaco(armazem);
    if (cheio) toast(`O espaço das listas neste navegador está ${Math.min(100, Math.round(parte * 100))}% cheio`, null, { rotulo: 'Ver', fazer: () => JANELAS.ajustes() });
  }

  setTimeout(() => { copiaDoDia(); verLembrete(); verEspaco(); }, 2500);
  document.addEventListener('visibilitychange', copiaDoDia); // página que fica aberta de um dia para o outro
  ganchos.trocouEstado.push(() => { if ($('dlg-ajustes').open) desenharCopias(); });
})();
