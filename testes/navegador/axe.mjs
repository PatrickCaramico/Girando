import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const codigo = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** Roda o axe pelo depurador, que não passa pela política de segurança da página. */
export async function AxeBuilder(page) {
  if (!await page.evaluate(() => 'axe' in window)) await page.evaluate(codigo);
  return page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
}
