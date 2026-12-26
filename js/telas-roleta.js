/* Vem Girar! — criar, editar, duplicar e excluir roletas. */
(function () {
  'use strict';
  const { app, core, cores } = globalThis.GA;
  const { $, icone, plural, tinta, toast, abrir, confirmar, mudou, definicao, irPara, limparAvisos, fRoleta, ACOES } = app;
  const est = () => app.estado;

  const { GA } = globalThis;

  /* ================= Criar e editar roletas ================= */
  let roletaEditada = null;
  const marcar = (nome, valor) => { const r = [...fRoleta.querySelectorAll(`[name="${nome}"]`)].find((x) => x.value === valor); if (r) r.checked = true; };

  function abrirRoleta(def) {
    if (!def && est().definicoes.length >= core.LIMITE_ROLETAS) {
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
    marcar('cor', def ? def.cor : Object.keys(cores.CORES).find((k) => !est().definicoes.some((d) => d.cor === k)) || 'roxo');
    marcar('icone', def ? def.icone : '');
    $('roleta-tipos').hidden = !!def; // trocar o tipo mudaria o sentido das durações já salvas
    $('roleta-mais').hidden = !def;
    $('btn-excluir-roleta').hidden = !def || core.ehOriginal(def.id);
    $('roleta-erro').hidden = true;
    abrir('dlg-roleta');
    if (!def) fRoleta.elements.nome.focus();
  }

  fRoleta.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = fRoleta.elements;
    const nome = c.nome.value.trim();
    $('roleta-erro').hidden = !!nome;
    if (!nome) return c.nome.focus();
    const dados = { nome, sub: c.sub.value.trim(), cor: c.cor.value, icone: c.icone.value, desenho: '' };
    if (roletaEditada) Object.assign(roletaEditada, core.criarDefinicao({ ...roletaEditada, ...dados }));
    else irPara(core.adicionarRoleta(est(), { ...dados, tipo: c.tipo.value }).id);
    $('dlg-roleta').close();
    mudou();
    toast(roletaEditada ? 'Roleta atualizada' : `Roleta ${nome} criada`);
  });

  function duplicarRoleta() {
    const { nome, id } = roletaEditada;
    const def = core.duplicarRoleta(est(), id, `${nome.slice(0, 32)} (cópia)`);
    $('dlg-roleta').close();
    if (!def) return toast(`Já são ${core.LIMITE_ROLETAS} roletas, o máximo. Exclua uma para poder duplicar.`);
    irPara(def.id);
    mudou();
    toast(`${def.nome} criada, com todos os itens na fila`);
  }

  async function excluirRoleta() {
    const def = roletaEditada;
    const r = est().roletas[def.id];
    const feitos = r.itens.filter((i) => i.feitoEm).length;
    const partidas = r.itens.reduce((n, i) => n + (i.partidas || []).length, 0);
    const perde = [plural(r.itens.length, 'item', 'itens'), partidas ? plural(partidas, 'partida registrada', 'partidas registradas') : '', feitos ? `${plural(feitos, 'avaliação ou registro', 'avaliações e registros')} de ${core.descrever(def).feitos.toLowerCase()}` : '', r.historico.length ? plural(r.historico.length, 'sorteio do histórico', 'sorteios do histórico') : ''].filter(Boolean).join(', ');
    if (!await confirmar(`Excluir a roleta ${def.nome}?`, `Serão apagados: ${perde}. As outras roletas não mudam.`, 'Excluir roleta')) return;
    $('dlg-roleta').close();
    limparAvisos();
    const desfazer = core.excluirRoleta(est(), def.id);
    irPara('juntos');
    mudou();
    toast(`Roleta ${def.nome} excluída`, desfazer);
  }

  Object.assign(ACOES, {
    'nova-roleta': () => abrirRoleta(null),
    'editar-roleta': () => abrirRoleta(definicao()),
    'duplicar-roleta': duplicarRoleta,
    'excluir-roleta': excluirRoleta
  });
  Object.assign(app, { abrirRoleta, marcar });
})();
