/* O app guardado no aparelho: sem internet e trocando de versão. Cada teste tem o próprio servidor, que dá para desligar e trocar de conteúdo. */
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { arquivosDaTag } from '../../ferramentas/arquivar.mjs';
import { abrir, expect, guardado, itens, test as base } from './comum.mjs';

const raiz = process.cwd();
const ATUAL = JSON.parse(readFileSync('package.json', 'utf8')).version;
const test = base.extend({
  site: async ({}, usar, info) => {
    const pasta = mkdtempSync(join(tmpdir(), 'vemgirar-'));
    const porta = 4200 + info.parallelIndex * 10 + info.retry;
    const proc = spawn(process.execPath, [join(raiz, 'ferramentas/servir.mjs'), pasta, String(porta)], { stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((ok) => proc.stdout.once('data', ok));
    await usar({ pasta, url: `http://127.0.0.1:${porta}/`, desligar: () => new Promise((ok) => { proc.once('exit', ok); proc.kill(); }) });
    proc.kill();
    rmSync(pasta, { recursive: true, force: true });
  }
});
test.skip(({ isMobile }) => isMobile, 'igual no celular');

const por = (pasta) => { for (const f of readdirSync(pasta)) rmSync(join(pasta, f), { recursive: true }); cpSync(join(raiz, 'publicar'), pasta, { recursive: true }); };
/** Faz de conta que publicaram a versão seguinte. */
function seguinte(pasta) {
  const nova = '9.9.9';
  const trocar = (f) => writeFileSync(join(pasta, f), readFileSync(join(pasta, f), 'utf8').replaceAll(ATUAL, nova));
  for (const f of readdirSync(join(pasta, 'pacote'))) { trocar(`pacote/${f}`); renameSync(join(pasta, 'pacote', f), join(pasta, 'pacote', f.replace(ATUAL, nova))); }
  ['index.html', 'sw.js', 'js/versoes.js'].forEach(trocar);
  return nova;
}
const versao = (page) => page.evaluate(() => `${document.documentElement.dataset.versao} ${GA.VERSAO_APP}`);
/** O app procura versão nova quando a pessoa volta para a aba. */
const voltarParaAba = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('sem internet abre inteiro pelo que está guardado', async ({ page, site }) => {
  por(site.pasta);
  await abrir(page, site.url);
  await guardado(page);
  await site.desligar();
  await page.reload();
  await expect(page.locator('.aba').first()).toBeVisible();
  expect((await itens(page)).length).toBe(40);
  await page.goto(site.url + 'index.html#ideia');
  await expect(page.locator('#dlg-item')).toBeVisible();
  page.erros.length = 0; // a busca por versão nova, sem servidor, aparece no console do navegador
});

test('segunda visita não baixa o app de novo', async ({ page, site }) => {
  por(site.pasta);
  await abrir(page, site.url);
  await guardado(page);
  const daRede = [];
  page.on('response', (r) => { if (r.url().startsWith(site.url) && !r.fromServiceWorker()) daRede.push(r.url()); });
  await page.reload();
  await expect(page.locator('.aba').first()).toBeVisible();
  expect(daRede.filter((u) => !/sw\.js|config\.js/.test(u))).toEqual([]);
});

test('versão nova: avisa, atualiza no botão e mantém as listas', async ({ page, site }) => {
  por(site.pasta);
  await abrir(page, site.url);
  await guardado(page);
  await page.evaluate(() => { GA.app.rol().itens[0].titulo = 'Meu filme'; GA.app.mudou(); });
  await expect(page.locator('#aviso-versao')).toBeHidden();
  const nova = seguinte(site.pasta);
  await voltarParaAba(page);
  await expect(page.locator('#aviso-versao')).toBeVisible();
  await page.locator('[data-acao="atualizar"]').click();
  await expect.poll(() => versao(page).catch(() => ''), { timeout: 20000 }).toBe(`${nova} ${nova}`);
  expect((await itens(page))[0]).toBe('Meu filme');
});

test('sem tocar no botão, a nova vale na abertura seguinte', async ({ page, site }) => {
  por(site.pasta);
  await abrir(page, site.url);
  await guardado(page);
  const nova = seguinte(site.pasta);
  await page.reload(); // abre a guardada e baixa a nova por trás
  expect(await versao(page)).toBe(`${ATUAL} ${ATUAL}`);
  // Pronta mesmo: tudo guardado e nenhuma instalação no meio.
  await expect.poll(() => page.evaluate(async (n) => {
    const nome = (await caches.keys()).find((k) => k.includes(n));
    const r = await navigator.serviceWorker.getRegistration();
    return !!nome && !r.installing && !r.waiting && r.active.state === 'activated' && (await (await caches.open(nome)).keys()).length >= 10;
  }, nova), { timeout: 20000 }).toBe(true);
  await page.reload();
  await expect.poll(() => versao(page)).toBe(`${nova} ${nova}`);
});

test('quem estava na 2.2.3 passa para esta sem perder nada', async ({ page, site }) => {
  let sw;
  try { sw = execFileSync('git', ['show', 'refs/tags/v2.2.3:sw.js']); } catch (_) { test.skip(true, 'sem as tags do git'); }
  for (const [f, conteudo] of arquivosDaTag('2.2.3')) { mkdirSync(dirname(join(site.pasta, f)), { recursive: true }); writeFileSync(join(site.pasta, f), f === 'index.html' ? execFileSync('git', ['show', 'refs/tags/v2.2.3:index.html']) : conteudo); }
  writeFileSync(join(site.pasta, 'sw.js'), sw);
  await abrir(page, site.url);
  await guardado(page);
  await page.evaluate(() => { GA.app.rol().itens[0].titulo = 'Meu filme'; GA.app.mudou(); });
  por(site.pasta);
  await voltarParaAba(page);
  await page.locator('[data-acao="atualizar"]').click();
  await expect.poll(() => versao(page).catch(() => ''), { timeout: 20000 }).toBe(`${ATUAL} ${ATUAL}`);
  expect((await itens(page))[0]).toBe('Meu filme');
  await guardado(page);
  await expect.poll(() => page.evaluate(async (n) => (await caches.keys()).some((k) => k.includes(n)), ATUAL)).toBe(true);
  await site.desligar();
  await page.reload();
  expect((await itens(page))[0]).toBe('Meu filme');
  page.erros.length = 0;
});
