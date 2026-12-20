import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { avalia } from './aceita-evidencia.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'e1-accept-'));
const checker = fileURLToPath(new URL('./aceita-evidencia.mjs', import.meta.url));
try {
  const cases = [
    ['json null', d => fs.writeFileSync(path.join(d, 'resultado.json'), 'null')],
    ['json directory', d => fs.mkdirSync(path.join(d, 'resultado.json'))],
    ['empty frame', d => { fs.writeFileSync(path.join(d, 'resultado.json'), JSON.stringify({observador:{terminou:'captura'},empate:true})); fs.writeFileSync(path.join(d, 'quadro.png'), ''); }],
    ['frame directory', d => { fs.writeFileSync(path.join(d, 'resultado.json'), JSON.stringify({observador:{terminou:'captura'},empate:true})); fs.mkdirSync(path.join(d, 'quadro.png')); }],
  ];
  for (const [name, setup] of cases) {
    const dir = path.join(root, name); fs.mkdirSync(dir); setup(dir);
    const result = avalia(dir);
    assert.equal(result.e1_diagnostico_avaliavel, false, name);
    const cli = spawnSync(process.execPath, [checker, dir], { encoding: 'utf8' });
    assert.notEqual(cli.status, 0, name);
    assert.ok(cli.stdout.trim(), name);
    assert.doesNotThrow(() => JSON.parse(cli.stdout), name);
  }
  const pastaComEspacos = path.join(root, 'dir with spaces');
  fs.mkdirSync(pastaComEspacos);
  const copia = path.join(pastaComEspacos, 'aceita-evidencia.mjs');
  fs.copyFileSync(checker, copia);
  const atalho = path.join(root, 'checker symlink.mjs');
  fs.symlinkSync(copia, atalho);

  const entrada = path.join(root, 'evidence');
  fs.mkdirSync(entrada);
  const resultado = path.join(entrada, 'resultado.json');
  fs.writeFileSync(resultado, 'null');
  for (const script of [copia, atalho]) {
    const cli = spawnSync(process.execPath, [script, entrada], { encoding: 'utf8' });
    assert.equal(cli.status, 1, script);
    assert.equal(JSON.parse(cli.stdout).e1_diagnostico_avaliavel, false, script);
  }

  fs.writeFileSync(resultado, JSON.stringify({
    observador: { terminou: 'captura' },
    empate: {},
    fria: { resumo: { cfg: { modo: 'fria', nonce: 'teste' } } },
    props: { versao: 1, erros: [] },
  }));
  fs.writeFileSync(path.join(entrada, 'quadro.png'), 'quadro sintético');
  const cli = spawnSync(process.execPath, [atalho, entrada], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
  assert.equal(JSON.parse(cli.stdout).e1_diagnostico_avaliavel, true);
  console.log('OK: casos de disponibilidade E1');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
