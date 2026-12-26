import { AxeBuilder } from './axe.mjs';
import { abrir, expect, itens, test } from './comum.mjs';
import { comparar } from './capturas.mjs';

for (const tema of ['neon', 'pastel']) test.describe(tema, () => {
  test.use({ tema });

  test('abre, gira e o resultado é a fatia do ponteiro', async ({ page }) => {
    await abrir(page);
    expect(await page.evaluate(() => document.documentElement.dataset.tema)).toBe(tema);
    for (let n = 0; n < 2; n++) {
      await page.locator('#btn-girar').click();
      await expect(page.locator('#dlg-resultado')).toBeVisible({ timeout: 15000 });
      const r = await page.evaluate(() => ({ titulo: document.querySelector('#res-titulo').textContent, ponteiro: GA.app.roleta.fatias[GA.app.roleta.noPonteiro()].item.titulo, saiu: GA.app.rol().historico[0].titulo }));
      expect(r.titulo).toBe(r.ponteiro);
      expect(r.saiu).toBe(r.ponteiro);
      await page.locator('#dlg-resultado .fechar').click();
    }
  });

  test('todas as fatias de Romance têm a mesma cor na roda', async ({ page }) => {
    await abrir(page);
    const cores = await page.evaluate(() => { const { roleta } = GA.app; return [...new Set(roleta.fatias.map((f, i) => (GA.generos.principal(f.item) === 'Romance' ? roleta.cores[i] : null)).filter(Boolean))]; });
    expect(cores).toHaveLength(1);
  });

  test('telas principais sem erro grave de acessibilidade', async ({ page }) => {
    test.slow(); // confere onze telas
    await abrir(page);
    const achados = [];
    const conferir = async (nome) => {
      const { violations } = await AxeBuilder(page);
      achados.push(...violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${nome}: ${v.id} em ${v.nodes.map((n) => n.target).join(' | ')}`));
    };
    await conferir('início');
    for (const j of ['ajustes', 'ferramentas', 'versoes', 'historico', 'estatisticas', 'backup', 'ideias', 'climas', 'novidades', 'busca-geral']) {
      await page.evaluate((j) => GA.app.JANELAS[j](), j);
      await page.waitForTimeout(150);
      await conferir(j);
      await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    }
    await page.evaluate(() => GA.app.abrirItem(GA.app.rol().itens[0]));
    await conferir('editar item');
    expect(achados).toEqual([]);
  });

  test('tela inicial parecida com a captura de referência', async ({ page }, info) => {
    await abrir(page);
    await page.waitForTimeout(400);
    await comparar(page, info, `inicio-${tema}`);
  });
});

test('adicionar, marcar como assistido, recarregar e continuar lá', async ({ page }) => {
  await abrir(page);
  await page.locator('#campo-rapido').fill('Filme do teste (Netflix)');
  await page.locator('#campo-rapido').press('Enter');
  await expect(page.locator('.item-titulo', { hasText: 'Filme do teste' })).toBeVisible();
  await page.locator('.item', { hasText: 'Filme do teste' }).locator('[data-item="feito"]').click();
  await page.locator('#dlg-nota #estrelas button').nth(3).click();
  await page.locator('#form-nota [type="submit"]').click();
  await page.locator('[data-item="ativo"]').first().click();
  await page.reload(); // logo em seguida: a gravação adiada não pode se perder
  await expect(page.locator('.aba').first()).toBeVisible();
  const r = await page.evaluate(() => { const l = GA.app.rol().itens; const x = l.find((i) => i.titulo === 'Filme do teste'); return { feito: !!x.feitoEm, nota: x.nota, onde: x.plataforma, parados: l.filter((i) => !i.ativo).length }; });
  expect(r).toEqual({ feito: true, nota: 4, onde: 'Netflix', parados: 1 });
});

test('lista enorme continua leve e completa', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => { for (let n = 0; n < 600; n++) GA.app.rol().itens.push(GA.core.criarItem({ titulo: `Item ${n}`, tags: ['Drama'] })); GA.app.mudou(); });
  const total = (await itens(page)).length;
  expect(await page.locator('.item').count()).toBe(200);
  for (let n = 0; n < 12 && await page.locator('.item').count() < total; n++) { await page.locator('.item').last().scrollIntoViewIfNeeded(); await page.waitForTimeout(150); }
  expect(await page.locator('.item').count()).toBe(total);
  await expect(page.locator('.mais-itens')).toBeHidden();
});

test('cópia do dia aparece em Configurações e volta em dois toques', async ({ page }) => {
  await abrir(page);
  await page.evaluate(async () => { await GA.copias.guardar('2020-01-01', GA.app.estado); GA.app.rol().itens.splice(0, 20); GA.app.mudou(); });
  await page.evaluate(() => GA.app.JANELAS.ajustes());
  await page.locator('[data-copia="2020-01-01"]').click();
  await page.locator('#conf-ok').click();
  await expect.poll(async () => (await itens(page)).length).toBe(40);
  expect(await page.evaluate(async () => (await GA.copias.listar())[0].itens)).toBe(20);
});

test('novidades aparecem uma vez para quem já usava', async ({ page }) => {
  await abrir(page);
  await page.addInitScript(() => { if (!sessionStorage.getItem('n')) { sessionStorage.setItem('n', '1'); localStorage.removeItem('giraai:novidades'); } else localStorage.setItem('giraai:novidades', '2.2.4'); });
  await page.reload();
  await expect(page.locator('#dlg-novidades')).toBeVisible();
  for (let n = 0; n < 3; n++) await page.locator('#novo-proxima').click();
  await expect(page.locator('#dlg-novidades')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('giraai:novidades'))).toBe('2.2.4');
});

test('versão antiga abre com a mesma política e volta', async ({ page }) => {
  await abrir(page);
  await abrir(page, 'versoes/2.2.3/');
  await expect(page.getByText('Você está na versão 2.2.3')).toBeVisible();
  expect((await itens(page)).length).toBe(40);
  await page.getByRole('button', { name: 'Voltar para a mais nova' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.versao).catch(() => '')).toBe('2.2.4');
});

test('quem vem da 2.2.3 recebe Destruição Final 1 e 2 uma vez só', async ({ page }) => {
  const finais = () => page.evaluate(() => GA.app.estado.roletas.juntos.itens.filter((i) => i.titulo.startsWith('Destrui')).map((i) => [i.titulo, i.plataforma, i.nota]));
  await abrir(page, 'versoes/2.2.3/');
  const antigo = await page.evaluate(() => {
    const { itens } = GA.app.estado.roletas.juntos;
    itens.find((i) => i.titulo === 'Destruição Final').nota = 4;
    itens.push(GA.core.criarItem({ titulo: 'Oppenheimer' }));
    GA.app.mudou();
    return JSON.stringify(GA.core.criarBackup(GA.app.estado));
  });
  await page.waitForTimeout(400);
  await abrir(page);
  expect(await finais()).toEqual([['Destruição Final 1', 'Prime Video', 4], ['Destruição Final 2', 'Prime Video', 0]]);
  expect((await itens(page)).length).toBe(41);
  await expect(page.getByText('Lista da Juntos atualizada')).toBeVisible();
  await page.evaluate(() => { const l = GA.app.estado.roletas.juntos.itens; l.splice(l.findIndex((i) => i.titulo === 'Destruição Final 2'), 1); GA.app.mudou(); GA.app.gravar(); });
  await page.reload();
  await expect(page.locator('.aba').first()).toBeVisible();
  expect((await finais()).map((i) => i[0])).toEqual(['Destruição Final 1']);
  await page.evaluate((b) => GA.app.trocarEstado(GA.core.lerBackup(b).estado, 'ok'), antigo);
  expect((await finais()).map((i) => i[0])).toEqual(['Destruição Final 1', 'Destruição Final 2']);
  expect((await itens(page)).length).toBe(41);
});
