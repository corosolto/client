import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paraComArmaNaMao } from '../../eval/lib/partida-parada.mjs';

const jogo = ({ state = 'live', entrada = { drawTime: 1, drawDuration: 0.32 }, estado = 'idle', chegando = 0, authored = true } = {}) => ({
  state, andou: 0, update(dt) { this.andou += dt; }, vm: { authored: authored ? { entry: () => entrada, state: () => estado, pending: { size: chegando } } : null },
});
/* Pergunta, deixa o jogo andar um quadro e pergunta de novo, como a página faz. */
const quadrosAteParar = (g) => { for (let k = 0; k < 6; k++) { if (paraComArmaNaMao(g)) { g.update(1); g.update(1); return g.andou; } g.update(1); } return null; };

test('a partida para dois quadros depois de a arma chegar, e não anda mais', () => {
  assert.equal(quadrosAteParar(jogo()), 2);
  const g = jogo(); paraComArmaNaMao(g); g.state = 'roundEnd'; g.update(1); g.update(1); assert.equal(paraComArmaNaMao(g), true, 'rodada que acaba no meio não prende a régua');
});

test('sem a arma na mão a partida segue', () => {
  assert.equal(quadrosAteParar(jogo({ state: 'warmup' })), null, 'antes da rodada');
  assert.equal(quadrosAteParar(jogo({ entrada: null, chegando: 1 })), null, 'arma ainda carregando');
  assert.equal(quadrosAteParar(jogo({ entrada: { drawTime: 0.1, drawDuration: 0.32 } })), null, 'arma ainda subindo');
  assert.equal(quadrosAteParar(jogo({ estado: 'draw' })), null, 'animação de saque no meio');
});

test('sem arma autorada ou com arquivo que falhou, a régua mede o que há', () => {
  assert.equal(quadrosAteParar(jogo({ authored: false })), 2);
  assert.equal(quadrosAteParar(jogo({ entrada: null })), 2);
});

test('as duas réguas de render param por aqui', () => {
  for (const nome of ['render-check', 'render-baixa-check']) {
    const s = readFileSync(new URL(`../../eval/${nome}.mjs`, import.meta.url), 'utf8');
    assert.match(s, /waitForFunction\(paraComArmaNaMao,/, nome); assert.doesNotMatch(s, /g\.update = \(\) => \{\}/, nome);
  }
});
