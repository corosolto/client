// Roda cada passo mesmo quando um anterior falha; sai 1 no fim se algum falhou, travou ou nem iniciou.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Os passos vêm do package.json: cada .mjs abre um passo e as opções seguintes são dele.
const PASSOS = [];
for (const arg of process.argv.slice(2)) {
  if (arg.endsWith('.mjs')) PASSOS.push([arg]);
  else if (PASSOS.length) PASSOS.at(-1).push(arg);
  else throw new Error(`opção sem passo: ${arg}`);
}
if (!PASSOS.length) throw new Error('nenhum passo para rodar');
// Prova da fila: QUEBRA=N falha, TRAVA=N não termina e SOME=N nem inicia o passo N.
const pede = (nome) => Number(process.env[`TPRAJADA_${nome}`] || 0);
const quebra = pede('QUEBRA'), trava = pede('TRAVA'), some = pede('SOME');
const PRAZO_MS = pede('PRAZO') || 300000;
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
