// O npm ci do projeto basta; o browser é substituído antes de qualquer lançamento.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';

async function semNpmGlobal(launch, executar) {
  const path = process.env.PATH;
  const propria = Object.hasOwn(chromium, 'launch');
  const original = chromium.launch;
  chromium.launch = launch;
  process.env.PATH = '';
  try { await executar(); }
  finally {
    if (path === undefined) delete process.env.PATH;
    else process.env.PATH = path;
    if (propria) chromium.launch = original;
    else delete chromium.launch;
  }
}

test('palco usa o Playwright lockado local sem npm global', async () => {
  const navegador = {};
  let opcoes;
  await semNpmGlobal(async args => { opcoes = args; return navegador; }, async () => {
    const { abrirNavegador } = await import('../tools/eval/lib/vm-palco.mjs');
    assert.equal(await abrirNavegador(), navegador);
    assert.deepEqual(opcoes.args, ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio']);
  });
});

test('lobby usa o Playwright lockado local sem npm global', async () => {
  const parada = new Error('LANÇAMENTO_INTERCEPTADO_SEM_BROWSER');
  let opcoes;
  await semNpmGlobal(async args => { opcoes = args; throw parada; }, async () => {
    await assert.rejects(import('../tools/eval/lobby-flavio-browser.mjs'), erro => erro === parada);
    assert.equal(opcoes.executablePath, process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    assert.deepEqual(opcoes.args, ['--headless=new', '--mute-audio']);
  });
});
