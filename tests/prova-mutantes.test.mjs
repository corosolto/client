import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const AJUDANTE = pathToFileURL(path.resolve('tools/eval/lib/prova-mutantes.mjs')).href;
const roda = (corpo, mutantes = '{ quebra: /^✗ AB1 / }', args = ['--mutantes']) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'prova-mutantes-')), regua = path.join(dir, 'regua.mjs');
  writeFileSync(regua, `import { provaMutantes } from '${AJUDANTE}';\nprovaMutantes(import.meta.url, ${mutantes});\n${corpo}`);
  try { return spawnSync(process.execPath, [regua, ...args], { encoding: 'utf8' }); } finally { rmSync(dir, { recursive: true, force: true }); }
};

test('mutante que reprova na cláusula dele passa', () => {
  assert.equal(roda("console.error('✗ AB1 quebrou'); process.exit(1);").status, 0);
});
for (const [caso, corpo, motivo] of [
  ['sobrevive', "console.log('✓ AB1');", /sobreviveu/],
  ['reprova por outra cláusula', "console.error('✗ AB2 outra'); process.exit(1);", /sem a linha/],
  ['não se aplica', "console.error('✗ AB1 MUTANTE NÃO APLICOU'); process.exit(2);", /saiu 2/],
  ['quebra com exceção, mesmo citando a cláusula', "console.error('✗ AB1 quebrou'); throw new Error('x');", /exceção/],
  ['morre com sinal', "console.error('✗ AB1 quebrou'); process.kill(process.pid, 'SIGKILL'); setInterval(() => {}, 1e3);", /SIGKILL/],
]) test(`mutante que ${caso} é falha da régua`, () => {
  const r = roda(corpo);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, motivo);
});
test('um mutante cego basta, e lista vazia reprova', () => {
  const corpo = "if (process.argv.includes('--mutante=quebra')) { console.error('✗ AB1 quebrou'); process.exit(1); }";
  assert.equal(roda(corpo, '{ quebra: /^✗ AB1 /, cega: /^✗ AB1 / }').status, 1);
  assert.equal(roda(corpo, '{}').status, 1);
});
test('sem --mutantes a régua segue o caminho normal', () => {
  assert.equal(roda('process.exit(7);', undefined, []).status, 7);
});
