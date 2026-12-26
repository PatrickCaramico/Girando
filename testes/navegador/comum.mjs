import { test as base, expect } from '@playwright/test';

/** Página que acusa qualquer erro no console, inclusive bloqueio da política de segurança. As fontes estão desligadas de propósito. */
export const test = base.extend({
  tema: ['neon', { option: true }],
  page: async ({ page, tema }, usar) => {
    const erros = [];
    page.on('pageerror', (e) => erros.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/googleapis/.test(m.text() + m.location().url)) erros.push(m.text() + ' ' + m.location().url); });
    page.erros = erros;
    await page.addInitScript(({ tema }) => {
      localStorage.setItem('giraai:novidades', '99.0.0');
      if (tema && !sessionStorage.getItem('teste:tema')) { sessionStorage.setItem('teste:tema', '1'); addEventListener('DOMContentLoaded', () => { GA.app.estado.config.tema = tema; GA.app.estado.config.duracaoGiro = 'rapido'; for (const r of Object.values(GA.app.estado.roletas)) r.config.duracaoGiro = 'rapido'; GA.app.mudou(); }); }
    }, { tema });
    await usar(page);
    expect(erros, 'erros no console').toEqual([]);
  }
});
export { expect };
export const abrir = async (page, url = './') => { await page.goto(url); await expect(page.locator('.aba').first()).toBeVisible(); };
export const itens = (page) => page.evaluate(() => GA.app.rol().itens.map((i) => i.titulo));
/** O sw.js terminou de guardar tudo. */
export const guardado = (page) => page.evaluate(async () => { const r = await navigator.serviceWorker.ready; while (!r.active || r.active.state !== 'activated') await new Promise((ok) => setTimeout(ok, 50)); });
