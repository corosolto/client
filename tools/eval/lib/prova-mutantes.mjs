/* Prova que cada mutante reprova na cláusula dele: saída 1 e a linha da falha esperada.
   Âncora que sumiu, exceção, sinal e queda por outra cláusula são defeito da régua. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function julga({ status, signal, saida }, esperada) {
  if (signal) return `morreu com ${signal}`;
  if (status === 0) return 'sobreviveu';
  if (status !== 1) return `saiu ${status}, e a reprovação sai 1`;
  if (/^Node\.js v\d/m.test(saida)) return 'quebrou com exceção em vez de reprovar';
  return saida.split('\n').some((linha) => esperada.test(linha)) ? '' : `reprovou sem a linha ${esperada}`;
}

/* Só age com `--mutantes`. `mutantes` = { nome: regex da linha de falha esperada }. */
export function provaMutantes(regua, mutantes) {
  if (!process.argv.includes('--mutantes')) return;
  let cegos = 0;
  for (const [nome, esperada] of Object.entries(mutantes)) {
    const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(regua), `--mutante=${nome}`], { encoding: 'utf8', timeout: 120_000, maxBuffer: 1 << 26 });
    const saida = `${r.stdout}\n${r.stderr}`, erro = julga({ status: r.status, signal: r.signal, saida }, esperada);
    if (erro) cegos += 1;
    console.log(erro ? `✗ mutante ${nome}: ${erro}\n${saida.trim().split('\n').slice(-6).join('\n')}` : `✓ mutante ${nome}: ${saida.split('\n').find((l) => esperada.test(l)).trim().slice(0, 140)}`);
  }
  if (!Object.keys(mutantes).length) console.log('✗ nenhum mutante para provar');
  process.exit(cegos || !Object.keys(mutantes).length ? 1 : 0);
}
