import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { executaMutante, medianaPassos, mutanteDetectado } from './escala-lajes-mutante.mjs';

test('mediana inclui passos curtos e interpola amostras pares', () => {
  assert.equal(medianaPassos([0, 1, 2.5, 4.9, 7.5]), 1.95);
  assert.equal(medianaPassos([0, 2.5, 5.25, 8.05]), 2.75);
  assert.equal(medianaPassos([0]), null);
});

test('apenas ESCL1 com alvo presente pode comprovar o mutante', () => {
  assert.equal(mutanteDetectado([false, true, true], 8), true);
  assert.equal(mutanteDetectado([true, false, true], 8), false);
  assert.equal(mutanteDetectado([false, false, true], 8), false);
  assert.equal(mutanteDetectado([false, true, true], 0), false);
  assert.equal(mutanteDetectado([true, true, true], 8), false);
});

test('mutante exige conclusão comprovada e processo bem-sucedido', () => {
  const dir = mkdtempSync(join(tmpdir(), 'escala-mutante-'));
  try {
    const fixture = join(dir, 'fixture.mjs');
    for (const [source, esperado] of [
      ["console.log('ESCALA-LAJES MUTANTE DETECTADO: porta-ana')", true],
      ["throw new Error('quebrou antes do fim')", false],
      ["process.exit(0)", false],
      ["console.log('ESCALA-LAJES MUTANTE DETECTADO: porta-ana'); process.exit(1)", false],
      ["console.log('mutante sobreviveu')", false],
    ]) {
      writeFileSync(fixture, source);
      assert.equal(executaMutante(fixture, false), esperado, source);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
