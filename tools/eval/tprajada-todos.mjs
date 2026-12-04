// Roda cada passo mesmo quando um anterior falha; sai 1 no fim se algum falhou, travou ou nem iniciou.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const RAJADA = 'tp-rajada-check.mjs', PULSO = 'pulso-tempo-check.mjs', VOLTA = 'twist-volta-check.mjs';
const PASSOS = [
  [RAJADA],
  ...['fade', 'empunhadura-legado', 'empunhadura-escala', 'empunhadura-familia', 'torcao-punho', 'queda'].map((m) => [RAJADA, `--mutante=${m}`]),
  [PULSO], [PULSO, '--verificar-mutante'],
  [VOLTA], [VOLTA, '--mutante=sem-volta'],
];
// Prova da fila: --quebra=N falha, --trava=N não termina e --some=N nem inicia o passo N.
const pede = (nome) => Number((process.argv.find((a) => a.startsWith(`--${nome}=`)) || '').split('=')[1] || 0);
const quebra = pede('quebra'), trava = pede('trava'), some = pede('some');
const PRAZO_MS = pede('prazo') || 300000;
const falhas = [];
PASSOS.forEach(([arquivo, ...args], i) => {
  const n = i + 1, nome = [arquivo, ...args].join(' ');
  const alvo = n === quebra ? ['-e', 'process.exit(1)'] : n === trava ? ['-e', 'setInterval(() => {}, 1000)']
    : [fileURLToPath(new URL(`./${arquivo}`, import.meta.url)), ...args];
  const r = spawnSync(n === some ? '/nao-existe/node' : process.execPath, alvo, { stdio: 'inherit', timeout: PRAZO_MS, killSignal: 'SIGKILL' });
  if (r.error?.code === 'ETIMEDOUT') falhas.push(`${nome} (travou)`);
  else if (r.error) falhas.push(`${nome} (não iniciou)`);
  else if (r.status !== 0) falhas.push(nome);
});
console.log(`tprajada: ${PASSOS.length - falhas.length}/${PASSOS.length} passos${falhas.length ? ` · FALHOU: ${falhas.join(' | ')}` : ''}`);
process.exit(falhas.length ? 1 : 0);
