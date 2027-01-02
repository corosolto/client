/* #1119: personagem fora do rig compartilhado de mãos cai no só-arma mesmo com ?hands=1. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEM_MAOS_FP, maosFpSuportadas } from '../public/js/data/fp-maos.js';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('o Lobisomem fica fora das mãos de primeira pessoa', () => {
  assert.ok(SEM_MAOS_FP.includes('lobisomem'));
  assert.equal(maosFpSuportadas('lobisomem'), false);
  assert.equal(maosFpSuportadas('mariabonita'), true);
});

test('todo id da lista existe no elenco', () => {
  const elenco = ler('public/js/data/elenco.js');
  for (const id of SEM_MAOS_FP) assert.match(elenco, new RegExp(`\\bid: '${id}'`), id);
});

test('hands=1 exibe as mãos legadas só para um personagem compatível', async () => {
  const { Game, THREE } = await import('../tools/eval/harness.mjs');
  const search = location.search;
  location.search = '?hands=1';
  try {
    for (const [playerCharId, handsVisible] of [['lobisomem', false], ['mariabonita', true]]) {
      const player = { playerCharId, playerWeaponSkins: {}, camera: new THREE.PerspectiveCamera() };
      const vm = Game.prototype._buildViewModels.call(player, { fallback: true });
      assert.equal(vm.pistol.getObjectByName('handR').visible, handsVisible, playerCharId);
    }
  } finally {
    location.search = search;
  }
});

test('o rig dedicado entra apenas no personagem compatível com hands=1', async () => {
  await import('../tools/eval/lib/glbchars-node.mjs');
  const { Game, THREE } = await import('../tools/eval/harness.mjs');
  const { preloadFPArms } = await import('../public/js/fparms.js');
  const { preloadCharacterAssets } = await import('../public/js/glbchars.js');
  await Promise.all([preloadFPArms(), preloadCharacterAssets([], { weapons: ['pistol'] })]);

  const search = location.search;
  try {
    for (const [query, playerCharId, hasRig] of [
      ['?hands=1', 'mariabonita', true],
      ['?hands=1', 'lobisomem', false],
      ['', 'mariabonita', false],
      ['', 'lobisomem', false],
    ]) {
      location.search = query;
      const player = { playerCharId, playerFaction: 'E', playerWeaponSkins: {}, camera: new THREE.PerspectiveCamera() };
      const vm = Game.prototype._buildViewModels.call(player, { fallback: true });
      const label = `${playerCharId} ${query}`;
      assert.equal(Boolean(vm.arms), hasRig, label);
      if (hasRig) assert.equal(vm.arms.group.parent, vm.root, label);
      assert.equal(vm.pistol.getObjectByName('handR').visible, false, label);
    }
  } finally {
    location.search = search;
  }
});
