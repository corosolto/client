#!/usr/bin/env node
/* eval:ui-v3:social e eval:ui-v3:lobby-flavio rodam todo elo mesmo quando um cai: roda o comando real num package.json
   de mentira, com o 1º e o último elo reprovando, e prova que a cadeia com && (o mutante) esconde o último. Sem navegador. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '../..');
const SCRIPTS = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')).scripts;
const PORTOES = {
  'eval:ui-v3:social': ['eval:qr-ler', 'eval:ui-v3:social:regua', 'eval:ui-v3:social:mutantes', 'eval:ui-v3:lobby-flavio:regua', 'eval:ui-v3:lobby-flavio:mutantes'],
  'eval:ui-v3:lobby-flavio': ['eval:ui-v3:lobby-flavio:regua', 'eval:ui-v3:lobby-flavio:mutantes'],
};

/* Primeiro e último elo reprovam com marcas próprias; os do meio passam. */
function roda(nome, comando, elos) {
  const dir = mkdtempSync(join(tmpdir(), 'social-elos-'));
  try {
    mkdirSync(join(dir, 'tools/eval'), { recursive: true });
    symlinkSync(join(RAIZ, 'tools/eval/runner.mjs'), join(dir, 'tools/eval/runner.mjs'));
    const falsos = Object.fromEntries(elos.map((e, i) => [e,
      i === 0 ? 'echo MARCA-PRIMEIRO; exit 1' : i === elos.length - 1 ? 'echo MARCA-ULTIMO; exit 1' : 'exit 0']));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'elos', private: true, scripts: { [nome]: comando, ...falsos } }));
    const r = spawnSync('npm', ['run', '--silent', nome], { cwd: dir, encoding: 'utf8' });
    return { status: r.status, saida: `${r.stdout}${r.stderr}` };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const mede = ({ status, saida }, elos) => {
  const e = [];
  if (status === 0) e.push('saiu 0 com dois elos reprovados');
  if (!saida.includes('MARCA-PRIMEIRO')) e.push('1º elo sem saída no resumo');
  if (!saida.includes('MARCA-ULTIMO')) e.push('último elo não rodou depois da queda do 1º');
  const placar = saida.match(/falhou:\s*(.*)/)?.[1] || '';
  if (!placar.includes(elos[0]) || !placar.includes(elos.at(-1))) e.push(`resumo por elo não lista os dois que caíram: "${placar}"`);
  return e;
};
const falhas = [];
for (const [nome, exigidos] of Object.entries(PORTOES)) {
  const real = SCRIPTS[nome] || '';
  const elos = real.match(/tools\/eval\/runner\.mjs\s+(.*)$/)?.[1].split(/\s+/).filter((t) => t && !t.startsWith('--')) || [];
  if (/&&|\|\||;/.test(real)) falhas.push(`${nome} encadeia com operador de shell: ${real}`);
  for (const e of exigidos) if (!elos.includes(e)) falhas.push(`elo ${e} fora de ${nome}`);
  for (const e of elos) if (!SCRIPTS[e]) falhas.push(`${nome}: elo ${e} não existe no package.json`);
  if (elos.length < 2) continue;
  falhas.push(...mede(roda(nome, real, elos), elos).map((x) => `${nome}: ${x}`));
  const cadeia = elos.map((x) => `npm run --silent ${x}`).join(' && ');
  if (!mede(roda(nome, cadeia, elos), elos).length) falhas.push(`${nome}: mutante && passou, a régua não vê o elo escondido`);
}
for (const f of falhas) console.log(`VERMELHO ${f}`);
console.log(falhas.length ? `elos: ${falhas.length} falha(s)` : `elos: ${Object.keys(PORTOES).join(' e ')} rodam todo elo e listam o 1º e o último que caíram; mutante && morde nos dois`);
process.exit(falhas.length ? 1 : 0);
