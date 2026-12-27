import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../tools/eval/three-node.mjs';

globalThis.location ||= { search: '' };
const arquivo = new URL('../public/js/audio.js', import.meta.url);
const original = fs.readFileSync(arquivo, 'utf8');
const { Sfx } = await import(arquivo.href);

async function mutante(de, para) {
  assert.equal(original.split(de).length - 1, 1, `a mutação não achou o trecho: ${de}`);
  const corpo = original.replace(de, para).replace(/(from\s*['"]|import\s*\(\s*['"])(\.[^'"]+)(['"])/g, (_, a, caminho, z) => a + new URL(caminho, arquivo).href + z);
  return (await import(`data:text/javascript;base64,${Buffer.from(corpo).toString('base64')}`)).Sfx;
}

const pool = (arma) => [1, 2, 3, 4].map((n) => `/audio/${arma}-${n}`);
function mesa(Classe) {
  const pedidos = [];
  const sfx = Object.assign(Object.create(Classe.prototype), {
    ensure() {}, ctx: {}, _shotBuf: new Map(),
    pack: { weaponSamples: true, defaultWeaponPack: 'p', weaponPacks: { p: { fallbackWeapons: ['uzi'], weapons: Object.fromEntries(
      ['pistol', 'ak', 'uzi', 'awp'].map((arma) => [arma, { defaultStyle: 's', styles: { s: pool(arma) } }])) } } },
    async _loadShotSample(url) { if (!this._shotBuf.has(url)) pedidos.push(url); this._shotBuf.set(url, {}); },
  });
  return { sfx, pedidos };
}

async function abertura(Classe) {
  const { sfx, pedidos } = mesa(Classe);
  await sfx.preloadWeaponSamples(['pistol', 'ak']);
  assert.deepEqual(pedidos, ['/audio/pistol-1', '/audio/ak-1', '/audio/uzi-1']);
  for (let i = 0; i < 40; i++) assert.equal(sfx._weaponSample('ak'), '/audio/ak-1', 'sorteou take que não chegou: cairia no synth');
  await sfx._completarTakes();
  assert.deepEqual(new Set(pedidos), new Set([...pool('pistol'), ...pool('ak'), ...pool('uzi'), '/audio/awp-1']));
  assert.equal(new Set(Array.from({ length: 200 }, () => sfx._weaponSample('ak'))).size, 4, 'a variação de takes sumiu');
}

test('a abertura espera um take por arma da partida e nunca sorteia o que falta', async () => {
  await abertura(Sfx);
  await assert.rejects(abertura(await mutante('daPartida.map(([url]) => url)', 'daPartida.flat()')), assert.AssertionError);
  await assert.rejects(abertura(await mutante('prontos.length ? prontos : pool', 'pool')), assert.AssertionError);
  await assert.rejects(abertura(await mutante('...daPartida.flatMap((pool) => pool.slice(1)), ', '')), assert.AssertionError);
});

async function primeiroTiro(Classe) {
  const { sfx, pedidos } = mesa(Classe);
  const no = () => ({ connect() {}, start() { sfx.tocou = pedidos.length; }, stop() {}, gain: {}, pan: {}, playbackRate: {}, frequency: {} });
  Object.assign(sfx, { duck() {}, master: {}, ctx: { currentTime: 0, createBufferSource: no, createGain: no, createBiquadFilter: no, createStereoPanner: no } });
  await sfx.preloadWeaponSamples(['pistol', 'ak']);
  const naAbertura = pedidos.length;
  assert.equal(sfx._shotSample('/audio/ak-3', 'ak', 0, 1, 0, 0), false, 'take que não chegou não toca');
  await new Promise(setImmediate);
  assert.equal(pedidos.length, naAbertura + 1, 'tiro que não tocou puxou a fila inteira');
  assert.equal(sfx._shotSample(sfx._weaponSample('pistol'), 'pistol', 0, 1, 0, 0), true);
  await new Promise(setImmediate);
  assert.equal(sfx.tocou, naAbertura + 1, 'a fila largou antes de o tiro tocar');
  assert.deepEqual(new Set(pedidos), new Set([...pool('pistol'), ...pool('ak'), ...pool('uzi'), '/audio/awp-1']));
  const total = pedidos.length;
  sfx._shotSample('/audio/ak-1', 'ak', 0, 1, 0, 0);
  await new Promise(setImmediate);
  assert.equal(pedidos.length, total, 'o segundo tiro baixou de novo');
}

test('o primeiro tiro que toca dispara o resto dos takes, uma vez só', async () => {
  await primeiroTiro(Sfx);
  const chama = '    void this._completarTakes();\n';
  await assert.rejects(primeiroTiro(await mutante(chama, '')), assert.AssertionError);
  const antes = "    const cls = Sfx.GUN_CLASS[weapon] || 'rifle';\n    const signature = neutral";
  await assert.rejects(primeiroTiro(await mutante(antes, chama + antes)), assert.AssertionError);
});
