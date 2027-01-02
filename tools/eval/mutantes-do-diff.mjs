#!/usr/bin/env node
/* mutantes-do-diff.mjs — QUAIS RÉGUAS PRECISAM PROVAR DE NOVO QUE MORDEM NESTE PR?

   POR QUE EXISTE (24/12/2026): das 923 chamadas das réguas com mutante, 633 são mutantes, e eles
   levavam cerca de 4 de cada 5 segundos delas. O mutante prova a régua, não o jogo: o veredito dele
   só muda quando muda a régua ou o código que ela quebra de propósito.

   COMO DECIDE: os mutantes de um passo rodam quando o diff toca
     1. o arquivo da régua ou um módulo que ela importa (dentro de public/, só o que ela cita);
     2. um arquivo que o texto da régua cita, ou uma pasta que ela varre: é o fonte que ela troca;
     3. o próprio comando no package.json;
     4. o que muda todas de uma vez (TODAS, abaixo).
   A régua em si roda sempre. Sem lista, ou com lista ilegível, o runner roda tudo.
   O PR do staging para a main não usa a lista: lá todo mutante roda antes da produção.

   uso: node tools/eval/mutantes-do-diff.mjs --base=<ref> [--saida=<json>]
        MUTANTES_DO_DIFF=<json> node tools/eval/mutantes-do-diff.mjs --roda <passo>   (fora do runner) */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TODAS = ['package-lock.json', 'tools/eval/runner.mjs', 'tools/eval/mutantes-do-diff.mjs', '.github/actions/setup-ci-environment/action.yml'];
export const EH_MUTANTE = /\s--mut[a-z]*(?:[=\s]|$)/;
const CODIGO = /\.(?:mjs|js|cjs)$/;
const IMPORTA = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"`](\.{1,2}\/[^'"`$]+)['"`]/g;
const CITA_CODIGO = /['"`/]((?:public|tools|src|scripts|tests)\/[\w./-]+\.(?:mjs|js|cjs))\b/g;

const VARRE_PASTA = /\breaddir|\bglob\w*\(|ls-files/;
// Quem sobe o jogo pelo serve.mjs herda esta varredura, que só carimba o cache: não é fonte que a régua troca.
const CARIMBO = 'scripts/module-cache.mjs';

const partes = (script) => script.split('&&').map((parte) => parte.trim()).filter(Boolean);

/* `null` = não dá para separar: ou não há mutante, ou o passo inteiro é mutante e pular seria não medir. */
export function semMutantes(script) {
  const todas = partes(script), normais = todas.filter((parte) => !EH_MUTANTE.test(parte));
  return normais.length && normais.length < todas.length ? normais.join(' && ') : null;
}

/* O comando do passo sem os mutantes. Com `pre` ou `post` fica o npm, que é quem os roda. */
export const comandoCurto = (scripts, passo) => (scripts[`pre${passo}`] || scripts[`post${passo}`] ? null : semMutantes(scripts[passo]));

/* O arquivo que o sparse-checkout deixou fora do disco existe: lido como ausente, ninguém o citaria e o job seria pulado. */
const foraDoDisco = () => new Set(execFileSync('git', ['ls-files', '-t', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 })
  .split('\0').filter((l) => l.startsWith('S ')).map((l) => l.slice(2)));

export function leitor() {
  const cache = new Map();
  let fora;
  return (arquivo) => {
    if (!cache.has(arquivo)) {
      const existe = existsSync(arquivo);
      if (!existe && (fora ??= foraDoDisco()).has(path.posix.normalize(arquivo))) throw new Error(`${arquivo} está no git e fora do sparse-checkout deste job`);
      cache.set(arquivo, existe && statSync(arquivo).isFile() ? readFileSync(arquivo, 'utf8') : null);
    }
    return cache.get(arquivo);
  };
}

export function fecho(script, le = leitor()) {
  const vistos = new Set(), fila = [...script.matchAll(/[\w./-]+\.(?:mjs|js|cjs|py|sh)\b/g)].map((m) => path.posix.normalize(m[0]));
  while (fila.length) {
    const arquivo = fila.pop(), texto = vistos.has(arquivo) ? null : le(arquivo);
    if (texto === null) continue;
    vistos.add(arquivo);
    if (!CODIGO.test(arquivo) || arquivo.startsWith('public/')) continue;
    for (const m of texto.matchAll(IMPORTA)) fila.push(path.posix.join(path.posix.dirname(arquivo), m[1].split('?')[0]));
    // Régua que sobe o jogo por caminho montado cita o arquivo em vez de importar.
    for (const m of texto.matchAll(CITA_CODIGO)) fila.push(m[1]);
  }
  return vistos;
}

function pastas(arquivo) {
  const p = arquivo.split('/').slice(0, -1);
  return p.map((_, i) => p.slice(0, i + 1).join('/')).filter((pasta) => pasta.includes('/'));
}

/* O npm roda pre, o passo, os `npm run` que ele chama e post: mudar qualquer um muda o que o passo mede. */
export function scriptMudou(nome, antes = {}, depois = {}) {
  const vistos = new Set(), fila = [nome];
  for (const atual of fila) {
    if (vistos.has(atual)) continue;
    vistos.add(atual);
    if (antes[atual] !== depois[atual]) return true;
    if (!depois[atual]) continue;
    fila.push(`pre${atual}`, `post${atual}`, ...[...depois[atual].matchAll(/npm run(?:-script)?\s+(?:--?[\w-]+\s+)*([\w:.-]+)/g)].map((m) => m[1]));
  }
  return false;
}

export function passosComMutantes({ arquivos, scripts, scriptsAntes, le = leitor() }) {
  const comando = ([nome, script]) => !nome.startsWith('//') && semMutantes(script) !== null;
  const candidatos = Object.entries(scripts).filter(comando);
  if (arquivos.some((arquivo) => TODAS.includes(arquivo))) return candidatos.map(([nome]) => nome);
  return candidatos.filter(([nome, script]) => {
    if (scriptMudou(nome, scriptsAntes, scripts)) return true;
    const arvore = fecho(script, le);
    if (arquivos.some((arquivo) => arvore.has(arquivo))) return true;
    const ferramentas = [...arvore].filter((arquivo) => !arquivo.startsWith('public/')), textos = ferramentas.map(le);
    const varre = ferramentas.filter((arquivo) => arquivo !== CARIMBO || !arvore.has('tools/eval/serve.mjs')).map(le).filter((texto) => VARRE_PASTA.test(texto));
    return arquivos.some((arquivo) => (arquivo !== 'package.json' && textos.some((texto) => texto.includes(path.posix.basename(arquivo))))
      || pastas(arquivo).some((pasta) => varre.some((texto) => new RegExp(`['"\`]${pasta}/?['"\`]`).test(texto))));
  }).map(([nome]) => nome);
}

export function lerLista(caminho) {
  if (!caminho) return null;
  try {
    const { comMutantes } = JSON.parse(readFileSync(caminho, 'utf8'));
    if (Array.isArray(comMutantes) && comMutantes.every((nome) => typeof nome === 'string')) return new Set(comMutantes);
  } catch { /* cai no aviso */ }
  console.error(`runner: lista de mutantes ilegível em ${caminho}; todos os mutantes rodam`);
  return null;
}

/* Um passo só, com a saída ao vivo: no job de navegador, um log guardado até o fim some no limite de tempo. */
function roda(passo) {
  const { MUTANTES_DO_DIFF, ...env } = process.env, { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  if (!scripts[passo]) { console.error(`mutantes-do-diff: \`${passo}\` não existe no package.json`); return 2; }
  const lista = lerLista(MUTANTES_DO_DIFF), curto = lista && !lista.has(passo) ? comandoCurto(scripts, passo) : null;
  if (curto) console.log(`mutantes-do-diff: o diff não alcança os mutantes de ${passo}; roda só a régua`);
  env.PATH = `${path.resolve('node_modules/.bin')}${path.delimiter}${env.PATH}`;
  const [comando, args] = curto ? ['sh', ['-c', curto]] : ['npm', ['run', passo]];
  return spawnSync(comando, args, { stdio: 'inherit', env }).status ?? 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv[2] === '--roda') process.exit(roda(process.argv[3]));
  const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const base = opcao('base'), saida = opcao('saida');
  if (!base) { console.error('uso: node tools/eval/mutantes-do-diff.mjs --base=<ref> [--saida=<json>]'); process.exit(2); }
  const git = (...args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const arquivos = git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split('\0').filter(Boolean);
  if (!arquivos.length) { console.error(`mutantes-do-diff: nenhum arquivo mudou de ${base} para HEAD; não sei decidir`); process.exit(1); }
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  const scriptsAntes = JSON.parse(git('show', `${base}:package.json`)).scripts;
  const comMutantes = passosComMutantes({ arquivos, scripts, scriptsAntes });
  const total = Object.entries(scripts).filter(([nome, script]) => !nome.startsWith('//') && semMutantes(script) !== null).length;
  console.log(`mutantes-do-diff: ${arquivos.length} arquivo(s) mudaram; ${comMutantes.length} de ${total} passos rodam os mutantes`);
  if (saida) writeFileSync(saida, `${JSON.stringify({ base, arquivos: arquivos.length, comMutantes }, null, 2)}\n`);
  else console.log(comMutantes.join('\n'));
}
