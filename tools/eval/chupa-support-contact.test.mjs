import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';
import { posedSurfaceLandmark } from './posed-surface-landmark.mjs';

const root = process.env.ITEM153_GAME_ROOT || process.cwd();
const packRoot = process.env.STUDIO_PACK_ROOT;
// Lampião, item 153: left palm to the handguard mesh, at most 2 cm in menu and 3P.
const SUPPORT_MAX_M = 0.02;

async function measure(mutated) {
  const file = process.env.ITEM153_SOURCE_FILE || path.join(root, 'public/js/glbchars.js');
  let source = fs.readFileSync(file, 'utf8');
  if (mutated) {
    const current = 'if (fit.previewSupport) this.ikL.fore.copy(fit.previewSupport);';
    assert.ok(source.includes(current), 'mutation must target the live assignment');
    source = source.replace(current, 'if (this.previewWalkfire && fit.previewSupport) this.ikL.fore.copy(fit.previewSupport);');
  }
  const rt = await createCharacterRuntime(root, source);
  try {
    const { G, THREE } = rt;
    await (await characterAssets(root, rt, packRoot)).seed('chupa-cabra');
    G.setWeaponModel('ak', (await rt.load('models/weapons/ak.glb')).scene);
    const { CHARACTER_PALM_FITS } = await import(pathToFileURL(path.join(root, 'public/js/data/character-palm-fits.js')));
    const fit = CHARACTER_PALM_FITS['chupa-cabra'];
    const result = {};
    for (const preview of [true, false]) {
      const b = G.buildCharacterModel(rt.CHARACTERS.find(c => c.id === 'chupa-cabra'), { weaponId: 'ak', weaponSkinId: 'ouro-ak', preview });
      assert.ok(b?.ctrl?.palmFit, 'the approved rig and AK must be present');
      b.group.rotation.y = preview ? -0.4 : 0;
      let max = 0;
      for (let i = 1; i <= 240; i++) {
        b.ctrl.update(1 / 60, 0, false, 0);
        if (i % 4) continue;
        b.group.updateMatrixWorld(true);
        const gun = b.ctrl.ikL.gun, scale = gun.scale.x || 1;
        const origin = gun.localToWorld(new THREE.Vector3().fromArray(fit.previewSupportProbe).divideScalar(scale));
        const direction = new THREE.Vector3(0, 1, 0).transformDirection(gun.matrixWorld);
        const hit = new THREE.Raycaster(origin, direction).intersectObject(gun, true)[0];
        assert.ok(hit, 'the handguard probe must hit the AK mesh');
        const palm = posedSurfaceLandmark(b.ctrl.tpMount.model, { ...fit.left, mesh: fit.mesh, skinSha256: fit.skinSha256, source: 'Lampião item 153' });
        assert.ok(palm, 'the approved palm landmark must match the rig');
        max = Math.max(max, palm.distanceTo(hit.point));
      }
      result[preview ? 'jogar' : '3p'] = max;
    }
    return result;
  } finally { rt.cleanup(); }
}

test('Chupa AK support reaches the handguard in both poses and rejects the old 3P target', async () => {
  assert.ok(packRoot && fs.existsSync(packRoot), 'STUDIO_PACK_ROOT must point to the verified Studio packs');
  const actual = await measure(false);
  for (const [context, distance] of Object.entries(actual)) {
    assert.ok(distance <= SUPPORT_MAX_M, `${context}: palm to handguard ${distance.toFixed(4)} m`);
  }
  const mutant = await measure(true);
  assert.ok(mutant['3p'] > SUPPORT_MAX_M, `3P mutant escaped: ${mutant['3p']} m`);
});
