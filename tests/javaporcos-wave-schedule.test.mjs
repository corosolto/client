import test from 'node:test';
import assert from 'node:assert/strict';
import { WAVE_COUNTS, PREP_SECONDS, COMBAT_SECONDS } from '../public/js/javaporcos_ondas.js';
await import('../tools/eval/three-node.mjs');
const { criarHorda } = await import('../public/js/mode_javaporcos.js');
import { ONDAS_SOLO, regrasDaInvasao, resumoDoFimJavaporcos } from '../public/js/javaporcos_partida.js';
import { sincronizarOpcoesJavaporcos } from '../public/js/javaporcos_opcoes.js';
import { apresentarJavaporcos } from '../public/js/javaporcos_intro.js';

test('programação determina regras, fábrica e textos apresentados', async () => {
  const count = WAVE_COUNTS.length;
  assert.equal(ONDAS_SOLO, count);
  assert.equal(regrasDaInvasao().ondas, count);
  assert.equal(criarHorda().maxWaves, count);
  assert.equal(resumoDoFimJavaporcos(), `${count} ONDAS · ~${Math.round(count * (PREP_SECONDS + COMBAT_SECONDS) / 60)} MIN · SOBREVIVA À ÚLTIMA`);
  const art = { style: {} }, button = { addEventListener() {} };
  const panel = { dataset: {}, style: {}, addEventListener() {}, querySelectorAll: () => [] };
  const dialog = { setAttribute() {}, querySelector: s => s === '.ji-art' ? art : button, addEventListener() {}, showModal() { this.open = true; }, close() {}, remove() {} };
  globalThis.document = { createElement: tag => tag === 'dialog' ? dialog : panel, body: { append() {} }, hidden: false };
  globalThis.matchMedia = () => ({ matches: true });
  const host = { querySelector: () => null, append() {} };
  sincronizarOpcoesJavaporcos(host, true, {}, () => {});
  assert.match(panel.innerHTML, new RegExp(`<option value="ondas">${count} ONDAS</option>`));
  const controller = new AbortController();
  const intro = apresentarJavaporcos(controller.signal);
  try {
    assert.match(dialog.innerHTML, new RegExp(`São ${count} ondas\\.`));
  } finally {
    controller.abort();
    await intro;
  }
});
