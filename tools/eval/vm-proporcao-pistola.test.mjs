// #1129: o teto P2 proporção da pistola tem de passar a aprovada e reprovar o mutante medido.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PISTOLA_MAO_ARMA_MAX as TETO, PISTOLA_PROPORCAO_REF as REF } from './lib/vm-limiares.mjs';

test('a pistola aprovada fica abaixo do teto', () => {
  assert.ok(REF.aprovadaMax <= TETO, `aprovada ${REF.aprovadaMax} > teto ${TETO}`);
});

test('o mutante arma-encolhe (arma −5% linear) fica acima do teto', () => {
  assert.ok(REF.mutanteArmaEncolhe > TETO, `teto ${TETO} engole o mutante ${REF.mutanteArmaEncolhe}`);
});

test('o teto sai da aprovada medida, não de um número solto', () => {
  assert.equal(TETO, +(REF.aprovadaMax * (1 + REF.margem)).toFixed(2));
  assert.ok(REF.margem <= 0.05, `margem ${REF.margem} acima dos 5% medidos`);
  assert.ok(REF.molde < REF.aprovadaMax, 'o molde usp é o piso de leitura, não o teto');
});

test('o vm-gauntlet compara com o teto compartilhado', () => {
  const fonte = fs.readFileSync(new URL('./vm-gauntlet.mjs', import.meta.url), 'utf8');
  assert.match(fonte, /i\.maoArmaRazao > PISTOLA_MAO_ARMA_MAX\b/);
  assert.doesNotMatch(fonte, /maoArmaRazao > \d/);
});
