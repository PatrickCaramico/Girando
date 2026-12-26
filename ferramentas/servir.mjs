/* Servidor local para testar e medir: node ferramentas/servir.mjs [pasta] [porta]
   Comprime como o GitHub Pages e o Netlify, e aplica o arquivo _headers da pasta, como o Netlify. */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const pasta = resolve(process.argv[2] || '.');
const porta = Number(process.argv[3]) || 8080;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

/** [[caminho, [[nome, valor]…]]…] do formato do Netlify; só o que este projeto usa: caminho exato ou terminado em *. */
function lerHeaders() {
  const regras = [];
  if (!existsSync(join(pasta, '_headers'))) return regras;
  for (const l of readFileSync(join(pasta, '_headers'), 'utf8').split(/\r?\n/)) {
    if (!l.trim() || l.trim().startsWith('#')) continue;
    if (/^\S/.test(l)) regras.push([l.trim(), []]);
    else { const p = l.indexOf(':'); regras.at(-1)[1].push([l.slice(0, p).trim(), l.slice(p + 1).trim()]); }
  }
  return regras;
}
const regras = lerHeaders();
const vale = (regra, caminho) => (regra.endsWith('*') ? caminho.startsWith(regra.slice(0, -1)) : caminho === regra);

createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let arquivo = resolve(join(pasta, caminho));
  if (arquivo !== pasta && !arquivo.startsWith(pasta + sep)) { res.writeHead(403); return res.end(); }
  if (existsSync(arquivo) && statSync(arquivo).isDirectory()) arquivo = join(arquivo, 'index.html');
  if (!existsSync(arquivo)) { res.writeHead(404); return res.end('404'); }
  const corpo = readFileSync(arquivo);
  const etag = `"${statSync(arquivo).mtimeMs.toString(36)}-${corpo.length.toString(36)}"`;
  for (const [regra, l] of regras) if (vale(regra, caminho)) for (const [n, v] of l) res.setHeader(n, v);
  res.setHeader('ETag', etag);
  if (!res.hasHeader('Cache-Control')) res.setHeader('Cache-Control', 'max-age=600');
  if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
  res.setHeader('Content-Type', TIPOS[extname(arquivo)] || 'application/octet-stream');
  const comprime = /\.(html|js|css|json|svg)$/.test(arquivo) && /gzip/.test(req.headers['accept-encoding'] || '');
  if (comprime) res.setHeader('Content-Encoding', 'gzip');
  res.writeHead(200);
  res.end(comprime ? gzipSync(corpo) : corpo);
}).listen(porta, '127.0.0.1', () => console.log(`http://127.0.0.1:${porta}/ ← ${pasta}`));
