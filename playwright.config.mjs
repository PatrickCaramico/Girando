/* Testes no navegador, em cima da pasta publicar/ com os mesmos cabeçalhos do Netlify: npm run navegador
   Para usar um navegador já instalado em vez do Chromium do Playwright: NAVEGADOR=msedge (ou chrome). */
import { defineConfig } from '@playwright/test';

const PORTA = 4173;
export default defineConfig({
  testDir: 'testes/navegador',
  timeout: 40000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORTA}/`,
    channel: process.env.NAVEGADOR || undefined,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    contextOptions: { reducedMotion: 'reduce' },
    // Sem as fontes do Google o teste não depende da internet e usa as do sistema.
    launchOptions: { args: ['--host-resolver-rules=MAP *.googleapis.com ~NOTFOUND, MAP *.gstatic.com ~NOTFOUND'] },
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'computador', use: { viewport: { width: 1280, height: 860 } } },
    { name: 'celular', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }
  ],
  webServer: { command: `node ferramentas/servir.mjs publicar ${PORTA}`, url: `http://127.0.0.1:${PORTA}/`, reuseExistingServer: false }
});
