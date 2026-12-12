import { test } from 'node:test';
import assert from 'node:assert/strict';

import { passo, roda } from './passos.mjs';

const SHA = '0123456789abcdef0123456789abcdef01234567';
const REVISAO = 'https://github.com/corosolto/client/pull/1565';
const entradas = (extra) => ({
  PATH: process.env.PATH, SHA, REVISAO, SHA_APROVADO: SHA, REVISAO_APROVADA: REVISAO, TENTATIVA: '1', ...extra,
});

test('a primeira tentativa do commit aprovado passa nas entradas', async () => {
  const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas() });
  assert.equal(r.codigo, 0, r.saida);
});

test('reexecução do run é recusada antes de qualquer outra conferência', async () => {
  for (const tentativa of ['2', '3', '']) {
    const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ TENTATIVA: tentativa }) });
    assert.equal(r.codigo, 1, r.saida);
    assert.match(r.saida, /reexecução \(tentativa \d*\) recusada.*dispare um run novo/);
  }
});

test('sem os pins gravados, nada passa', async () => {
  const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ SHA_APROVADO: '', REVISAO_APROVADA: '' }) });
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /nenhum commit aprovado/);
});
