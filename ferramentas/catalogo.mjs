/* Confere ano e duração do catálogo com o Wikidata (dados CC0): node ferramentas/catalogo.mjs
   Só ajuda na curadoria: aponta diferenças para uma pessoa decidir. O app nunca faz essa consulta. */
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['data', 'cores', 'core', 'catalogo']) await import(pathToFileURL(join(raiz, `js/${f}.js`)).href);
const { lista } = globalThis.GA.catalogo;
const LOTE = 25;

async function consultar(lote) {
  const nomes = [...new Set(lote.flatMap((x) => x.nomes))].flatMap((n) => ['mul', 'en', 'pt-br', 'pt'].map((l) => `${JSON.stringify(n)}@${l}`)).join(' ');
  const q = `SELECT ?nome ?ano ?min WHERE { VALUES ?nome { ${nomes} } ?o rdfs:label ?nome .
    { ?o wdt:P577 ?d } UNION { ?o wdt:P580 ?d } BIND(YEAR(?d) AS ?ano) OPTIONAL { ?o wdt:P2047 ?min } }`;
  const r = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST', body: new URLSearchParams({ query: q }),
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'curadoria-de-catalogo/1.0 (script local)' }
  });
  if (!r.ok) throw new Error(`Wikidata respondeu ${r.status}`);
  return (await r.json()).results.bindings.map((b) => ({ nome: b.nome.value, ano: Number(b.ano && b.ano.value), min: b.min && Number(b.min.value) }));
}

const lotes = Array.from({ length: Math.ceil(lista.length / LOTE) }, (_, i) => lista.slice(i * LOTE, (i + 1) * LOTE));
let certos = 0;
for (const lote of lotes) {
  let dados;
  try { dados = await consultar(lote); } catch (e) { console.log(`!  ${lote[0].titulo} até ${lote.at(-1).titulo}: ${e.message}`); continue; }
  for (const x of lote) {
    const meus = dados.filter((d) => x.nomes.includes(d.nome));
    const doAno = meus.filter((d) => d.ano === x.ano);
    if (!doAno.length) { console.log(`?  ${x.titulo} (${x.ano}): ${meus.length ? 'anos ' + [...new Set(meus.map((d) => d.ano))].slice(0, 8) : 'não encontrado'}`); continue; }
    const min = [...new Set(doAno.map((d) => d.min).filter(Boolean))];
    if (x.tipo === 'filmes' && min.length && !min.some((m) => Math.abs(m - x.duracao) <= 3)) console.log(`≠  ${x.titulo}: ${x.duracao} min aqui, ${min.join('/')} no Wikidata`);
    else certos++;
  }
}
console.log(`${certos} de ${lista.length} sem diferença`);
