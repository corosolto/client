import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { controleHD, nivelHD } from '../public/js/hd_kit.js';

const source = readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
const start = source.indexOf('  const kitHD = {');
const end = source.indexOf('  hdCtl.solta();', start) + '  hdCtl.solta();'.length;
assert.ok(start >= 0 && end > start, 'HD loader must exist in main.js');
const loader = source.slice(start, end).replace('import(kitHD[0])', 'importa(kitHD[0])');
assert.notEqual(loader, source.slice(start, end), 'test must substitute the real dynamic import');

async function run({ importa, hdQ = '1', map = 'velho_oeste', active = true }) {
  const game = { _mapId: map, online: false, scene: {}, renderer: {} };
  const errors = [];
  const window = { __game: active ? game : {} };
  const context = {
    game, window, importa, controleHD, hdCtl: null, hdSoComFlag: false, hdSegura: false,
    meuLancamento: 1, lancamentoPerdeu: (n) => n !== 1,
    nivelHDAgora: () => nivelHD({ hdQ, degrau: 0, soComFlag: context.hdSoComFlag }),
    console: { error: (...args) => errors.push(args) },
  };
  vm.runInNewContext(loader, context);
  await new Promise((resolve) => setImmediate(resolve));
  return { errors, window, game };
}

for (const phase of ['import', 'initialization']) {
  test(`HD ${phase} failure reports its URL and original error`, async () => {
    const error = new Error(`${phase} failed`);
    const importa = phase === 'import'
      ? () => Promise.reject(error)
      : () => Promise.resolve({ aplicaSertaoHD() { throw error; } });
    const result = await run({ importa });
    assert.equal(result.errors.length, 1);
    assert.ok(result.errors[0].includes('./map_sertao_hd.js'));
    assert.ok(result.errors[0].includes(error));
  });
}

test('HD loader applies to the active game only with ?hd=1 while the Sertão is flag-only', async () => {
  const calls = [];
  const kit = {};
  const importa = (url) => { calls.push(url); return Promise.resolve({ aplicaSertaoHD: () => kit }); };
  const enabled = await run({ importa });
  assert.equal(enabled.window.__kitHD, kit);
  const automatic = await run({ importa, hdQ: null });
  assert.equal(automatic.window.__kitHD, undefined);
  await run({ importa, hdQ: '0' });
  await run({ importa, map: 'sem_kit' });
  const stale = await run({ importa, active: false });
  assert.equal(stale.window.__kitHD, undefined);
  assert.deepEqual(calls, ['./map_sertao_hd.js']);
});
