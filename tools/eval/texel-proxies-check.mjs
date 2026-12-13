import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const caminho = fileURLToPath(new URL('./texel-check.mjs', import.meta.url));

function medir(mutante, saidaEsperada) {
  const args = [caminho, '--provar-proxies'];
  if (mutante) args.push(`--mutante=${mutante}`);
  const execucao = spawnSync(process.execPath, args, { encoding: 'utf8' });
  if (execucao.error) throw execucao.error;
  process.stdout.write(execucao.stdout);
  process.stderr.write(execucao.stderr);
  const caso = mutante || 'controle';
  assert.equal(execucao.status, saidaEsperada, `${caso}: código de saída inesperado`);

  const ultimaLinha = execucao.stdout.trimEnd().split('\n').at(-1);
  const registro = JSON.parse(ultimaLinha);
  assert.equal(registro.mutante, mutante, `${caso}: variante incorreta`);
  assert.ok(Number.isInteger(registro.proxies) && registro.proxies > 0, `${caso}: sem proxies medidos`);
  return registro;
}

const controle = medir(null, 0);
assert.equal(controle.medidos, 0, 'O controle incluiu proxies invisíveis');
const mutante = medir('ignorar-visibilidade', 1);
assert.deepEqual(mutante.alvos, controle.alvos, 'O mutante precisa medir os mesmos alvos');
assert.equal(mutante.proxies, controle.proxies, 'O mutante precisa medir a mesma população');
assert.equal(mutante.medidos, controle.proxies, 'O mutante precisa incluir todos os proxies invisíveis');
console.log(`TEXEL proxies: controle saiu 0 e mutante saiu 1 contando ${mutante.medidos}/${controle.proxies}.`);
