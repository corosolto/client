/* Mesmo id, corpos diferentes: o raio e o empurrão devem pertencer ao template.
   Exercita buildCharacterModel/torsoProfile reais com rig e geometria sintéticos.
   Não mede pixels nem qualidade de arte. Mutantes por-id e clone devem sair RED. */
import assert from 'node:assert/strict';
import { THREE, CHARACTERS, carregaRuntime, once } from './lib/glbchars-node.mjs';

const args = process.argv.slice(2);
assert.ok(args.length <= 1 && (!args.length || ['--mutante=por-id', '--mutante=clone'].includes(args[0])));
const mutant = args[0]?.slice(10);
let sequence = 0;
const failures = [];
const check = (ok, clause, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} TORSO ${clause} ${JSON.stringify(detail)}`);
  if (!ok) failures.push(clause);
};
const near = (a, b) => Math.abs(a - b) < 1e-6;
const def = CHARACTERS.find(c => c.id === 'mst');
assert.ok(def);

async function runtime() {
  const { G } = await carregaRuntime({ glbchars(source) {
    if (mutant === 'por-id') {
      source = once(source, 'const _torsoCache = new WeakMap();', 'const _torsoCache = new Map();');
      source = once(source, '_torsoCache.has(template)', '_torsoCache.has(id)');
      source = once(source, '_torsoCache.get(template)', '_torsoCache.get(id)');
      source = once(source, '_torsoCache.set(template, prof)', '_torsoCache.set(id, prof)');
    }
    if (mutant === 'clone') source = once(source, 'torsoProfile(def.id, template)', 'torsoProfile(def.id, model)');
    source = once(source, 'function torsoProfile(', 'function __realTorsoProfile(');
    return source + `
const __observed = [];
function torsoProfile(id, template) {
  const profile = __realTorsoProfile(id, template);
  __observed.push({ template, profile });
  return profile;
}
export { torsoProfile, torsoRadiusAt, __observed };
export function __seed(id, template, skinId) {
  const clips = { idle: new THREE.AnimationClip('idle', 1, []) };
  _clips = clips; _clipsByChar[id] = clips;
  if (skinId) _skins.set(skinId, { character: id, model: template, clips });
  else _base.set(id, template);
}
// Instância isolada do módulo: ${sequence++}
`;
  } });
  return G;
}

function fixture(radius) {
  const template = new THREE.Group();
  const hips = new THREE.Bone(); hips.name = 'Hips';
  const hand = new THREE.Bone(); hand.name = 'RightHand'; hand.position.set(0.1, 1.12, 0);
  const arm = new THREE.Bone(); arm.name = 'RightArm';
  const finger = new THREE.Bone(); finger.name = 'Finger'; arm.add(finger);
  const head = new THREE.Bone(); head.name = 'Head';
  hips.add(hand, arm, head); template.add(hips);
  const points = [
    [radius, 1.12, 0, 0], [-radius, 1.12, 0, 0], [0, 1.12, radius, 0],
    [0.1, 1.12, 0, 1], [0, 0, 0, 0], [0, 1.72, 0, 0],
    [0.9, 1.12, 0, 3], [0.9, 1.12, 0, 3], [0.9, 1.12, 0, 3],
    [0.65, 1.12, 0, 4], [0.65, 1.12, 0, 4], [0.65, 1.12, 0, 4],
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(p => p.slice(0, 3)), 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(points.flatMap(p => [p[3], 0, 0, 0]), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(points.flatMap(() => [1, 0, 0, 0]), 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  template.add(mesh); template.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([hips, hand, arm, finger, head]));
  return { template, geometry };
}

function build(G, f, skinId) {
  G.__seed(def.id, f.template, skinId);
  const built = G.buildCharacterModel({ ...def, skinId }, { weaponId: 'pistol', preview: true });
  assert.ok(built?.ctrl.tpMount, 'caller real não chegou ao mount');
  const observed = G.__observed.at(-1);
  assert.ok(observed, 'caller real não chamou torsoProfile');
  return { push: built.ctrl.tpMount.empurrao, profile: observed.profile,
    templatePassed: observed.template === f.template, model: built.ctrl.model };
}

// A cabeça participa no legado mst; a diferença dos corpos vem do raio no tronco.
function withoutHead(f) {
  const pos = f.geometry.attributes.position;
  for (let i = 9; i < 12; i++) pos.setY(i, 1.6);
  return f;
}

const solo = {};
for (const [name, radius] of [['base', 0.12], ['skin', 0.24]]) {
  const G = await runtime(), f = withoutHead(fixture(radius));
  const a = build(G, f, name === 'skin' ? 'g3-skin' : undefined);
  const b = build(G, f, name === 'skin' ? 'g3-skin' : undefined);
  solo[name] = a.push;
  check(near(G.torsoRadiusAt(a.profile, 1.12), radius), 'raio-isolado', { name, radius: G.torsoRadiusAt(a.profile, 1.12) });
  check(a.templatePassed && b.templatePassed, 'caller-template', { name, first: a.templatePassed, second: b.templatePassed });
  check(a.profile === b.profile && a.model !== b.model && a.model !== f.template,
    'clones-reusam-perfil', { name, shared: a.profile === b.profile });
}
check(solo.skin > solo.base && solo.base === 0, 'testemunha-empurrao-distinto', solo);

for (const order of [['base', 'skin'], ['skin', 'base']]) {
  const G = await runtime();
  const bodies = { base: withoutHead(fixture(0.12)), skin: withoutHead(fixture(0.24)) };
  const measured = {};
  for (const name of order) {
    const b = build(G, bodies[name], name === 'skin' ? 'g3-skin' : undefined);
    const radius = G.torsoRadiusAt(b.profile, 1.12);
    measured[name] = b;
    check(near(radius, name === 'base' ? 0.12 : 0.24), 'raio-por-template', { order, name, radius });
    check(near(b.push, solo[name]), 'empurrao-independe-ordem', { order, name, push: b.push, isolated: solo[name] });
  }
  check(measured.base.profile !== measured.skin.profile, 'sem-heranca-entre-corpos', { order });
}

{
  const G = await runtime();
  const baby = fixture(0.12);
  const profile = G.torsoProfile('bebe-reborn', baby.template);
  check(near(G.torsoRadiusAt(profile, 1.12), 0.12), 'filtro-cabeca-descendentes', { radius: G.torsoRadiusAt(profile, 1.12) });
  let reads = 0;
  const pos = baby.geometry.attributes.position, getX = pos.getX.bind(pos);
  pos.getX = (...a) => { reads++; return getX(...a); };
  check(G.torsoProfile('bebe-reborn', baby.template) === profile && reads === 0, 'cache-sem-recalculo', { reads });
  const empty = new THREE.Group();
  check(G.torsoProfile('mst', empty) === null && G.torsoProfile('mst', empty) === null,
    'sem-skinned-null', {});
  const other = withoutHead(fixture(0.24));
  check(near(G.torsoRadiusAt(G.torsoProfile('mst', other.template), 1.12), 0.24), 'null-nao-contamina-template', {});
  check(G.torsoRadiusAt(null, 1.12) === 0, 'sem-perfil-zero', {});
}
{
  const G = await runtime(), f = withoutHead(fixture(0.12));
  f.template.getObjectByName('RightHand').name = 'Wrist';
  G.__seed(def.id, f.template);
  const built = G.buildCharacterModel(def, { weaponId: 'pistol', preview: true });
  check(built && !built.ctrl.tpMount && G.__observed.length === 0, 'sem-mao-sem-mount', {});
}
console.log(`TORSO ${failures.length ? 'RED' : 'PASS'} ${JSON.stringify(failures)}`);
process.exitCode = failures.length ? 1 : 0;
