import { spawn } from 'node:child_process';
import { useEgo } from './lib/browser-routing.mjs';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import net from 'node:net';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const ego = useEgo(process.platform, process.env);
const out = ego ? process.env.EGO_OPERACAO_OUT : `${root}/artifacts/operacao-flavio`;
if (ego && (!out || !isAbsolute(out) || existsSync(out))) {
  throw Error('EGO_OPERACAO_OUT deve apontar para um diretório absoluto novo');
}
const free = (port) => new Promise((resolve) => {
  const probe = net.createServer();
  probe.once('error', () => resolve(false));
  probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
});
let port = 0;
for (let candidate = 9326; candidate <= 9900 && !port; candidate++) if (await free(candidate)) port = candidate;
if (!port) throw new Error('nenhuma porta livre em 9100-9900');
const base = `http://127.0.0.1:${port}`;
let server;
try {
  server = await subirServe(port, { url: `${base}/`, cwd: root, args: ego ? ['--operacao-dev-stub'] : [] });
  if (!ego) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: !ego });
  const args = [`--base=${base}`, `--out=${out}`];
  const script = new URL('./operacao-flavio-browser.mjs', import.meta.url);
  const target = { id: Number(process.env.EGO_TASK_SPACE), label: process.env.EGO_PAGE ?? 'p1' };
  const run = `globalThis.operacaoEgo = { listTaskSpaces, taskSpace, target: ${JSON.stringify(target)} }; process.argv.push(...${JSON.stringify(args)}); await import(${JSON.stringify(script.href)});`;
  const browser = ego
    ? spawn('ego-browser', ['nodejs', '-e', run], { cwd: root, stdio: 'inherit' })
    : spawn(process.execPath, [fileURLToPath(script), ...args], { cwd: root, stdio: 'inherit' });
  process.exitCode = await new Promise((resolve, reject) => {
    browser.once('error', reject);
    browser.once('exit', code => resolve(code ?? 2));
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
} finally {
  server?.kill();
}
