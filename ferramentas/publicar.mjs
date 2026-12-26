/* Monta a pasta publicar/, que é o que vai para o ar: npm install (uma vez) e npm run publicar.
   O código-fonte continua legível no repositório e o index.html da raiz continua abrindo sozinho, sem este passo.
   Aqui os arquivos viram um .js e um .css pequenos, com nome que muda com o conteúdo, e nascem o _headers e a lista do sw.js. */
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'publicar');
const texto = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); // no Windows o git pode trocar as quebras de linha
const ler = (f) => texto(join(raiz, f));
const gravar = (f, t) => { const d = join(destino, f); mkdirSync(dirname(d), { recursive: true }); writeFileSync(d, t); };
const menor = (t, loader) => transformSync(t, { loader, minify: true, charset: 'utf8', target: 'es2020', legalComments: 'none' }).code;
const marca = (...t) => createHash('sha256').update(t.join('\0')).digest('hex').slice(0, 10);
const todos = (pasta) => readdirSync(pasta, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name));
const trocar = (t, de, para) => { if (t.split(de).length !== 2) throw new Error('Não achei uma vez só: ' + de); return t.replace(de, () => para); };

const versao = JSON.parse(ler('package.json')).version;
let html = ler('index.html');
const separados = ['js/config.js']; // a pessoa edita depois de publicar, para ligar a sincronização
const scripts = [...html.matchAll(/^<script src="(js\/[^"]+)"><\/script>\n/gm)];
const js = menor(scripts.map((m) => m[1]).filter((f) => !separados.includes(f)).map((f) => ler(f) + '\n;').join('\n'), 'js');
const css = menor(ler('css/style.css'), 'css');

rmSync(destino, { recursive: true, force: true });
const nomeJs = `pacote/app-${versao}-${marca(js)}.js`;
const nomeCss = `pacote/estilo-${versao}-${marca(css)}.css`;
gravar(nomeJs, js);
gravar(nomeCss, css);

/* ---------- Página ---------- */
for (const m of scripts) html = html.replace(m[0], '');
html = trocar(html, '</body>', [...separados, nomeJs].map((f) => `<script src="${f}"></script>\n`).join('') + '</body>');
html = trocar(html, 'href="css/style.css"', `href="${nomeCss}"`);
html = html.replace(/<!--[\s\S]*?-->\n?/g, '').replace(/^[ \t]+/gm, '');
const conteudo = marca(html, ler('sw.js'), ler('manifest.json'));
html = trocar(html, `data-versao="${versao}"`, `data-versao="${versao}" data-pacote="${conteudo}"`);
gravar('index.html', html);

/* ---------- Arquivos soltos ---------- */
gravar('js/config.js', ler('js/config.js'));
// As versões arquivadas carregam estes dois da raiz, e o app aberto lê o versoes.js para saber se há versão nova.
gravar('js/versoes.js', ler('js/versoes.js'));
gravar('js/viagem.js', menor(ler('js/viagem.js'), 'js'));
gravar('manifest.json', JSON.stringify(JSON.parse(ler('manifest.json'))));
cpSync(join(raiz, 'icones'), join(destino, 'icones'), { recursive: true });
for (const f of todos(join(raiz, 'versoes'))) {
  const nome = relative(raiz, f).replace(/\\/g, '/');
  const tipo = /\.(js|css)$/.exec(nome);
  gravar(nome, tipo && !nome.endsWith('/config.js') ? menor(texto(f), tipo[1]) : readFileSync(f));
}

/* ---------- Guardado no aparelho ---------- */
let sw = ler('sw.js');
const lista = ['./', 'manifest.json', nomeCss, nomeJs, ...separados, 'js/versoes.js', 'js/viagem.js', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];
sw = sw.replace(/ARQUIVOS = \[[\s\S]*?\]/, () => `ARQUIVOS = ${JSON.stringify(lista)}`);
sw = trocar(sw, "CONTEUDO = ''", `CONTEUDO = '${conteudo}'`);
gravar('sw.js', menor(sw, 'js'));

/* ---------- Cabeçalhos do Netlify ---------- */
// O único código dentro das páginas é o que aplica o tema antes do primeiro desenho; cada versão tem o seu.
const paginas = todos(destino).filter((f) => f.endsWith('index.html'));
const codigos = new Set(paginas.flatMap((f) => [...texto(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)));
const politica = {
  'default-src': "'self'",
  'script-src': ["'self'", ...codigos].join(' '),
  'style-src': "'self' 'unsafe-inline' https://fonts.googleapis.com", // as cores das fatias e das abas são estilos na própria página
  'font-src': 'https://fonts.gstatic.com',
  'img-src': "'self' data: blob:",
  // O Supabase entra sempre: o config.js é preenchido depois de o pacote estar pronto. As fontes são buscadas também pelo sw.js.
  'connect-src': "'self' https://*.supabase.co https://fonts.googleapis.com https://fonts.gstatic.com",
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'self'",
  'frame-ancestors': "'none'"
};
gravar('_headers', `/*
  Content-Security-Policy: ${Object.entries(politica).map((x) => x.join(' ')).join('; ')}
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
/pacote/*
  Cache-Control: public, max-age=31536000, immutable
`);

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const peso = (l) => l.reduce((s, f) => s + statSync(f).size, 0);
const antigas = todos(join(destino, 'versoes'));
console.log(`publicar/ pronta: ${versao} (${conteudo})
  app: ${kb(js.length)} de JavaScript em 1 arquivo (eram ${kb(peso(scripts.map((m) => join(raiz, m[1]))))} em ${scripts.length}), ${kb(css.length)} de CSS
  versões arquivadas: ${kb(peso(antigas))} (no repositório, ${kb(peso(todos(join(raiz, 'versoes'))))})`);
