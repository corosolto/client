import { test } from 'node:test';
import assert from 'node:assert/strict';

const H = await import('../tools/eval/harness.mjs');
const { cenarioDaUrl, aplicarCenarioVida } = await import('../public/js/game.js');

test('scenario lookup recognizes only the named URL parameter', () => {
  assert.equal(cenarioDaUrl(''), null);
  assert.equal(cenarioDaUrl('?cenario=unknown'), null);
  assert.equal(cenarioDaUrl('?cenario=toString'), null);
  const scenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  assert.equal(scenario.map, 'piscina_treta');
  assert.equal(scenario.character, 'esquerdomacho');
  assert.equal(scenario.team, 'E');
});

test('real round and respawn restore the scenario loadout', () => {
  const game = H.bootGame('piscina_treta', { textures: H.initTextures(), bots: 1, playerCharId: 'esquerdomacho' });
  game.cenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  for (const reset of [() => game._startRound(), () => game._respawnPlayer()]) {
    game.player.pos.set(1, 0, 1);
    game.player.ammo.ak = { mag: 0, res: 0 };
    game.setCamView('third');
    reset();
    assert.deepEqual(game.player.pos.toArray(), [-12, 0, -21.5]);
    assert.equal(game.camView, 'first');
    assert.equal(game.player.weapon, 'ak');
    assert.deepEqual(game.player.ammo.ak, { mag: 30, res: 90 });
  }
  game.dispose();
});

test('scenario life restores point, first-person camera and full AK', () => {
  const scenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  const player = { pos: { set(x,y,z) { Object.assign(this,{x,y,z}); } }, ammo: {} };
  const game = { player, settings: { camView: 'third' }, setCamView(view) { this.camView = view; this.settings.camView = view; } };
  aplicarCenarioVida(game, scenario);
  assert.deepEqual([player.pos.x,player.pos.y,player.pos.z,player.yaw,player.pitch], [-12,0,-21.5,Math.PI,-0.03]);
  assert.equal(game.camView, 'first');
  assert.equal(player.weapon, 'ak');
  assert.equal(player.primary, 'ak');
  assert.ok(player.ammo.ak.mag > 0 && player.ammo.ak.res > 0);
});
