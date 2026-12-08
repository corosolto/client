import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { THREE, initTextures, seedRandom } from './harness.mjs';

const { grafiteNoDedicado } = await import('../../public/js/graffiti_pass.js');

const mapa = new URL('../../public/js/map_piscina.js', import.meta.url);
const argumento = nome => process.argv.find(a => a.startsWith(`--${nome}=`))?.split('=')[1];
const ref = argumento('ref');
if (ref) assert.match(ref, /^[a-f0-9]{40}$/);
let fonte = ref ? execFileSync('git', ['show', `${ref}:public/js/map_piscina.js`], { encoding: 'utf8' }) : readFileSync(mapa, 'utf8');
const mutante = argumento('mutante') || '';
assert.ok(['', 'todos', 'norte-sul', 'leste-oeste', 'alto', 'altura-antiga'].includes(mutante));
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
fonte = fonte.replace(/from\s+(['"])(\.\.?\/[^'"]+)\1/g, (_, aspas, caminho) => `from ${aspas}${new URL(caminho, mapa).href}${aspas}`);
const { buildPoolDay } = await import(`data:text/javascript;base64,${Buffer.from(fonte).toString('base64')}`);
grafiteNoDedicado(true);
seedRandom(12345);
const cena = new THREE.Scene();
const mundo = buildPoolDay(cena, initTextures());
const hash = valor => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
const paridade = Object.fromEntries(['colliders', 'spawns', 'pickups', 'bounds', 'waypoints', 'ctfPoints', 'occluders', 'camBlockers'].map(chave => [chave, hash(
  chave === 'pickups' ? mundo[chave].map(({ x, z, kind, weapon, readyAt, mesh }) => ({ x, z, kind, weapon, readyAt, position: mesh.position.toArray(), quaternion: mesh.quaternion.toArray(), scale: mesh.scale.toArray() }))
    : chave === 'occluders' ? mundo[chave].map(m => ({ geometry: hash(Array.from(m.geometry.attributes.position.array)), position: m.position.toArray(), quaternion: m.quaternion.toArray(), scale: m.scale.toArray() })) : mundo[chave]
)]));
const rngNext = Math.random();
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
console.log(JSON.stringify({ contract: 'piscina-corners-height', mutante, batch: new URLSearchParams(process.env.SIM_QS).get('piscinaBatch') ?? '1', cantos, transicoes, missing: faltantes.length, wrongHeight: alturasErradas.length, maxAbsoluteError: Math.max(...erros.map(Math.abs)), examples: { missing: faltantes.slice(0, 4), height: alturasErradas.slice(0, 4) }, rngNext, paridade }));
mundo.ambience.dispose();
assert.equal(faltantes.length, 0, 'suporte em todos os cantos e transições');
assert.equal(alturasErradas.length, 0, 'superfície coincide com chão físico e transição do fundo');
