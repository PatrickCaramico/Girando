/* Compara a tela com uma captura de referência bem reduzida: cada quadradinho é a média de uma região.
   Letra um pouco diferente de um sistema para outro não acusa nada; roleta sumida, cor trocada ou painel fora do lugar, sim.
   Para refazer as referências depois de uma mudança de propósito: ATUALIZAR=1 npm run navegador */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const pasta = join(dirname(fileURLToPath(import.meta.url)), 'referencia');
const COLUNAS = 40;

export async function comparar(page, info, nome) {
  const foto = (await page.screenshot()).toString('base64');
  const arquivo = join(pasta, `${info.project.name}-${nome}.png`);
  const ajuda = await page.context().newPage();
  const reduzir = (base64) => ajuda.evaluate(async ({ base64, colunas }) => {
    const i = new Image();
    i.src = 'data:image/png;base64,' + base64;
    await i.decode();
    const c = document.createElement('canvas');
    c.width = colunas; c.height = Math.round(colunas * i.height / i.width);
    const g = c.getContext('2d');
    // Reduz pela metade várias vezes: uma redução só pularia pontos em vez de fazer a média.
    let de = i, [l, a] = [i.width, i.height];
    while (l / 2 > c.width) { const m = document.createElement('canvas'); [m.width, m.height] = [l, a] = [Math.round(l / 2), Math.round(a / 2)]; m.getContext('2d').drawImage(de, 0, 0, l, a); de = m; }
    g.drawImage(de, 0, 0, c.width, c.height);
    return { png: c.toDataURL('image/png').split(',')[1], pontos: [...g.getImageData(0, 0, c.width, c.height).data] };
  }, { base64, colunas: COLUNAS });
  const agora = await reduzir(foto);
  if (process.env.ATUALIZAR || !existsSync(arquivo)) {
    if (process.env.CI) throw new Error(`Falta a captura ${arquivo}`);
    mkdirSync(pasta, { recursive: true });
    writeFileSync(arquivo, Buffer.from(agora.png, 'base64'));
    return ajuda.close();
  }
  const antes = await reduzir(readFileSync(arquivo).toString('base64'));
  await ajuda.close();
  expect(agora.pontos.length, 'mesmo formato de tela').toBe(antes.pontos.length);
  let soma = 0;
  let longe = 0;
  for (let k = 0; k < agora.pontos.length; k += 4) {
    const d = Math.max(...[0, 1, 2].map((c) => Math.abs(agora.pontos[k + c] - antes.pontos[k + c])));
    soma += d;
    if (d > 48) longe++;
  }
  const n = agora.pontos.length / 4;
  const [media, parte] = [soma / n, longe / n];
  info.annotations.push({ type: 'diferença', description: `média ${media.toFixed(1)} de 255, ${(parte * 100).toFixed(1)}% longe` });
  if (media > 12 || parte > 0.08) await info.attach('agora', { body: Buffer.from(foto, 'base64'), contentType: 'image/png' });
  expect(media, 'diferença média de cor').toBeLessThanOrEqual(12);
  expect(parte, 'parte da tela que mudou muito').toBeLessThanOrEqual(0.08);
}
