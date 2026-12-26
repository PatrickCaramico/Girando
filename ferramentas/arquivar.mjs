/* Recria versoes/<x.y.z>/ a partir das tags do git: node ferramentas/arquivar.mjs
   Arquiva todas as versões de js/versoes.js, menos a mais nova, que é a raiz do site.
   Os arquivos são os da tag, byte a byte; só o index.html recebe as linhas da faixa "Voltar para a mais nova". */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: raiz, maxBuffer: 1 << 26 });
export const DO_APP = /^(index\.html|manifest\.json|css\/|js\/|icones\/)/;
export const injetar = (html, versao) => html.replace('<meta charset="utf-8">', `$&
<script src="../../js/versoes.js"></script>
<script src="../../js/viagem.js" data-versao="${versao}"></script>`);

/** Arquivos que a versão arquivada deve ter: [caminho, conteúdo]. */
export function arquivosDaTag(versao) {
  return git('ls-tree', '-r', '--name-only', '-z', `refs/tags/v${versao}`).toString().split('\0').filter((c) => DO_APP.test(c)).map((c) => {
    const b = git('show', `refs/tags/v${versao}:${c}`);
    return [c, c === 'index.html' ? Buffer.from(injetar(b.toString(), versao)) : b];
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  await import(pathToFileURL(join(raiz, 'js/versoes.js')).href);
  for (const { versao } of globalThis.GA_VERSOES.slice(1)) {
    const arquivos = arquivosDaTag(versao);
    for (const [caminho, conteudo] of arquivos) {
      const destino = join(raiz, 'versoes', versao, caminho);
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, conteudo);
    }
    console.log(`versoes/${versao}: ${arquivos.length} arquivos`);
  }
}
