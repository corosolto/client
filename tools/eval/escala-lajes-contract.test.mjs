import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { executaMutante, mutanteDetectado } from './escala-lajes-mutante.mjs';
import { baseline, comparaBaseline } from './escala-lajes-baseline.mjs';

test('baseline exige correspondência por objeto e rejeita agravamentos', () => {
  const casas = () => baseline.casas.map(([x, z, w, d, h]) => ({
    minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: 0, maxY: h,
  }));
  const compara = (cs, hashes = baseline.fontes) => comparaBaseline(cs, hashes).ok;
  assert.equal(compara(casas()), true);
  for (const altura of [2.7, 2.9, 3.1]) {
    const cs = casas(); cs[0].maxY = altura;
    assert.equal(compara(cs), true, `altura permitida ${altura}`);
  }
  for (const altura of [2.69, 3.1001, 3.11, 4.6]) {
    const cs = casas(); cs[0].maxY = altura;
    assert.equal(compara(cs), false, `altura inválida ${altura}`);
  }
  const alturaAndar = casas(); alturaAndar[12].maxY += 0.01;
  assert.equal(compara(alturaAndar), false);
  const trocadas = casas(); [trocadas[12].maxY, trocadas[13].maxY] = [trocadas[13].maxY, trocadas[12].maxY];
  assert.equal(compara(trocadas), false);
  const deslocada = casas(); deslocada[0].minX += 0.01; deslocada[0].maxX += 0.01;
  assert.equal(compara(deslocada), false);
  const removida = casas(); removida.pop();
  assert.equal(compara(removida), false);
  const duplicada = casas(); duplicada[1] = { ...duplicada[0] };
  assert.equal(compara(duplicada), false);
  const adicionada = casas(); adicionada.push({ ...adicionada[0], minX: 90, maxX: 97.6 });
  assert.equal(compara(adicionada), false);
  assert.equal(compara(casas(), { ...baseline.fontes, arquitetura: 'alterada' }), false);
});

test('apenas ESCL1 com alvo presente pode comprovar o mutante', () => {
  assert.equal(mutanteDetectado([false, true, true], 8), true);
  assert.equal(mutanteDetectado([true, false, true], 8), false);
  assert.equal(mutanteDetectado([false, false, true], 8), false);
  assert.equal(mutanteDetectado([false, true, false], 8), false);
  assert.equal(mutanteDetectado([false, true, true], 0), false);
  assert.equal(mutanteDetectado([true, true, true], 8), false);
});

test('verificador real detecta os dois mutantes no mundo sintético', () => {
  const dir = mkdtempSync(join(tmpdir(), 'escala-mundo-'));
  try {
    const evalDir = join(dir, 'tools', 'eval'), jsDir = join(dir, 'public', 'js');
    mkdirSync(evalDir, { recursive: true }); mkdirSync(jsDir, { recursive: true });
    for (const file of ['escala-lajes-check.mjs', 'escala-lajes-mutante.mjs', 'escala-lajes-baseline.mjs'])
      copyFileSync(new URL(file, import.meta.url), join(evalDir, file));
    for (const file of ['map_lajes_authored.js', 'lajes_houses.js'])
      copyFileSync(new URL(`../../public/js/${file}`, import.meta.url), join(jsDir, file));
    const harness = (sobrevive, alturas = null, primeira = null) => `
      import { baseline } from './escala-lajes-baseline.mjs';
      export const THREE = { Box3: class { setFromObject(p) { this.min = {y: 0.04}; this.max = {y: 0.04 + 2.05 * p.scale.y}; } } };
      export const initTextures = () => ({});
      export function bootGame() {
        const portas = Array.from({length: 8}, () => ({isMesh:true, userData:{lajesDoor:true}, scale:${sobrevive ? '{get y(){return 1}, set y(v){}}' : '{y:1}'}}));
        const alturas = ${JSON.stringify(alturas)};
        const primeira = ${JSON.stringify(primeira)};
        const colliders = baseline.casas.map(([x,z,w,d,h],i) => ({casa:'lajes-unidade-terrea', minX:x-w/2, maxX:x+w/2, minZ:z-d/2, maxZ:z+d/2, minY:0, maxY:alturas ? alturas[i % alturas.length] : i === 0 && primeira !== null ? primeira : h}));
        return {world:{colliders, root:{traverse:f=>portas.forEach(f), updateMatrixWorld(){}}}};
      }`;
    const checker = join(evalDir, 'escala-lajes-check.mjs');
    writeFileSync(join(evalDir, 'harness.mjs'), harness(false));
    const normal = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
    assert.equal(normal.status, 0, normal.stdout + normal.stderr);
    assert.match(normal.stdout, /✗ ESCL2/); assert.match(normal.stdout, /\? ESCL3 não medido/);
    assert.match(normal.stdout, /ESCALA-LAJES OK \(ESCL3 não medido\)/);
    assert.match(normal.stdout, /diferenças entre casas \(informativas\) 3,02 · 0,3 · 2,7 m/);
    assert.equal(executaMutante(checker, false, 'porta-ana'), true);
    assert.equal(executaMutante(checker, false, 'casa-alta'), true);
    writeFileSync(join(evalDir, 'harness.mjs'), harness(false, null, 2.9));
    const melhoria = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
    assert.equal(melhoria.status, 0, melhoria.stdout + melhoria.stderr);
    assert.match(melhoria.stdout, /\? ESCL3 não medido/);
    assert.match(melhoria.stdout, /BASELINE staging .* correspondente/);
    writeFileSync(join(evalDir, 'harness.mjs'), harness(true));
    assert.equal(executaMutante(checker, false, 'porta-ana'), false);
    for (const alturas of [
      [3, 4, 6, 6.5, 9], [3, 5.5, 8, 9],
      [3, 5.4], [3, 5.8], [3, 5.399], [3, 5.801], [3],
    ]) {
      writeFileSync(join(evalDir, 'harness.mjs'), harness(false, alturas));
      const resultado = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
      assert.match(resultado.stdout, /\? ESCL3 não medido/, JSON.stringify(alturas));
      assert.doesNotMatch(resultado.stdout, /[✓✗] ESCL3/, JSON.stringify(alturas));
      assert.equal(resultado.status, 1, 'inventário não corresponde ao baseline');
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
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
