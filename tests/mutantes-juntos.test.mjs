import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const REGUA = `const nome = process.argv[2].slice(10);
if (nome.startsWith('morde')) { console.log('mutante ' + nome + ': C1 acendeu'); process.exit(0); }
if (nome === 'cego') { console.log('MUTANTE CEGO: cego não acendeu C1'); process.exit(1); }
if (nome === 'mudo') process.exit(0);
if (nome === 'mente') { console.log('mutante mente: C1 acendeu'); process.exit(1); }
if (nome === 'morto') process.kill(process.pid, 'SIGKILL');
if (nome === 'quebra') throw new Error('quebrou');`;

const roda = (...args) => {
  const caixa = mkdtempSync(path.join(tmpdir(), 'juntos-')), regua = path.join(caixa, 'regua.mjs');
  try {
    writeFileSync(regua, REGUA);
    return spawnSync(process.execPath, ['tools/eval/mutantes-juntos.mjs', regua, ...args], { encoding: 'utf8' });
  } finally { rmSync(caixa, { recursive: true, force: true }); }
};
const nomes = (...lista) => lista.map((nome) => `--mutante=${nome}`);
const mordidos = (r) => r.stdout.match(/^✓/gm)?.length ?? 0;

test('todos rodam e todos mordem, mais que os quatro da fila', () => {
  const r = roda(...nomes('morde1', 'morde2', 'morde3', 'morde4', 'morde5', 'morde6'));
  assert.equal(r.status, 0, r.stdout);
  assert.equal(mordidos(r), 6);
});

for (const ruim of ['cego', 'mudo', 'mente', 'morto', 'quebra']) {
  test(`um mutante ${ruim} no meio dos bons reprova pelo nome, e os outros rodam`, () => {
    const r = roda(...nomes('morde1', ruim, 'morde2'));
    assert.equal(r.status, 1);
    assert.match(r.stdout, new RegExp(`✗ mutante ${ruim} `));
    assert.equal(mordidos(r), 2);
  });
}

for (const [caso, args] of [['sem mutante', []], ['nome repetido', nomes('morde1', 'morde1')], ['argumento desconhecido', ['--mutantes']]]) {
  test(`${caso} é erro de uso`, () => assert.equal(roda(...args).status, 2));
}
