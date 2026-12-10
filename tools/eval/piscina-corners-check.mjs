import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { THREE, initTextures, seedRandom } from './harness.mjs';

if (process.argv.includes('--self-test')) {
  const mutantes = ['todos', 'norte-sul', 'leste-oeste', 'alto', 'altura-antiga', 'sem-juncao', 'juncao-invertida', 'instancia-matriz'];
  const refArg = process.argv.filter(a => a.startsWith('--ref='));
  for (const batch of ['0', '1']) {
    for (const mutante of ['', ...mutantes]) {
      if (batch === '0' && mutante === 'instancia-matriz') {
        console.log(JSON.stringify({ batch, mutante, status: 'N/A', reason: 'batching disabled: no instanced occluder' }));
        continue;
      }
      const qs = new URLSearchParams(process.env.SIM_QS);
      qs.set('piscinaBatch', batch);
      const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...refArg, ...(mutante ? [`--mutante=${mutante}`] : [])], {
        env: { ...process.env, SIM_QS: qs.toString() }, encoding: 'utf8', timeout: 120000, maxBuffer: 1024 * 1024,
      });
      assert.ifError(result.error);
      assert.equal(result.signal, null, `batch=${batch} mutante=${mutante}: unexpected signal`);
      const reports = result.stdout.split('\n').flatMap(line => {
        try { const report = JSON.parse(line); return report.contract === 'piscina-corners-height' ? [report] : []; }
        catch { return []; }
      });
      assert.equal(reports.length, 1, `batch=${batch} mutante=${mutante}: contract must finish setup`);
      const report = reports[0];
      assert.equal(report.batch, batch);
      assert.equal(report.mutante, mutante);
      const violated = report.missing > 0 || report.wrongHeight > 0 || report.openJoints > 0 || report.wrongJoints > 0 || report.mutacaoOclusor?.assinaturaIgual === false;
      assert.equal(result.status, mutante ? 1 : 0, `batch=${batch} mutante=${mutante}: ${result.stderr.slice(-1500)}`);
      assert.equal(violated, Boolean(mutante), `batch=${batch} mutante=${mutante}: semantic counterexample required`);
      assert.ok(report.cantos > 0 && report.transicoes > 0 && report.juntas > 0);
      console.log(JSON.stringify({ batch, mutante: mutante || 'nominal', status: 'PASS' }));
    }
  }
  process.exit(0);
}

const { grafiteNoDedicado } = await import('../../public/js/graffiti_pass.js');

const mapa = new URL('../../public/js/map_piscina.js', import.meta.url);
const argumento = nome => process.argv.find(a => a.startsWith(`--${nome}=`))?.split('=')[1];
const ref = argumento('ref');
if (ref) assert.match(ref, /^[a-f0-9]{40}$/);
let fonte = ref ? execFileSync('git', ['show', `${ref}:public/js/map_piscina.js`], { encoding: 'utf8' }) : readFileSync(mapa, 'utf8');
const mutante = argumento('mutante') || '';
assert.ok(['', 'todos', 'norte-sul', 'leste-oeste', 'alto', 'altura-antiga', 'sem-juncao', 'juncao-invertida', 'instancia-matriz'].includes(mutante));
const substituir = (antes, depois, quantidade) => {
  assert.equal(fonte.split(antes).length - 1, quantidade, `alvo da mutação: ${antes}`);
  fonte = fonte.replaceAll(antes, depois);
};
if (['todos', 'norte-sul'].includes(mutante)) substituir('addPoolRamp(OUTX * 2,', 'addPoolRamp(POOL.hx * 2,', 2);
if (['todos', 'leste-oeste'].includes(mutante)) substituir('addPoolRamp(L, OUTZ * 2,', 'addPoolRamp(L, POOL.hz * 2,', 2);
if (mutante === 'altura-antiga') {
  substituir('-POOL.depth / 2 - espessura / 2', '-POOL.depth / 2', 1);
  substituir('rampa.position.addScaledVector(normal, -espessura / 2);', 'rampa.position.addScaledVector(normal, 0);', 1);
}
if (mutante === 'sem-juncao') substituir('const alturaJunta = fl.position.y + POOL.depth;', 'const alturaJunta = 0;', 1);
if (mutante === 'juncao-invertida') {
  substituir('indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);',
    'indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);', 1);
}
fonte = fonte.replace(/from\s+(['"])(\.\.?\/[^'"]+)\1/g, (_, aspas, caminho) => `from ${aspas}${new URL(caminho, mapa).href}${aspas}`);
const { buildPoolDay } = await import(`data:text/javascript;base64,${Buffer.from(fonte).toString('base64')}`);
grafiteNoDedicado(true);
seedRandom(12345);
const cena = new THREE.Scene();
const mundo = buildPoolDay(cena, initTextures());
cena.updateMatrixWorld(true);
const hash = valor => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
const serializarOclusores = () => mundo.occluders.map(m => ({
  geometry: hash({ position: Array.from(m.geometry.attributes.position.array), index: m.geometry.index ? Array.from(m.geometry.index.array) : null, drawRange: m.geometry.drawRange, groups: m.geometry.groups }),
  position: m.position.toArray(), quaternion: m.quaternion.toArray(), scale: m.scale.toArray(),
  matrixWorld: m.matrixWorld.toArray(),
  count: m.isInstancedMesh ? m.count : null,
  instanceMatrix: m.isInstancedMesh ? Array.from(m.instanceMatrix.array) : null,
}));
const paridade = Object.fromEntries(['colliders', 'spawns', 'pickups', 'bounds', 'waypoints', 'ctfPoints', 'occluders', 'camBlockers'].map(chave => [chave, hash(
  chave === 'pickups' ? mundo[chave].map(({ x, z, kind, weapon, readyAt, mesh }) => ({ x, z, kind, weapon, readyAt, position: mesh.position.toArray(), quaternion: mesh.quaternion.toArray(), scale: mesh.scale.toArray() }))
    : chave === 'occluders' ? serializarOclusores() : mundo[chave]
)]));
const rngNext = Math.random();
let mutacaoOclusor = null;
if (mutante === 'instancia-matriz') {
  const lote = mundo.occluders.find(m => m.isInstancedMesh && m.count > 1);
  assert.ok(lote, 'oclusor instanciado real');
  lote.geometry.computeBoundingBox();
  const caixa = lote.geometry.boundingBox, matriz = new THREE.Matrix4();
  lote.getMatrixAt(0, matriz);
  const mundoInstancia = new THREE.Matrix4().multiplyMatrices(lote.matrixWorld, matriz);
  const normal = new THREE.Vector3(0, 1, 0).transformDirection(mundoInstancia);
  const topo = caixa.getCenter(new THREE.Vector3()); topo.y = caixa.max.y; topo.applyMatrix4(mundoInstancia);
  const margem = Math.min(...caixa.getSize(new THREE.Vector3()).toArray()) / 4;
  const prova = new THREE.Raycaster(topo.clone().addScaledVector(normal, margem), normal.clone().negate(), 0, margem * 2);
  prova.layers.enableAll();
  const antes = prova.intersectObject(lote, false).map(h => h.instanceId);
  matriz.elements[12] += caixa.getSize(new THREE.Vector3()).length() * 4;
  lote.setMatrixAt(0, matriz); lote.instanceMatrix.needsUpdate = true; lote.computeBoundingSphere();
  const depois = prova.intersectObject(lote, false).map(h => h.instanceId);
  assert.ok(antes.includes(0) && !depois.includes(0), 'setMatrixAt altera raycast da instância real');
  mutacaoOclusor = { antes, depois, assinaturaIgual: hash(serializarOclusores()) === paridade.occluders };
}
const fundoFisico = mundo.groundHeightAt(0, 0);
const fundo = mundo.root.children.find(m => m.isMesh && m.geometry.type === 'PlaneGeometry' && m.position.y === fundoFisico + 0.02);
assert.ok(fundo, 'plano do fundo independente das rampas');
if (mutante === 'alto') {
  const teto = new THREE.Mesh(new THREE.PlaneGeometry(20, 24), fundo.material);
  teto.rotation.x = -Math.PI / 2;
  mundo.root.add(teto);
}
cena.updateMatrixWorld(true);
const solidos = [], bacia = [];
mundo.root.traverse(m => {
  if (m.isMesh && m.visible && m.material?.colorWrite !== false && !m.userData.nonSolidSurface && !m.material?.isShaderMaterial) {
    solidos.push(m);
    if (m.material === fundo.material) bacia.push(m);
  }
});
assert.ok(bacia.length > 1, 'inventário da bacia não vazio');
const raio = new THREE.Raycaster();
raio.layers.enableAll();
raio.far = 0.25 - fundoFisico + 0.02;
const faltantes = [], alturasErradas = [], erros = [];
let cantos = 0, transicoes = 0;
// Referência física: poolDepth; fundo mantém o offset existente de fl.position.
// Margem numérica: epsilon Float32 dos vértices, escala local e operações de transformação/interseção.
const medir = (x, z, objetos, esperado) => {
  raio.set(new THREE.Vector3(x, 0.25, z), new THREE.Vector3(0, -1, 0));
  const hit = raio.intersectObjects(objetos, false)[0];
  if (!hit) { faltantes.push({ x, z }); return; }
  const erro = hit.point.y - esperado;
  const tolerancia = 2 ** -23 * Math.max(1, Math.abs(x), Math.abs(z), Math.abs(esperado)) * 16;
  erros.push(erro);
  if (Math.abs(erro) > tolerancia) alturasErradas.push({ x, z, actual: hit.point.y, expected: esperado, erro, tolerancia });
};
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  for (const dx of [0.25, 0.75, 1.25, 1.75, 2.25]) for (const dz of [0.25, 0.75, 1.25, 1.75, 2.25]) {
    const x = sx * (7.5 + dx), z = sz * (9.5 + dz);
    medir(x, z, solidos, mundo.groundHeightAt(x, z));
    cantos++;
  }
  for (const d of [-0.001, 0.001, 0.025, 1.25, 2.499]) {
    for (const [x, z] of [[sx * (7.5 + d), 0], [0, sz * (9.5 + d)], [sx * (7.5 + d), sz * (9.5 + d)]]) {
      const noFundo = Math.abs(x) < 7.5 && Math.abs(z) < 9.5;
      medir(x, z, bacia, noFundo ? fundoFisico + 0.02 : mundo.groundHeightAt(x, z));
      transicoes++;
    }
  }
}
for (const [x, z] of [[0, 0], [0, 11], [9, 0]]) medir(x, z, bacia, Math.max(mundo.groundHeightAt(x, z), fundoFisico + 0.02));
const juntasAbertas = [], juntasErradas = [];
let juntas = 0;
// F1 da revisão 9b3a: raio (9,1,0) → (7.5,-1.49,0), espelhado pelo perímetro.
// A altura vem do offset real do fundo; a margem continua sendo erro Float32.
for (const eixo of ['x', 'z']) for (const lado of [-1, 1]) {
  const limite = eixo === 'x' ? 7.5 : 9.5, transversal = eixo === 'x' ? 9.5 : 7.5;
  for (const t of [-transversal + 0.001, -transversal / 2, 0, transversal / 2, transversal - 0.001]) {
    for (const fracao of [0.25, 0.5, 0.75]) {
      const alvo = new THREE.Vector3(eixo === 'x' ? lado * limite : t, fundoFisico + (fundo.position.y - fundoFisico) * fracao, eixo === 'z' ? lado * limite : t);
      const origem = alvo.clone(); origem[eixo] += lado * -fundoFisico; origem.y = 1;
      const distancia = origem.distanceTo(alvo);
      raio.set(origem, alvo.clone().sub(origem).normalize()); raio.far = distancia + (fundo.position.y - fundoFisico);
      const hit = raio.intersectObjects(bacia, false)[0]; juntas++;
      if (!hit) { juntasAbertas.push({ eixo, lado, t, fracao }); continue; }
      const tolerancia = 2 ** -23 * Math.max(1, ...alvo.toArray().map(Math.abs)) * 16;
      if (hit.point.distanceTo(alvo) > tolerancia) juntasErradas.push({ eixo, lado, t, fracao, actual: hit.point.toArray(), expected: alvo.toArray() });
    }
  }
}
console.log(JSON.stringify({ contract: 'piscina-corners-height', mutante, batch: new URLSearchParams(process.env.SIM_QS).get('piscinaBatch') ?? '1', cantos, transicoes, juntas, openJoints: juntasAbertas.length, wrongJoints: juntasErradas.length, missing: faltantes.length, wrongHeight: alturasErradas.length, maxAbsoluteError: Math.max(...erros.map(Math.abs)), examples: { missing: faltantes.slice(0, 4), height: alturasErradas.slice(0, 4), joints: juntasAbertas.slice(0, 4), wrongJoints: juntasErradas.slice(0, 4) }, mutacaoOclusor, rngNext, paridade }));
mundo.ambience.dispose();
assert.equal(faltantes.length, 0, 'suporte em todos os cantos e transições');
assert.equal(alturasErradas.length, 0, 'superfície coincide com chão físico e transição do fundo');
assert.equal(juntasAbertas.length, 0, 'junções fundo-rampa interceptam raios oblíquos');
assert.equal(juntasErradas.length, 0, 'faces fecham o desnível na posição física da junção');
if (mutacaoOclusor) assert.equal(mutacaoOclusor.assinaturaIgual, true, 'paridade de oclusores: matriz de instância alterada');
