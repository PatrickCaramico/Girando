/* Vem Girar! — os giros que já saíram e as estatísticas. */
(function () {
  'use strict';
  const { app, core } = globalThis.GA;
  const { $, esc, icone, ponto, plural, estrelas, dataHora, abrir, confirmar, trocarHtml, toast, mudou, rol, info, achar, ehMesa, marcarFeito, ganchos, ACOES, JANELAS } = app;
  const est = () => app.estado;

  const ROTULO_ACAO = {
    pendente: () => 'Sem decisão', aceito: () => 'Aceito', vetado: () => 'Vetado', regirado: () => 'Girado de novo',
    feito: (r) => (r.subtipo === 'tabuleiro' ? 'Partida registrada' : 'Marcado como ' + r.feito), removido: () => 'Removido'
  };

  /* ================= Já saíram ================= */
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

  /* ================= Estatísticas ================= */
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

  Object.assign(ACOES, {
    'limpar-historico': async () => {
      const r = rol();
      if (!await confirmar('Limpar os giros?', `Some a lista de quem já saiu em ${info().nome}. Itens, notas e ${info().feitos.toLowerCase()} continuam como estão.`, 'Limpar')) return;
      const antes = r.historico;
      r.historico = [];
      $('dlg-historico').close();
      mudou();
      toast('Giros apagados', () => { r.historico = r.historico.concat(antes); });
    }
  });
  Object.assign(JANELAS, { historico: abrirHistorico, estatisticas: abrirEstatisticas });
  ganchos.desenhar.push(() => { if ($('dlg-historico').open) desenharHistorico(); });
})();
