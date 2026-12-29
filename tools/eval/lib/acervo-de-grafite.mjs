/* O acervo de grafite não está no git. Sem ele, a régua não sabe se falta arte no mapa ou arquivo no disco.
   Confere no servidor, que é de onde a página baixa. */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const SEM_MEDIR = 78;
const HARNESS = pathToFileURL(path.resolve(import.meta.dirname, '../harness.mjs')).href;

/* Em outro processo: o harness troca `window` e `document` de quem o importa. */
export const nomesDoAcervo = () => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  `import { initTextures } from ${JSON.stringify(HARNESS)}; process.stdout.write('\\n@' + JSON.stringify(initTextures().decalFiles), () => process.exit(0));`],
{ encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n@').at(-1));

export async function faltamNoServidor(base, nomes = nomesDoAcervo()) {
  if (!nomes.length) throw new Error('o jogo não declarou nenhum decalque');
  const faltam = [], fila = [...nomes];
  await Promise.all(Array.from({ length: 16 }, async () => {
    for (let nome = fila.shift(); nome; nome = fila.shift()) {
      const r = await fetch(`${base}/img/decals/${encodeURIComponent(nome)}`);
      await r.arrayBuffer();
      if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? '')) faltam.push(nome);
    }
  }));
  return { total: nomes.length, faltam: faltam.sort() };
}

export async function exigeAcervo(base) {
  const { total, faltam } = await faltamNoServidor(base);
  if (!faltam.length) return;
  console.error(`SEM MEDIR: ${faltam.length} de ${total} decalques não chegam do servidor (ex.: ${faltam.slice(0, 3).join(', ')}). Rode \`bash scripts/fetch-decals.sh\` e meça de novo.`);
  process.exit(SEM_MEDIR);
}
