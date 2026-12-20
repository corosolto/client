import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { controleHD, HD_COMPLETO, nivelHD } from '../public/js/hd_kit.js';

const source = readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
const start = source.indexOf('  const kitHD = {');
const end = source.indexOf('  hdCtl.solta();', start) + '  hdCtl.solta();'.length;
assert.ok(start >= 0 && end > start, 'HD loader must exist in main.js');
const loader = source.slice(start, end).replace('import(kitHD[0])', 'importa(kitHD[0])');
assert.notEqual(loader, source.slice(start, end), 'test must substitute the real dynamic import');

async function run({ importa, hdQ = '1', map = 'velho_oeste', active = true, online = false }) {
  const game = { _mapId: map, online, scene: {}, renderer: {} };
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
  return { errors, window, hdSegura: context.hdSegura, hdSoComFlag: context.hdSoComFlag };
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
  assert.equal(enabled.hdSegura, true);
  const online = await run({ importa, online: true });
  assert.equal(online.window.__kitHD, kit);
  assert.equal(online.hdSegura, false);
  const automatic = await run({ importa, hdQ: null });
  assert.equal(automatic.hdSoComFlag, true);
  assert.equal(automatic.window.__kitHD, undefined);
  assert.equal(automatic.hdSegura, false);
  const corregoSemFlag = await run({ importa, hdQ: null, map: 'corrego' });
  assert.equal(corregoSemFlag.hdSoComFlag, true);
  assert.equal(corregoSemFlag.window.__kitHD, undefined);
  assert.equal(corregoSemFlag.hdSegura, false);
  await run({ importa, hdQ: '0' });
  await run({ importa, map: 'sem_kit' });
  const stale = await run({ importa, active: false });
  assert.equal(stale.window.__kitHD, undefined);
  assert.deepEqual(calls, ['./map_sertao_hd.js', './map_sertao_hd.js']);
});

const hdPronto = source.match(/^async function hdPronto\(\) \{[\s\S]*?^\}/m)?.[0];
assert.ok(hdPronto, 'HD readiness must exist in main.js');

async function revelaKit({ hdQ, importTardio = false, vence = true, amostra = null }) {
  const importacao = Promise.withResolvers();
  const pronto = Promise.withResolvers();
  const niveis = [];
  let desligados = 0;
  const handle = { pronto: pronto.promise, nivel: (n) => niveis.push(n), desliga: () => desligados++ };
  let desejado = HD_COMPLETO;
  const ctl = controleHD({
    kit: ['kit', 'monta'],
    importa: () => importacao.promise,
    nivel: () => desejado,
    aplica: (monta, nivel) => nivel ? monta(nivel) : null,
  });
  const liberaImport = () => importacao.resolve({ monta(nivel) { niveis.push(nivel); return handle; } });
  ctl.solta();
  if (!importTardio) {
    liberaImport();
    await importacao.promise;
    assert.equal(ctl.handle, handle);
  }
  const avisos = [];
  const andamento = vm.runInNewContext(`${hdPronto}\nhdPronto()`, {
    hdCtl: {
      get handle() { return ctl.handle; },
      pronto: (prazo) => ctl.pronto(prazo, (expira) => { if (vence) expira(); }),
      revela: ctl.revela,
    },
    game: { _mapId: 'corrego' },
    HD_Q: hdQ,
    HD_TETO_MS: 4000,
    performance: { now: () => 0 },
    console: { warn() {}, error: (aviso) => avisos.push(aviso) },
    DEGRAUS: [{ nome: 'teste' }],
    escada: { degrau: 0, orcamentoMs: 16 },
    requestAnimationFrame: (f) => f(),
    renderer: { getContext() {} },
    cronometroGpuHD: () => null,
    medeQuadrosHD: async () => amostra,
  });
  if (!vence) pronto.resolve();
  await andamento;
  assert.deepEqual(avisos, vence ? ['kit-hd-teto'] : []);
  if (importTardio) {
    assert.equal(ctl.handle, null);
    liberaImport();
  }
  pronto.resolve();
  await ctl.pronto(0, () => {});
  return {
    ctl, handle, niveis, desligados,
    mudaNivel(n) { desejado = n; ctl.ajusta(); },
  };
}

for (const importTardio of [false, true]) {
  const fase = importTardio ? 'importação pendente' : 'kit já aplicado';
  test(`HD9 · ?hd=1 mantém HD completo após o teto com ${fase}`, async () => {
    const r = await revelaKit({ hdQ: '1', importTardio });
    assert.deepEqual(r.niveis, [HD_COMPLETO]);
    assert.equal(r.desligados, 0);
    assert.equal(r.ctl.handle, r.handle);
  });

  test(`HD9 · o modo automático termina sem HD após o teto com ${fase}`, async () => {
    const r = await revelaKit({ hdQ: null, importTardio });
    assert.deepEqual(r.niveis, importTardio ? [] : [HD_COMPLETO]);
    assert.equal(r.desligados, importTardio ? 0 : 1);
    assert.equal(r.ctl.handle, null);
  });
}

test('HD9 · ?hd=1 conserva o kit pronto dentro do prazo', async () => {
  const r = await revelaKit({ hdQ: '1', vence: false });
  assert.deepEqual(r.niveis, [HD_COMPLETO]);
  assert.equal(r.ctl.handle, r.handle);
});

test('HD automático descarta o kit pronto quando falta amostra', async () => {
  const r = await revelaKit({ hdQ: null, vence: false });
  assert.equal(r.desligados, 1);
  assert.equal(r.ctl.handle, null);
});

test('HD automático com folga só reduz o teto depois da revelação', async () => {
  const r = await revelaKit({ hdQ: null, vence: false, amostra: { quadro: 1 } });
  assert.equal(r.ctl.handle, r.handle);
  r.mudaNivel(HD_COMPLETO - 1);
  r.mudaNivel(HD_COMPLETO);
  assert.deepEqual(r.niveis, [HD_COMPLETO, HD_COMPLETO - 1]);
});
