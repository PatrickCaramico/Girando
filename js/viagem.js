/* Vem Girar! — troca de versão: tela de carregamento, chegada suave e a faixa mostrada nas versões antigas.
   O app usa este arquivo e ferramentas/arquivar.mjs também o inclui, com data-versao, em cada versão arquivada.
   Por isso ele não depende de mais nada do app e isola os próprios estilos. */
(function () {
  'use strict';
  if (globalThis.GAViagem) return; // versão arquivada que já trazia o seu
  const arquivada = document.currentScript && document.currentScript.dataset.versao;
  const MARCA = 'giraai:viagem';
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const curta = (v) => v.replace(/\.0$/, '');

  function camada(estilo, html) {
    const caixa = document.createElement('div');
    caixa.attachShadow({ mode: 'open' }).innerHTML = `<style>${estilo}</style>${html}`;
    return caixa;
  }

  /** Mostra a roleta girando (para trás ao voltar no tempo) e abre `url`, depois de `antes` (uma promessa), se houver. */
  function ir({ url, texto, voltando, antes }) {
    const claro = document.documentElement.dataset.tema === 'pastel';
    const fatias = ['#7B2FD6', '#3EE6F0', '#FF9BD2', '#4DF0A8', '#FFB45C', '#8AB6FF'].map((cor, i) => {
      const p = (a) => `${50 + 44 * Math.cos(a)} ${50 + 44 * Math.sin(a)}`;
      return `<path d="M50 50 L${p(i * Math.PI / 3)} A44 44 0 0 1 ${p((i + 1) * Math.PI / 3)} Z" fill="${cor}"/>`;
    }).join('');
    const c = camada(`
      .tela { position: fixed; inset: 0; z-index: 2147483647; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.6rem;
        background: ${claro ? '#fbf4f8' : '#070812'}; color: ${claro ? '#000' : '#eef0ff'}; font: 700 1.2rem Unbounded, "Segoe UI", system-ui, sans-serif; text-align: center; padding: 1rem; animation: entra .3s ease-out; }
      svg { width: min(46vw, 46vh, 230px); animation: gira 1.5s cubic-bezier(.5, 0, .3, 1) infinite ${voltando ? 'reverse' : 'normal'}; }
      p { margin: 0; }
      @keyframes entra { from { opacity: 0; } }
      @keyframes gira { to { transform: rotate(720deg); } }
      @media (prefers-reduced-motion: reduce) { .tela, svg { animation: none; } }`,
    `<div class="tela" role="status"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="${claro ? '#fff' : '#191e3d'}"/>${fatias}<circle cx="50" cy="50" r="10" fill="${claro ? '#fff' : '#070812'}"/></svg><p>${texto}</p></div>`);
    document.body.append(c);
    try { sessionStorage.setItem(MARCA, '1'); } catch (_) { /* só perde a transição */ }
    Promise.all([new Promise((ok) => setTimeout(ok, reduzido() ? 500 : 1500)), antes]).then(() => {
      if (new URL(url, location.href).href === location.href) location.reload(); else location.href = url;
    });
    // Voltar pelo botão do navegador pode trazer esta página congelada com a tela por cima.
    addEventListener('pageshow', (ev) => { if (ev.persisted) c.remove(); }, { once: true });
  }

  function chegar() {
    let veio = false;
    try { veio = sessionStorage.getItem(MARCA) === '1'; sessionStorage.removeItem(MARCA); } catch (_) { /* sem armazenamento */ }
    if (veio && !reduzido() && document.body.animate) document.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
  }

  function faixa() {
    const nova = globalThis.GA_VERSOES && globalThis.GA_VERSOES[0].versao;
    const c = camada(`
      div { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: .3rem 1rem; padding: .45rem 1rem; position: relative; z-index: 3;
        background: #ffe9b8; color: #2a1a05; font: 600 .95rem/1.3 "Segoe UI", system-ui, sans-serif; text-align: center; }
      button { min-height: 40px; padding: .3rem 1rem; border: 0; border-radius: 9px; background: #2a1a05; color: #ffe9b8; font: inherit; cursor: pointer; }
      button:focus-visible { outline: 3px solid #7B2FD6; outline-offset: 2px; }`,
    `<div role="region" aria-label="Versão antiga"><span>Você está na versão ${curta(arquivada)}</span><button type="button">Voltar para a mais nova</button></div>`);
    c.shadowRoot.querySelector('button').onclick = () => ir({
      url: location.protocol === 'file:' ? '../../index.html' : '../../',
      texto: nova ? `Atualizando para a versão ${curta(nova)}…` : 'Voltando para a versão mais nova…'
    });
    document.body.prepend(c);
  }

  globalThis.GAViagem = { ir, curta, arquivada: arquivada || '' };

  if (arquivada && 'serviceWorker' in navigator) {
    // Quem guarda as versões antigas é o sw.js da raiz. Um segundo, daqui, apagaria o cache da versão nova.
    navigator.serviceWorker.register = () => Promise.resolve();
  }
  const pronto = () => { chegar(); if (arquivada) faixa(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pronto); else pronto();
})();
