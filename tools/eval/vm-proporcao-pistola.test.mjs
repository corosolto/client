// #1129: o veredito real do vm-gauntlet, sobre capturas gravadas, passa a X18 aprovada e reprova o mutante.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PISTOLA_MAO_ARMA_MAX as TETO, PISTOLA_PROPORCAO_REF as REF } from './lib/vm-limiares.mjs';

const fixture = (nome) => fileURLToPath(new URL(`./fixtures/vm-gauntlet-pistola-1129/${nome}.json`, import.meta.url));
const razao = (nome) => JSON.parse(fs.readFileSync(fixture(nome), 'utf8')).relatorio[0].idle.maoArmaRazao;
const veredito = (nome) => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./vm-gauntlet.mjs', import.meta.url)),
    '--modo=kinemation', `--veredito=${fixture(nome)}`], { encoding: 'utf8' });
  assert.match(r.stdout, /GAUNTLET \[kinemation\]: \d+\/1 limpas/, `veredito não rodou:\n${r.stderr}`);
  return r.stdout;
};

test('o gauntlet não reprova a X18 aprovada em P2 proporção', () => {
  assert.doesNotMatch(veredito('aprovada-x18'), /P2 proporção/);
});

test('o gauntlet reprova o mutante arma-encolhe em P2 proporção, contra o teto compartilhado', () => {
  assert.match(veredito('arma-encolhe'), new RegExp(`P2 proporção: mãos ocupam 4\\.41× .*máximo ${TETO}×`));
});

test('as referências do teto são as medições gravadas', () => {
  assert.equal(REF.mutanteArmaEncolhe, razao('arma-encolhe'));
  assert.equal(REF.molde, razao('molde-usp'));
  assert.ok(razao('aprovada-x18') <= REF.aprovadaMax && REF.aprovadaMax < razao('arma-encolhe'));
  assert.equal(TETO, +(REF.aprovadaMax * (1 + REF.margem)).toFixed(2));
  assert.ok(REF.margem <= 0.05, `margem ${REF.margem} acima dos 5%`);
});
