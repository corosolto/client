import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { avalia } from './aceita-evidencia.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'e1-accept-'));
const checker = fileURLToPath(new URL('./aceita-evidencia.mjs', import.meta.url));
// Campos do verificador no resultado da fixture do diagnóstico v4 com Playwright simulado.
const valido = JSON.parse(fs.readFileSync(new URL('./fixture-e1-v4.json', import.meta.url), 'utf8'));

function grava(dir, dados) {
  fs.writeFileSync(path.join(dir, 'resultado.json'), JSON.stringify(dados));
}

try {
  const cases = [
    ['json null', (_, dir) => grava(dir, null), false],
    ['json directory', (_, dir) => {
      const resultado = path.join(dir, 'resultado.json');
      fs.unlinkSync(resultado);
      fs.mkdirSync(resultado);
    }, false],
    ['missing frame', (_, dir) => fs.unlinkSync(path.join(dir, 'quadro.png')), false],
    ['empty frame', (_, dir) => fs.truncateSync(path.join(dir, 'quadro.png')), false],
    ['frame directory', (_, dir) => {
      const quadro = path.join(dir, 'quadro.png');
      fs.unlinkSync(quadro);
      fs.mkdirSync(quadro);
    }, false],
    ['capture unfinished', dados => { dados.observador.terminou = 'timeout'; }, false],
    ['empate vazio', dados => { dados.empate = {}; }, false],
    ['nonce branco', dados => { dados.fria.resumo.cfg.nonce = '  '; }, true],
    ['props sem custo', dados => { delete dados.props.custo; }, true],
    ['props sem contagem', dados => { delete dados.props.contagem; }, true],
    ['empate missing', dados => { delete dados.empate; }, false],
    ['failed diagnostic', dados => { dados.falha = 'erro'; }, true],
    ['empty diagnostic error', dados => { dados.falha = ''; }, true],
    ['null tick error', dados => { dados.tick_falha = null; }, true],
    ['false unfinished tick marker', dados => { dados.tick_sem_desfecho = false; }, true],
    ['empty FRIA error', dados => { dados.fria_erro = ''; }, true],
    ['empty props unavailable marker', dados => { dados.props.indisponivel = ''; }, true],
    ['empty cost summary', dados => { dados.props.custo = {}; }, true],
    ['empty count summary', dados => { dados.props.contagem = {}; }, true],
    ['capture extraction error', dados => { dados.empate.erros_extracao = ['camera: erro']; }, true],
    ['malformed extraction errors', dados => { dados.empate.erros_extracao = ''; }, true],
    ['negative poll count', dados => { dados.props.custo.polls = -1; }, true],
    ['fractional prop count', dados => { dados.props.contagem.total = 1.5; }, true],
    ['failed tick', dados => { dados.tick_falha = true; }, true],
    ['unfinished tick', dados => { dados.tick_sem_desfecho = true; }, true],
    ['FRIA error', dados => { dados.fria_erro = 'erro'; }, true],
    ['FRIA summary missing', dados => { delete dados.fria.resumo; }, true],
    ['FRIA mode', dados => { dados.fria.resumo.cfg.modo = 'contagem'; }, true],
    ['FRIA nonce missing', dados => { delete dados.fria.resumo.cfg.nonce; }, true],
    ['props missing', dados => { delete dados.props; }, true],
    ['props unavailable', dados => { dados.props.indisponivel = 'timeout'; }, true],
    ['props version', dados => { dados.props.versao = 2; }, true],
    ['props malformed errors', dados => { dados.props.erros = ''; }, true],
    ['props error', dados => { dados.props.erros = ['erro']; }, true],
  ];
  for (const [nome, altera, captura] of cases) {
    const dir = path.join(root, nome);
    fs.mkdirSync(dir);
    const dados = structuredClone(valido);
    grava(dir, dados);
    fs.writeFileSync(path.join(dir, 'quadro.png'), 'quadro sintético');
    altera(dados, dir);
    if (JSON.stringify(dados) !== JSON.stringify(valido)) grava(dir, dados);

    const resultado = avalia(dir);
    assert.equal(resultado.captura_concluida, captura, nome);
    assert.equal(resultado.e1_diagnostico_avaliavel, false, nome);
    const cli = spawnSync(process.execPath, [checker, dir], { encoding: 'utf8' });
    assert.equal(cli.status, 1, nome);
    assert.deepEqual(JSON.parse(cli.stdout), resultado, nome);
  }

  const semArgumento = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
  assert.equal(semArgumento.status, 2);
  assert.match(semArgumento.stderr, /Uso:/);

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

  grava(entrada, { ...valido, empate: { ...valido.empate, erros_extracao: [] } });
  fs.writeFileSync(path.join(entrada, 'quadro.png'), 'quadro sintético');
  const cli = spawnSync(process.execPath, [atalho, entrada], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
  assert.equal(JSON.parse(cli.stdout).e1_diagnostico_avaliavel, true);
  console.log('OK: casos de disponibilidade E1');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
