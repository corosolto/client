import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';
import { TETO_APOIO_M, TETO_PEGADA_M } from './lib/grip-tolerancia.mjs';

const root = process.cwd();
const source = fs.readFileSync('public/js/glbchars.js', 'utf8');
const rt = await createCharacterRuntime(root, source + '\nexport { _extraClips };');
const { G, THREE, CHARACTERS } = rt;
const { gripPoints } = await import('../../public/js/weapons.js');
await (await characterAssets(root, rt)).seed('dollynho');
const def = CHARACTERS.find(c => c.id === 'dollynho');
const world = bone => bone.getWorldPosition(new THREE.Vector3());
const extras = await rt.load('models/anims/extras.glb');
G._extraClips.reload_rifle = extras.animations.find(a => a.name === 'reload_rifle');
assert.ok(G._extraClips.reload_rifle);
for (const weaponId of ['pistol', 'p90']) {
  G.setWeaponModel(weaponId, (await rt.load(`models/weapons/${weaponId}.glb`)).scene);
}

function measure(weaponId, preview, mutant) {
  const failures = new Set();
  const { group, ctrl } = G.buildCharacterModel(def, { weaponId, preview });
  const control = weaponId === 'p90' && !preview ? G.buildCharacterModel(def, { weaponId, preview }).ctrl : null;
  if (control) control.luvasDollynho = null;
  const advance = moving => {
    ctrl.update(1 / 60, moving, true, moving);
    control?.update(1 / 60, moving, true, moving);
  };
  const { handBone, mount } = ctrl.tpMount;
  let mesh;
  ctrl.model.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  assert.deepEqual(Object.keys(mesh.morphTargetDictionary).sort(), ['mao_Left', 'mao_Right']);
  for (const index of Object.values(mesh.morphTargetDictionary)) {
    assert.equal(mesh.morphTargetInfluences[index], 1);
    assert.ok(mesh.geometry.morphAttributes.position[index].array.some(x => x !== 0));
  }
  const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
  const joint = mesh.skeleton.bones.indexOf(handBone);
  const support = mesh.skeleton.bones.indexOf(ctrl.torso.lHand);
  const left = [], right = [];
  for (let i = 0; i < position.count; i++) {
    const slot = ['getX', 'getY', 'getZ', 'getW'].find(get => skinWeight[get](i) > 0.5);
    if (!slot) continue;
    if (skinIndex[slot](i) === support) left.push(i);
    if (skinIndex[slot](i) !== joint) continue;
    right.push(i);
  }
  assert.ok(right.length && left.length);
  const fingertip = (indices, bone) => {
    const bind = mesh.skeleton.boneInverses[bone].clone().multiply(mesh.bindMatrix);
    const reach = i => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(bind).y;
    return indices.reduce((tip, index) => reach(index) > reach(tip) ? index : tip);
  };
  const tip = fingertip(right, joint), supportTip = fingertip(left, support);
  const gun = mount.getObjectByName('arma-glb');
  const rest = gripPoints(weaponId).support;
  const vertex = i => mesh.localToWorld(mesh.getVertexPosition(i, new THREE.Vector3()));
  if (mutant === '--open') mesh.morphTargetInfluences[mesh.morphTargetDictionary.mao_Right] = 0;
  if (mutant === '--support') mesh.morphTargetInfluences[mesh.morphTargetDictionary.mao_Left] = 0;
  if (mutant === '--offset') gun.position.x += 1;
  for (const [clip, moving] of weaponId === 'pistol' ? [['idle1h', 0], ['walk1h', 1]] : [['idle', 0]]) {
    for (let i = 0; i < 60; i++) advance(moving);
    assert.equal(ctrl.curName, clip);
    for (let i = 0; i < 120; i++) {
      advance(moving);
      group.updateMatrixWorld(true);
      const origin = world(gun);
      if (!right.some(index => vertex(index).distanceTo(origin) <= TETO_PEGADA_M)) failures.add(`${clip}: arma solta`);
      const grip = handBone.worldToLocal(origin);
      const finger = handBone.worldToLocal(vertex(tip));
      if (!(finger.z > grip.z && finger.y < grip.y)) failures.add(`${clip}: dedo aberto`);
      if (weaponId === 'pistol') {
        const { lHand, lFore } = ctrl.torso;
        if (world(lHand).y >= world(lFore).y) failures.add(`${clip}: luva livre erguida`);
        if (world(mount).x >= world(ctrl.tpMount.rArm).x) failures.add(`${clip}: arma passa para dentro do ombro`);
      } else {
        const target = mount.localToWorld(rest.clone());
        if (!left.some(index => vertex(index).distanceTo(target) <= TETO_APOIO_M)) failures.add(preview ? 'p90: apoio solto na seleção' : 'p90: apoio solto');
        if (vertex(supportTip).y <= target.y) failures.add('p90: dedos abaixo do apoio');
      }
    }
  }
  if (control) {
    ctrl.reload(1);
    control.reload(1);
    for (let i = 0; i < 30; i++) {
      advance(0);
      assert.equal(ctrl._upperName, 'reload_rifle');
      if (!ctrl.torso.lHand.quaternion.equals(control.torso.lHand.quaternion)) failures.add('p90: apoio altera a recarga');
    }
  }
  return failures;
}

const mutations = new Map([
  ['--open', ['pistol', 'idle1h: dedo aberto']],
  ['--offset', ['pistol', 'idle1h: arma solta']],
  ['--support', ['p90', 'p90: dedos abaixo do apoio']],
]);
const requested = process.argv[2];
if (requested) assert.ok(mutations.has(requested), requested);
for (const [id, preview] of [['pistol', false], ['p90', false], ['p90', true]]) {
  assert.deepEqual([...measure(id, preview, requested)], []);
}
for (const [mutant, [weaponId, expected]] of mutations) {
  const failures = measure(weaponId, false, mutant);
  assert.ok(failures.has(expected), `${mutant} não detectou ${expected}`);
}

const untouched = G.buildCharacterModel(def, { weaponId: 'knife' });
assert.ok(!untouched.ctrl.luvasDollynho);
untouched.ctrl.model.traverse(o => {
  if (o.isSkinnedMesh) assert.ok(!o.morphTargetDictionary?.mao_Left);
});
