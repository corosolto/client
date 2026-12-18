import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
const start = source.indexOf('  const kitHD = {');
const end = source.indexOf('  /* RÉGUA:launch-race nascimento fim */', start);
assert.ok(start >= 0 && end > start, 'HD loader must exist in main.js');
const loader = source.slice(start, end).replace('import(kitHD[0])', 'importa(kitHD[0])');
assert.notEqual(loader, source.slice(start, end), 'test must substitute the real dynamic import');

async function run({ importa, search = '?hd=1', map = 'velho_oeste', active = true }) {
  const game = { _mapId: map, scene: {}, renderer: {} };
  const errors = [];
  const window = { __game: active ? game : {} };
  vm.runInNewContext(loader, {
    game, window, location: { search }, URLSearchParams, importa,
    console: { error: (...args) => errors.push(args) },
  });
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

test('HD loader applies only to the active game when enabled', async () => {
  let calls = 0;
  const kit = {};
  const importa = () => { calls++; return Promise.resolve({ aplicaSertaoHD: () => kit }); };
  const enabled = await run({ importa });
  assert.equal(enabled.window.__kitHD, kit);
  await run({ importa, search: '' });
  await run({ importa, map: 'lajes' });
  const stale = await run({ importa, active: false });
  assert.equal(stale.window.__kitHD, undefined);
  assert.equal(calls, 2);
});
