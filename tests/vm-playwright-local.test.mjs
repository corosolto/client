// O npm ci do projeto basta; o browser é substituído antes de qualquer lançamento.
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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

test('boot usa o Playwright lockado local sem npm global', () => {
  const script = new URL('../tools/eval/boot-orcamento-check.mjs', import.meta.url).href;
  const code = [
    'import { chromium } from ' + JSON.stringify(import.meta.resolve('playwright')) + ';',
    "chromium.launch = async options => { console.log('BOOT_LOCAL ' + JSON.stringify(options)); throw Error('BOOT_LAUNCH_INTERCEPTADO'); };",
    'await import(' + JSON.stringify(script) + ');',
  ].join('\n');
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
    env: { ...process.env, PATH: '', BASE: 'http://127.0.0.1:9', BOOT_API_BASE: 'http://127.0.0.1:9' },
    encoding: 'utf8', timeout: 10000,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.equal(result.status, 78, result.stderr);
  assert.match(result.stderr, /INFRA78 browser indisponível: BOOT_LAUNCH_INTERCEPTADO/);
  const marker = result.stdout.split('\n').find(line => line.startsWith('BOOT_LOCAL '));
  assert.ok(marker, 'o caller real precisa alcançar o lançamento local interceptado');
  const options = JSON.parse(marker.slice('BOOT_LOCAL '.length));
  const gl = process.platform === 'darwin' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  assert.equal(options.executablePath, process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  assert.deepEqual(options.args, [...gl, '--headless=new', '--mute-audio', '--disable-dev-shm-usage']);
});

test('self-test de boot permanece independente de Playwright', () => {
  const loader = 'data:text/javascript,' + encodeURIComponent("export function resolve(s,c,n) { if(s==='playwright') throw Error('PLAYWRIGHT_NAO_DEVE_IMPORTAR'); return n(s,c); }");
  const script = fileURLToPath(new URL('../tools/eval/boot-orcamento-check.mjs', import.meta.url));
  const result = spawnSync(process.execPath, ['--experimental-loader=' + loader, script, '--self-test'], { encoding: 'utf8', timeout: 10000 });
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Error: PLAYWRIGHT_NAO_DEVE_IMPORTAR/);
});
