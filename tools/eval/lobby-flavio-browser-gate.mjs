// Portão do card/modal da Operação Flávio no lobby: sobe o serve.mjs numa porta livre
// (9100–9900) e roda a régua de navegador com e sem mutantes, como o browser gate da escolta.
import { execFileSync, spawn } from 'node:child_process';
import { useEgo } from './lib/browser-routing.mjs';
import net from 'node:net';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { isAbsolute, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const ego = useEgo(process.platform, process.env);
if (ego) {
  const space = Number(process.env.EGO_TASK_SPACE);
  const page = process.env.EGO_PAGE || 'p2';
  if (!Number.isSafeInteger(space) || space <= 0) throw new Error('EGO_TASK_SPACE inválido: inteiro positivo esperado');
  if (!/^p\d+$/.test(page)) throw new Error(`EGO_PAGE inválido (${page}): use página existente pN`);
}
const root = fileURLToPath(new URL('../..', import.meta.url));
const linux = process.platform === 'linux';
const runId = randomUUID();
const proof = process.env.CSBRASIL_PREPUSH_PROOF_DIR;
if (proof && !isAbsolute(proof)) throw new Error('CSBRASIL_PREPUSH_PROOF_DIR deve ser absoluto');
const out = linux ? resolve(proof ? join(proof, 'lobby') : process.env.OUT || 'tools/eval/out/lobby-flavio', runId) : process.env.OUT;
const receipt = linux ? join(out, 'gpu-evidence.json') : null;
const result = linux ? { runId, head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), startedAt: new Date().toISOString(), platform: process.platform, nominal: { status: 'unmeasured', probes: [] }, mutants: { status: 'unmeasured', probes: [] } } : null;
const save = () => { if (linux) writeFileSync(receipt, JSON.stringify(result, null, 2)); };
if (linux) { mkdirSync(out, { recursive: true }); save(); console.log(`lobby GPU receipt: ${receipt}`); }
const free = (port) => new Promise((resolve) => {
  const probe = net.createServer().once('error', () => resolve(false));
  probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
});
const leasedPort = process.env.CSBRASIL_PREPUSH_LOBBY_PORT;
let port = 0;
if (leasedPort) {
  port = Number(leasedPort);
  if (!/^\d+$/.test(leasedPort) || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('CSBRASIL_PREPUSH_LOBBY_PORT inválida');
} else {
  for (let candidate = 9428; candidate <= 9900 && !port; candidate++) if (await free(candidate)) port = candidate;
  if (!port) throw new Error('nenhuma porta livre em 9428-9900');
}
const base = `http://127.0.0.1:${port}`;
let server;
let status = 2;
try {
  server = await subirServe(port, { url: base, cwd: root });
  const runner = ego ? 'tools/eval/lobby-flavio-ego.mjs' : 'tools/eval/lobby-flavio-browser.mjs';
  const runnerEnv = { ...process.env, BASE: base, ...(linux ? { OUT: out, LOBBY_GPU_RECEIPT: receipt } : {}) };
  delete runnerEnv.LFB;
  delete runnerEnv.GRUPO;
  for (const args of [[], ['--mutantes']]) {
    const phase = args.length ? 'mutants' : 'nominal';
    if (linux) { result[phase].status = 'running'; save(); runnerEnv.LOBBY_GPU_PHASE = phase; }
    const run = spawn(process.execPath, [runner, ...args], { cwd: root, stdio: 'inherit', env: runnerEnv });
    status = await new Promise((resolve, reject) => {
      run.once('error', reject);
      run.once('exit', code => resolve(code ?? 2));
    });
    if (linux) {
      result[phase] = JSON.parse(readFileSync(receipt, 'utf8'))[phase];
      result[phase].status = status === 0 ? 'passed' : 'failed';
      result[phase].exitCode = status;
      save();
    }
    if (status !== 0) break;
  }
} catch (error) {
  status = 2;
  console.error(error.message);
} finally {
  server?.kill();
}
process.exitCode = status;
