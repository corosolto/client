// Portão do card/modal da Operação Flávio no lobby: sobe o serve.mjs numa porta livre
// (9100–9900) e roda a régua de navegador com e sem mutantes, como o browser gate da escolta.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const ego = Object.hasOwn(process.env, 'EGO_TASK_SPACE');
if (ego) {
  const space = Number(process.env.EGO_TASK_SPACE);
  const page = process.env.EGO_PAGE || 'p2';
  if (!Number.isSafeInteger(space) || space <= 0) throw new Error('EGO_TASK_SPACE inválido: inteiro positivo esperado');
  if (!/^p\d+$/.test(page)) throw new Error(`EGO_PAGE inválido (${page}): use página existente pN`);
}
const root = fileURLToPath(new URL('../..', import.meta.url));
const free = (port) => new Promise((resolve) => {
  const probe = net.createServer().once('error', () => resolve(false));
  probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
});
let port = 0;
for (let candidate = 9428; candidate <= 9900 && !port; candidate++) if (await free(candidate)) port = candidate;
if (!port) throw new Error('nenhuma porta livre em 9428-9900');
const base = `http://127.0.0.1:${port}`;
let server;
let status = 2;
try {
  server = await subirServe(port, { url: base, cwd: root });
  const runner = ego ? 'tools/eval/lobby-flavio-ego.mjs' : 'tools/eval/lobby-flavio-browser.mjs';
  const runnerEnv = { ...process.env, BASE: base };
  delete runnerEnv.LFB;
  delete runnerEnv.GRUPO;
  for (const args of [[], ['--mutantes']]) {
    const run = spawn(process.execPath, [runner, ...args], { cwd: root, stdio: 'inherit', env: runnerEnv });
    status = await new Promise((resolve, reject) => {
      run.once('error', reject);
      run.once('exit', code => resolve(code ?? 2));
    });
    if (status !== 0) break;
  }
} catch (error) {
  status = 2;
  console.error(error.message);
} finally {
  server?.kill();
}
process.exitCode = status;
